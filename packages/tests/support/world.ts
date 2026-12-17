/**
 * The Cucumber World: one instance per scenario, holding the Playwright page
 * and the handful of locators every feature reaches for.
 *
 * Selectors live here as named constants rather than inline in steps, because
 * they are a CONTRACT with the client: `data-testid` and `data-*` attributes
 * only, never a CSS class. A class is a styling decision that a refactor is
 * entitled to change; a `data-testid` is a promise.
 *
 * The names themselves are not re-spelled here — they are IMPORTED from the
 * client that writes them, through the one door it publishes for this suite:
 * `@olai/web/testlib` (`imports.test.ts` sweeps this package for anything
 * deeper). A contract copied into both halves is a contract kept by memory:
 * renaming an attribute over there would still compile over here and fail
 * thirty seconds later as a bare timeout. Imported, the same rename is a
 * type error before the browser ever starts.
 *
 * ## WHICH selectors live here, which is the line this file used to not draw
 *
 * Every one of them did, and that was the defect: one table three thousand
 * lines long that a change to ANY row appended to, in a package that row does
 * not own. A row keeps its own now — `packages/plugins/<name>/e2e/selectors.ts`,
 * built from that row's own `src/testids.ts` — and a step imports them beside
 * these, from `../selectors.ts`.
 *
 * WHAT STAYS is what more than one row's steps read: the shell (header,
 * sidebar, panes, the connection), the OUTLINE ROWS every page draws whatever
 * row drew the page, the waits and deadlines, and the handful whose id belongs
 * to one row while the only steps that read it belong to another — the plugins
 * panel's switches, read by the preferences steps; the padi feed, read by the
 * files steps. Those are the harness's by the same rule the shared helpers
 * follow, and moving one into a row would only move the reaching-sideways.
 */
import type { AnyTestId as TestId } from "@olai/ui-primitives/testids.ts"
import { TESTID } from "@olai/bundle/testids"
import { BROWSER_DIARY_PATH } from "@olai/plugin-api/mount"
import * as assert from "node:assert";
import { execFileSync, type ChildProcess } from "node:child_process";
import * as fs from "node:fs";
import type { Server } from "node:net";
import * as path from "node:path";
import * as os from "node:os";

import { BOOT_NOTICE_NAME, LONG_PRESS_MS, selector } from "@olai/web/testlib"
// ...and the PLUGINS' half of the same table, which is where the bulk of this
// file's selectors now come from. The ids split by RENDERER — a scenario
// asserting on the padi pill is asserting on `olai-plugin-kolu`'s output, not
// on the app's — and the chat panel became a row on that same line, so the
// hundred-odd `CHAT_*` constants below are read off `olai-plugin-chat`'s door
// rather than off `@olai/web`'s.
//
// They route through the REGISTRY rather than through each plugin's own door
// because `packages/bundle/src/fence.test.ts` holds, as an equality per
// package, that nothing outside it names a plugin except the doors that file
// records line by line — this suite's among them. The testid door is NAMES
// ONLY, which is what keeps a component (and behind kolu's, a terminal
// emulator) off the graph of a process with no browser in it.
import { PLUGIN_TESTID } from "@olai/bundle/testids";
// ...and two names that WERE on `@olai/web`'s door and are their rows' again.
// Re-exporting them put `olai-plugin-files` and `olai-plugin-outlines` in a
// general package's manifest and on its import graph, for two strings this
// suite can ask the rows it is already driving — which is the equality above,
// read from the other end: the boot package's line in that table is empty now,
// and these two are the suite's, recorded. `ROW_TESTID` is which row one KIND
// of file draws; the referrers' labels are the shared section's own.
import { TESTID as KIND_OUTLINES } from "olai-plugin-outlines/testids";
import { TESTID as KIND_MARKDOWN } from "olai-plugin-markdown/testids";
import { TESTID as KIND_HYPERTEXT } from "olai-plugin-hypertext/testids";
import { TESTID as KIND_CSV } from "olai-plugin-csv/testids";
import { TESTID as KIND_IMAGE } from "olai-plugin-image/testids";
import { TESTID as KIND_PDF } from "olai-plugin-pdf/testids";
const ROW_TESTID = {
  "outline-olai": KIND_OUTLINES.outlineLink, markdown: KIND_MARKDOWN.documentLink,
  hypertext: KIND_HYPERTEXT.hypertextLink, csv: KIND_CSV.csvLink,
  image: KIND_IMAGE.imageLink, pdf: KIND_PDF.pdfLink,
};
import { makeReferrerWays } from "@olai/markdown-ui/ReferrersSection.tsx";
import { listenHeaderProxy, type HeaderProxy } from "./headerProxy.ts";
import type { Manners, StandInIndex } from "olai-plugin-agent-distro/testlib";
import type { LivePadi } from "olai-plugin-kolu/appliance/testlib";
import type { LiveOdu } from "olai-plugin-odu/appliance/testlib";
// THE GOOGLE ROW'S FAKE, for the same reason the two above are here: the world
// holds what the harness started (so `After` can stop it), and a scenario
// restarting its server has the fixture name to hand back to `hooks.ts`.
import type { FakeGoogleByName as GoogleFake } from "olai-plugin-google/appliance/testlib";
import {
  setDefaultTimeout,
  setWorldConstructor,
  World,
} from "@cucumber/cucumber";
import type {
  Browser,
  BrowserContext,
  CDPSession,
  Locator,
  Page,
  Request,
  Route,
} from "playwright";

import type { TerminalAgent } from "./mcp.ts";
import type { ScratchShare } from "./scratch.ts";
import type { StampedFinding } from "./solid_diagnostics.ts";
import { attr } from "./selectors.ts";

/** Per-step budget for interaction polls against a settled UI — a click
 *  landing, an attribute flipping, a subtree appearing. */
/**
 * WHAT A READER WOULD COPY OUT OF THE BAR, as two readings of one URL — the
 * PLACE (everything but the query) and the whole ADDRESS.
 *
 * Functions over a `URL` rather than methods on the world, because both are
 * asked twice per assertion and from two sides: a step WAITS for the bar to
 * say something (Playwright hands its predicate a `URL`) and then ASSERTS what
 * it says (the world's accessors, below). Written out at each of those, they
 * are one expression maintained in four places — and the wait and the assert
 * drifting apart is the shape where a step passes on the way past: a race
 * where the pathname has landed and the fragment has not.
 *
 * The FRAGMENT is part of both, and that is not a detail: a node's address is
 * `/#<id>` and nothing else (`@olai/format`'s `address.ts`), so a reading that
 * took the pathname alone would answer `/` for every zoomed page — the front
 * page, and an assertion quietly passing for the wrong screen.
 */
/** WHERE A TAB'S CONNECTION DIARY GOES (`@olai/web`'s `connection/relay.ts`).
 *  A console error Chromium raises at that address is recorded with it
 *  ({@link consoleError}), because the diary posts on its own clock, outage
 *  or not, and the line Chromium prints for a post the network refused says
 *  nothing of where it was going. */
const AT_DIARY = ` (at ${BROWSER_DIARY_PATH})`

/** A console error as the ledger records it: the text, and for the diary's
 *  own requests, the address. */
export const consoleError = (text: string, url: string): string => {
  let path: string | undefined
  try {
    path = new URL(url).pathname
  } catch {
    path = undefined
  }
  return `console.error: ${text}${path === BROWSER_DIARY_PATH ? AT_DIARY : ""}`
}

/** WHAT CHROMIUM SAYS WHEN THIS SUITE CUTS ITS WIRE — the exact lines
 *  `setOffline(true)` and a stopped server produce, matched in full so that no
 *  product diagnostic can hide behind them. See `OlaiWorld.offlineFrom`. */
const OUTAGE_NOISE = (error: string): boolean =>
  error === "console.error: Failed to load resource: net::ERR_INTERNET_DISCONNECTED" ||
  // The diary's post, refused by the network the suite took away. Only a
  // transport failure: an HTTP status the server answered is never forgiven.
  (error.startsWith("console.error: Failed to load resource: net::ERR_") && error.endsWith(AT_DIARY)) ||
  (error.startsWith("console.error: WebSocket connection to 'ws://127.0.0.1:") &&
    // Offline is the network gone; refused is the server stopped under the
    // page (`the server stops`), and reset is a redial landing on the port
    // the harness holds while it is stopped — all the suite's own doing once
    // noted.
    (error.endsWith("failed: Error in connection establishment: net::ERR_INTERNET_DISCONNECTED") ||
      error.endsWith("failed: Error in connection establishment: net::ERR_CONNECTION_REFUSED") ||
      error.endsWith("failed: Error during WebSocket handshake: net::ERR_CONNECTION_RESET")))

export const placeOf = (url: URL): string => url.pathname + url.hash;

/** The place AND the query, in the URL's own order — which is why a narrowed
 *  node page is `/?q=…#<id>`. */
export const addressOf = (url: URL): string =>
  url.pathname + url.search + url.hash;

export const POLL_TIMEOUT = 15_000;

/** How many browser connection-diary lines a page's account quotes
 *  ({@link OlaiWorld.whatThePageHad}): the last dial, its answer and what
 *  became of it, with room for a redial. */
const DIARY_LINES = 8;

/** How much longer than the client's own deadline a held finger stays down.
 *  Enough that a loaded runner's timer running late is still a long press, and
 *  small enough that a scenario holding one is not a scenario waiting. */
const LONG_PRESS_MARGIN_MS = 300;

/** How far a flick travels, and in how many steps. Far enough to be a scroll
 *  rather than a jitter (the client drops a press past 10px), spread over the
 *  press deadline so the finger is still down while it passes. */
const FLICK_PX = 150;
const FLICK_STEPS = 10;

/** Where a finger is, in CSS pixels of the viewport. */
interface Point {
  readonly x: number;
  readonly y: number;
}

/** Per-step budget for HYDRATION polls: the first paint after `goto`, which
 *  waits on the bundle, the WebSocket handshake and the first full snapshot.
 *  A separate axis from interaction on purpose — the first frame can take
 *  seconds on a cold, loaded CI runner while every interaction after it lands
 *  in milliseconds, and sharing one constant would make the whole suite wait
 *  for the slowest thing in it. */
export const HYDRATION_TIMEOUT = 30_000;

/**
 * Per-step budget for a change only the store's BACKSTOP can deliver.
 *
 * A third axis, and it exists because of one asymmetry between platforms.
 * Nearly every change to the served directory reaches a page promptly: the
 * watcher sees it and opens the probe latch. A change to the WATCHED ROOT
 * ITSELF — it was removed, it stopped being readable — is the one the watcher
 * cannot report on Linux and macOS alike (macOS delivers nothing for it, so
 * the first probe that notices is the unconditional sweep). The product is the
 * same on both and the guarantee is "by the next probe"; only the wait differs.
 *
 * So this is `@olai/store`'s `DEFAULT_BACKSTOP` (60s) plus room for the probe,
 * the publish and the frame. Kept apart from the other two rather than folded
 * into them, because sharing a constant would make the whole suite wait on the
 * slowest thing in it — which is exactly the argument above.
 */
export const BACKSTOP_TIMEOUT = 90_000;

/**
 * Per-step budget for the one change only the CLIENT'S STEER DEADLINE can
 * deliver: a message put to an agent that took it and never answered.
 *
 * A fourth axis, on the same argument as the third. There is exactly one way to
 * see that face and it is to wait out `olai-plugin-chat`'s own deadline
 * (the Claude leg's `STEER_TIMEOUT`, `@kolu/acp-claude`'s `src/leg.ts`, thirty
 * seconds — the number is a claim about that agent's steering extension, not
 * about this suite, so it is not shortened to suit a test), and folding that wait into `HYDRATION_TIMEOUT` would make every
 * first paint in the suite wait on the slowest thing in it.
 *
 * Kept as a literal beside the interaction budgets rather than imported from
 * the client: this package deliberately imports NAMES from `@olai/*` and no
 * BEHAVIOUR, and a duration is neither — it is a number this suite must wait
 * PAST. The comment above is the contract; the scenario fails loudly and
 * specifically if it ever stops holding.
 */
export const STEER_DEADLINE_TIMEOUT = 45_000;

/**
 * Per-step budget for the one change only the SERVER's quiet window can
 * deliver: writes stopping, and what was waiting recording itself.
 *
 * A fifth axis, on the same argument as the third and the fourth. There is
 * exactly one way to see a flurry recorded and it is to stop writing and wait
 * out the window the server keeps (`@olai/format`'s `QUIET_MS`, fifteen
 * seconds — the number is a claim about the product, not about this suite, so
 * it is not shortened to suit a test), and folding that wait into
 * `HYDRATION_TIMEOUT` would make every first paint in the suite wait on it.
 *
 * Kept as a literal beside the other budgets rather than imported from the
 * client, exactly as `STEER_DEADLINE_TIMEOUT` is: this package imports NAMES
 * from `@olai/*` and no BEHAVIOUR, and a duration is neither — it is a number
 * this suite must wait PAST. The comment above is the contract; the scenario
 * fails loudly and specifically if it stops holding.
 */
export const QUIET_WINDOW_TIMEOUT = 40_000;

/**
 * ... and how long a scenario waits to prove the window did NOT fire.
 *
 * A negative claim about a timer can only be made by outliving it, so this is
 * the window itself plus room for the commit it would have made. Spelled rather
 * than derived from the budget above: that one is a DEADLINE a poll may return
 * early from, this one is a WAIT that is paid in full every time, and the two
 * will not always want to move together.
 */
export const PAST_QUIET_WINDOW = 22_000;

/** How long a freshly spawned server gets to print its listening line. Not a
 *  poll budget — it bounds a child process — but it is derived from the same
 *  scale so `hooks.ts` and this file cannot drift. */
export const SERVER_START_TIMEOUT = HYDRATION_TIMEOUT;

/** What a probe for `OlaiWorld.socketCarried` may be made of: printable ASCII,
 *  no `"` and no `\`. Those are the characters no text encoding this wire could
 *  use would rewrite, which is what makes "it is not in the raw frames" mean
 *  "it was not sent" rather than "it was spelled differently in there". */
const PLAIN_PROBE = /^[\x20-\x21\x23-\x5B\x5D-\x7E]*$/;

/** Cucumber's outer kill-timeout. DERIVED, so the relationship
 *  `POLL_TIMEOUT < HYDRATION_TIMEOUT < setDefaultTimeout` holds structurally:
 *  raising either inner budget can never leave the outer envelope too tight to
 *  let the inner timeout report its own, far more specific, error. */
const STEP_GUARD = 10_000;
setDefaultTimeout(Math.max(POLL_TIMEOUT, HYDRATION_TIMEOUT) + STEP_GUARD);

/**
 * The same envelope for the one step that waits on {@link BACKSTOP_TIMEOUT},
 * passed to that step's own definition rather than raised globally.
 *
 * The rule above is why this exists in this shape. A `setDefaultTimeout` wide
 * enough for a backstop would give EVERY step a kill budget of a minute and a
 * half, so a step that genuinely hung would take that long to say so instead
 * of failing on its own far more specific timeout. And the outer envelope has
 * to be the wider of the two: raising the inner one without this is a step
 * whose own budget can never be reached, which is exactly how CI found it —
 * a 90s wait killed at 40s by an envelope nobody had told.
 */
export const BACKSTOP_STEP_TIMEOUT = BACKSTOP_TIMEOUT + STEP_GUARD;

/** ... and the same again for the step that waits out a steer's deadline, for
 *  the same two reasons: the envelope must be wider than the wait it contains,
 *  and no other step should inherit a budget this wide. */
export const STEER_DEADLINE_STEP_TIMEOUT = STEER_DEADLINE_TIMEOUT + STEP_GUARD;

/** ... and once more for the step that waits out Auto-commit's quiet window. */
export const QUIET_WINDOW_STEP_TIMEOUT = QUIET_WINDOW_TIMEOUT + STEP_GUARD;

/** The `Before` hook may have to boot a server before it can open a page. */
export const SCENARIO_SETUP_TIMEOUT = SERVER_START_TIMEOUT + STEP_GUARD;

/** After a sharing scenario: drain in-flight writes (one resync) then
 *  restore then resync. Each POST is bounded by {@link SERVER_START_TIMEOUT};
 *  this envelope is both, plus the guard. */
export const AFTER_SHARE_TIMEOUT = SERVER_START_TIMEOUT * 2 + STEP_GUARD;

// ── the UI contract ────────────────────────────────────────────────────

/** The mount point — `index.html`'s, not the client's, so it is the one
 *  selector here the client does not own and the one spelled out locally. */
export const ROOT = "#root";

/** The sidebar row id for one of the registry's kinds, BY THE KIND'S NAME —
 *  the client's own table read rather than a fourth, fifth and sixth constant
 *  beside {@link DOCUMENT_LINK} and {@link HYPERTEXT_LINK}.
 *
 *  A kind the registry does not claim THROWS, and that is the point of the
 *  lookup being here: a scenario that says "the pictures listed are" would
 *  otherwise grip a selector nobody writes and fail thirty seconds later as a
 *  timeout, which reads as the app being broken rather than as the step being
 *  misspelled. */
export const rowsOfKind = (kind: string): string => {
  const testid = (ROW_TESTID as Record<string, TestId | undefined>)[kind];
  if (testid === undefined) {
    throw new Error(
      `no served file is a "${kind}" — the kinds are ${Object.keys(ROW_TESTID).join(", ")}`,
    );
  }
  return selector(testid);
};

/** Which of the three git situations a scenario's server was started into
 *  (`@git:…`) — spelled here, where the world's field is, because `hooks.ts`
 *  already reads this module and a second copy of the three words is a second
 *  place for the tag pattern and the field to disagree. */
export type GitMode = "repo" | "none" | "broken";
/** The app header: wordmark + chrome (search, connection, git, agent,
 *  preferences, who is looking). Always on screen. */
export const APP_HEADER = selector(TESTID.appHeader);
/** The `olai` wordmark in that bar. A TAG rather than a test id: it is the
 *  app's name and the bar's one heading, and markup that exists only to be read
 *  back by a test is markup every reader ships. What it is here FOR is the
 *  geometry — a row of pills too wide for the bar lands on top of it. */
export const WORDMARK = `${APP_HEADER} h1`;
/** The list column: the Files list beside a page, or the list as the page. */
export const SIDEBAR = selector(TESTID.sidebar);
export const COLUMN = selector(TESTID.column);
/** The list's scrolling body, and its foot: what is pinned under that list
 *  however far it runs (Trash). */
export const SIDEBAR_BODY = selector(TESTID.sidebarBody);
export const SIDEBAR_FOOT = selector(TESTID.sidebarFoot);
/** The file tree: every file the reader keeps, outlines and the rest
 *  together, under the folders they live in. */
export const FILE_LIST = selector(TESTID.fileList);
export const OUTLINE_LINK = selector(TESTID.outlineLink);
/** One folder in that tree. `data-path` / `data-collapsed` say which and how. */
export const FILE_DIR = selector(TESTID.fileDir);
export const FILE_DIR_TOGGLE = selector(TESTID.fileDirToggle);
/** The glyph in front of a row's name, saying what KIND it is. `data-glyph`
 *  is one of the registry's kinds or `folder` — the fact, not the ink. */
export const FILE_GLYPH = selector(TESTID.fileGlyph);
/** One document entry in the file tree (no second list — same folders). */
export const DOCUMENT_LINK = selector(TESTID.documentLink);
/** One `.html` entry in that same tree — its own id, so a step about documents
 *  goes on meaning documents. The three kinds the viewers added have one each
 *  for the same reason, and a step reaches them through the registry rather
 *  than through three more constants ({@link ROW_TESTID}). */
export const HYPERTEXT_LINK = selector(TESTID.hypertextLink);
/** A picture's page: the `<img>`, which is the element that will not run an
 *  SVG. */
export const IMAGE_VIEW = selector(TESTID.imageView);
/** A `.pdf` file's page: the embed the browser's own viewer draws in. What is
 *  INSIDE it is the browser's and carries no id of ours, which is the same
 *  boundary the `.html` frame draws. */
export const PDF_EMBED = selector(TESTID.pdfEmbed);
export const BODY_REFUSED = selector(TESTID.bodyRefused);
/** One document, as a page: `/<file>`. */
export const DOCUMENT_PAGE = selector(TESTID.documentPage);
/** The rendered markdown of a document — on its own page, or inline under the
 *  node that links to it. */
export const DOCUMENT_BODY = selector(TESTID.documentBody);
/** The way into a document's editor, on its page header. */
export const DOCUMENT_EDIT = selector(TESTID.documentEdit);
/** Every heading of a rendered block. Rendered markdown carries no testid —
 *  its tags come out of a file on disk — so the tags themselves are the
 *  selector, spelled once here like every other one rather than in the steps
 *  that reach for them. */
export const HEADINGS = "h1, h2, h3, h4, h5, h6";
/** A node held up by an `after` edge: the mark column's waiting glyph on a row
 *  or a day entry, the named blockers on the node's own page. Absent entirely
 *  on a node with nothing in its way — WHETHER it is blocked, and by what, is
 *  `data-blocked` on the node itself. */
export const BLOCKED = selector(TESTID.blocked);
/** This app's own hover tip. Its text is also the control's `aria-label`, so a
 *  scenario asserting the label is asserting the sentence that matters. */
export const TIP = selector(TESTID.tip);
/** A node's free cross-references (`see`). */
export const SEE_REFS = selector(TESTID.seeRefs);

/** The same question one kind of thing over: the `<details>` under a
 *  DOCUMENT's body, absent on a document nothing points at. `data-count` is
 *  how many things do — a record that links to it, or another
 *  document whose body links it. */
export const DOCUMENT_REFERRERS = selector(TESTID.documentReferrers);
/**
 * One row inside it, found by the label a READER sees on it — the referrers
 * whose `see` lands here, or the ones whose title or note writes this node's
 * `@id`. Each holds `NODE_REF` links exactly as the forward rows do.
 *
 * Through the shared section's own pairing — the `makeReferrerWays` table the
 * caller and this suite both draw from (`@olai/markdown-ui`), so neither side
 * spells a way's label next to its testid itself, and `EdgeRefs.tsx`'s
 * header says what a second spelling of it costs. THROWS on a label no row
 * carries — one rule, said once: a helper handing back `undefined` for the
 * caller to re-check is the same refusal written twice, and the second writer
 * is the one who forgets.
 */
/**
 * Every link one row of node references draws, in DOM order and counting
 * repeats — asserted as a WHOLE LIST rather than as a membership, because a row
 * drawing one target twice reads as a row drawing two and a step that looked
 * only for the target would pass over it.
 *
 * Here rather than in a step file because two suites ask it of two different
 * rows — the edge rows a node declares (`edge_steps.ts`) and the referenced-by
 * rows read backwards (`backlinks_steps.ts`) — and both had spelled the same
 * join, the same `oneLine` and the same waiting sentence for themselves. What
 * a row READS is one decision about one component (`NodeRefs.tsx`), so a change
 * to how it renders a link is one assertion to fix rather than two.
 */
export const rowReads = async (
  world: OlaiWorld,
  row: Locator,
  titles: string,
  what: string,
): Promise<void> => {
  await world.waitUntil(
    async () =>
      (await row.count()) > 0 &&
      (await row.locator(NODE_REF).allInnerTexts()).map(oneLine).join(", ") === titles,
    `${what} to read ${JSON.stringify(titles)}`,
  );
};

/**
 * Whether a `<details>` is open — the BROWSER'S own answer, not a class this
 * app writes, which is the whole point of the two places that use one
 * (`document/Toc.tsx`, `backlinks/Backlinks.tsx`).
 *
 * One spelling of the cast, because it was four across two suites: what a
 * section reports about itself is one contract, and a DOM interface named at
 * four call sites is four edits with no compiler help.
 */
export const detailsOpen = async (locator: Locator): Promise<boolean> =>
  await locator.first().evaluate((el) => (el as HTMLDetailsElement).open);

/** Open a `<details>` the way a reader does — a press on its summary — unless
 *  it is open already. For a block that starts shut (a document's Contents),
 *  so a step that reaches inside it says the press a person would make. */
export const openDetails = async (locator: Locator): Promise<void> => {
  const details = locator.first();
  await details.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  if (!(await detailsOpen(details))) await details.locator(":scope > summary").click();
};

/** One row of the node page's section, found by the label a READER sees —
 *  the labels are the shared section's own (`@olai/markdown-ui`), paired with
 *  the outline's testids by the same `makeReferrerWays` the section's caller
 *  uses, so a suite mapping a word to a testid HERE is the pairing spelled
 *  one more time than the component draws it. */
const REFERRING_ROWS = makeReferrerWays({
  see: KIND_OUTLINES.backlinkSeeRefs,
  mention: KIND_OUTLINES.backlinkMentionRefs,
  link: KIND_OUTLINES.backlinkLinkRefs,
  property: KIND_OUTLINES.backlinkPropertyRefs,
})
export const backlinkRow = (label: string): string => {
  const drawn = REFERRING_ROWS.find((one) => one.label === label);
  if (drawn === undefined) {
    throw new Error(`the referenced-by section draws no \`${label}\` row`);
  }
  return selector(drawn.refs);
};

/** What the node says right now, inside that panel — one chip per target. */
export const EDGE_HELD = selector(TESTID.edgeHeld);

/** One link from a node to another node, in either of those rows. The target
 *  id rides `data-ref`, which is what a scenario picks one by. */
export const NODE_REF = selector(TESTID.nodeRef);
/** The main pane. Present only when the loaded set is valid. */
export const OUTLINE_TREE = selector(TESTID.outlineTree);
export const NODE = selector(TESTID.node);
export const NODE_TITLE = selector(TESTID.nodeTitle);
/** What the outline's landing answered when the row the address named is drawn
 *  nowhere on the page — the alarm line over the tree. */
export const LANDING_SAID = selector(TESTID.landingSaid);
export const TAG = selector(TESTID.tag);
/** A stretch of a title — or of the note line under one — the query LANDED on
 *  (`client/filter/lit.ts`). Drawn only where a filter put one, so its presence
 *  is half the assertion and its text is the other half. */
export const HIT = selector(TESTID.hit);
/** The one clamped line of a note a filter found the row BY, under the title of
 *  a row whose only hit is behind its ¶. */
export const DESC_HIT = selector(TESTID.descHit);
export const DATE = selector(TESTID.date);
/** The bar that narrows the page — the box, what it found, and what it
 *  refused. On the two routes that may carry a filter and nowhere else. */
export const FILTER_BAR = selector(TESTID.filterBar);
export const FILTER_INPUT = selector(TESTID.filterInput);
export const FILTER_COUNT = selector(TESTID.filterCount);
export const FILTER_CLEAR = selector(TESTID.filterClear);
/** A known operator with an unknown value, in the grammar's own words. The
 *  scenario asserts on the WORDS: a query that quietly found nothing is what
 *  this line exists to make impossible. */
export const FILTER_REFUSAL = selector(TESTID.filterRefusal);
export const PANE = selector(TESTID.pane);
export const PANE_RAIL = selector(TESTID.paneRail);
export const PANE_HEADER = selector(TESTID.paneHeader);
export const PANE_CLOSE = selector(TESTID.paneClose);
export const PANE_RESIZE = selector(TESTID.paneResize);
export const PANE_TABS = selector(TESTID.paneTabs);
export const PANE_TAB = selector(TESTID.paneTab);
/** The refusal on the door that asks the SERVER for it — the ⌘K palette.
 *  One name, because it is one sentence about one grammar; where a door
 *  draws it is that door’s own business. */
export const SEARCH_REFUSAL = selector(TESTID.searchRefusal);
/** …and the count line on the same door: "8 of 20 matches", or no element at
 *  all when the door drew everything it found. */
export const SEARCH_COUNT = selector(TESTID.searchCount);
/** The `↻` pill beside a date, saying how the node COMES BACK in the format's
 *  own words — and, where the row is editable, the way into the picker below.
 *  `data-picks` carries which of the two it is, exactly as the date pill's
 *  does: a day page and the agenda draw a query, read-only. */
export const REPEAT = selector(TESTID.repeat);
/** The repeat picker, beside the date picker in every respect: in place under
 *  the row, opened from the pill above or from the `•••` menu's `Set repeat…`.
 *  Its control is a `<select>` over the format's CLOSED grammar, so what it
 *  holds is the text the record will hold, and its button's LABEL is the verb
 *  — `Stop repeating` being the menu's own words for the same edit once the
 *  empty option is chosen. */
export const REPEAT_PICKER = selector(TESTID.repeatPicker);
export const REPEAT_PICKER_RULE = selector(TESTID.repeatPickerRule);
export const REPEAT_PICKER_SET = selector(TESTID.repeatPickerSet);
export const REPEAT_PICKER_SAID = selector(TESTID.repeatPickerSaid);
export const REPEAT_PICKER_CANCEL = selector(TESTID.repeatPickerCancel);
/** The properties run under a node's title or a document page's path, and one
 *  `key value` chip of it. A chip carries `data-key`, and `data-system` on
 *  the read-only ones — the node's own facts, which have verbs of their own.
 *  A document's run is custom keys only. The value carries `data-door` where it
 *  turned out to NAME something, and nothing where it stayed text. */
export const PROPS = selector(TESTID.props);
export const PROP = selector(TESTID.prop);
export const PROP_VALUE = selector(TESTID.propValue);
/** The box a value is typed in, in place of the chip's value — and, only while
 *  a NEW property is being named, the box its key is typed in. There is no
 *  panel and no Save button: Enter commits, Escape cancels, leaving commits
 *  what changed. */
export const PROP_EDIT = selector(TESTID.propEdit);
export const PROP_EDIT_KEY = selector(TESTID.propEditKey);
/** The rollup badge beside a title: how many of the tasks under this node are
 *  done. An annotation — the node's OWN mark is the checkbox. */
export const PROGRESS = selector(TESTID.progress);
export const TOOK = selector(TESTID.took);
export const DESC = selector(TESTID.desc);
/** The pilcrow beside a title: the door to the row's open state. Drawn only on
 *  a node that HAS one — a note, or a property somebody added — so its absence
 *  is the assertion that a row has nothing under it. */
export const NOTE_MARK = selector(TESTID.noteMark);
/** On a collapsed row: how much finished work the fold is holding back. */
export const FOLDED_DONE = selector(TESTID.foldedDone);
export const TOGGLE = selector(TESTID.toggle);
/** The `•••` trigger left of the collapse triangle. */
export const NODE_MENU = selector(TESTID.nodeMenu);
export const NODE_MENU_PANEL = selector(TESTID.nodeMenuPanel);
export const NODE_MENU_ITEM = selector(TESTID.nodeMenuItem);
/** A row's own line — its gutter controls and title, and nothing from the
 *  rows nested under it. What makes "this node has no checkbox" askable
 *  without reaching into markup shape. */
export const NODE_GUTTER = selector(TESTID.nodeGutter);
/** The bullet on every row: the link to that node's own page. */
export const ZOOM = selector(TESTID.zoom);
/** The caret in a row: an input where the title span was, present only while
 *  that row is being typed in. A page with none of these has no editor open,
 *  which is how "nothing is being edited" is asked. */
export const TITLE_EDITOR = selector(TESTID.titleEditor);
/** The note as text, under the row, while it is being written. */
export const DESC_EDITOR = selector(TESTID.descEditor);
/** Either of them: the editor the caret is in, whichever field it is. A page
 *  matching neither has no caret in a row, which is the state ⌘Z is answered
 *  from — and is what `support/caret.ts`'s reads are written around. */
export const CARET_EDITOR = `${TITLE_EDITOR}, ${DESC_EDITOR}`;
/** A row that does not exist yet — an editor standing where `Enter` will put
 *  one. Finding one is finding a DRAFT, never a write. */
export const NEW_ROW = selector(TESTID.newRow);
/** The shortlist under a caret — the `!` day picker, the `#`/`@` tag list, the
 *  `((` node search. `data-kind` says which of the three, so a scenario names
 *  the widget rather than inferring it from the rows. */
export const COMPLETIONS = selector(TESTID.completions);
export const COMPLETION_ITEM = selector(TESTID.completionItem);
/** What the last commit was refused with, under the row it was typed in. */
export const EDIT_REFUSAL = selector(TESTID.editRefusal);
/** What ⌘Z / ⌘⇧Z had to say — over the page rather than under a row, because
 *  an undo is pressed with no draft open. `data-tone` is which mood it is. */
export const UNDO_SAID = selector(TESTID.undoSaid);
/** The bullet, as something to pick a row up by. Present on every editable
 *  row; a press that never travels is still the bullet's own link. */
export const DRAG_HANDLE = selector(TESTID.dragHandle);
/** The line drawn where a dragged row would land — present only while one is
 *  being dragged. `data-parent`, `data-after` and `data-depth` are what it
 *  PROMISES, which is a prediction right up until the pointer is released. */
export const DROP_LINE = selector(TESTID.dropLine);
/** What the last bulk gesture — a key over the pick, or a drop — had to say.
 *  `data-tone` is which of the two moods it is in. */
export const SELECTION_SAID = selector(TESTID.selectionSaid);
/** The heading of a zoomed page. Carries the CANONICAL node's id, which is
 *  what lets a scenario say "zooming a mirror lands on the node itself". */
export const ZOOM_TITLE = selector(TESTID.zoomTitle);
/** Said on a zoomed page with no rows — a leaf, or Prefs hiding finished work. */
export const EMPTY_UNDER = selector(TESTID.emptyUnder);
export const BREADCRUMBS = selector(TESTID.breadcrumbs);
export const CRUMB = selector(TESTID.crumb);
/** The month in the sidebar, and one day of it. A day says what it is in
 *  `data-` facts — `data-dated`, `data-today`, `data-open` — never in the
 *  colour it is painted. */
export const CALENDAR = selector(PLUGIN_TESTID.calendar);
export const CALENDAR_DAY = selector(PLUGIN_TESTID.calendarDay);
export const CALENDAR_PREV = selector(PLUGIN_TESTID.calendarPrev);
export const CALENDAR_NEXT = selector(PLUGIN_TESTID.calendarNext);
/** The `Today` row the month folds under: the link to today's page, and the
 *  chevron that unfolds the month (`aria-expanded` says whether it is). */
export const CALENDAR_ROW = selector(PLUGIN_TESTID.calendarRow);
export const CALENDAR_TODAY = selector(PLUGIN_TESTID.calendarToday);
export const CALENDAR_TOGGLE = selector(PLUGIN_TESTID.calendarToggle);
/** One day, as a page: `/d/<date>` and `/today`. */
export const DAY_PAGE = selector(PLUGIN_TESTID.dayPage);
/** The day page's + day note — shown on any day without a note. */
export const DAY_MINT = selector(PLUGIN_TESTID.dayMint);
/** Why minting one did not happen, beside the button. */
export const DAY_MINT_SAID = selector(PLUGIN_TESTID.dayMintSaid);
export const DAY_GROUP = selector(PLUGIN_TESTID.dayGroup);
export const DAY_EMPTY = selector(PLUGIN_TESTID.dayEmpty);
/** THE WAY TO THE AGENDA from the list: the **Now** room word, which carries
 *  what is owed (the journal's `agenda/entry.tsx` fills the seat it offers). */
export const NOW_LINK = `${selector(PLUGIN_TESTID.room)}${attr("data-room", "now")}`;
/** The padi chrome readout — desktop, between connection and the Commit pill. */
export const PADI_PILL = selector(PLUGIN_TESTID.padi);
/** The spaces chrome readout — desktop, beside padi, same cluster. */
export const SPACES_PILL = selector(PLUGIN_TESTID.spaces);
/** The Padi readout's drawer: what recently wanted attention, and under it
 *  the foot — the wrench onto the watch's config. */
export const PADI_FEED = selector(PLUGIN_TESTID.padiFeed);
export const PADI_FEED_FOOT = selector(PLUGIN_TESTID.padiFeedFoot);
export const PADI_FEED_WRENCH = selector(PLUGIN_TESTID.padiFeedWrench);
/** The way to it, at the foot of the directory column. */
export const TRASH_LINK = selector(TESTID.trashLink);
/** Shown when the address names no file the directory holds. The sidebar stays.
 *  Distinct from {@link NOT_FOUND}, which is a `/#id` that names no node. */
export const NOTHING = selector(TESTID.nothing);

/** What a regular expression reads as syntax, to be taken literally. */
const REGEXP_SPECIAL = /[.*+?^${}()|[\]\\]/g;

/**
 * THE EMPTY PAGE ON SCREEN — the one shared component every page with nothing
 * on it draws (`@olai/web/client/Empty.tsx`), and the one helper every step
 * about it reads through.
 *
 * Its heading is the element carrying {@link NOTHING}; the quieter line under
 * it is that heading's sibling in one block; the page's one button sits beside
 * that block. `line` picks the heading by its exact words — the SAME testid a
 * sidebar or a second pane may also be drawing, so words and visibility both
 * decide — and without it the first visible heading is the one meant.
 */
export const emptyPage = (page: Page, line?: string) => {
  const shown = page.locator(NOTHING).locator("visible=true");
  const exactly = (words: string): RegExp =>
    new RegExp("^\\s*" + words.replace(REGEXP_SPECIAL, "\\$&") + "\\s*$");
  const said = (line === undefined ? shown : shown.filter({ hasText: exactly(line) })).first();
  return {
    /** The heading. */
    said,
    /** The heading and the line under it, in order. */
    lines: said.locator("xpath=../p"),
    /** The line under the heading. */
    detail: said.locator("xpath=following-sibling::p"),
    /** The block holding the words and the button beside them. */
    block: said.locator("xpath=../.."),
  };
};

/** Shown in the main pane when `/#<id>` names no node. The sidebar stays. */
export const NOT_FOUND = selector(TESTID.notFound);
/** Shown INSTEAD of the sidebar and the tree when the store never published a
 *  set at all. A broken FILE does not reach it — that degrades in place
 *  ({@link OUTLINE_FAILURE}) — so nothing here provokes it and it is kept for
 *  the readiness selector below, which must not wait forever on a shell that
 *  was replaced. */
export const ERROR_VIEW = selector(TESTID.errorView);
export const ERROR_ROW = selector(TESTID.error);
/** Shown IN ONE outline's place: that file is broken, the rest are live. */
export const OUTLINE_FAILURE = selector(TESTID.outlineFailure);
/** The connection dot, on screen in every shape of the app. The state it is
 *  reporting is its `data-connection`, never its colour. */
export const CONNECTION = selector(TESTID.connection);
/** THE BAR'S ONE HEALTH DOT (desktop). `data-health` is `healthy` / `notice` /
 *  `alarm`, `data-connection` the connection's own state, and its
 *  `aria-label` names what is wrong in each readout's words. */
export const HEALTH = selector(TESTID.health);
/** ...and the popover it opens. The connection, the Commit readout and every
 *  plugin's readout are ROWS of it now, drawn only while it is open — which is
 *  why steps that read or press them go through `openStatus` / `readStatus`. */
export const HEALTH_PANEL = selector(TESTID.healthPanel);
/**
 * The row of pills in the header that are about the APP, and the two halves of
 * the tombstone over the retired `● git` readout.
 *
 * There is no `git` test id any more: the readout was a second chip answering
 * the question the Commit pill already answers, which is the bug
 * `one-git-indicator` closed. Holding that shut is a count of Commit pills
 * in the row, not the row's whole membership — plugin Headers grow here
 * without a bar edit. The attribute the readout carried is checked as well,
 * for a chip that arrives carrying no test id at all. {@link APP_CHROME_CONTROLS}
 * is the default desktop inventory.
 */
export const APP_CHROME = selector(TESTID.appChrome);

/** The default desktop inventory of that row, in order: the calm bar. The
 *  connection, the Commit readout, every plugin's readout and the uptime line
 *  are ROWS of the health popover now, not chips in the bar, and the
 *  Preferences and Plugins doors are that popover's foot. The Commit readout
 *  is still the only control anywhere in the chrome that reports on the
 *  repository, which is what the git-indicator step guards — it now counts
 *  rows of the popover. */
export const APP_CHROME_CONTROLS: ReadonlyArray<string> = [
  // The search door: `Search` and the chord on a desktop, a magnifier on a phone.
  PLUGIN_TESTID.headerSearchOpen,
  // ONE dot for everything the bar used to stand a pill for.
  TESTID.health,
  // Who is looking, last — a plugin's face in the app.viewer seat.
  PLUGIN_TESTID.identity,
];

/** The attribute that readout carried. Kept as a selector so the fence catches
 *  a second git chip that carries no test id of its own. */
export const RETIRED_GIT_READOUT = "[data-git]";
/** THE FREEZE: over everything, and everything under it inert — the wire
 *  cannot carry a question, so the app takes no gesture at all
 *  (`client/connection/Offline.tsx`). `data-connection` on it is the state that
 *  froze it, in the pill's own spelling. */
export const OFFLINE = selector(TESTID.offline);
/** THE PLUGIN CARD: up while the page changes which plugins it runs, with
 *  every key and press stopped (`client/connection/PluginChange.tsx`). A
 *  popover, so it is in the document always and visible only while up. */
export const PLUGIN_CHANGE = selector(TESTID.pluginChange);
/** The button in that surface, and in the fault card — one control, one name. */
export const RELOAD = selector(TESTID.reload);
/** In the whole app's place: the CLIENT threw while drawing, and the boundary
 *  around the shell caught it. Its `fault-detail` is what threw, verbatim. */
export const FAULT = selector(TESTID.fault);
export const FAULT_DETAIL = selector(TESTID.faultDetail);

/**
 * The preferences: the header's one trigger, the panel behind it, and what is
 * on it.
 *
 * The theme chips are a ROW of that panel rather than a popover of their own —
 * so every theming scenario comes through this trigger, which is the whole of
 * what `preferences-panel` changed about them. The browser tests still import
 * DEFAULT_THEME / storage key from `theme/palettes.ts` rather than reading
 * attributes; a chip's `data-value` is the theme it offers and `aria-pressed`
 * says whether it is the one in force — never the colour it is painted, which
 * is the subject here and so the last thing to assert on.
 */
export const PREFS_TRIGGER = selector(TESTID.prefsTrigger);
export const PREFS_PANEL = selector(TESTID.prefsPanel);
export const PLUGINS_TRIGGER = selector(TESTID.pluginsTrigger);
export const PLUGINS_PANEL = selector(TESTID.pluginsPanel);
/** WHERE THIS SERVE WAS STARTED, said once at the foot of the plugins panel —
 *  and how long a press there lasts. Its own name because it is the panel's
 *  line and not a row's: it used to be repeated under every row, which is the
 *  arrangement the loader surface ended. */
export const PLUGINS_STARTED = selector(TESTID.pluginsStarted);
export const PLUGIN_SWITCH = selector(TESTID.pluginSwitch);
export const PLUGIN_GROUP = selector(TESTID.pluginGroup);
export const PLUGIN_CONFIRM = selector(TESTID.pluginConfirm);
export const PLUGIN_CONFIRM_OFF = selector(TESTID.pluginConfirmOff);
export const PLUGIN_CONFIRM_KEEP = selector(TESTID.pluginConfirmKeep);
/** ...and what the serve would not take, when a press is refused. */
export const PLUGINS_REFUSED = selector(TESTID.pluginsRefused);
/** A row's config, as data under it. `data-config` is the key. */
export const PLUGIN_CONFIG = `:is(${selector(TESTID.pluginConfig)}, ${selector(TESTID.pluginKnob)})`;
/** THE TWO IDS THE INLINE CONTROLS REPLACED. Nothing draws them and no row's
 *  table holds them — `plugin-inspector`'s `rows.test.ts` holds that as an
 *  equality — so they cannot be built from one. They are here because a step
 *  still asserts their ABSENCE, which is the one claim a retired name is still
 *  worth making, and the harness is where a name two rows' steps spend lives. */
export const PLUGIN_SUMMARY_GONE = `[data-testid="plugin-summary"]`;
export const PLUGIN_DEFAULTS_GONE = `[data-testid="plugin-defaults"]`;
/** THE SOURCE OF A PLUGIN THE VAULT DEFINES, drawn under the rows — the two
 *  halves as somebody wrote them, which is the thing a person is being asked to
 *  read. `data-plugin` is the word and `data-version` is the hash it is
 *  showing. */
export const PLUGINS_SOURCE = selector(TESTID.pluginsSource);
/** ...and the two verbs beside it, and what stands where they do when the
 *  definition moved while somebody was reading it. */
export const PLUGINS_APPROVE = selector(TESTID.pluginsApprove);
export const PLUGINS_APPROVE_ALWAYS = selector(TESTID.pluginsApproveAlways);
export const PLUGINS_MOVED = selector(TESTID.pluginsMoved);
export const PREFS_ROW = selector(TESTID.prefsRow);
export const PREFS_HINT = selector(TESTID.prefsHint);
export const PREFS_CHOICE = selector(TESTID.prefsChoice);
/** A yes-or-no row's switch: `role="switch"`, its state `aria-checked`. Every
 *  binary preference (Show finished, Alerts, Sound) is one of these. */
export const PREFS_SWITCH = selector(TESTID.prefsSwitch);
/** The choice in force, named quietly beside a row's label where the control
 *  does not spell it out (the theme swatches). */
export const PREFS_VALUE = selector(TESTID.prefsValue);
export const PREFS_SCOPE = selector(TESTID.prefsScope);
export const PREFS_SET_BY = selector(TESTID.prefsSetBy);
export const COMMIT_RESUME = selector(PLUGIN_TESTID.commitResume);
export const THEME_CHIP = selector(TESTID.themeChip);
export const FONT_SELECT = selector(TESTID.fontSelect);

/** The Commit pill in the chrome, and the panel it opens. The pill is ALWAYS
 *  drawn, and it is the header's ONE answer about git — `data-state` is which
 *  of its eight faces it is wearing (the fault among them, since the readout
 *  retired into it), and that is what a scenario asserts on. What git SAID is
 *  its `aria-label` and its tip, never a colour. */
export const COMMIT_PILL = selector(PLUGIN_TESTID.commitPill);
/** How long the server process has been up. Desktop furniture, beside the
 *  committed pill; absent on a phone, which is the health-silent rule. */
export const UPTIME = selector(TESTID.uptime);
export const GIT_NEWS = selector(PLUGIN_TESTID.gitNews);
export const COMMIT_PANEL = selector(PLUGIN_TESTID.commitPanel);

/** The conversation's root, wherever it is drawn — under a row's fold, at the
 *  foot of a node page, or on the chat's own page. Absent entirely when no ACP
 *  agent is configured, which is a state the suite never runs in: every server
 *  it spawns is pointed at the scripted agent (`support/hooks.ts`). */
export const CHAT_PANEL = selector(PLUGIN_TESTID.chatPanel);
/** The lane in front, or the alternate layout fixture's one `main` — the
 *  scope every row step looks in ({@link OlaiWorld.frontLane}). */
export const FRONT_LANE = `${selector(PLUGIN_TESTID.lane)}[data-lane-front="true"], main[aria-label="Alternate layout fixture"]`;

export const PALETTE = selector(TESTID.palette);
export const PALETTE_ITEM = selector(TESTID.paletteItem);
export const PALETTE_LIST = selector(TESTID.paletteList);
export const PALETTE_ASK_ERROR = selector(TESTID.paletteAskError);
export const PALETTE_INPUT = selector(TESTID.paletteInput);
export const PALETTE_CAPTURE = selector(TESTID.paletteCapture);
export const PALETTE_CONFIRM = selector(TESTID.paletteConfirm);
export const PALETTE_SAID = selector(TESTID.paletteSaid);
/** The palette's MODAL — the element the top layer holds, for the steps that
 *  ask what is inert under it and where a press outside lands. The panel
 *  inside it wears {@link PALETTE}. */
export const PALETTE_MODAL = `dialog:has(${PALETTE})`;
export const SHORTCUTS = selector(TESTID.shortcuts);
/** The header's search door (a button that opens the palette) — here rather
 *  than spelled at a step file, which is where the rest of the suite's
 *  selectors live. */
export const HEADER_SEARCH_OPEN = selector(PLUGIN_TESTID.headerSearchOpen);

export const CHAT_ENTRY_STREAMING =
  `${selector(PLUGIN_TESTID.chatEntry)}[data-kind="agent"][data-streaming="true"]`;


export const OUTLINES_STORY = selector(PLUGIN_TESTID.outlinesStory);
export const OUTLINES_NUDGE = selector(PLUGIN_TESTID.outlinesNudge);
/** The line a turn's trouble is drawn on, and the agent's question with the
 *  box it is answered in — read by other rows' steps as well as chat's
 *  (alerts, agent-distro), which is why they are still here. */
export const CHAT_TROUBLE = selector(PLUGIN_TESTID.chatTrouble);
export const CHAT_ASK = selector(PLUGIN_TESTID.chatAsk);
export const CHAT_INPUT = selector(PLUGIN_TESTID.chatInput);
/** The shortlist over the message box. Both lists the composer completes draw
 *  the same box — the agent's commands under a `/`, what the directory holds
 *  under an `@` — told apart by its `data-kind`. Its ROWS are chat's own
 *  (`olai-plugin-chat`'s `e2e/selectors.ts`). */
export const CHAT_COMPLETION = selector(PLUGIN_TESTID.chatCompletion);
/** What the agent said, rendered. Reached by the scenarios that ask whether an
 *  id INSIDE it became a reference — everything else about an answer is read
 *  off the transcript as text. */
export const CHAT_SAID = selector(PLUGIN_TESTID.chatSaid);
/** The rows of a conversation, wherever it is drawn: the region a scenario
 *  watches to say a plugin switch kept every row it had. */
export const CHAT_TRANSCRIPT = selector(PLUGIN_TESTID.chatTranscript);

/** A node named in the panel and pressable, by the id it points at. One
 *  selector for all three shapes — a chip, the node an olai write was about,
 *  and an id the agent wrote in its own prose — because they are one
 *  affordance and a scenario should not have to know which produced it.
 *
 *  The ATTRIBUTE is imported from the client that writes it, like every other
 *  name in this file: a rename over there is a type error here rather than a
 *  timeout. Note the id it carries is the RESOLVED one — a span saying `echo`
 *  points at the node `echo` is a placement of, because that is the node a
 *  reader can be shown. */
export const chatNodeRef = (id: string): string => `a[href="/#${encodeURIComponent(id)}"]`;
/** ...and any of them at all, for the steps that assert an absence. */
export const NODE_REF_ANY = `a[href^="/#"]`;

/** The app has finished its first render when it has committed to one of its
 *  three shapes: a docked header (the set loaded and the directory column is
 *  present), the error view (it did not), or the fault card (the client threw
 *  while drawing). Waiting on any — rather than on the one the scenario
 *  expects — means a broken-set regression fails with "expected a tree, found
 *  the error view for house.olai:3" instead of a bare 30-second timeout.
 *
 *  The FAULT is the third for exactly that reason and no other: it is the one
 *  shape no scenario but `the_client_breaks.feature` ever wants, so leaving it
 *  out is how every other scenario would meet a client bug — as a timeout
 *  naming a selector, with nothing about the fault anywhere near it. `open()`
 *  quotes the card instead.
 *
 *  The HEADER's `data-layout="docked"`, on every width: the header is a real
 *  box once the set is on screen. Settle waits for `visible` so a render that
 *  never gets a box is red rather than a silent pass on an attached but empty
 *  node. */
export const SETTLED_SELECTOR =
  `${APP_HEADER}[data-layout="docked"], ${ERROR_VIEW}, ${FAULT}`;

/** A sentinel planted on `window` to prove a later assertion ran against the
 *  SAME document. Any full page load wipes it, so a step that claims "without
 *  a reload" can prove it rather than assume it. */
export const NO_RELOAD_MARK = "__olaiNoReloadMark";

/** Rendered text, flattened to one line.
 *
 *  Everything read out of the DOM goes through this before it is compared or
 *  printed. `innerText` carries the layout's newlines and indentation, which
 *  are a styling decision — a step that asserted on them would be asserting on
 *  the stylesheet. Shared rather than re-spelled per file so two steps cannot
 *  end up normalising the same text two different ways. */
export const oneLine = (text: string): string =>
  text.replace(/\s+/g, " ").trim();

/** The one quote-safe way to grip a row by an attribute it carries, re-exported
 *  from `./selectors.ts` so every step goes on importing its selector
 *  vocabulary from one door. The rule lives next door because reaching it must
 *  not start Cucumber; the argument for both halves is over there. */
export { attr } from "./selectors.ts";

/** One node, as a selector. Spelled once: the world composes locators from it,
 *  and the steps that need a selector STRING — the retrying attribute waits —
 *  cannot take a `Locator`. */
export const nodeSelector = (id: string): string =>
  `${NODE}${attr("data-node-id", id)}`;

/** One day of the month, by the date it stands for. Same reason as above. */
export const daySelector = (date: string): string =>
  `${CALENDAR_DAY}${attr("data-date", date)}`;

/**
 * An ABSENCE, read off a page that has actually drawn something.
 *
 * "X is not on screen" is the assertion that passes for free on a page which
 * has drawn nothing at all, so it is never asked alone: `present` is the thing
 * whose arrival says the page is up, and only then is `absent` counted. Five
 * steps across three feature areas ask exactly this — a day drawing no note, a
 * day with no groups, and the three pages that must NOT say they are empty
 * while a filter is narrowing them — so it is one reading rather than five
 * copies of the wait-then-count.
 */
export const expectAbsent = async (
  world: OlaiWorld,
  present: string,
  absent: string,
  complaint: string,
): Promise<void> => {
  await world.page
    .locator(present)
    .first()
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.strictEqual(await world.page.locator(absent).count(), 0, complaint);
};

/**
 * GONE — a row that was on screen and is not any more, which is what hiding
 * finished work and narrowing a page both do.
 *
 * Polled for the element to detach rather than counted once: both of those
 * re-render, and reading the count in the same tick races the frame that drops
 * the row. The `catch` is deliberate — a row that was never there is already
 * gone, and the assertion below is what says so.
 */
export const expectGone = async (
  world: OlaiWorld,
  selector: string,
  complaint: string,
): Promise<void> => {
  await world.page
    .locator(selector)
    .first()
    .waitFor({ state: "detached", timeout: POLL_TIMEOUT })
    .catch(() => undefined);
  assert.strictEqual(
    await world.page.locator(`${selector}:visible`).count(),
    0,
    complaint,
  );
};

/** Wait for a list to be drawn before reading it. Reading a locator's elements
 *  the instant a page renders races the frame that adds the second one, and an
 *  empty list compares as a perfectly plausible wrong answer. */
export const drawn = async (found: Locator): Promise<Locator> => {
  await found
    .first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT })
    .catch(() => undefined);
  return found;
};

/**
 * One `data-` fact off every element of a drawn list, in DOM order, against a
 * comma-separated expectation.
 *
 * The WHOLE list, not "contains X": the order and the membership are both the
 * promise — a group that should not be there, a node above the one it is dated
 * after, or a second document claiming a date silently dropped, is exactly the
 * bug.
 *
 * Here rather than in whichever step file first wanted it, because "assert an
 * ordered list of `data-` facts" is what every list on a day page is asked
 * with, and two features ask it now.
 */
export const expectDrawn = async (
  world: OlaiWorld,
  found: Locator,
  attribute: string,
  expected: string,
): Promise<void> => {
  const wanted = expected.split(",").map((one) => one.trim());
  const read = async (): Promise<ReadonlyArray<string | null>> =>
    await (await drawn(found)).evaluateAll(
      (all, name) => all.map((element) => element.getAttribute(name)),
      attribute,
    );
  // WAITED FOR, THEN ASSERTED — the pattern the filter's count line already
  // uses, and for a reason that grew teeth when the filter became a question to
  // the server (`search-server-side`): a list read in the beat between a
  // keystroke and its answer is a list read one query early. The wait is what
  // makes the case pass; the assert is what makes a real failure print the two
  // lists rather than a bare timeout.
  await world.waitUntil(
    async () => JSON.stringify(await read()) === JSON.stringify(wanted),
    `the drawn ${attribute} list to be ${JSON.stringify(wanted)}`,
  ).catch(() => undefined);
  assert.deepStrictEqual(await read(), wanted);
};
/**
 * WHICH OF TWO IS DRAWN ABOVE THE OTHER, waited for rather than sampled.
 *
 * The sibling of {@link expectDrawn}, for the question that is about a PAIR
 * rather than about a whole list: sibling order after a move, and which block
 * of a two-kind completion comes first. Both were the same fifteen lines in two
 * step files — one `evaluateAll` over the attribute, one `indexOf` comparison,
 * one sentence — which is the shape this file exists to hold once (the reason
 * `expectDrawn` gives about its own two callers).
 *
 * `first` must be PRESENT as well as above: an absent row has an `indexOf` of
 * `-1`, which is above everything.
 */
export const expectBefore = async (
  world: OlaiWorld,
  found: Locator,
  attribute: string,
  first: string,
  second: string,
): Promise<void> => {
  await world.waitUntil(async () => {
    const drawn = await found.evaluateAll(
      (all, name) => all.map((element) => element.getAttribute(name)),
      attribute,
    );
    return drawn.indexOf(first) !== -1 &&
      drawn.indexOf(first) < drawn.indexOf(second);
  }, `"${first}" to be drawn above "${second}"`);
};

/** One line, with the `#` that marks a tag dropped.
 *
 *  The `#` is dropped on BOTH sides of every title comparison because the
 *  format stores the title verbatim and leaves the split to the view: whether
 *  the styled tag reads `#home` or `home` is a presentation choice the view is
 *  entitled to make. What a title assertion is actually for is that the words
 *  survive being cut apart into text and tag spans and put back together.
 *
 *  Stripped BEFORE the whitespace is flattened, so a `#` the view sets off on
 *  its own does not leave a double space behind — which is exactly the detail a
 *  second copy of this got backwards, and why it lives beside `oneLine` rather
 *  than in whichever step file compares titles. */
export const readable = (text: string): string => oneLine(text.replace(/#/g, ""));

/** What {@link OlaiWorld.intoReach} measured: whether the point a press would
 *  land on belongs to the control, what is there instead, and — when that
 *  something is pinned in the flow — how far the page has to move for the
 *  control to come out from under it. `clearBy` is a `scrollBy` argument, so
 *  negative moves the page UP, which moves the control DOWN the screen; 0 is
 *  "the page has no room to do it either way". */
interface Cover {
  readonly pressable: boolean;
  /** The point a press would land on is outside the viewport, so there is no
   *  element there to be on top or not — a fact of its own, because it is not
   *  pressable and there is nothing to clear. */
  readonly offscreen: boolean;
  readonly pinned: boolean;
  readonly clearBy: number;
  /** What is on top, and the control itself — named the way the DOM names
   *  them, for the sentence a refusal is reported with. */
  readonly by: string;
  readonly control: string;
  /** Where the page is, and the furthest down it goes — the other half of that
   *  sentence, because "it will not move" and "it is already there" read the
   *  same from outside. */
  readonly at: number;
  readonly furthest: number;
}

const coverOf = (target: Locator): Promise<Cover> =>
  target.evaluate((el) => {
    const named = (node: Element | null): string => {
      if (node === null) return "nothing";
      const held = node as HTMLElement;
      const testid = held.dataset?.testid;
      const key = held.dataset?.rowKey;
      const tag = node.tagName.toLowerCase();
      if (testid !== undefined) return `<${tag} data-testid="${testid}">`;
      if (key !== undefined) return `<${tag} data-row-key="${key}">`;
      return `<${tag}>`;
    };
    const at = Math.round(window.scrollY);
    const furthest = Math.max(
      0,
      Math.round(document.documentElement.scrollHeight - window.innerHeight),
    );
    const where = { at, furthest };
    const box = el.getBoundingClientRect();
    const hit = document.elementFromPoint(
      box.x + box.width / 2,
      box.y + box.height / 2,
    );
    // OFF THE SCREEN is neither pressable nor covered, and calling it either
    // is what would let this guard miss the case it exists for: a point
    // outside the viewport has no element at all, so a control below the fold
    // used to measure as "nothing on top" and go to the press unexamined —
    // where Playwright scrolls it in, meets whatever is pinned there, and
    // rescues it exactly as before. {@link OlaiWorld.intoReach} brings it in
    // first and asks again.
    if (hit === null) {
      return { ...where, pressable: false, offscreen: true, pinned: false, clearBy: 0, by: "nothing — the point is off the screen", control: named(el) };
    }
    // NOTHING ON TOP, said three ways: the point IS the control, is inside it,
    // or is an ancestor of it — a control the pointer reaches through its own
    // row is not covered by that row, and what to do about anything else is
    // Playwright's business rather than ours.
    if (hit === el || el.contains(hit) || hit.contains(el)) {
      return { ...where, pressable: true, offscreen: false, pinned: false, clearBy: 0, by: named(hit), control: named(el) };
    }
    // The nearest thing over it that HOLDS ITS PLACE IN THE FLOW. Walked up
    // from the hit rather than read off it: what a pointer lands on is a word
    // inside a pinned row, and the box that has to be cleared is the row's.
    let pinned: Element | null = null;
    for (let node: Element | null = hit; node !== null; node = node.parentElement) {
      if (getComputedStyle(node).position === "sticky") {
        pinned = node;
        break;
      }
    }
    const covered = { ...where, pressable: false, offscreen: false, by: named(hit), control: named(el) };
    if (pinned === null) return { ...covered, pinned: false, clearBy: 0 };
    const over = pinned.getBoundingClientRect();
    // Adjacent pinned bands are one obstruction: clearing the strip alone
    // can put the control straight under the section heading below it. Only
    // include sticky boxes that have reached their top offset, at this x;
    // ordinary headings still in flow must not consume the reading area.
    let top = over.top;
    let bottom = over.bottom;
    const x = box.x + box.width / 2;
    const bands = [...document.querySelectorAll("*")].flatMap((node) => {
      const style = getComputedStyle(node);
      if (style.position !== "sticky") return [];
      const edge = Number.parseFloat(style.top);
      const rect = node.getBoundingClientRect();
      return Number.isFinite(edge) && rect.top <= edge + 1 && rect.bottom > 0
        && rect.left <= x && rect.right >= x ? [rect] : [];
    }).sort((a, b) => a.top - b.top);
    // First grow upward, then downward, so a chain can join on either side.
    for (const band of [...bands].reverse().concat(bands)) {
      if (band.bottom < top - 1 || band.top > bottom + 1) continue;
      top = Math.min(top, band.top);
      bottom = Math.max(bottom, band.bottom);
    }
    // The two ways out, each a whole pixel past the boundary — a control whose
    // edge is exactly the cover's edge is still under it — and then the room
    // the page has for each: scrolling UP is what moves the control DOWN, so
    // what it needs is the page's distance from the top.
    const down = bottom - box.top + 1;
    const up = box.bottom - top + 1;
    const roomToMoveDown = at;
    const roomToMoveUp = furthest - at;
    const canDown = roomToMoveDown >= down;
    const canUp = roomToMoveUp >= up;
    const clearBy = canDown && (!canUp || down <= up) ? -down : canUp ? up : 0;
    return { ...covered, pinned: true, clearBy, by: named(pinned) };
  });

/** A laid-out box, in CSS pixels — what `boundingBox`/`getBoundingClientRect`
 *  both answer with. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export class OlaiWorld extends World {
  browser!: Browser;
  context!: BrowserContext;
  page!: Page;

  /**
   * What the reverse proxy in front of this tab injects, as it accumulates.
   *
   * Playwright's `setExtraHTTPHeaders` does not apply to websocket
   * connections — the browser cannot set those headers — so a chip that
   * reads identity off the upgrade would never see them. The harness sits a
   * real reverse proxy in front instead, the way `tailscale serve` does.
   * Kept here, per scenario, and written back whole each time.
   */
  private proxied: Record<string, string> = {};
  private headerProxy?: HeaderProxy;

  /** Inject one more header on every request this tab makes from here on.
   *  Before the first navigation, which is when a proxy would have. */
  async proxyInjects(name: string, value: string): Promise<void> {
    this.proxied = { ...this.proxied, [name]: value };
    if (this.headerProxy === undefined) {
      this.headerProxy = await listenHeaderProxy(
        this.baseUrl,
        () => this.proxied,
      );
      this.baseUrl = this.headerProxy.url;
    }
    await this.context.setExtraHTTPHeaders(this.proxied);
  }

  /** Drop the header proxy, if a scenario started one. */
  async closeHeaderProxy(): Promise<void> {
    const proxy = this.headerProxy;
    this.headerProxy = undefined;
    if (proxy !== undefined) await proxy.close();
  }

  /** Uncaught page errors and `console.error` output, collected for the whole
   *  scenario by the `Before` hook. A feature asserts on this explicitly — a
   *  silent client-side exception behind a green UI assertion is exactly the
   *  bug an e2e suite exists to catch. */
  errors: string[] = [];

  /** Solid's findings on this scenario's pages that the allowance ledger does
   *  not name, each stamped with the step it arrived in
   *  (`./solid_diagnostics.ts`). Any one fails the scenario in `After`. */
  solidFindings: StampedFinding[] = [];

  /** The step the scenario is on, recorded by `BeforeStep`, which is what a
   *  finding is stamped with. */
  currentStep: string | undefined;

  /** WHERE A CONTROLLED OUTAGE BEGAN — the lowest index `errors` had when this
   *  suite cut the wire ITSELF (`the browser goes offline`, and the held
   *  reconnect that does the same inside one step). Chromium reports the
   *  network its own renderer could not reach — `Failed to load resource:
   *  net::ERR_INTERNET_DISCONNECTED`, and the same for the socket — and that is
   *  a fact about the wire the suite took away, not about the page: a client
   *  that keeps drawing an embed while the wire is gone is doing its job.
   *  Everything BEFORE this index is untouched, and everything after it that is
   *  not one of those two lines is a product error like any other. A
   *  LOW-WATER MARK rather than the last cut's index, because a second outage
   *  must not turn the first one's noise into the page's doing. */
  offlineFrom: number | undefined = undefined

  /** The wire is about to be cut on purpose. See {@link offlineFrom}. */
  noteOutage(): void {
    this.offlineFrom = Math.min(this.offlineFrom ?? this.errors.length, this.errors.length);
  }

  /** WHAT THE PAGE DID WRONG — {@link errors} without the lines this suite's
   *  own outages produce. What a feature asserts on. */
  pageErrors(): ReadonlyArray<string> {
    const from = this.offlineFrom;
    return from === undefined
      ? this.errors
      : this.errors.filter((error, index) => index < from || !OUTAGE_NOISE(error));
  }

  /** Every URL the page has asked for, in order, collected by the same hook.
   *  Two questions are asked of it and they are different questions: whether
   *  anything left this server (`offSite`), and whether a particular gesture
   *  reached the network at all (`watchRequests`). One listener, because two
   *  recordings of one fact can only ever disagree. */
  requests: string[] = [];

  /** …and every one of those the browser then REFUSED to make, with the reason
   *  it gave, collected by the same hook. A request is recorded above the
   *  moment a document asks for it, which is before anything decides whether it
   *  may happen — so `report.html`'s remote picture is in `requests` and never
   *  reached the network at all. The two together are what let a step say which
   *  of those it was ("the preview reached nothing off this server",
   *  `olai-plugin-hypertext`’s `e2e/steps/html_steps.ts`); the reason is kept because "blocked by
   *  the policy" and "that host does not exist" are the same silence otherwise,
   *  and a fixture pointing at an unresolvable host would prove the policy
   *  works by never testing it. */
  refused: Array<{ readonly url: string; readonly why: string }> = [];

  /** ...and every one of those still waiting for its answer: asked, and
   *  neither finished nor refused yet. What a page that never opened was still
   *  waiting on ({@link whatThePageHad}). */
  unanswered = new Set<Request>();

  /**
   * Every frame the WEBSOCKET delivered to this tab, as text — or `undefined`
   * for a scenario that did not ask to be recorded (`@wire`, `hooks.ts`).
   *
   * The other wire, and the one nothing else here can see: `requests` is what
   * the page FETCHED, and everything a served file's content does afterwards
   * comes down one long-lived socket that makes no requests at all. A claim
   * about what the server chose to SEND a reader has to be made against this.
   *
   * It is the whole payload rather than a parse of it, deliberately. What a
   * step asks is whether some text was in what arrived — a document's body,
   * usually — and decoding the framing to answer that would be this suite
   * holding a second implementation of the protocol, which would go on passing
   * after the real one changed shape. A binary frame is decoded as UTF-8 for
   * the same reason: the question is about text that either is or is not in
   * those bytes.
   *
   * BY REQUEST, unlike its two neighbours, and that is the one thing about it
   * worth a sentence. `requests` and `errors` are small records; this is every
   * byte the socket delivered, retained for the scenario's life — a
   * transcript's token-by-token deltas, a document's whole body — and two
   * scenarios in the suite ask about it. So it is armed by a tag, and the
   * absence of the tag is a THROW rather than an empty list ({@link
   * socketCarried}), because the load-bearing assertion here is a negative one
   * and a negative over nothing recorded passes for the wrong reason.
   */
  socketFrames?: string[];

  /**
   * …and every frame the tab SENT down it — every question this reader asked —
   * under the same `@wire` tag, `undefined` without it.
   *
   * The mirror of {@link socketFrames}, and the half that answers a different
   * kind of claim: not "what did the server choose to send" but HOW OFTEN THIS
   * TAB ASKED. Nothing else here can say it. `requests` is what the page
   * fetched, and the surface fetches nothing — every procedure call and every
   * subscription this client opens is a frame on this socket
   * (`@kolu/surface`'s links), so a claim that a gesture costs ONE call, or
   * that a spent panel stopped watching, is a claim about this list.
   *
   * Read through {@link socketAskedSince}, which counts them from a mark: a
   * count over the scenario's whole life is a count of everything the boot did
   * too, and the questions worth counting are the ones a gesture caused.
   */
  socketAsks?: string[];

  /**
   * Whether anything the socket delivered carried this text — see {@link
   * socketFrames}.
   *
   * Over the WHOLE scenario, which is what tells it from {@link
   * socketSaidSince}: this asks whether a body ever crossed, and that one asks
   * what a gesture caused. The two ways either could quietly say "no" — a
   * recorder nobody armed, and a probe the framing could have rewritten — are
   * refused rather than documented, in {@link framesMatching}.
   */
  socketCarried(text: string): boolean {
    return this.framesMatching(
      this.socketFrames,
      0,
      [text],
      "nothing recorded what the socket delivered; a scenario asking about " +
        "the wire has to carry the @wire tag",
    ).length > 0;
  }

  /** Where in {@link socketAsks} and {@link socketFrames} a scenario started
   *  counting — both at once, because they are one act ({@link markWire}) and
   *  a scenario that marked one but not the other is not a state that
   *  exists. */
  private wireFrom?: { readonly asked: number; readonly said: number };

  /** Start counting what crosses this tab's socket, in both directions, so a
   *  later step can say what a gesture cost. `watchRequests`' arrangement one
   *  wire over: a MARK into the recordings rather than a second listener. */
  markWire(): void {
    if (this.socketAsks === undefined || this.socketFrames === undefined) {
      throw new Error(
        "nothing recorded this tab's socket; a scenario counting wire calls " +
          "has to carry the @wire tag",
      );
    }
    this.wireFrom = {
      asked: this.socketAsks.length,
      said: this.socketFrames.length,
    };
  }

  /**
   * How many questions carrying all of `probes` this tab has asked since that
   * mark.
   *
   * THE FIRST PROBE IS A WIRE TAG — `<member>/<verb>`, which is how kolu
   * addresses every member of a surface (`surfaceTag`,
   * `<prefix><member>/<verb>`; the prefix is left off so this is a substring of
   * whatever a composed surface makes the whole tag). A frame carrying it is
   * this tab opening that subscription or calling that procedure, and the count
   * is what a claim like "one call for the word, not one per letter" is made
   * against.
   *
   * ANOTHER PROBE BESIDE IT narrows the same question to the ARGUMENT: the
   * payload rides the frame, so a tag plus an id is "did this tab ask that
   * member about that node". That is how a claim about what a gesture asked
   * ABOUT is made — a picker that opened asking about the last list's rows
   * sends the right member with the wrong argument, and the tag alone cannot
   * tell the two apart.
   */
  socketAskedSince(...probes: ReadonlyArray<string>): number {
    return this.framesMatching(
      this.socketAsks,
      this.wireFrom?.asked,
      probes,
      "nothing is counting what this tab asks the surface; a step has to " +
        "mark the wire (and the scenario carry @wire) before the gesture it " +
        "is making a claim about",
    ).length;
  }

  /**
   * …and the answer to the same question in the other direction: how many
   * frames the server has DELIVERED since that mark carrying all of `probes`.
   *
   * SEVERAL probes rather than one, because what identifies a subscription's
   * answer is a field name and the thing it is about together — either alone
   * is a substring of frames from other members. It is how a claim that a tab
   * STOPPED WATCHING is made: a subscription nobody let go of goes on being
   * answered, and the answer arriving is the only trace it leaves.
   */
  socketSaidSince(...probes: ReadonlyArray<string>): number {
    return this.framesMatching(
      this.socketFrames,
      this.wireFrom?.said,
      probes,
      "nothing is counting what this tab's socket delivered; a step has to " +
        "mark the wire (and the scenario carry @wire) before the gesture it " +
        "is making a claim about",
    ).length;
  }

  /**
   * The frames from `from` on that carry ALL of `probes` — the one matcher the
   * three questions above are asked through, so the rule about what a probe may
   * be is written once.
   *
   * TWO REFUSALS rather than a quiet answer, because every caller's assertion
   * is a NEGATIVE and a negative over nothing recorded passes for the wrong
   * reason. A scenario that never armed the recorder (or never marked) throws
   * in `unarmed`'s words, the way `requestsWatched` does for the same class of
   * mistake. And a probe this cannot honestly look for throws too: the frames
   * are raw, so a probe only appears in them if the encoding carrying it left
   * it alone — `"a \"quote\""` is not in a JSON frame however squarely the body
   * was sent. What is admitted is therefore narrower than any one encoding's
   * rule and deliberately so: PRINTABLE ASCII with no `"` and no `\`
   * ({@link PLAIN_PROBE}), which no text encoding this wire could use escapes.
   * Being refused a probe costs a scenario one rewording; accepting one costs a
   * passing test that proves nothing. Non-ASCII is refused for that reason
   * rather than because JSON escapes it (JSON does not): whether `é` survives a
   * frame is the encoder's business, and this is not the place to find out.
   */
  private framesMatching(
    frames: ReadonlyArray<string> | undefined,
    from: number | undefined,
    probes: ReadonlyArray<string>,
    unarmed: string,
  ): ReadonlyArray<string> {
    if (frames === undefined || from === undefined) throw new Error(unarmed);
    for (const probe of probes) {
      if (PLAIN_PROBE.test(probe)) continue;
      throw new Error(
        `${JSON.stringify(probe)} is not a probe this can look for: only plain ` +
          "printable ASCII without a quote or a backslash is certain to appear " +
          "in a raw frame verbatim, so anything else would be absent from the " +
          "recording whether or not the server sent it",
      );
    }
    return frames
      .slice(from)
      .filter((frame) => probes.every((probe) => frame.includes(probe)));
  }

  /** How far down the page a scenario deliberately scrolled, so a later step
   *  can claim the page came back to exactly there. A number the SCENARIO
   *  chose to remember rather than one written down here: how tall a page is
   *  depends on the fixture, the window and the stylesheet, and a step that
   *  asserted a pixel count would be asserting on all three. */
  scrolledTo?: number;

  /** How many history entries the tab had when a scenario last looked — the
   *  ledger a page navigating the app with no reader in it would grow. Same
   *  arrangement as `scrolledTo` above and for the same reason: what the number
   *  IS depends on how the scenario got here, so the scenario remembers it and
   *  the step compares. */
  historyWas?: number;

  /** Which fixture corpus this scenario's server is serving, from its
   *  `@corpus:<name>` or `@scratch:<name>` tag. See `support/hooks.ts`. */
  corpus!: string;

  /** Requests for a split chunk a scenario is deliberately sitting on, keyed by
   *  the module the chunk is named after — so it can stand in the moment before
   *  that chunk has arrived rather than race it (`support/chunks.ts`). Two are
   *  split out now (the markdown pipeline, the `•••` menu's primitive) and a
   *  scenario may hold either; empty unless one asked to. */
  heldChunks = new Map<string, Route[]>();
  /** Whether this scenario's agent has stored conversations (`@agent-stored`),
   *  so a restart adopts one rather than opening a fresh session. Carried on
   *  the world because a restart mid-scenario has to spawn the SAME shape of
   *  server the first boot had. */
  storedSessions = false;
  fastNodeIdle = false;
  /** Whether this scenario's server runs the sleep pass on test-sized spans and
   *  with the pass turned on (`@sleep-fast`) — carried on the world so a restart
   *  mid-scenario spawns the same shape of server the first boot had. */
  fastSleep = false;
  /** Whether this scenario's server runs the pass at all (`@sleep-off`),
   *  carried for the same restart reason. */
  sleepOff = false;
  /** The node agent's reminder period (`@remind-every:<n>`), or `undefined`
   *  for the product default — carried for the same restart reason. */
  remindEvery: number | undefined = undefined;
  /** Whether this scenario's server has an agent at all — false for
   *  `@no-agent`, which is how the panel's no-agent state is reached. Carried
   *  for the same reason: a restart has to reproduce the first boot. */
  hasAgent = true;


  /** `@padi:<fleet>`: which fleet this scenario's own padi is serving, or
   *  `undefined` for every scenario without one — whose server derives the
   *  rendezvous path, finds nothing, and reports `absent`. Carried on the
   *  world so a restart reproduces the first boot, and the socket is passed
   *  at spawn. */
  padiFleet: string | undefined = undefined;
  /** The padi this scenario spawned, so the After hook can stop it. One per
   *  scenario, never shared: a fleet is a world, and two scenarios sharing one
   *  would be two scenarios sharing a fixture they can both see. */
  padi: LivePadi | undefined = undefined;
  /** `@odu-service:<fleet>`: which fixture this scenario's fake odu serves. */
  oduFleet: string | undefined = undefined;
  odu: LiveOdu | undefined = undefined;
  /** `@google:<fixture>`: which grant the google row's fake honours, carried
   *  for a restart's reason. */
  googleFleet: string | undefined = undefined;
  /** That fake, a server in this worker's process: a step reads what the
   *  product sent it, and the After hook stops it. */
  google: GoogleFake | undefined = undefined;
  /** `@google-doors`: whether the serve was handed the google row's two
   *  credentials. Without it both are unset, a scenario of its own. */
  googleDoors = false;
  /** The engine words this scenario's tags voted for (`@<word>` for each
   *  roster row) — the roster fold this boot's fakes came from, carried so a
   *  restart reproduces the same boot. The ONE shape the spawn and the
   *  fingerprint read, so neither names an engine. */
  fakes: ReadonlyArray<string> = [];
  /** THE ENGINES THIS SCENARIO DOWNLOADS (`@fetch:<word>`): their own
   *  variable is deleted from the server's environment, so the only copy
   *  there could be is one the agent downloads plugin fetches from the
   *  stand-in index below.
   *
   *  Carried on the world for the reason every other spawn-shaping vote is: a
   *  restart mid-scenario has to reproduce this boot. */
  fetching: ReadonlyArray<string> = [];
  /** ...and the engines this scenario switches OFF by their own variable
   *  (`@off:<word>`): the program knob is the empty string while the adapter
   *  half follows the ordinary `@<word>` / default-agent rule, which is
   *  exactly what a person sets when they want the row present and off.
   *
   *  Carried on the world beside {@link fetching}, for the same reason: a
   *  restart has to reproduce this boot. */
  off: ReadonlyArray<string> = [];
  /** ...and the engines whose executable this scenario put FIRST on the
   *  server's `PATH` (`@on-path:<word>`) — a machine olai must go on
   *  ignoring, which is a claim one scenario makes. */
  onPath: ReadonlyArray<string> = [];
  /** The stand-in agent-distro index this scenario's server reads, for a
   *  scenario that fetches. One per WORKER, reset for each such scenario, so
   *  the field is a hold on it rather than a thing this scenario owns
   *  (`olai-plugin-agent-distro/testlib`, the row's own door). Undefined is
   *  every other scenario, whose server is pointed at no index at all. */
  distroIndex?: StandInIndex;
  /** Whether that server was given a publishing SCHEDULE, so that it looks for
   *  a newer copy on its own (`hooks.ts`'s `@no-background-looks` argues the
   *  scenarios that want none). Carried here because a restart has to come
   *  back as the same machine. */
  distroLooks = true;

  /** PUBLISH COPY `copy` OF `harness` — what a newer agent-distro run makes
   *  true, as the one thing a scenario can do to the index: the entry starts
   *  naming a different store path, whose program reports that number when a
   *  conversation asks it which copy it is. `manners` is how that copy
   *  behaves when it is CHECKED, which is the copy's own fact rather than the
   *  index's (the row's `Manners`). */
  publishAgentCopy(harness: string, copy: number, manners?: Manners): Promise<void> {
    return this.standIn().publish(harness, copy, manners);
  }

  /** NOTHING IS PUBLISHED FOR `harness` ANY MORE — HTTP 404, which is what a
   *  machine agent-distro builds nothing for reads. */
  agentIndexPublishesNothing(harness: string): void {
    this.standIn().withdraw(harness);
  }

  /** How many times this scenario's server has asked the index for
   *  `harness` — what tells one download shared by two conversations from
   *  two downloads that both happened to work. */
  agentIndexAsked(harness: string): number {
    return this.standIn().asked(harness);
  }

  /** The index stops answering for `harness` — HTTP 503, which is what an
   *  index that is up and cannot serve looks like from here. */
  agentIndexUnreachable(harness: string): void {
    this.standIn().refuse(harness);
  }

  agentIndexReachable(harness: string): void {
    this.standIn().reach(harness);
  }

  /** The index takes `millis` to answer for `harness` — a download slow
   *  enough to be WATCHED. Every real one is; the stand-in's copies are
   *  already in this machine's store, so without this the whole fetch can be
   *  over before a panel has mounted. */
  agentIndexSlow(harness: string, millis: number): void {
    this.standIn().slow(harness, millis);
  }

  /** The index, or the sentence for a scenario that forgot to ask for one. */
  private standIn(): StandInIndex {
    const index = this.distroIndex;
    if (index === undefined) {
      throw new Error(
        "this scenario speaks to the agent-distro index its server reads, so it " +
          "must have one: tag it @fetch:<engine>",
      );
    }
    return index;
  }
  /** Read the roster's vote list into the word list the restarter replays.
   *  Nothing else is set: the spawn reads `fakes` and the fingerprint reads
   *  `fakes`, and the harness's `hooks.ts` never spells an engine's name
   *  (section 13.3's fence). A step that changes its mind mid-scenario
   *  removes the word from `fakes` directly. */
  voteFakes(fakes: ReadonlyArray<string>): void {
    this.fakes = fakes;
  }
  /** Repository condition, reproduced when the scenario restarts its server. */
  gitMode?: GitMode;
  /** Policy authored before boot. Absent leaves keep schema defaults. */
  gitPolicy: { commit?: string; push?: string } = {};
  /** Requested fixture selection; undefined preserves build defaults. */
  selectedRows: string | undefined = undefined;
  rowsOn: string | undefined = undefined;
  rowsOff: string | undefined = undefined;

  /** The avatar URL template this scenario's server was started with
   *  (`@avatar-template`), or `undefined` for the ordinary server, which has
   *  none and pictures people from the rungs below it. Carried for the same
   *  reason as `gitPolicy`: a restart has to reproduce the first boot, and a
   *  server that came back without its template would picture the open page's
   *  person differently — a different server rather than the same one
   *  restarted. */
  avatarTemplate?: string;
  /** The URL this tab talks to: the corpus's server, until `proxyInjects`
   *  sits the reverse proxy in front, after which it is the proxy. Restart
   *  and port reads in hooks.ts want the server's own URL, so a scenario
   *  that combined a Tailscale Given with a restart would fail here. */
  baseUrl!: string;

  /** The directory being served, for a `@scratch:` scenario — a private copy
   *  of the corpus that this scenario is allowed to EDIT while the server
   *  watches it. Undefined for the shared corpora, which are the tracked
   *  fixtures and must not be written to. A `@share-scratch` feature still
   *  sets this: the copy is private to this worker, shared with the other
   *  scratch scenarios of that feature on this worker. */
  served?: string;
  /**
   * Set only while this scenario is on a feature-shared scratch. Absent
   * means the copy is private (killed in After) or there is no copy. After
   * restores the tree and asks the server to re-read; the fixture origin
   * lives on the slot, not here.
   */
  scratchShare?: ScratchShare;
  /** Where this scenario PUSHES to, once it has asked for one: a bare
   *  repository in a temp directory, wired up as `origin`. Undefined for every
   *  scenario that is not about pushing, which is all but one of them. */
  remote?: string;
  /** WHERE THIS SCENARIO'S SERVER KEEPS WHAT SURVIVES A RESTART: the private
   *  `$XDG_STATE_HOME` its spawn was isolated with. A step that reads what a
   *  ROW wrote down there — the agent downloads plugin's record of which copy
   *  of an agent this machine holds — asks that row where under it to look
   *  and gets the root from here, rather than either of them guessing at the
   *  other's half of the path. Undefined for a scenario served by a shared
   *  corpus server, whose state is not this one's. */
  serverState?: string;
  /** The server process a `@scratch:` scenario is served by. Killed in
   *  `After` when the copy is private; left running when `@share-scratch`. */
  ownServer?: ChildProcess;
  /** A listen on this scenario's port, held between stop and restart so
   *  another worker cannot steal it. Released by `startOwnServer`, or by
   *  `After` if the scenario never came back. */
  portHold?: Server;
  /** A coding agent in a terminal, for the scenarios about the tool surface
   *  olai does not own the client of: an HTTP POST at this server's `/mcp`. */
  terminalAgent?: TerminalAgent;
  /** The last tool RESULT that agent got. Read by later steps than the one
   *  that provoked it, which is what makes it the world's rather than a
   *  module's — a step file holding it would share it across scenarios. */
  toolAnswer?: Record<string, unknown>;
  /** …and what a `resources/read` handed back, as its text. The other half of
   *  what an agent may reach: the tools are what it can DO and the resources
   *  are what it can SEE, and a body is one of those. */
  resourceRead?: string;
  /** What that server has printed, as a box the spawn listener appends to
   *  for the life of the child. A string field that was assigned after boot
   *  dropped the stale-tab line when it arrived in the gap between "serving"
   *  and the new listener — the restart flake under load. */
  serverLog: { text: string } = { text: "" };
  /** Where this scenario began in {@link serverLog}'s box: a shared server's
   *  log holds every scenario's lines that borrowed it. A box replaced since
   *  (a restarted server) is this scenario's from its start. */
  logFrom: { readonly box: { text: string }; readonly at: number } = { box: this.serverLog, at: 0 };
  /** How many listing asks the agents had been through when a scenario
   *  noted it — `null` until one does, so comparing is a sentence about
   *  noted-and-now, never about a zero the scenario forgot to set. */
  notedListAsks: number | null = null;
  notedAgentStarts: number | null = null;

  /** Wait for a double `requestAnimationFrame`.
   *
   *  Solid's reactivity is synchronous but its DOM effects are not observable
   *  until the browser has laid out: one frame flushes the effect queue, the
   *  second flushes anything that queue itself scheduled (a transition, a
   *  measured collapse). Asserting after a single frame passes locally and
   *  fails on a loaded runner, which is the worst failure mode available, so
   *  both frames are always waited for. */
  async waitForFrame(): Promise<void> {
    await this.page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  }

  /** A CSS LENGTH AS THE PAGE RESOLVES IT, in pixels: a sum of `var()`s and
   *  `env()` (`--clearance`, `--height-bottom-chrome`, the home indicator) is
   *  text until something is sized by it, so it is measured through a box of
   *  that height under the body, which is where the root's sums resolve. */
  async lengthOf(css: string): Promise<number> {
    return this.page.evaluate((height) => {
      const probe = document.createElement("div");
      probe.style.cssText = `position:absolute;visibility:hidden;height:${height}`;
      document.body.append(probe);
      const tall = probe.getBoundingClientRect().height;
      probe.remove();
      return tall;
    }, css);
  }

  /** Open the app and wait for it to commit to a shape.
   *
   *  One of those shapes is the client having thrown, and no scenario that
   *  came through here wanted it — so it is reported HERE, with the card's own
   *  text, rather than left to fail as a timeout on whatever element the next
   *  step was looking for. The one feature that does want it opens the page
   *  itself (`olai-plugin-layout`’s `e2e/steps/fault_steps.ts`). */
  async open(path = "/"): Promise<void> {
    await this.settle(path);
    const fault = this.page.locator(FAULT_DETAIL);
    if ((await fault.count()) > 0) {
      throw new Error(
        `the client threw while drawing ${path}, so the app is a fault card:\n` +
          oneLine(await fault.textContent() ?? ""),
      );
    }
    // The header can paint while a socket is still connecting or redialling.
    // Offline deliberately swallows global shortcuts in the capture phase;
    // a painted page is therefore not yet an interactive page. Explicit
    // connecting/fault scenarios use settle() and inspect that state themselves.
    await this.page.locator(OFFLINE).waitFor({
      state: "hidden",
      timeout: HYDRATION_TIMEOUT,
    });
  }

  /** Go to a path and wait for the app to commit to one of its shapes — the
   *  whole of the opening protocol except the verdict on which shape it is.
   *  Its own method because the ONE feature that wants a fault card
   *  (`olai-plugin-layout`’s `e2e/steps/fault_steps.ts`) needs everything here and none of the
   *  rejection above; a second copy of this over there is how the burger
   *  regression that `SETTLED_SELECTOR` documents would be re-learnt. */
  async settle(path = "/"): Promise<void> {
    // Absolute against THIS scenario's baseUrl: `proxyInjects` may have
    // pointed it at the header proxy after the Playwright context was
    // created with the server's own origin.
    await this.page.goto(new URL(path, this.baseUrl).href);
    // `visible`: a node that exists but never gets a box is exactly the class
    // of layout defect settle is meant to catch. SETTLED_SELECTOR keys on the
    // docked header (always a real box when the set loaded), the error view,
    // or the fault card — not on the shut phone sheet's empty nav.
    await this.page
      .locator(SETTLED_SELECTOR)
      .first()
      .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
      // The locator that never appeared says nothing about WHY: a stuck page
      // and a slow one print the same line. The time limit and the selector
      // stay exactly as they are; the error carries what the page had.
      .catch(async (error: unknown) => {
        throw new Error(`${error instanceof Error ? error.message : String(error)}\n${await this.whatThePageHad()}`, { cause: error });
      });
    await this.waitForFrame();
  }

  /**
   * WHAT THE PAGE HAD, when it has not opened: the page's own account, read
   * as it stands and never waited for.
   *
   * A first paint that never comes fails on its time limit naming only the
   * locator it waited for, and several real stuck states print exactly that
   * line: the host's "olai couldn't start" notice (`@olai/web`'s
   * `host/boot-status.ts`), a page whose root is empty, a plugin chunk that
   * never arrived, a socket that never answered. So this says what there was
   * instead — the root, the notice, the connection card if the frame is drawn,
   * the requests still unanswered or refused, and the last browser
   * connection-diary lines the server logged since this scenario began. {@link settle}'s timeout adds it to
   * its error; a scenario asks it directly.
   */
  async whatThePageHad(): Promise<string> {
    const lines = ["what the page had:"];
    try {
      const seen = await this.page.evaluate(({ offline, health, noticeName }) => {
        const root = document.getElementById("root");
        const notice = [...document.querySelectorAll('[role="alert"]')].find((one) => one.getAttribute("aria-label") === noticeName) ?? null;
        const card = document.querySelector(offline);
        const dot = document.querySelector(health);
        return {
          root: root === null ? "no #root in the document" : root.childElementCount === 0 ? "#root is empty" : `#root holds ${root.childElementCount} element(s)`,
          // The notice's sentence, which is its paragraph: the button beside
          // it is the way out, not the reason.
          notice: notice === null ? null : (notice.querySelector("p")?.textContent ?? "").trim(),
          card: card === null ? null : card.getAttribute("data-connection"),
          health: dot === null ? null : dot.getAttribute("aria-label"),
        };
      }, { offline: OFFLINE, health: HEALTH, noticeName: BOOT_NOTICE_NAME });
      lines.push(
        `  root: ${seen.root}`,
        `  startup notice: ${seen.notice ?? "none"}`,
        `  connection card: ${seen.card === null ? "not drawn" : `data-connection="${seen.card}"`}` +
          (seen.health === null ? "" : `, health "${seen.health}"`),
      );
    } catch (error) {
      lines.push(`  the document could not be read: ${error instanceof Error ? error.message : String(error)}`);
    }
    const asked = (url: string) => {
      const at = new URL(url);
      return at.origin === new URL(this.baseUrl).origin ? at.pathname + at.search : url;
    };
    const waiting = [...this.unanswered].map((request) => `${request.method()} ${asked(request.url())}`);
    lines.push(`  requests still unanswered: ${waiting.length === 0 ? "none" : waiting.join(", ")}`);
    lines.push(`  requests refused: ${this.refused.length === 0 ? "none" : this.refused.map((one) => `${asked(one.url)} (${one.why})`).join(", ")}`);
    const log = this.logFrom.box === this.serverLog ? this.serverLog.text.slice(this.logFrom.at) : this.serverLog.text;
    const diary = log.split("\n").filter((line) => line.includes("side=browser")).slice(-DIARY_LINES);
    lines.push(
      `  browser connection diary since this scenario began, last ${DIARY_LINES} lines: ${diary.length === 0 ? "none" : ""}`,
      ...diary.map((line) => `    ${line}`),
    );
    return lines.join("\n");
  }

  /** Open a node's own page COLD — the permalink, in a fresh document, with
   *  no click history behind it. That is the whole promise of `/#<id>`, and
   *  navigating there in-app instead would never test it. */
  async openNode(id: string): Promise<void> {
    await this.open(`/zoom/#${encodeURIComponent(id)}`);
  }

  /** One day's own page COLD — `/d/<date>` in a fresh document, which is what
   *  makes a day an address rather than a place you can only click to. */
  async openDayPage(date: string): Promise<void> {
    await this.open(`/d/${encodeURIComponent(date)}`);
  }

  /** THE AGENDA COLD — Now, with its Agenda part unfolded and in view. One
   *  address spelling no day, which is what makes it a bookmark rather than a
   *  page you can only click to. */
  async openAgenda(): Promise<void> {
    await this.open("/now/agenda");
  }

  /** ...and the OLDER address for the same thing, which the journal still
   *  claims and answers by going there (`journal/browser/routes.ts`). */
  async openOldAgenda(filter?: string): Promise<void> {
    await this.open(filter === undefined ? "/agenda" : `/agenda?q=${encodeURIComponent(filter)}`);
  }

  /** One document's own page COLD, the way a link someone sent would arrive. */
  async openDocument(file: string): Promise<void> {
    await this.open(`/${file.split("/").map(encodeURIComponent).join("/")}`);
  }

  /**
   * Make the Files list reachable, wherever the viewport put it.
   *
   * When the Files list is already on screen this does nothing. Otherwise it
   * presses the Files room word, which opens `/files` as the whole window on
   * a phone (or shows the list column beside the page on a desktop).
   */
  async showFiles(page: Page = this.page): Promise<void> {
    if (await page.locator(SIDEBAR_BODY).isVisible().catch(() => false)) return;
    const room = page
      .locator(`${selector(PLUGIN_TESTID.room)}${attr("data-room", "files")}`)
      .filter({ visible: true })
      .first();
    await room.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    await this.press(room);
    await this.waitUntil(
      async () => (await page.locator(SIDEBAR_BODY).isVisible().catch(() => false)) ||
        (await room.getAttribute("aria-current")) === "page",
      "the Files list or the Files page",
    );
    if (!(await page.locator(SIDEBAR_BODY).isVisible().catch(() => false))) {
      await this.press(room);
    }
    await page.locator(SIDEBAR_BODY).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  }

  /** Make the Chats list reachable, the same way. */
  async showChats(page: Page = this.page): Promise<void> {
    const roster = page.locator(selector(PLUGIN_TESTID.agentRoster)).first();
    const back = page.locator(`${selector(PLUGIN_TESTID.chatPageHead)} a[href="/chats"]`).first();
    const room = page
      .locator(`${selector(PLUGIN_TESTID.room)}${attr("data-room", "chats")}`)
      .filter({ visible: true })
      .first();
    await this.waitUntil(async () =>
      await roster.isVisible().catch(() => false)
      || await back.isVisible().catch(() => false)
      || await room.isVisible().catch(() => false),
      "the Chats list, its room word or a chat page's way back");
    if (await roster.isVisible().catch(() => false)) return;
    if (await back.isVisible().catch(() => false)) {
      await this.press(back);
      await roster.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
      return;
    }
    if (await room.count() === 0) {
      const back = page.locator('a[href="/chats"]').filter({ visible: true }).first();
      await this.press(back);
      await roster.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
      return;
    }
    await room.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    await this.press(room);
    await this.waitUntil(
      async () => (await roster.isVisible().catch(() => false)) ||
        (await room.getAttribute("aria-current")) === "page",
      "the Chats list or the Chats page",
    );
    if (!(await roster.locator("h1").isVisible().catch(() => false))) {
      await this.press(room);
    }
    await roster.locator("h1").waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  }

  /**
   * Put the health popover up, and leave it up — for a step about to PRESS a
   * row in it (the Commit readout, kolu's, the plugins door). The dot is drawn
   * on every width. Idempotent: an open popover is left alone, because
   * pressing the dot again would shut it.
   */
  async openStatus(page: Page = this.page): Promise<void> {
    const dot = page.locator(HEALTH);
    if (!(await dot.isVisible())) return;
    const panel = page.locator(HEALTH_PANEL);
    if (await panel.isVisible()) return;
    await dot.click();
    await panel.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  }

  /**
   * Read something off the health popover's rows WITHOUT leaving the page
   * changed: open it if it is shut, run `read`, then shut it again and put the
   * caret back where it was — opening a popover moves focus into it, and a
   * step that only LOOKED must not have taken the caret out of an editor a
   * later step types into. Already open (a scenario that opened it, or a row's
   * own panel above it) is read in place and left open.
   */
  async readStatus<T>(read: () => Promise<T>): Promise<T> {
    const dot = this.page.locator(HEALTH);
    const panel = this.page.locator(HEALTH_PANEL);
    if (!(await dot.isVisible()) || (await panel.isVisible())) return read();
    await this.page.evaluate(() => {
      (window as unknown as { __olaiStatusFocus?: Element | null }).__olaiStatusFocus =
        document.activeElement;
    });
    await this.openStatus();
    try {
      return await read();
    } finally {
      if (await panel.isVisible()) await dot.click();
      await panel.waitFor({ state: "hidden", timeout: POLL_TIMEOUT }).catch(() => undefined);
      await this.page.evaluate(() => {
        const held = window as unknown as { __olaiStatusFocus?: Element | null };
        const was = held.__olaiStatusFocus;
        delete held.__olaiStatusFocus;
        if (was instanceof HTMLElement && was !== document.body && was.isConnected) was.focus();
      });
    }
  }

  /** One sidebar document entry, by the path it stands for. */
  documentLink(file: string): Locator {
    return this.fileLink(`${FILE_LIST} ${DOCUMENT_LINK}`, file);
  }

  /** One sidebar `.html` entry, on the same terms. */
  hypertextLink(file: string): Locator {
    return this.fileLink(`${FILE_LIST} ${HYPERTEXT_LINK}`, file);
  }

  /** One sidebar row of ANY registered kind, by the kind's own name — the
   *  client's own per-kind id table, read rather than copied
   *  (`@olai/web`'s `file/kinds.ts`). It is what the viewers' steps grip, so
   *  a seventh kind is a row in that table and no new step here. A kind the
   *  registry does not claim is a scenario naming something that cannot
   *  exist, so it throws rather than timing out on a selector nobody
   *  writes. */
  kindRows(kind: string): Locator {
    return this.page.locator(rowsOfKind(kind));
  }

  /** ...and one of them, by the path it stands for. */
  kindLink(kind: string, file: string): Locator {
    return this.fileLink(rowsOfKind(kind), file);
  }

  /** One row of the sidebar tree, whichever kind of file it stands for. Each
   *  kind has a testid of its own — a step that says "the documents listed
   *  are …" is asking about ONE of them — but the SELECTOR shape is one thing,
   *  and it was three copies of the same template string before this. */
  fileLink(testid: string, file: string): Locator {
    return this.page.locator(`${testid}${attr("data-file", file)}`);
  }

  /**
   * Assert exactly which files the tree lists under one kind's testid, in the
   * order it draws them.
   *
   * WAITED FOR BY COUNT rather than read once: a file dropped into the served
   * directory arrives on a later frame, and reading during the frame that adds
   * it would see the tree without it. Here rather than in a step file because
   * two kinds ask it now — the documents and the pages — and a second copy of
   * the wait is how one of them quietly stops being live.
   */
  async expectListed(
    testid: string,
    wanted: ReadonlyArray<string>,
    what: string,
  ): Promise<void> {
    const links = this.page.locator(testid);
    await this.waitUntil(
      async () => (await links.count()) === wanted.length,
      `the sidebar to list ${wanted.length} ${what}`,
    );
    assert.deepStrictEqual(
      await links.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-file"))
      ),
      [...wanted],
    );
  }

  /** The rendered document on screen — its own page, or the one drawn inline
   *  under a zoomed node. Both are the same component and the same pipeline,
   *  so a step says "the document" and means whichever is there. Here rather
   *  than in a step file because two of them now ask (`document_steps.ts`,
   *  `toc_steps.ts`), and `.first()` being the right answer is one decision. */
  documentBody(): Locator {
    return this.frontLane().locator(DOCUMENT_BODY).first();
  }

  /**
   * Wait until something rendered inside `where` draws `text` in bold.
   *
   * The cheapest true statement that the markdown PIPELINE ran over text this
   * suite put there, which is why several steps ask it — of this page's
   * document, and of a second tab's, where the whole point is that a save
   * reached a reader who was not the writer. One spelling, so a change to how
   * `**bold**` renders is one place rather than a pair kept in step by hand;
   * scoped to a locator rather than to the page because "the document" and
   * "whatever that other tab is showing" are two different scopes.
   */
  async rendersBold(where: Locator, text: string): Promise<void> {
    await this.waitUntil(
      async () =>
        (await where.locator("strong, b").allInnerTexts()).some(
          (value) => value.trim() === text,
        ),
      `${JSON.stringify(text)} to be rendered in bold`,
    );
  }

  /** One folder in the sidebar's file tree, by its root-relative path. */
  fileDir(path: string): Locator {
    return this.page.locator(`${FILE_DIR}${attr("data-path", path)}`).first();
  }


  /**
   * THE MONTH, UNFOLDED — the sidebar's calendar is shut under its `Today` row
   * by default, so a step about a day's cell opens it first. Idempotent: an
   * open month is left open, and the preference this writes is the reader's
   * own (`olai.sidebar.calendar`), exactly as a click would write it.
   */
  async openCalendar(page: Page = this.page): Promise<void> {
    // Already unfolded (a phone's shut drawer still holds it): asserting a
    // day's facts must not open the drawer over the page as a side effect.
    if ((await page.locator(CALENDAR).count()) > 0) return;
    await this.showFiles(page);
    const toggle = page.locator(CALENDAR_TOGGLE);
    await toggle.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
    await page.locator(CALENDAR).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  }

  /** One day of the month in the sidebar. */
  calendarDay(date: string): Locator {
    return this.page.locator(daySelector(date));
  }

  /** The PLACE the browser is at — {@link placeOf} of the bar, minus the
   *  origin the harness picked at random. */
  place(): string {
    return placeOf(new URL(this.page.url()));
  }

  /** The place AND the query — {@link addressOf} of the bar. Its own accessor
   *  beside {@link place} because most assertions in this suite are about the
   *  place alone: a step asserting "/house.olai" must not start passing for a
   *  page that is also filtered. */
  address(): string {
    return addressOf(new URL(this.page.url()));
  }

  /**
   * BACK TO A PLACE the reader left by going somewhere else. Going to a place
   * replaces the page in front, so Back is the way.
   */
  async returnTo(place: string): Promise<void> {
    await this.page.goBack();
    await this.waitUntil(() => Promise.resolve(this.place() === place), `to be back at ${place}`);
  }

  /** One sidebar entry, by the relative path it stands for. */
  outlineLink(file: string): Locator {
    return this.fileLink(OUTLINE_LINK, file);
  }

  /** THE PAGE IN FRONT: the tab the reader is looking at. Every step that
   *  reads what a page draws reads it here, so a page a tab behind still
   *  holds (drawn, out of sight) is never mistaken for the one on screen. */
  frontLane(): Locator { return this.page.locator(FRONT_LANE); }

  /** ...AND THE WHOLE WINDOW, the other reading, for the three things that are
   *  not a page's: the chrome around the tabs (the sidebar, the header, the
   *  strip, the plugins panel), the portals drawn at the body (menus, the
   *  palette, completions), and a claim that something is drawn NOWHERE,
   *  which has to count a tab behind as well. A step file reads through one of
   *  these two and never through `page.locator` itself
   *  (`../steps_read_by_name.test.ts`).
   *
   *  `:scope` rather than `:root`: from the page it is the document's root,
   *  and as the inner locator of a `has` filter it is the element filtered,
   *  so `filter({ has: world.wholeWindow().locator(x) })` asks what it always
   *  asked. */
  wholeWindow(): Locator { return this.page.locator(":scope"); }

  /** ONE PANE of the workspace in front, by its index — the scope every
   *  question about a split has to be asked in. A node id is unique in a SET
   *  and not on a SCREEN: two panes showing one file draw every row of it
   *  twice, so "the bullet of `knobs`" has no answer until a step says which
   *  column it means. Spelled once here for the reason every other selector
   *  is. */
  pane(index: number): Locator {
    return this.frontLane().locator(`${PANE}${attr("data-pane", String(index))}`);
  }

  /** One node in the tree, by id. Ids are unique across the whole loaded set,
   *  so this never needs a scope — except inside a mirror, where the target's
   *  subtree is rendered a second time, or inside a split, where a second pane
   *  may draw the same file; those steps scope explicitly ({@link pane}). */
  /** Scenario names for ids minted by ordinary UI/server writes. */
  /** The conversation explicitly selected by this scenario's last node gesture.
   * Multiple folds may remain open; chat assertions never choose the first. */
  private readonly activeAgents = new WeakMap<Page, string>();
  private readonly menuNodes = new WeakMap<Page, string>();
  get activeAgent(): string | null { return this.activeAgents.get(this.page) ?? null; }
  set activeAgent(node: string | null) { if (node === null) this.activeAgents.delete(this.page); else this.activeAgents.set(this.page, node); }
  get menuNode(): string | null { return this.menuNodes.get(this.page) ?? null; }
  set menuNode(node: string | null) { if (node === null) this.menuNodes.delete(this.page); else this.menuNodes.set(this.page, node); }
  /** WHERE THE ACTIVE AGENT'S CONVERSATION IS DRAWN, in the FRONT LANE: under
   *  its row's fold, in a wide page's right margin, at the foot of its node
   *  page, or on its own chat page in a pane. One selector for the four, so a
   *  step that types into "the chat" finds the conversation wherever the
   *  scenario put it. */
  private chatHosts(...hosts: ReadonlyArray<string>): string {
    if (this.activeAgent === null) {
      return `:is(${FRONT_LANE}) ${selector(PLUGIN_TESTID.chatPage)}`;
    }
    const of = attr("data-agent", this.nodeId(this.activeAgent));
    return `:is(${FRONT_LANE}) :is(${hosts.join(", ")})${of}`;
  }
  /** Whether `selector` came out of {@link chatSelector}: it already names the
   *  front lane, so it is matched against the PAGE — under the lane it would
   *  be asking for a lane inside a lane and find nothing. */
  private conversationScoped(selector: string): boolean {
    return selector.includes(FRONT_LANE);
  }
  chatSelector(control: string): string {
    return `${this.chatHosts(selector(PLUGIN_TESTID.agentFold), selector(PLUGIN_TESTID.agentPageHead), selector(PLUGIN_TESTID.agentPageFoot), selector(PLUGIN_TESTID.chatMargin))} :is(${control})`;
  }
  chat(control: string, options?: Parameters<Page["locator"]>[1]): Locator { return this.page.locator(this.chatSelector(control), options); }
  /** Settings and the standing strips (plan, tools, still running, alerts)
   *  live in the fold, in the pinned head of a node page or a phone's chat
   *  page, or on the status bar a desktop chat page pins on its composer. */
  chatLine(): Locator {
    return this.page.locator(this.chatHosts(selector(PLUGIN_TESTID.agentFold), selector(PLUGIN_TESTID.agentPageHead), selector(PLUGIN_TESTID.agentPageFoot), selector(PLUGIN_TESTID.chatMargin)));
  }
  /**
   * SOMETHING A DESKTOP CHAT PAGE KEEPS BEHIND ITS ONE BUTTON, pressed into
   * view. On a desktop the chat page's status bar folds the model, the
   * sign-in, the standing strips, *Fresh start* and *Close* behind **Model &
   * controls** (`olai-plugin-chat`'s `AgentLine.tsx`): the panel is unmade
   * until the button is pressed. A step that reads or presses something in it
   * presses the button first, as a person would; anywhere else the target is
   * already on the page and this does nothing.
   */
  async uncover(target: Locator): Promise<Locator> {
    const one = target.first();
    const button = this.chatLine().locator(selector(PLUGIN_TESTID.chatModelControls)).first();
    await this.waitUntil(async () => (await one.count() > 0) || (await button.count() > 0),
      "the target or the chat page's Model & controls button to be on the page", HYDRATION_TIMEOUT);
    if (await one.count() === 0 && await button.getAttribute("aria-expanded") !== "true") {
      await this.press(button);
    }
    await one.waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
    return target;
  }
  chatRoot(): Locator {
    return this.page.locator(this.chatHosts(selector(PLUGIN_TESTID.agentFold), selector(PLUGIN_TESTID.agentPageFoot), selector(PLUGIN_TESTID.chatMargin)));
  }
  readonly nodeNames = new Map<string, string>();
  nodeId(name: string): string { return this.nodeNames.get(name) ?? name; }

  node(id: string): Locator {
    return this.frontLane().locator(nodeSelector(this.nodeId(id)));
  }

  /** The same node, only if it is on screen. `:visible` because dropping a row
   *  and hiding it are both legitimate ways to hide something, and they read
   *  the same to the person looking at the page. */
  visibleNode(id: string): Locator {
    return this.frontLane().locator(`${nodeSelector(this.nodeId(id))}:visible`);
  }

  /** The trail above a zoomed node, crumb by crumb, in order. */
  crumbs(): Locator {
    return this.frontLane().locator(`${BREADCRUMBS} ${CRUMB}`);
  }

  /** A node's OWN control. `.first()` is the node's own: a descendant's
   *  matches inside the scope too, and the node's own is rendered before any
   *  child's. */
  within(id: string, control: string): Locator {
    return this.visibleNode(id).locator(control).first();
  }

  /**
   * The plugins panel that is on screen. Header and closet both portal one
   * when the door is held open; locators that take the first match otherwise
   * wait on the drawer copy, which is hidden.
   */
  pluginsPanel(): Locator {
    return this.page.locator(`${PLUGINS_PANEL}:visible`);
  }

  /**
   * Put the plugins panel up, the way a person gets to it, unless it is up.
   *
   * The door is the `Plugins` row at the foot of the health popover on every
   * width, so the dot is pressed first; picking the row shuts the popover and
   * the panel hangs from the dot. A returning layout can restore an open panel
   * before its trigger, which is why the panel is checked for on every turn of
   * the wait.
   */
  async showPlugins(): Promise<Locator> {
    const panel = this.pluginsPanel();
    if ((await panel.count()) > 0) return panel;
    const trigger = this.page.locator(PLUGINS_TRIGGER).locator("visible=true");
    await this.waitUntil(async () => {
      if ((await panel.count()) > 0 || (await trigger.isVisible())) return true;
      await this.openStatus().catch(() => undefined);
      return (await panel.count()) > 0 || (await trigger.isVisible());
    }, "the plugins panel or its trigger");
    if ((await panel.count()) > 0) return panel;
    await this.press(trigger);
    await panel.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    return panel;
  }

  /**
   * Put the plugins panel away, the way a person does: Escape on it.
   *
   * NOT its trigger. On a desktop the trigger is the `Plugins` row of the
   * health popover, and picking it shut that popover — there is nothing there
   * to press. Escape shuts the panel and the caret goes back to the health dot
   * it hangs from; on a phone Escape shuts the panel over the drawer the same
   * way.
   */
  async hidePlugins(): Promise<void> {
    const panel = this.pluginsPanel();
    if ((await panel.count()) === 0) return;
    await panel.press("Escape");
    await this.page.locator(PLUGINS_PANEL).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
    const health = this.page.locator(HEALTH_PANEL);
    if (await health.isVisible()) {
      await this.press(this.page.locator(HEALTH));
      await health.waitFor({ state: "hidden", timeout: POLL_TIMEOUT });
    }
  }

  /**
   * One plugin's row, on screen and OPEN.
   *
   * Two presses stand between the panel and a row's detail, and this makes
   * both — the ones a person makes. Every group (Needs attention, Agents,
   * Notes, Connections, Interface, Your plugins, and Server at the foot) is a
   * `<details>` that may be shut, and every row in it is a one-line summary —
   * name, status, switch — whose sentence, face, knobs and source sit behind
   * its name button (`aria-expanded`, `aria-controls` its detail). A row
   * filed under Needs attention starts open; a row with nothing to reveal has
   * no button and nothing to open.
   *
   * `detail: false` stops after the group, for a step that only wants the
   * row's line (its switch) and must not move the row's own open state.
   */
  async showPluginRow(
    plugin: string,
    options: { readonly detail?: boolean } = {},
  ): Promise<Locator> {
    const panel = this.pluginsPanel();
    const row = panel.locator(`${PREFS_ROW}${attr("data-pref", `plugin-${plugin}`)}`);
    await row.waitFor({ state: "attached", timeout: POLL_TIMEOUT });
    // Walk from the row, not from a group selector: after a shell remount the
    // heading is still a `<details>` wrapping the row, and a CSS walk that
    // missed it left every quiet row hidden.
    //
    // AND WALK AGAIN until the row is on screen: an approval or a switch moves
    // a row between groups — out of Needs attention, which is open, into its
    // own group, which starts shut — and the row the first walk opened a group
    // for is then a different element in a different, shut group.
    const reveal = async (): Promise<boolean> =>
      await row.evaluate((el) => {
        const details = el.closest("details");
        if (!(details instanceof HTMLDetailsElement) || details.open) return false;
        const summary = details.querySelector(":scope > summary");
        if (summary instanceof HTMLElement) summary.click();
        details.open = true;
        return true;
      }, undefined, { timeout: 1000 }).catch(() => false);
    await this.waitUntil(async () => {
      if (await reveal()) await this.waitForFrame();
      return await row.isVisible();
    }, `the ${plugin} row to be on screen in its group`);
    if (options.detail === false) return row;
    // The row's own name button: the one that controls its detail block.
    // A PRESS IS A TOGGLE, and the row's open state can move under it: a
    // roster republish that files the row under Needs attention opens it by
    // default, and a press aimed at the shut row then shuts it. So the state
    // is read again after every press and pressed again while it says shut —
    // never one press followed by a long wait for an answer it undid.
    const name = row.locator(`button${attr("aria-controls", `plugins-detail-${plugin}`)}`);
    const open = async (): Promise<boolean> =>
      (await name.count()) === 0 ||
      (await name.getAttribute("aria-expanded", { timeout: 1000 }).catch(() => null)) === "true";
    await this.waitUntil(async () => {
      if (await open()) return true;
      await name.click({ timeout: 2000 }).catch(async () => {
        await name.evaluate((el) => { if (el instanceof HTMLElement) el.click(); }).catch(() => undefined);
      });
      await this.waitForFrame();
      return await open();
    }, `the ${plugin} row's detail to open`, 45_000);
    return row;
  }

  /** Press something, and let the render settle.
   *
   *  The gesture is a parameter because it is the only thing a phone scenario
   *  changes: a tap is a `touchstart`/`touchend` pair on a context with no
   *  mouse, and finding out that a control is reachable without one is the
   *  whole point of tapping it. Everything around it — waiting for the thing
   *  to be visible, waiting out the frame the click schedules — is the same
   *  either way, and was three copies before it was a parameter.
   *
   *  MODIFIERS are the second parameter for the same reason, and they arrived
   *  the same way: an Alt-click opens a pane to the right, and every step that
   *  wanted one had written the trio out again with `{ modifiers }` on the end
   *  — four copies of the wait and the settle, each with its own spelling of
   *  the timeout. A tap takes them too (Playwright's own option on both), so
   *  this stays one call rather than a branch. */
  async press(
    target: Locator,
    gesture: "click" | "tap" = "click",
    modifiers?: ReadonlyArray<"Alt" | "Shift">,
  ): Promise<void> {
    await target.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    // A press this suite makes has to be a press a READER could make. The half
    // of that Playwright does not do for us is {@link intoReach} — its own
    // paragraph says what the alternative costs.
    await this.intoReach(target);
    await target[gesture](modifiers === undefined ? {} : { modifiers: [...modifiers] });
    await this.waitForFrame();
  }

  /**
   * PUT A CONTROL WHERE IT CAN BE PRESSED — out from under whatever is pinned
   * over it — and say so loudly when the page will not move far enough.
   *
   * What this exists for is a rescue Playwright performs in silence. A click
   * hit-tests the point it is about to press; when something else is on top,
   * the action is RETRIED, and every attempt re-runs "scroll into view if
   * needed" — so a press that could not land where it was aimed is answered by
   * scrolling the page to wherever the browser had to put it. Nothing says so
   * and the step passes, which is fine until the scenario is about WHERE THE
   * PAGE IS. `zoom_and_navigate.feature`'s scroll restore is: it scrolled to
   * the bottom, pressed a bullet lying under the pinned `kitchen` section
   * heading (`client/Tree.tsx` — a section holds its place while its own
   * branch scrolls past), and under load was rescued to the top before the
   * navigation. The client then remembered 0, restored 0, and had done nothing
   * wrong; the scenario had asked for a press nobody could make, against a
   * position sampled before the rescue.
   *
   * STICKY IS THE TEST, and it is the app's own distinction rather than a
   * guess. Something `sticky` holds its place IN THE FLOW (`AppHeader.tsx`
   * argues that choice for the bar): it is chrome the page scrolls under, it
   * will still be where it is next frame, and moving the page is exactly what
   * a reader does to reach what it covers. Something `fixed` is an overlay
   * over the whole app — the drawer, its scrim, both faces of the chat panel —
   * and scrolling the page out from under one of those is not a reader's
   * answer to it; neither is anything else on top, which is on its way
   * somewhere. Both are left exactly as they were, because waiting for them to
   * go is what Playwright already does, and does correctly.
   *
   * OFF THE SCREEN IS ITS OWN CASE, and it was the hole in the first cut of
   * this: a point outside the viewport has no element at it, `elementFromPoint`
   * answers `null`, and reading that as "nothing on top" sends a control below
   * the fold to the press unexamined — where Playwright scrolls it in, meets
   * whatever is pinned where it landed, and rescues it exactly as before. So
   * the scroll that brings it in is taken here, deliberately, and the cover is
   * measured afterwards, on a control that is actually on the screen.
   *
   * WHICH WAY IS ARITHMETIC, and the room decides it. The control can be moved
   * DOWN the screen (the page scrolls up) or UP it (the page scrolls down),
   * and the shorter of the two is preferred — but only among the ones the page
   * can actually do, which is the whole point at the BOTTOM of a page, where
   * one of the two does not exist and asking for it is a no-op that reads as
   * "the correction did not work".
   *
   * ONE CORRECTION PER READING, and another only while the page MOVED. A
   * pinned box holds one position while the page moves under it, so a
   * correction measured against where things stand either clears the control
   * or tells us nothing will — unless the page itself moved in between, which
   * it does while a conversation FOLLOWS a streaming turn: a row arrives
   * between the reading and the scroll, the follower jumps to the new end,
   * and the correction lands short by exactly that jump. That is a stale
   * reading rather than an unreachable control, so it is read and corrected
   * again.
   *
   * WHAT ENDS IT IS THE PAGE STANDING STILL: a correction that leaves the
   * scroll where it was is a page with nowhere left to go, which is a
   * scenario asking for the impossible. It throws naming what is on top and
   * where the page already is, rather than leaving the page to be scrolled
   * somewhere nobody chose. No clock and no count — the only thing that buys
   * another reading is movement.
   */
  async intoReach(target: Locator, what?: string): Promise<void> {
    const first = await coverOf(target);
    // A control whose centre is off the screen has to be brought in before the
    // question can even be asked — and bringing it in is where it meets what
    // is pinned, so the answer that matters is the one from AFTERWARDS.
    const before = first.offscreen
      ? await this.intoView(target)
      : first;
    if (before.pressable) return;
    // A control inside an inner scroll container (a margin's transcript, a
    // bounded list) is reached by scrolling that container, not the document.
    const inner = await target.evaluate((el) => {
      for (let node: Element | null = el.parentElement; node !== null; node = node.parentElement) {
        const style = getComputedStyle(node);
        if ((style.overflowY === "auto" || style.overflowY === "scroll")
          && node.scrollHeight > node.clientHeight + 1) return true;
      }
      return false;
    });
    if (inner) {
      await target.evaluate((el) => { el.scrollIntoView({ block: "nearest", inline: "nearest" }) });
      await this.waitForFrame();
      const recovered = await coverOf(target);
      if (recovered.pressable) return;
    }
    if (!before.pinned) return;
    // A control inside a `fixed` panel (the plugins drawer, preferences) is
    // not in the page's scroll. Scrolling the document under a sticky header
    // cannot uncover it; a reader scrolls the panel. Try that before asking
    // the page to move, and before calling the press impossible.
    const overlay = await target.evaluate((el) => {
      for (let node: Element | null = el; node !== null; node = node.parentElement) {
        if (getComputedStyle(node).position === "fixed") return true;
      }
      return false;
    });
    if (overlay) {
      await target.evaluate((el) => {
        el.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
      await this.waitForFrame();
      const recovered = await coverOf(target);
      if (recovered.pressable) return;
    }
    let state = before;
    for (;;) {
      const was = state.at;
      await this.page.evaluate((by) => window.scrollBy(0, by), state.clearBy);
      await this.waitForFrame();
      state = await coverOf(target);
      if (state.pressable) return;
      if (!state.pinned || state.at === was) break;
    }
    throw new Error(
      `${what ?? state.control} is under ${state.by}, which is pinned there, ` +
        `and the page will not come out from under it: it is at ${state.at}px ` +
        `of ${state.furthest}px. A press here is a press no reader could make ` +
        `— left alone, Playwright answers one by scrolling the page until it ` +
        `lands, which leaves the reader somewhere nobody chose.`,
    );
  }

  /** …the scroll that brings an off-screen control in, taken HERE and
   *  deliberately rather than left inside Playwright's retry — same call the
   *  press would make, one frame to settle, and then the cover is measured on
   *  a control that is actually on the screen. */
  private async intoView(target: Locator): Promise<Cover> {
    await target.scrollIntoViewIfNeeded({ timeout: POLL_TIMEOUT });
    await this.waitForFrame();
    return await coverOf(target);
  }

  /** Click a node's own control. */
  async clickWithin(id: string, control: string): Promise<void> {
    await this.press(this.within(id, control));
  }

  /**
   * HOLD a finger on something — the gesture a phone opens a row's `•••` menu
   * with, since there is no `•••` drawn to tap (`client/longPress.ts`).
   *
   * Through the DevTools protocol rather than through Playwright, which has a
   * tap and no way to say "and keep it down": `Input.dispatchTouchEvent` goes
   * in at the same place a real finger does, so Chromium's own gesture
   * recogniser sees the press — which is the half that matters here. The
   * client's answer to a long press is only half its behaviour; the other half
   * is the browser's own (the `contextmenu` it raises, the text-selection
   * callout that comes with it, the click a lift synthesises), and a synthetic
   * `pointerdown` dispatched into the page would produce none of it and would
   * pass over exactly the collisions this gesture has to avoid.
   *
   * The hold is the client's own deadline plus a margin: the number is
   * IMPORTED rather than guessed, so raising it there does not quietly turn
   * every scenario here into a tap.
   */
  async hold(target: Locator): Promise<void> {
    await this.holdDown(target);
    await this.letGo();
  }

  /**
   * HOLD a finger, and KEEP IT DOWN — the first half of a touch drag, and the
   * first half of {@link hold} above.
   *
   * The two cannot be one method: a drag is what the finger does AFTER the
   * deadline, so a scenario about one has to be able to stop between them —
   * what the client does at that moment is lift the row
   * (`client/drag/dragging.ts`), which is a state on the page a step can assert
   * before anything has moved. But the deadline is one number and one wait, so
   * the shorter gesture is written in terms of this one rather than beside it.
   */
  async holdDown(target: Locator): Promise<void> {
    this.held = await this.middleOf(target, "held");
    await this.finger("touchStart", this.held);
    await this.page.waitForTimeout(LONG_PRESS_MS + LONG_PRESS_MARGIN_MS);
    await this.waitForFrame();
  }

  /** Move the finger that is already down, in steps rather than in one jump —
   *  a hand makes a path, and a gesture that arrived as a single event would
   *  pass over the frames the affordance is drawn in.
   *
   *  WHERE IT STARTED IS THE WORLD'S, not a step's: a drag is three steps and
   *  the path is measured from the press, so the alternative is a step file
   *  keeping the point in a module-global — one per worker, outliving the
   *  scenario that put it there. */
  async dragFinger(to: Point, steps = 10): Promise<void> {
    const from = this.held;
    assert.ok(from !== undefined, "no finger is down to drag");
    for (let step = 1; step <= steps; step++) {
      await this.finger("touchMove", {
        x: from.x + ((to.x - from.x) * step) / steps,
        y: from.y + ((to.y - from.y) * step) / steps,
      });
      await this.page.waitForTimeout(20);
    }
    await this.waitForFrame();
  }

  /**
   * HOW BIG THE WINDOW IS — the one door a step has to the viewport.
   *
   * Five steps set it in their own words (a phone, a desk, a split, a given
   * width by height), and each reached into `page` to do it. What they have
   * in common is this and nothing else, so the reach lives here and the words
   * stay theirs. A step that also wants a frame drawn after the resize waits
   * for one itself, because which of them needs that is the step's own
   * business.
   */
  async sizeWindow(width: number, height: number): Promise<void> {
    await this.page.setViewportSize({ width, height });
  }

  /**
   * Shrink the viewport until the page has somewhere to scroll TO, and say so
   * if it has not.
   *
   * No fixture in this suite is taller than a screen on its own — the corpora
   * are outlines a person can read inside a scenario — so every scenario about
   * the page MOVING has to make its own room, and two of them do (a phone, and
   * a short laptop). The dimensions are each caller's, because 390px would
   * change the layout a desktop scenario is testing; the ASSERTION is not, and
   * it is the half that gives those steps their value: a fixture that grew past
   * one of the two heights, or a layout that stopped scrolling the document,
   * would otherwise leave the scenario after it passing over nothing.
   */
  async shrinkToScroll(width: number, height: number): Promise<void> {
    await this.sizeWindow(width, height);
    await this.waitForFrame();
    const room = await this.page.evaluate(() => ({
      page: document.documentElement.scrollHeight,
      screen: window.innerHeight,
      at: window.scrollY,
    }));
    assert.ok(
      room.page > room.screen,
      `the outline is ${room.page}px on a ${room.screen}px screen, so there is nothing to scroll`,
    );
    assert.strictEqual(room.at, 0, "this scenario starts at the top of the page");
  }

  /** ...and let it go, which for a drag is the drop. */
  async letGo(): Promise<void> {
    this.held = undefined;
    await this.finger("touchEnd");
    await this.waitForFrame();
  }

  /** Where the finger that is currently down went in, for as long as it is
   *  down. `undefined` between gestures, which is what makes "no finger is down
   *  to drag" an assertion rather than a stale point from the last scenario. */
  private held?: Point;

  /** The `started` a running chip wore when a scenario noted it — memory for
   *  the re-open story in `native_timing.feature`, whose second half asks
   *  "still?" against the first pass, which is a question nothing can pose
   *  without somewhere to keep the answer while the walk goes by. (The drag
   *  case in {@link holdDown} rules the step-file-global out; a member of
   *  this world is one per scenario, which is the shape the drag's comment
   *  asks for.) `undefined` between asks, like every other transience here. */
  clockedStart?: string;

  /**
   * A finger that lands on something and then SCROLLS the page with it.
   *
   * The other half of the long press, and the reason it is a gesture this
   * suite can make: a press that opened a menu under a thumb on its way down
   * the outline would make the whole app unusable, so the scenario that says
   * it does not has to be a real drag — down, moving, up — rather than a tap
   * with a comment.
   */
  async flick(target: Locator): Promise<void> {
    const at = await this.middleOf(target, "flicked");
    await this.finger("touchStart", at);
    // Ten steps over the same span the deadline covers, so the finger is still
    // down when it passes: a drag that finished before the press could fire
    // would prove nothing about the press being dropped.
    for (let step = 1; step <= FLICK_STEPS; step++) {
      await this.page.waitForTimeout(LONG_PRESS_MS / FLICK_STEPS);
      await this.finger("touchMove", {
        x: at.x,
        y: at.y - (FLICK_PX * step) / FLICK_STEPS,
      });
    }
    await this.finger("touchEnd");
    await this.waitForFrame();
  }

  /**
   * A SLOW FINGER ON THE PAGE: down at `at`, moved `by` pixels (down is
   * positive, which scrolls the page back towards its top), a few pixels a
   * frame, and lifted. The pace is the FRAME's, not a clock's: each move is
   * followed by a drawn frame, which is when the browser turns a moved touch
   * into a scroll and dispatches its `scroll` event — the moment a page
   * following its newest words decides whether a hand has taken it.
   */
  async drag(at: Point, by: number, perFrame = 3): Promise<void> {
    await this.finger("touchStart", at);
    const steps = Math.max(1, Math.ceil(Math.abs(by) / perFrame));
    for (let step = 1; step <= steps; step++) {
      await this.finger("touchMove", { x: at.x, y: at.y + (by * step) / steps });
      await this.waitForFrame();
    }
    await this.finger("touchEnd");
    await this.waitForFrame();
  }

  /**
   * Tap SOMEWHERE ELSE, which {@link clickAway} cannot do on a phone: the
   * sidebar it presses is a drawer there, and putting it up first would be
   * pressing something rather than pressing nothing.
   *
   * The page below the tree is that nothing — no control, no navigation. The
   * point is checked against the menu panel because that is the one thing a
   * phone scenario has open over the page, and a "tap outside" that landed
   * inside it would pass by dismissing nothing.
   */
  async tapAway(): Promise<void> {
    const tree = await this.box(this.frontLane().locator(OUTLINE_TREE).first(), "the outline tree");
    const view = this.viewport();
    // Clear of the bottom of the screen, where a phone keeps the agent's strip.
    const at = { x: view.width - 12, y: Math.min(tree.y + tree.height + 24, view.height - 80) };
    const panels = this.page.locator(NODE_MENU_PANEL);
    const panel = (await panels.count()) > 0 ? await panels.first().boundingBox() : null;
    if (panel !== null) {
      assert.ok(
        at.x < panel.x || at.x > panel.x + panel.width || at.y < panel.y ||
          at.y > panel.y + panel.height,
        `tapping away landed inside the open panel (${JSON.stringify(at)} in ${
          JSON.stringify(panel)
        })`,
      );
    }
    // Playwright's own, since this one is an ordinary tap: what the two
    // gestures above need the protocol for is a finger that STAYS down.
    await this.page.touchscreen.tap(at.x, at.y);
    await this.waitForFrame();
  }

  /**
   * The middle of something, waited for and measured — where a finger that
   * means to land on it goes.
   *
   * AND IT HAS TO REACH IT, which a box on screen does not promise. A phone
   * keeps a fixed bar across the foot of the window (the thumbs), so a row
   * scrolled to the last line of the screen is DRAWN there and PRESSED by
   * nothing: `scrollIntoViewIfNeeded` is satisfied by a box inside the
   * viewport, and a finger put in the middle of that box touches the bar. The
   * press then claims nothing, the browser keeps the gesture and scrolls the
   * page with the finger, and the step waiting on what the carry would have
   * armed waits out its whole budget — a failure that says the affordance
   * never appeared and not that the finger missed. Which rows end up under
   * the bar is a question about the page's height, so this is exactly the
   * shape of flake that passes on one machine and fails on another.
   *
   * So the point is HIT-TESTED, the way a thumb tests it by feeling what it
   * touched: when something else is on top, the target is brought to the
   * middle of the screen — the scroll a hand makes to reach it — and tested
   * again. What is still covered then is a real miss, named by what is in the
   * way.
   */
  private async middleOf(target: Locator, what: string): Promise<Point> {
    const middle = async (): Promise<Point> => {
      const box = await this.box(target, `the target being ${what}`);
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    /** What a finger put at `at` would touch instead, or `null` for the
     *  target itself — a child of it counts, since that is what is drawn. */
    const inTheWay = (at: Point): Promise<string | null> =>
      target.evaluate((element, point) => {
        const top = element.ownerDocument.elementFromPoint(point.x, point.y);
        if (top === null) return "nothing — the point is off the screen";
        if (top === element || element.contains(top) || top.contains(element)) return null;
        const named = top.closest("[data-testid]")?.getAttribute("data-testid");
        return named === null || named === undefined
          ? `<${top.tagName.toLowerCase()}>`
          : `<${top.tagName.toLowerCase()}> in "${named}"`;
      }, at);
    let at = await middle();
    const covered = await inTheWay(at);
    if (covered === null) return at;
    await target.evaluate(element => element.scrollIntoView({ block: "center", behavior: "instant" }));
    await this.waitForFrame();
    at = await middle();
    const still = await inTheWay(at);
    assert.equal(
      still,
      null,
      `a finger aimed at the target being ${what} would land on ${still} instead: ` +
        "something is drawn over it, and the gesture would be made on that",
    );
    return at;
  }

  /** One touch event, through the DevTools protocol. The session is opened
   *  once per scenario: a session per press is a round trip per press, and it
   *  is attached to the page rather than to anything a step owns. */
  private async finger(
    type: "touchStart" | "touchMove" | "touchEnd",
    at?: Point,
  ): Promise<void> {
    this.touching ??= await this.context.newCDPSession(this.page);
    await this.touching.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: at === undefined ? [] : [at],
    });
  }
  private touching?: CDPSession;

  /**
   * Press SOMEWHERE ELSE — which is a gesture in its own right, because three
   * things in this app shut when it happens (a row's note, the `•••` menu, the
   * header's popovers).
   *
   * The header's name is that somewhere: it is outside every row's gutter and
   * every panel, and pressing its top-left corner follows no navigation, so
   * what a scenario is left holding afterwards is the dismissal and nothing
   * else.
   */
  async clickAway(): Promise<void> {
    const name = this.page.locator(`${APP_HEADER} h1`).first();
    await name.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    await name.click({ position: { x: 4, y: 4 } });
    await this.waitForFrame();
  }

  /**
   * Put the caret on a node's own control WITHOUT a pointer.
   *
   * `attached` rather than `visible`, and `evaluate` rather than Playwright's
   * own `focus()`: the gutter's controls are `opacity-0` until the row is
   * hovered or something in it is focused, and taking the focus is exactly
   * what a scenario is doing here — waiting for them to be visible first would
   * be waiting for the thing the gesture causes.
   */
  async focusWithin(id: string, control: string): Promise<void> {
    const target = this.within(id, control);
    await target.waitFor({ state: "attached", timeout: POLL_TIMEOUT });
    await target.evaluate((el) => (el as HTMLElement).focus());
    await this.waitForFrame();
  }

  /** A node's OWN title. Nodes nest, so a descendant's title also matches
   *  inside the scope — `.first()` is the node's own because the title is
   *  rendered before the children. */
  nodeTitle(id: string): Locator {
    return this.visibleNode(id).locator(NODE_TITLE).first();
  }

  /** The nodes rendered INSIDE a node — its children, or, for a mirror, the
   *  subtree it stands for. `:visible` because a collapsed node is free to
   *  keep its children in the DOM and hide them, or to drop them entirely;
   *  both are correct, and "the children are hidden" means the same thing to
   *  the person reading the screen either way. */
  visibleChildNodes(id: string): Locator {
    return this.node(id).locator(`${NODE}:visible`);
  }

  /**
   * WHICH PAGE A PANE OF THE PAIR IS SHOWING, by the address drawn on it.
   *
   * One assertion, because two steps make it: `pane {int} is showing {string}`
   * (`olai-plugin-layout`'s `pane_steps.ts`) and `the chat in front is
   * {string}` (`olai-plugin-chat`'s `chats_press_steps.ts`), which is that
   * claim about the pair's right pane. Here rather than in either row's
   * `e2e/`, because a row's steps may not import another row's.
   */
  async paneShows(index: number, href: string): Promise<void> {
    await this.expectAttribute(`${PANE}${attr("data-pane", String(index))}`, "data-href", href, `pane ${index}`);
  }

  /** Wait for something to carry `attribute="expected"`, and say what it
   *  carries instead when it does not. The compound selector is what makes the
   *  wait RETRY — reading the attribute once races every animation frame
   *  between the click and the re-render — and `what` is what the failure
   *  calls the thing, so a step says "node `order`" rather than a selector.
   *
   *  The budget is the interaction one unless a caller says otherwise: an
   *  attribute that is waiting on the NETWORK rather than on a render (a wire
   *  re-dialling through its backoff after a server restart) is a different
   *  scale, and passing `HYDRATION_TIMEOUT` says which one this is. */
  /** Chrome is explicitly outside the retained page lanes. */
  async expectChromeAttribute(selector: string, attribute: string, expected: string, what: string, timeout = POLL_TIMEOUT): Promise<void> {
    return this.expectAttribute(selector, attribute, expected, what, timeout, this.page);
  }

  async expectAttribute(
    selector: string,
    attribute: string,
    expected: string,
    what: string,
    timeout = POLL_TIMEOUT,
    scope: Page | Locator = this.conversationScoped(selector) ? this.page : this.frontLane(),
  ): Promise<void> {
    try {
      await scope
        .locator(`${selector}${attr(attribute, expected)}`)
        .first()
        .waitFor({ state: "attached", timeout });
    } catch {
      const actual = await scope
        .locator(selector)
        .first()
        .getAttribute(attribute, { timeout: 1000 })
        .catch(() => null);
      throw new Error(
        `expected ${what} to have ${attribute}="${expected}", ` +
          `but it is ${actual === null ? "absent" : `"${actual}"`}`,
      );
    }
  }

  /** The other half of {@link expectAttribute}: wait for something to carry
   *  that attribute NOT AT ALL. Absence is an answer a page gives — a node
   *  with no status is a bullet rather than an unfinished task — and it is
   *  waited for the same way, by a selector that only matches once the
   *  attribute is gone, so it retries across the render that removes it. */
  async expectAttributeAbsent(
    selector: string,
    attribute: string,
    what: string,
    timeout = POLL_TIMEOUT,
    scope: Page | Locator = this.conversationScoped(selector) ? this.page : this.frontLane(),
  ): Promise<void> {
    try {
      await scope
        .locator(`${selector}:not([${attribute}])`)
        .first()
        .waitFor({ state: "attached", timeout });
    } catch {
      const actual = await scope
        .locator(selector)
        .first()
        .getAttribute(attribute, { timeout: 1000 })
        .catch(() => null);
      throw new Error(
        `expected ${what} to carry no ${attribute}, but it is ` +
          `${actual === null ? "absent from the page" : `"${actual}"`}`,
      );
    }
  }

  async expectNodeAttribute(
    id: string,
    attribute: string,
    expected: string,
  ): Promise<void> {
    await this.expectAttribute(
      nodeSelector(this.nodeId(id)),
      attribute,
      expected,
      `node "${id}"`,
    );
  }

  /**
   * What a day cell in the month says about ITSELF.
   *
   * Four facts and one helper, because they are one widget: something is dated
   * the day, a document is named for it, it is today, it is the day being read.
   * Each is a `data-` attribute rather than the colour it is painted — the
   * marks are a promise and the palette is a styling decision a refactor may
   * change — and asking them through one method is what keeps a failure saying
   * which day and which fact rather than which selector.
   *
   * Here beside {@link daySelector} and {@link calendarDay} rather than in a
   * step file, because two features ask it now (the journal's three marks and
   * the daily notes' fourth) and the union of facts is the contract: a copy per
   * feature is a union widened twice every time the cell learns to say one more
   * thing.
   */
  async expectDayMark(
    date: string,
    fact: "data-dated" | "data-noted" | "data-today" | "data-open",
    expected: boolean,
  ): Promise<void> {
    await this.openCalendar();
    await this.expectChromeAttribute(
      daySelector(date),
      fact,
      String(expected),
      `the day ${date}`,
    );
  }

  /** The link a day cell always is — every day goes to `/d/<date>`, empty
   *  or not. */
  dayLink(date: string): Locator {
    return this.calendarDay(date).locator("a");
  }

  /** Read a `data-` attribute off a node, waiting for the node first so the
   *  failure says "no node `order`" rather than "expected 'done', got null". */
  async nodeAttribute(id: string, attribute: string): Promise<string | null> {
    const node = this.node(id);
    await node.first().waitFor({ state: "attached", timeout: POLL_TIMEOUT });
    return node.first().getAttribute(attribute);
  }

  /** The served directory this scenario is allowed to write to, or a
   *  diagnostic naming the tag it forgot. Everything that edits a file goes
   *  through here, so "a scenario wrote into the tracked fixtures" is not a
   *  thing that can happen quietly. */
  scratch(): string {
    if (this.served === undefined) {
      throw new Error(
        `this scenario edits the files it is served, so it must be tagged ` +
          `@scratch:${this.corpus} rather than @corpus:${this.corpus} — a shared ` +
          `corpus is one copy of a tracked fixture, served to every other ` +
          `scenario this worker runs`,
      );
    }
    return this.served;
  }

  /** Replace one file of the served directory, as a person or a `git pull`
   *  would. The store notices on its own; nothing here tells it to look. */
  writeServed(file: string, contents: string): void {
    const target = path.join(this.scratch(), file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents.endsWith("\n") ? contents : `${contents}\n`);
  }

  /** What one served outline HOLDS, as the records on disk — the read half of
   *  `writeServed`, and here for the same reason: everything that touches the
   *  served directory goes through `scratch()`, so a scenario reading (or
   *  writing) the tracked fixtures is not a thing that can happen quietly. */
  servedNodes(file: string): ReadonlyArray<Record<string, unknown>> {
    return fs
      .readFileSync(path.join(this.scratch(), file), "utf8")
      .split("\n")
      .filter((line) => line.trim() !== "")
      .map((line) => JSON.parse(line) as Record<string, unknown>);
  }

  /**
   * The same records, off a file the served set MAY NOT HOLD YET — the reader
   * every assertion that WAITS for something to arrive in one goes through.
   *
   * Some writes in this app mint the file they land in: `archive` writes
   * `_olai/Trash.olai` the first time anything is put away. A scenario polling
   * for a node to ARRIVE there is polling for the FILE too, and a reader that
   * threw would fail on the first poll — at speed it usually does not, under
   * load it does, and what the failure then names is an ENOENT out of a helper
   * rather than the claim that was being made. Nothing written yet is "nothing
   * there yet", which is safe here precisely BECAUSE every caller waits: a
   * file that never arrives still fails, as the assertion it was making.
   *
   * ENOENT and nothing else. A line that is not JSON, or a directory where a
   * file should be, is a fault this suite reports rather than polls through.
   *
   * A step that WRITES the served directory calls {@link servedNodes} instead:
   * there, a missing file is a scenario naming something its corpus does not
   * hold, and it should say so the moment it is asked.
   */
  servedNodesSoFar(file: string): ReadonlyArray<Record<string, unknown>> {
    try {
      return this.servedNodes(file);
    } catch (cause) {
      if ((cause as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw cause;
    }
  }

  /** One more record at the end of a served outline, as another writer would
   *  leave it — a `git pull`, the agent, a second tab.
   *
   *  APPENDED rather than written whole, which is the whole point of it having
   *  its own method: `writeServed` replaces the file, so a scenario using it
   *  mid-run would also undo whatever the keys under test have just done. What
   *  these scenarios are about is a page meeting a set that moved UNDERNEATH
   *  it. */
  appendServed(file: string, record: Record<string, unknown>): void {
    const lines = this.servedNodes(file).map((node) => JSON.stringify(node));
    this.writeServed(file, [...lines, JSON.stringify(record)].join("\n"));
  }

  /** One more LINE at the end of a served document, which is the same door
   *  {@link appendServed} is one file-kind over: a `.md` is a text, not a set
   *  of records, so it appends a line rather than a JSON object.
   *
   *  It exists for the same reason that one does — a rewrite would undo
   *  whatever else the scenario has done — and for a second: a scenario whose
   *  subject is a file CHANGING under an open page has to say what changed in
   *  one line, or the feature carries two copies of a long document that a
   *  future editor must keep identical by hand. */
  appendServedLine(file: string, line: string): void {
    const held = fs.readFileSync(path.join(this.scratch(), file), "utf8");
    this.writeServed(file, `${held}\n${line}\n`);
  }

  removeServed(file: string): void {
    fs.rmSync(path.join(this.scratch(), file));
  }

  /** Ask git about the served directory — for the `@git` scenarios, whose
   *  subject is what ends up in the log. Read-only by convention: what puts a
   *  commit there is the app, which is the whole thing under test. */
  git(...argv: ReadonlyArray<string>): string {
    return execFileSync("git", [...argv], {
      cwd: this.scratch(),
      encoding: "utf8",
    });
  }

  /**
   * Somewhere for this scenario's repository to PUSH to — a bare repository in
   * a temp directory, wired up as `origin` with the branch tracking it.
   *
   * A real remote rather than a stub, for the reason the served directory is a
   * real repository: what is under test is what git does, and the whole point
   * of the push button is that a person never has to check by hand whether it
   * worked. A local bare clone is the smallest thing that can be checked
   * afterwards, and it needs no network.
   */
  giveRemote(): string {
    const bare = fs.mkdtempSync(path.join(os.tmpdir(), "olai-e2e-remote-"));
    execFileSync("git", ["init", "--quiet", "--bare", "--initial-branch", "main"], {
      cwd: bare,
      stdio: "ignore",
    });
    this.git("branch", "--move", "main");
    this.git("remote", "add", "origin", bare);
    this.git("push", "--quiet", "--set-upstream", "origin", "main");
    this.remote = bare;
    return bare;
  }

  /**
   * Somebody else's commit, landed on the remote — which is what a DIVERGENCE
   * is, and the only shape of conflict a single user with two machines ever
   * meets.
   *
   * A clone, a commit and a push, so what the served repository is up against
   * is a real non-fast-forward rather than a simulated refusal: the words the
   * app then shows are git's own, and those are the words being asserted.
   */
  advanceRemote(subject: string, change?: { readonly file: string; readonly content: string }): void {
    const remote = this.remote;
    if (remote === undefined) {
      throw new Error("this scenario has no remote — say the repository has one first");
    }
    const work = fs.mkdtempSync(path.join(os.tmpdir(), "olai-e2e-other-"));
    const run = (...argv: ReadonlyArray<string>): void => {
      execFileSync("git", [...argv], { cwd: work, stdio: "ignore" });
    };
    execFileSync("git", ["clone", "--quiet", remote, work], { stdio: "ignore" });
    if (change !== undefined) {
      fs.writeFileSync(path.join(work, change.file), change.content);
      run("add", change.file);
      run(
        "-c",
        "user.email=someone@olai.invalid",
        "-c",
        "user.name=somebody else",
        "commit",
        "--quiet",
        "--no-verify",
        "-m",
        subject,
      );
    } else {
      run(
        "-c",
        "user.email=someone@olai.invalid",
        "-c",
        "user.name=somebody else",
        "commit",
        "--allow-empty",
        "--quiet",
        "--no-verify",
        "-m",
        subject,
      );
    }
    run("push", "--quiet");
  }

  /** What the bare remote holds, once this scenario has given itself one. */
  remoteGit(...argv: ReadonlyArray<string>): string {
    if (this.remote === undefined) {
      throw new Error("this scenario has no remote — give it one first");
    }
    return execFileSync("git", [...argv], { cwd: this.remote, encoding: "utf8" });
  }

  /** Plant the no-reload sentinel. */
  async markPage(): Promise<void> {
    await this.page.evaluate((key) => {
      (window as unknown as Record<string, unknown>)[key] = true;
    }, NO_RELOAD_MARK);
  }

  /** How big the WINDOW is — the other half of {@link box}, and the thing
   *  every "is it on screen" assertion is measured against.
   *
   *  Playwright answers `null` when a context was made with no viewport at
   *  all, which no context here is (`support/hooks.ts` gives every one of them
   *  an explicit size). So the null is not a case to carry — it is a fact
   *  about a suite that has been mis-set up, and the honest thing to do with
   *  it is fail saying so. Nine step files had each written that same two-line
   *  ask-and-assert for itself, which is well past the three or four that put
   *  a helper here rather than in a step file. */
  viewport(): { readonly width: number; readonly height: number } {
    const size = this.page.viewportSize();
    assert.ok(size !== null, "this scenario has no viewport size");
    return size;
  }

  /** Where something is on screen, and how big.
   *
   *  The one measurement these features take, and they take it for one reason:
   *  a target a finger has to hit is a SIZE, and no attribute can carry it —
   *  it is the sum of a font, a padding and a breakpoint, so the only honest
   *  way to ask is to measure what the browser laid out. An element that is
   *  not there, or is not laid out at all, has no box, and that is a different
   *  failure from a box that is too small. */
  async box(locator: Locator, what: string): Promise<Box> {
    await locator.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    const box = await locator.boundingBox();
    if (box === null) throw new Error(`${what} is not laid out, so it has no box`);
    return box;
  }

  /** What the browser says is AT a point, named the way the page names it: the
   *  nearest enclosing `data-testid`, the tag when nothing on that branch has
   *  one, or `"nothing"`.
   *
   *  The other half of {@link box}, and it exists because a bounding box cannot
   *  answer the question the sticky chrome is about. A bar or a column that
   *  something else paints over is still laid out exactly where it should be,
   *  still `visible` to Playwright, and still not what a pointer would reach —
   *  so a z-layer defect passes every geometric assertion there is. Three
   *  features ask this (the header's layer, the drawer's over the burger, the
   *  pinned rail's), which is why it lives here rather than a third time in a
   *  step file. */
  async topmostTestidAt(x: number, y: number): Promise<string> {
    return await this.page.evaluate(
      ({ x, y }) => {
        const element = document.elementFromPoint(x, y);
        return (
          element?.closest("[data-testid]")?.getAttribute("data-testid") ??
          element?.tagName ??
          "nothing"
        );
      },
      { x, y },
    );
  }

  /** The same question asked of the MIDDLE of something, which is what every
   *  caller wants: the point a reader would aim at. */
  async topmostTestidOver(locator: Locator, what: string): Promise<string> {
    const box = await this.box(locator, what);
    return await this.topmostTestidAt(box.x + box.width / 2, box.y + box.height / 2);
  }

  /** Every match, measured — in ONE round trip.
   *
   *  A step that asks "is every one of these big enough" asks about ten or
   *  thirty elements, and asking Playwright for each box in turn is two
   *  blocking round trips per element. `evaluateAll` reads them all in a
   *  single pass of the page's own layout, which is also the only pass: the
   *  rects come from one flush rather than one per element. */
  async boxes(locator: Locator, what: string): Promise<ReadonlyArray<Box>> {
    await locator.first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    const boxes = await locator.evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      }),
    );
    if (boxes.length === 0) throw new Error(`no ${what} is on screen to measure`);
    return boxes;
  }

  /** Ask the server for something the PAGE does not render: the manifest, an
   *  icon. Through the browser context, so it goes to the same origin with the
   *  same base URL the page has.
   *
   *  The body comes back as BYTES. Half of what this fetches is PNG, and
   *  decoding 120KB of it as UTF-8 to find out that it is not empty would be
   *  the assertion paying for a string nothing reads. */
  async fetch(path: string): Promise<{
    readonly status: number;
    readonly contentType: string;
    readonly body: Buffer;
  }> {
    const response = await this.page.request.get(path);
    return {
      status: response.status(),
      contentType: response.headers()["content-type"] ?? "",
      body: await response.body(),
    };
  }

  /** What this BROWSER is keeping under a preference key, straight out of its
   *  storage.
   *
   *  Four features now ask it — the theme, the panel widths, what a page does
   *  with finished work, and what is folded — and each had spelled the same
   *  `evaluate` round trip for itself. Here for the reason `documentBody` is:
   *  more than one step file asks, and passing the key THROUGH `evaluate`
   *  rather than closing over it is the mistake this stops anybody making a
   *  fifth time (the browser context has no access to this process's scope).
   *
   *  `page` is a parameter for the scenarios about a SECOND tab, which read the
   *  same origin's storage from another document. */
  stored(key: string, page: Page = this.page): Promise<string | null> {
    return page.evaluate((name) => localStorage.getItem(name), key);
  }

  /** Poll until `check` holds, or fail saying what was being waited for.
   *
   *  Playwright's own locators already retry, so this is only for the
   *  assertions a selector cannot express — "this text has CHANGED", "that
   *  element is gone" — which is most of what a live page has to be asked. */
  async waitUntil(
    check: () => Promise<boolean>,
    describe: string,
    timeout = POLL_TIMEOUT,
  ): Promise<void> {
    const deadline = Date.now() + timeout;
    for (;;) {
      if (await check()) return;
      if (Date.now() >= deadline) {
        throw new Error(`timed out after ${timeout}ms waiting until ${describe}`);
      }
      await this.page.waitForTimeout(100);
    }
  }

  /** THE WIRE IS LIVE AND THE PAGE TAKES INPUT: the connection card says
   *  `live` and the plugin card is down. Turning a plugin on or off, or
   *  approving one, changes the roster, and while the page changes which
   *  plugins it runs the plugin card is up and every key and press is stopped
   *  (`@olai/web`'s `client/connection/PluginChange.tsx`). A change that
   *  moves no surface keeps the socket, and one that moves a surface keeps it
   *  until its replacement is open (kolu's `conn.redial`); the moved
   *  plugin's own feeds starting again can read `degraded` for a moment. A
   *  settings change that mounts a surface-serving plugin again, or the
   *  sign-in provider again, refreshes the socket and reads `reconnecting`
   *  for a moment (`@olai/web`'s `refreshesConnection`). A step that causes any of
   *  these ends here, so the step after it is not pressing into the card or a
   *  connection still settling.
   *
   *  ONLY `live` WITH THE CARD DOWN PASSES, and a failure says what the
   *  connection card said instead: its last `data-connection`, and for
   *  `degraded` the health dot's `aria-label`, its own sentence for what is
   *  wrong (`Partly connected` and the readouts beside it), or that it was
   *  `live` with the plugin card still up. The dot is drawn in every shape of
   *  the app; the readout that lists the stopped streams by name is drawn
   *  only inside its open popover on a desktop. The cards are read where they
   *  are, never waited for — a read with no limit on a card that has left the
   *  document would never return — so a page with no card is reported as
   *  that at the deadline. */
  async connectionLive(describe = "the wire to be live", timeout = HYDRATION_TIMEOUT): Promise<void> {
    let seen = "no connection card in the document"
    try {
      await this.waitUntil(async () => {
        seen = await this.connectionSeen()
        if (seen !== "live") return false
        if (!(await this.pluginCardUp())) return true
        seen = "live, with the plugin card still up"
        return false
      }, describe, timeout)
    } catch (error) {
      throw new Error(`${error instanceof Error ? error.message : String(error)}; the connection card last said: ${seen}`)
    }
  }

  /** Whether the plugin card is up right now, read without waiting. */
  async pluginCardUp(): Promise<boolean> {
    const card = this.wholeWindow().locator(PLUGIN_CHANGE).first()
    if ((await card.count()) === 0) return false
    return await card.isVisible()
  }

  /** What the connection card says right now, read without waiting: its
   *  `data-connection`, with the health dot's `aria-label` beside a
   *  `degraded`, or that no card is drawn. */
  private async connectionSeen(): Promise<string> {
    // COUNTED, THEN READ: a card that was just counted answers at once, and
    // one that left in between costs a second, not the whole deadline.
    const now = { timeout: 1_000 }
    const card = this.wholeWindow().locator(OFFLINE).first()
    if ((await card.count()) === 0) return "no connection card in the document"
    const state = await card.getAttribute("data-connection", now).catch(() => null)
    if (state === null) return "a connection card with no state"
    if (state !== "degraded") return state
    const dot = this.wholeWindow().locator(HEALTH).first()
    const said = (await dot.count()) === 0 ? null : await dot.getAttribute("aria-label", now).catch(() => null)
    return said === null ? "degraded" : `degraded (${said})`
  }

  /** Where a `.html` preview's frame was pointed when a scenario looked, so a
   *  later step can claim the frame was NOT re-pointed by something that
   *  happened elsewhere. The address carries the component's own visit counter
   *  (`client/document/Hypertext.tsx`), so "the same address" is exactly "the
   *  frame was not navigated" and nothing weaker. */
  previewPointedAt?: string;

  /** The paper the page was painted in before a theme was picked. The only
   *  colour any scenario holds on to, and it is compared against itself: what
   *  a palette's paper IS is a design decision, and that it CHANGED is the
   *  claim. */
  paperBefore?: string;

  /** The focus ring the caret's control wore before a preference was set, and
   *  the overflow bar before one was. Both for the paper's reason: what a ring
   *  or a thumb IS is a design decision, and that it CHANGED when the reader's
   *  screen asked it to is the claim (the theme row's
   *  `e2e/steps/forced_colours_steps.ts`). */
  ringBefore?: { style: string; width: number; colour: string };
  scrollbarBefore?: string;
  /** A box taken BEFORE something replaced what was inside it, for the
   *  scenarios that claim the swap changed nothing about it — the markdown
   *  renderer landing under a note, and under a tree row's title
   *  (`olai-plugin-markdown`’s `e2e/steps/markdown_steps.ts`). Compared against itself, like the
   *  paper above: WHICH of its numbers is the claim belongs to the step that
   *  reads it, and no number in it is a fact about this app anybody wrote
   *  down. */
  blockBefore?: Box;

  /** The URLs that left this server. Normally empty and it must stay that way:
   *  the bundle, the stylesheet and the syntax highlighter are all shipped by
   *  the server someone pointed at their own outlines, and a request to
   *  anywhere else is a page telling a third party what is being read.
   *  `data:` is not a request to anywhere. */
  offSite(): ReadonlyArray<string> {
    return this.requests.filter(
      (url) => !url.startsWith(this.baseUrl) && !url.startsWith("data:"),
    );
  }

  /** Where in `requests` a scenario started watching, or `undefined` while
   *  none is. */
  private askedFrom?: number;

  /** Start watching what the page asks for, so a later step can claim that a
   *  gesture reached the network — or did not. A MARK into the one recording
   *  rather than a second listener. */
  watchRequests(): void {
    this.askedFrom = this.requests.length;
  }

  /** What it has asked for since, or the diagnostic for a step that forgot to
   *  start watching — an empty list would otherwise read as a pass. */
  requestsWatched(): ReadonlyArray<string> {
    if (this.askedFrom === undefined) {
      throw new Error(
        "nothing is watching what the page asks for; a step has to start " +
          "watching before the gesture it is making a claim about",
      );
    }
    return this.requests.slice(this.askedFrom);
  }

  /** Is the sentinel still there? False after any navigation. */
  async pageStillMarked(): Promise<boolean> {
    return this.page.evaluate(
      (key) => (window as unknown as Record<string, unknown>)[key] === true,
      NO_RELOAD_MARK,
    );
  }
}

setWorldConstructor(OlaiWorld);
