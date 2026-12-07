/**
 * Lifecycle: one browser for the whole run, one server per fixture corpus, one
 * fresh context and page per scenario.
 *
 * The one structural decision here is the CORPUS. A scenario says which
 * directory of fixture outlines it wants served with a `@corpus:<name>` tag,
 * and the matching server is started the first time some scenario asks for it
 * and then kept for the rest of the run. That is what lets the error-view
 * features exist at all: a server that has loaded a broken set cannot also be
 * serving a good one, and starting a server per SCENARIO would pay a process
 * spawn for every step file in the suite. Lazy plus cached gives one spawn per
 * corpus actually exercised — a run of `packages/plugins/outlines/e2e/features/see_the_outline.feature`
 * never boots the broken servers.
 *
 * A `@scratch:<name>` tag is the other half, and the reason it exists is the
 * live store: those scenarios EDIT the files while the server is watching them.
 * A shared corpus cannot survive that (the next scenario would inherit the
 * edit) and neither can the repository (the fixtures are tracked). By default
 * each scratch scenario gets a fresh copy and a server of its very own, both
 * thrown away afterwards.
 *
 * Features opt into sharing with `@share-scratch` (see `support/scratch.ts`):
 * one copy and one server per feature per worker. After each sharing scenario
 * in-flight writes drain, the tree is restored to the fixture, and the
 * server re-reads (`POST /olai/resync`), so overlapping writers share too. A
 * restore that cannot put the tree back fails naming the files. A scenario
 * restore cannot make true (it restarts the server) keeps a private copy with
 * `@own-scratch`. Sharing never crosses workers — the lock is still one olai
 * per directory.
 *
 * WHAT A SHARED SERVER SERVES is a per-WORKER copy of the tracked corpus, never
 * the tracked directory itself, and that is not tidiness. `--parallel` is one
 * process per worker, each with its own `servers` map, so four workers asking
 * for `good` are four olai — and one olai per directory is now enforced by the
 * kernel (`packages/server/src/lock.ts`, "one brain per vault"): the second
 * worker's server would REFUSE to boot and every scenario behind it would fail
 * in its `Before`. A copy per worker is what makes each of those a directory of
 * its own, which is what the lock is asking for and what a parallel harness
 * should have been doing anyway — before this, a scenario that wrote where it
 * should not have was writing into the repository's tracked fixtures.
 *
 * ## WHY EVERY TAG IS READ HERE, in the package the tag's row does not own
 *
 * The suite is split by owner: a row keeps the features it promises and the
 * steps that drive its own surface. So a reader who sees `@git:repo` read in
 * this file, and `@kolu`, and `@alerts`, and `@zone:`, is entitled to ask why
 * git's tag is not read in `packages/plugins/git/e2e/`. The answer is the one
 * rule this file exists to keep, and it is about LIFETIME rather than about
 * subject matter.
 *
 * EVERY ONE OF THESE TAGS SHAPES A RESOURCE THIS MODULE CREATES, and it has to
 * be read before the creation. `@git:…` and `@rows:…` decide how the server is
 * SPAWNED — the repository it is pointed at, the plugins it composes — and
 * `@fetch:<engine>` decides WHERE IT DOWNLOADS an agent from, which is an
 * index this module serves and hands over as a variable; all of it is decided
 * once, in `serverFor`/`ownCopy`, before any step runs. `@phone`,
 * `@zone:`, `@alerts` and `@paints` decide how the browser CONTEXT is made and
 * what init script is in place before the app's first paint; `@wire` arms a
 * listener on the page before the first socket opens. A cucumber `Before` hook
 * registered by a plugin's step file runs AFTER this one — hooks fire in
 * registration order, which is import order, which is the profile's glob order
 * — so by the time a row's hook could speak, the server is up, the context is
 * made and the boot has painted. A row that "owned" its tag there could only
 * mutate what this file had already decided, and the two would disagree the
 * first time a scenario carried both.
 *
 * That is a Cordis reading rather than a convenience: THE OWNER OF A RESOURCE
 * READS THE ARGUMENTS THAT SHAPE IT. This module owns the run's browser, the
 * per-corpus servers and the per-scenario context, with an explicit
 * `BeforeAll`/`Before`/`After`/`AfterAll` lifetime around each; a tag is an
 * argument to those constructors. What a ROW owns is what a row creates — its
 * selectors, its steps, its features — and none of those exist before the
 * page does.
 *
 * The one thing that did move is the part with no lifetime in it: the NAMES.
 * `support/storage_keys.ts` carries the two rows' preference keys the panel's
 * steps assert on, because a name is not a resource.
 */
import { writeFixturePolicy } from "@olai/bundle/testlib";
import { FAKES_ROSTER } from "@olai/bundle/e2e-fakes";
import type { Fake } from "./fake.ts";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import type { EventEmitter } from "node:events";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import { programOf } from "./engine_tags.ts";
import { installReaper, killProcessGroup, reap } from "./reaper.ts";

import { After, AfterAll, AfterStep, Before, BeforeAll, BeforeStep, Status } from "@cucumber/cucumber";
import { findLogfmt } from "@olai/log/testlib";

import { chromium } from "playwright";
import type { Browser } from "playwright";

import { downloadsEnv, standInIndex, stopStandInIndex } from "olai-plugin-agent-distro/testlib";
import { ALERTS, recordAlerts } from "./alerts.ts";
import { BROWSER_ARGS } from "./browser.ts";
import { LAN_RESOLVER_ARG } from "./lan.ts";
import { type LivePadi, startPadi } from "olai-plugin-kolu/appliance/testlib";
import { type LiveOdu, startOduService } from "olai-plugin-odu/appliance/testlib";
// THE MAIL ROW'S TWO FAKES AND ITS FOUR DOORS. All of it comes off the plugin's
// appliance door, like odu's and kolu's: the starters, which take the NAME a
// `@mail-*` tag carried and resolve it against the row's own tables, the names
// a spawn must set or strip, and the two credential VALUES `@mail-doors` puts in
// them. Which fixture a name stands for — and what a door is called — is this
// row's vocabulary, so the harness holds no copy of either.
import { DOOR as MAIL_DOOR, DOORS as MAIL_DOOR_NAMES, DOOR_VALUES, startFakeGoogle, startFakeHimalaya } from "olai-plugin-mail/appliance/testlib";
// THE GOOGLE ROW'S FAKE AND ITS THREE VARIABLES, off its own appliance door on
// mail's reasoning: the starter takes the NAME a `@google:` tag carried, and the
// variable names and credential values are the row's vocabulary.
import { DOOR as GOOGLE_DOOR, DOOR_VALUES as GOOGLE_DOOR_VALUES, startFakeGoogle as startGoogle } from "olai-plugin-google/appliance/testlib";
import { ILLEGIBLE_PX, PAINTS, recordPaints, WAITING } from "./paints.ts";
import {
  alreadyShared,
  DEFAULT_CORPUS,
  filesOf,
  requestOf,
  restartGate,
  restoreShared,
  unrestoredError,
} from "./scratch.ts";
import {
  AFTER_SHARE_TIMEOUT,
  consoleError,
  SCENARIO_SETUP_TIMEOUT,
  SERVER_START_TIMEOUT,
} from "./world.ts";
import type { GitMode } from "./world.ts";
import type { OlaiWorld } from "./world.ts";
import { FAST_NODE_IDLE_MS } from "./node_idle.ts";
import { FAST_SLEEP } from "./sleep_fast.ts";
import {
  holdPort,
  isolateEnv,
  releasePort,
  spawnFingerprint,
  stateHomeIn,
  workerId,
} from "./workers.ts";
import { clientHandsOver, expectedClient, keepFindings, listenForSolid, solidVerdict } from "./solid_diagnostics.ts";

const FIXTURES = path.resolve(import.meta.dirname, "..", "fixtures");

/**
 * WHERE A FAILURE'S EVIDENCE SURVIVES — outside the tree the run is deleted
 * with, and under a name no second attempt can take.
 *
 * ## The boundary this is written against
 *
 * Odu runs a leg in a COPY of the worktree (`/tmp/odu/olai/<sha>-<pid>-<hash>`)
 * and exports exactly one thing from it: the leg's stdout, to
 * `.ci/<sha>/<platform>/<leg>.log`. There is no artifact interface — `odu
 * logs <node>` is the whole of it — and the path is keyed by SHA ALONE, so a
 * second attempt on the same commit OVERWRITES the first. That is not a
 * hypothetical: a CI failure on this branch was lost exactly that way, by a
 * re-run made to find out whether it was a flake.
 *
 * So evidence goes to two places, and neither of them is the run's own tree:
 *
 *   - **stdout**, in a compact block, because stdout is what the runner
 *     exports and it is therefore the one thing a reviewer can always read.
 *   - **a directory outside the sandbox**, for what does not belong in a log:
 *     the screenshot, and the whole of the page's error console.
 *
 * `OLAI_E2E_EVIDENCE` names that directory; the default is the XDG state home,
 * which is a per-user place for exactly this and is not swept with the run.
 */
const EVIDENCE = process.env["OLAI_E2E_EVIDENCE"] ?? path.join(
  process.env["XDG_STATE_HOME"] ?? path.join(os.homedir(), ".local", "state"),
  "olai", "e2e-evidence",
);

/**
 * ONE DIRECTORY PER ATTEMPT, and the name is what makes a re-run additive.
 *
 * Odu's sandbox is already named `<sha>-<pid>-<hash>`, which is precisely the
 * identity wanted — the commit, and a token no second attempt repeats — so it
 * is used when the run is in one. Outside Odu there is no such name, and the
 * clock and the process supply one.
 */
const ATTEMPT = process.env["OLAI_E2E_ATTEMPT"] ?? (() => {
  // WITHOUT A RUNNER TO NAME IT, the sandbox already carries the identity
  // wanted — Odu's copy is `<sha>-<pid>-<hash>` — and a direct run gets the
  // clock and the process instead.
  const named = path.basename(path.resolve(import.meta.dirname, "..", "..", ".."));
  return /^[0-9a-f]{7,40}-\d+-[0-9a-f]+$/.test(named)
    ? named
    : `local-${new Date().toISOString().replace(/[:.]/g, "-")}-${process.pid}`;
})();

/** What the current step is, so a failure can say which one it was. Cucumber's
 *  `After` is handed the scenario's result and not the step that produced it. */
let failingStep: string | undefined;

/** How many failures this worker has kept, so two of them cannot take one
 *  name even where Cucumber's ids are unavailable. */
let failures = 0;


AfterStep(function (this: OlaiWorld, step) {
  if (step.result.status === Status.FAILED) failingStep = step.pickleStep?.text;
});

/** The step a Solid finding is stamped with (`./solid_diagnostics.ts`). */
BeforeStep(function (this: OlaiWorld, step) {
  this.currentStep = step.pickleStep.text;
});

/**
 * KEEP WHAT A FAILURE LEFT — and never fail because keeping it failed.
 *
 * Every arm is caught separately: a screenshot that cannot be taken must not
 * cost the page errors beside it, and none of it may change the scenario's
 * status. A run that turned a red scenario green by mishandling its own
 * evidence would be the worst possible bug in this file.
 */
const keepEvidence = async (world: OlaiWorld, scenario: {
  readonly pickle: { readonly id?: string; readonly name: string; readonly uri: string };
  readonly testCaseStartedId?: string;
  readonly result?: { readonly message?: string };
}): Promise<void> => {
  const name = scenario.pickle.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    || "scenario";
  const worker = process.env["CUCUMBER_WORKER_ID"] ?? "0";
  /**
   * THE NAME IS PER EXECUTION, and a title is not enough to make one.
   *
   * Two features in this tree carry the identical scenario title ("A write
   * that landed with something to say says it here too"), a Scenario Outline's
   * examples all share theirs, and a retry runs the same case twice. Named by
   * worker and title alone, the second failure in an attempt silently replaced
   * the first — a review reproduced exactly that, with those two real
   * scenarios.
   *
   * So the stem carries the CASE (Cucumber's pickle id, which is distinct per
   * example) and the EXECUTION (`testCaseStartedId`, distinct per retry), with
   * the feature's own file in front of the title so a reader can tell the two
   * same-named scenarios apart without decoding an id. A counter closes the
   * last gap: if either id is ever absent, two failures still cannot collide.
   */
  const feature = path.basename(scenario.pickle.uri).replace(/\.feature$/, "");
  const runs = String(++failures).padStart(3, "0");
  const execution = (scenario.testCaseStartedId ?? scenario.pickle.id ?? "").slice(0, 8);
  const stem = [`${worker}-${runs}`, feature, name, execution].filter((one) => one !== "").join("-");
  const url = (() => { try { return world.page?.url() ?? "no page"; } catch { return "unreadable"; } })();
  const errors = world.errors ?? [];
  // ONE LINE PER FACT, prefixed, so a reviewer can grep a 300,000-line shard
  // log for it once the recipe has printed the file.
  const said = [
    `olai-e2e-evidence: scenario ${JSON.stringify(scenario.pickle.name)} (${scenario.pickle.uri})`,
    `olai-e2e-evidence: step ${JSON.stringify(failingStep ?? "unknown")}`,
    `olai-e2e-evidence: url ${url}`,
    // THE PAGE ERRORS EVEN THOUGH NOBODY ASSERTED THEM: `there should be no
    // page errors` is the last step of nearly every scenario, so a failure
    // before it SKIPS the one step that would have printed these.
    `olai-e2e-evidence: page errors ${errors.length}`,
    ...errors.map((one, at) => `olai-e2e-evidence:   [${at}] ${one.replaceAll("\n", " ")}`),
    `olai-e2e-evidence: kept in ${path.join(EVIDENCE, ATTEMPT)}`,
  ];
  // `process.stderr` AND NOT `console.log`: Cucumber captures a hook's console
  // into the scenario's attachments, and the formatter this suite runs does not
  // print those — so a block written the ordinary way reached nobody, which is
  // the one failure mode this whole function exists to avoid. The runner
  // exports the leg's stream; this writes to it.
  const dir = path.join(EVIDENCE, ATTEMPT);
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${stem}.txt`), [
      ...said,
      `olai-e2e-evidence: error ${scenario.result?.message ?? "none recorded"}`,
    ].join("\n") + "\n");
  } catch (cause) {
    process.stderr.write(`olai-e2e-evidence: could not write the failure note: ${String(cause)}\n`);
  }
  // INDEPENDENTLY OF THE SCREENSHOT, and before it: the server's own output is
  // what distinguishes an intermediate valid revision from a reset, and a
  // failure that could not be photographed is exactly the failure whose log is
  // wanted most. A page that has gone will not screenshot; the log is already
  // in hand.
  try {
    const printed = world.serverLog?.text ?? "";
    if (printed !== "") fs.writeFileSync(path.join(dir, `${stem}.server.log`), printed);
  } catch (cause) {
    process.stderr.write(`olai-e2e-evidence: could not write the server log: ${String(cause)}\n`);
  }
  try {
    await world.page?.screenshot({ path: path.join(dir, `${stem}.png`), fullPage: true });
  } catch (cause) {
    process.stderr.write(`olai-e2e-evidence: could not capture the screenshot: ${String(cause)}\n`);
  }
};

/**
 * THE FAKES — every engine's scripted substitute, loaded from the generated
 * roster as the one place this harness goes from "a scenario's tags" to "the
 * environment a spawned server sees" (section 13.3). Descriptors rather than
 * directories: nothing here names an engine's knob, executable or search
 * path; each plugin's `e2e/fake` declares those behind its own door, and the
 * roster enumerates them in `olai.yml` row order.
 *
 * The real Claude adapter is for driving this by hand. It needs a model, a
 * network and an account, and a CI lane can afford none of the three. The
 * scripted substitutes that stand in for it — and for the other engines —
 * are dumb and deterministic on purpose: everything is reached here through
 * this one list, so which fakes a server sees is a property of the scenario
 * rather than of the laptop the run is on.
 */
const FAKES: ReadonlyArray<Fake> = await Promise.all(
  FAKES_ROSTER.map((row) => row.load().then((module) => module.fake)),
);

/** The default agent: the first roster row with an adapter (the `olai.yml`
 *  row order already puts it first, so this file names nobody). It is on for
 *  every scenario, pointed at its executable — except `@no-agent`, which
 *  starts the server with no agent at all. */
const DEFAULT_AGENT: Fake | undefined = FAKES.find((fake) => fake.adapter !== undefined);

/** A scenario's tag list, as the words of the fakes its server guesses at:
 *  every `@<word>` a roster row answers to. Derived once and carried on the
 *  world, because a restarted server comes up with the same fakes it first
 *  booted with — which is the whole claim a restart scenario makes. `agent`
 *  stays its own boolean: "no agent at all" is a state a person should never
 *  reach by following a documented launch path, so it is not a word on the
 *  roster but the absence of all of them. */
const fakesOf = (
  tags: ReadonlyArray<{ readonly name: string }>,
): ReadonlyArray<string> => {
  const on = new Set(tags.map((tag) => tag.name));
  return FAKES.flatMap((fake) => [fake.word, ...(fake.variants ?? [])].filter((word) => on.has(`@${word}`)));
};

/** The engine words a repeatable `@<tag>:<word>[,<word>]` list named, in the
 *  roster's own order.
 *
 *  A word no roster row answers to THROWS, unlike {@link fakesOf}'s silent
 *  fold: `@opencode` on a serve with no opencode is a scenario about an
 *  engine that is not there, and `@fetch:opencodr` is a typo that would
 *  otherwise make a fetching scenario quietly not fetch and pass. */
const votedWords = (
  tags: ReadonlyArray<{ readonly name: string }>,
  tag: RegExp,
  said: string,
): ReadonlyArray<string> => {
  const named = new Set(
    tags.flatMap((one) => tag.exec(one.name)?.[1]?.split(",") ?? []),
  );
  for (const word of named) {
    if (FAKES.every((fake) => fake.word !== word)) {
      throw new Error(`${said}:${word} names no engine this suite ships a fake for`);
    }
  }
  return FAKES.filter((fake) => named.has(fake.word)).map((fake) => fake.word);
};

/** agent-distro's name for an engine word's program — the roster's answer, so
 *  this module still names no engine. The "no program" refusal is
 *  {@link programOf}'s, shared with `@off:`. */
const harnessOf = (word: string): string =>
  programOf(word, "@fetch", "download", FAKES).harness;

/** ...and the other direction, for the stand-in index, which deals in
 *  agent-distro's names rather than in the suite's tag words: the executable
 *  a copy of that harness wraps. */
const exeForHarness = (harness: string): string => {
  const fake = FAKES.find((one) => one.program?.harness === harness);
  if (fake?.program === undefined) {
    throw new Error(`no engine's fake declares the harness "${harness}"`);
  }
  return fake.program.exe;
};

/**
 * The machine NAME every spawned server believes its own (the server's
 * `OLAI_HOSTNAME` pin, `@olai/server`'s `hostname.ts`): the deployment
 * names itself after its box, and a tab's title asserting the harness's own
 * word for the box is the one check that the name crossed rather than
 * agreeing with whatever container the run happened in. Exported for
 * `olai-plugin-layout`’s `e2e/steps/named_steps.ts`, which spells the expected word.
 */
export const BOX_NAME = "cucumber";

/**
 * A `git` that is found and cannot work, put FIRST on the PATH of a server a
 * `@git:broken` scenario spawns — same argument as the kolu above: whether git
 * works is a property of the scenario rather than of the machine the run is on,
 * and there is no way to break the real one for one server only.
 */
const BROKEN_GIT_DIR = path.resolve(import.meta.dirname, "..", "bin", "broken-git");

/**
 * `@padi:<fleet>`: this scenario's server has a PADI to dial, serving the
 * fleet named by the tag (`../fixtures/padi/<fleet>.json`).
 *
 * A tag rather than a step, for `@git:`'s reason: what a page draws on first
 * paint is the whole subject, so the padi has to be listening before the server
 * boots — a step could only ever assert about a link that came up late. It
 * requires the scenario to own its server (`@scratch:`), because `$PADI_SOCKET`
 * is passed at spawn and the shared corpus servers are not this scenario's to
 * point somewhere.
 */
const PADI_TAG = /^@padi:([\w-]+)$/;

/** `@odu-service:<fleet>`: this scenario's server dials a fake odu service. */
const ODU_SERVICE_TAG = /^@odu-service:([\w-]+)$/;

/**
 * `@mail-himalaya:<fixture>` / `@mail-google:<fixture>`: this scenario's server
 * spawns a fake Himalaya and talks to a fake Google, both described by a table
 * this ROW owns (`olai-plugin-mail/appliance/testlib`, whose `./fixtures.ts` says
 * why the names live beside the row rather than here).
 *
 * TWO TAGS rather than one, because they are two services with two failure
 * arms: a scenario that wants a revoked grant moves Google's fixture and leaves
 * the mailbox alone, and one that wants a serve with no binary at all simply
 * omits the first — which is a scenario of its own, and the reason the second is
 * not implied by the first.
 *
 * Both need `@scratch:` for the mail row's third tag's reason, below.
 */
const MAIL_HIMALAYA_TAG = /^@mail-himalaya:([\w-]+)$/;
const MAIL_GOOGLE_TAG = /^@mail-google:([\w-]+)$/;

/**
 * `@mail-doors`: this scenario's serve was handed the two OAuth credentials
 * (`OLAI_MAIL_OAUTH_CLIENT` and `OLAI_MAIL_OAUTH_SECRET`).
 *
 * WITHOUT IT BOTH ARE UNSET, and that is a scenario rather than a gap: the row
 * then says so in its own words and offers no Connect button, because a Connect
 * with nothing to authorize with is a button that teaches a person the feature
 * is broken (`olai-plugin-mail`'s `./src/browser/Row.tsx`). The values are
 * fixtures (the row's `appliance/testlib` fixtures' `DOORS`), not a real client: what a scenario
 * asserts about a credential is that the row GOT one, never which one.
 *
 * A TAG rather than a step for every reason the tags above are: these are read
 * at spawn and a step runs after the server is up.
 */
const MAIL_DOORS_TAG = "@mail-doors";

/**
 * `@google:<fixture>`: this scenario's server talks to the google row's fake,
 * one loopback origin for every Google address, described by the row's own
 * table. `@google-doors`: the serve was handed the two OAuth credentials;
 * without it both are unset, which is a scenario of its own. Both are read at
 * spawn, for `@mail-doors`' reason, and the first needs `@scratch:`.
 */
const GOOGLE_TAG = /^@google:([\w-]+)$/;
const GOOGLE_DOORS_TAG = "@google-doors";

/** `@wire`: this scenario asks what the SERVER SENT rather than what the page
 *  drew, so every websocket frame the tab is delivered is kept for it
 *  (`world.socketFrames`, which says why that is a tag and not the default). */
const WIRE_TAG = "@wire";
/** THE FRAMES A TAB SENDS THAT ASK FOR NOTHING: the transport's own. `Ack` is
 *  the delivery lane's receipt for a chunk the server pushed on a stream the
 *  tab opened earlier (`@kolu/surface`'s `links/deliveryLanes.ts`), and `Ping`
 *  is the keepalive (`effect`'s `rpc/RpcMessage.ts`). Every other frame is
 *  kept, `Interrupt` and `Eof` included: letting a stream go is a change a
 *  count may be about. */
const NOT_ASKS: ReadonlySet<unknown> = new Set(["Ack", "Ping"]);
const asksNothing = (sent: string): boolean => {
  try {
    const frame = JSON.parse(sent) as { readonly _tag?: unknown };
    return NOT_ASKS.has(frame._tag);
  } catch {
    return false;
  }
};

/**
 * `@alerts` / `@alerts-denied`: this scenario is about the chat panel telling
 * somebody the agent has stopped on them, so every document in its context
 * records the two things the app asks the MACHINE for — the notification and
 * the chime (`./alerts.ts`) — and is told what this browser has answered about
 * notifications.
 *
 * `@alerts` grants the permission; `@alerts-denied` is the browser that has
 * refused, which is a ruled behaviour of its own: the notification goes and
 * the chime and the icon mark stay, because neither needs permission. It is a
 * second tag rather than a step because the answer has to be in place before
 * the app's boot, and a step runs after it.
 *
 * A recorder rather than an observation, because there is no other option: an
 * OS banner is drawn outside the browser and a chime is a pressure wave into a
 * sound card this stage has none of. What IS the app's own — the sentence, the
 * dedup tag, that it went through `registration.showNotification` at all
 * (the only call that works in an installed PWA), and that an oscillator was
 * started — is exactly what the wrappers keep, and the real path runs
 * underneath: a real registered worker, a real permission, the framework's
 * real seam, a real audio context opened on a real gesture.
 *
 * A TAG rather than the default, for `@wire`'s reason: it replaces two
 * platform methods in every document of the context, and seven hundred
 * scenarios that never raise a banner should be running the browser's own.
 */
const ALERTS_TAG = "@alerts";
const ALERTS_DENIED_TAG = "@alerts-denied";

/**
 * `@markdown-paints`: this scenario is about the frames BEFORE the markdown
 * renderer landed, so every document in its context watches itself for them
 * (`./paints.ts`) and keeps what each one looked like.
 *
 * A recorder for `@alerts`' reason — there is no other option. The frames it
 * is about are gone by the time a step could look, and a step that polled for
 * them would be green on a fast machine for having seen nothing at all.
 *
 * A TAG rather than the default, for `@wire`'s reason: it puts a
 * subtree-wide MutationObserver in every document, and seven hundred scenarios
 * that are not about a loading state should not be paying for one.
 */
const PAINTS_TAG = "@markdown-paints";

/** `@agent-stored`: the fake agent answers `session/list` with two stored
 *  conversations, so the server's boot loads one of them and replays it. Unset,
 *  nothing is stored and boot opens a fresh session — the two boot paths, chosen
 *  by a property of the machine rather than by anything the client says.
 *
 *  WHICH of the two is what several of those scenarios are about: a first boot
 *  has nothing written down and takes the most recent (the fallback, and once
 *  the whole rule), while a restart after one has been PICKED comes back to the
 *  picked one — and to the newest again only once the picked one is gone. */
const STORED_TAG = "@agent-stored";


/** `@no-agent`: this scenario's server is started with NO agent, which is the
 *  one state a person should never reach by following a documented launch path
 *  — every one of them defaults to the pinned adapter. It is reached here
 *  without an executable resource: every engine's own variable is set EMPTY,
 *  which is each of them switched off, and no index to download one from. This
 *  is availability, not an enablement policy. */
const NO_AGENT_TAG = "@no-agent";

/** `@remind-every:<n>`: every how many messages a node agent is reminded of
 *  its writing rule, written into the chat row's settings before boot — `0` is
 *  the setting switched off (`olai-plugin-chat`'s `remind-every`). */
const REMIND_TAG = "@remind-every:";

/** The fixture's repository condition: real, absent, or a git executable that
 * refuses requests. Commit policy defaults to manual independently of this tag. */
const GIT_TAG = /^@git:(repo|none|broken)$/;

/** Author git policy in the fixture before its initial commit and boot.
 * Scenario tags override feature tags for the same property. */
const POLICY_TAG = /^@policy:git\.(commit|push)=([a-z]+)$/;

/** Select fixture rows through the policy file before boot. The reader profile
 * is preserved unless @rows-off explicitly disables one of its rows. Other
 * transport, shell and content rows must be named by the scenario. */
const ROWS_TAG = /^@rows:([a-z0-9,-]+)$/;
const ROWS_ON_TAG = /^@rows-on:([a-z0-9,-]+)$/;
const ROWS_OFF_TAG = /^@rows-off:([a-z0-9,-]+)$/;

/**
 * `@fetch:<engine>` (repeatable, or a comma list): this scenario's server
 * DOWNLOADS that engine's program instead of being handed one.
 *
 * The engine's own variable is DELETED from the child rather than set, which
 * is the whole of what "unset" means in issue #748's rule: unset is
 * agent-distro's copy, a path is the person's own, empty is the engine
 * switched off. Every other engine keeps the ordinary treatment, so
 * `@opencode @fetch:omp` is a machine with one engine here and one to fetch.
 *
 * What it is pointed at is the stand-in the row itself keeps
 * (`olai-plugin-agent-distro/testlib`):
 * an index serving one entry per harness it was asked for, over store paths it
 * added to this machine's store, with an UN-ROUTABLE cache beside it — a
 * download that reached for a cache at all would fail loudly rather than
 * quietly talk to the real one. The schedule is a second, so a look for a
 * newer copy is due at every conversation start a second apart, which is what
 * makes "a newer copy landed while I was talking" a scenario rather than a
 * wait.
 *
 * A TAG rather than a step, for `@git:`'s reason: all four variables are read
 * when the plugin activates, which is before any step could speak.
 *
 * It needs a PRIVATE server (`@scratch:`, not `@share-scratch`): a download
 * changes what this MACHINE holds — a record and a GC root under the spawn's
 * own state directory — and a sibling scenario sharing the process would
 * inherit an agent no feature of its own mentions.
 */
const FETCH_TAG = /^@fetch:([\w,-]+)$/;

/**
 * `@off:<engine>`: that engine's own program variable is EMPTY while its
 * adapter half follows the ordinary `@<engine>` / default-agent rule.
 *
 * The state a person reaches by setting the variable to nothing, and one the
 * harness's three knob positions could not produce on their own for the
 * DEFAULT agent: its adapter is handed to every server unless `@no-agent`,
 * so "adapter on, program empty" had no vote. The value is written in the one
 * place that composes the program knob ({@link startServerChild}), never in a
 * descriptor's `env` — two writers would win or lose by the order two spreads
 * happened to be in.
 *
 * A word in both `@fetch:` and `@off:` is refused in the scenario setup: one
 * deletes the variable and the other writes the empty string, and a scenario
 * that asked for both would be asserting whichever the harness applied last.
 * A word whose row has no program at all is refused too ({@link programOf}):
 * there is no variable for the tag to write.
 */
const OFF_TAG = /^@off:([\w,-]+)$/;

/**
 * `@no-background-looks`: this scenario's server is given NO publishing
 * schedule at all, so nothing ever looks for a newer copy on its own.
 *
 * A REAL CONFIGURATION rather than a convenience: a build with no schedule
 * baked is a serve where a look only happens when somebody presses for one,
 * and the agent downloads row says as much. A `@fetch:` scenario is otherwise
 * given a schedule of one SECOND, which is what makes "a newer copy landed
 * while I was talking" a scenario — and which also means nearly every
 * conversation start is due a look. This tag is for the scenarios that count
 * what went to the index, or read the outcome of ONE look: a background look
 * landing in the middle of those is the suite's clock talking, not the
 * product.
 */
const NO_LOOKS_TAG = "@no-background-looks";

/**
 * `@on-path:<engine>`: that engine's scripted executable is FIRST on the
 * child's `PATH`, under its own name.
 *
 * One scenario's tag, and the claim is a negative one: olai looks for an agent
 * on no `PATH` at all, so a machine with `opencode` sitting in front of
 * everything else is still a machine that downloads opencode. Without the tag
 * there would be nothing to see — the row would be `to-fetch` because nothing
 * put a program anywhere — and the scenario would be green against a build
 * that had started probing again.
 */
const ON_PATH_TAG = /^@on-path:([\w,-]+)$/;

/**
 * `@avatar-template`: this scenario's server was started with an avatar URL
 * TEMPLATE (`identity.avatar-template`), which is the second rung of the
 * picture ladder and the answer for a proxy that hands over a username rather
 * than an address — GitHub serves every user's avatar at
 * `https://github.com/<login>.png`, with no API and no token.
 *
 * A TAG rather than a step for the reason `@policy:git.` is one: it decides how the
 * server is STARTED. The template itself is fixed here rather than spelled in
 * the tag, because a tag is a name and a URL with a `/` in it is not: what a
 * scenario is choosing is "this server has a template", and {@link
 * AVATAR_TEMPLATE} is the documented one.
 *
 * It needs a server of its own (`@scratch:`) — a shared corpus server is
 * running for every other scenario too, so what it pictures people with is
 * not this one's to choose.
 */
const AVATAR_TAG = "@avatar-template";
const AVATAR_TEMPLATE = "https://github.com/{login}.png";

/** The screen a scenario is read on, and the pointer it is read with.
 *
 *  A `@phone` scenario gets a handset: 390×844 CSS pixels (an iPhone 13's, and
 *  the size the mobile scenarios are written against), a touch screen and no
 *  mouse. `isMobile` is what makes Chromium honour the shell's `<meta
 *  name="viewport">` at all — without it the page is laid out as a 390px-wide
 *  DESKTOP, which is a different thing that happens to have the same media
 *  queries fire, and would let a broken viewport tag pass.
 *
 *  Not one of Playwright's `devices` entries: those also install a Safari user
 *  agent on top of Chromium, and a browser lying about which browser it is has
 *  nothing to do with what these scenarios are about. */
const PHONE_TAG = "@phone";
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
} as const;

/** The handset's own two numbers, for the one scenario that needs LESS room
 *  than the whole screen: a page taller than the viewport, which no fixture
 *  here is at 844 points. The width is the same phone; the height is what a
 *  handset with its keyboard up has left, and a scenario that shrinks to it
 *  says so and checks it (`phone_steps.ts`). Exported rather than re-spelled,
 *  so the two sizes cannot drift into being two different phones. */
export const PHONE_WIDTH = PHONE.viewport.width;
export const SHORT_PHONE_HEIGHT = 400;
/** Everything else: a laptop, with a pointer. */
export const DESKTOP = { viewport: { width: 1440, height: 900 } } as const;

/** The time zone a scenario's browser runs in — `@zone:America/New_York`.
 *
 *  Absent, the browser keeps whatever zone the machine running the suite has,
 *  which is right for everything that asks a day of the local clock and wrong
 *  for a scenario that asserts the OFFSET a write is stamped with: a CI box
 *  in UTC and a laptop in New York would read two different files. A zone
 *  that moves its clocks is the useful one to name, because it is where an
 *  offset taken from today rather than from the moment shows. */
const ZONE_TAG = "@zone:";

let browser: Browser | undefined;

interface RunningServer {
  readonly baseUrl: string;
  readonly child?: ChildProcess;
  /** Everything this child has printed, for the life of the process.
   *  A box rather than a string so the restart assertion can watch the
   *  same buffer the boot wait already filled — no gap, no second listener. */
  readonly said: { text: string };
}

/** corpus → its server, from the moment the start BEGINS.
 *
 *  One map holding the promise, not two holding "running" and "starting"
 *  separately: with two, a teardown can only drain the one it knows about, so
 *  a run interrupted mid-spawn left an orphan server holding a port. Here
 *  every entry — settled or in flight — is something `killAll` can attach a
 *  kill to. It is also what makes a `--parallel` run share one spawn instead
 *  of racing two onto one port. */
const servers = new Map<string, Promise<RunningServer>>();

/**
 * Feature-shared scratch slots, keyed by feature URI + corpus + spawn
 * fingerprint. One map per worker process (see the header). Not folded into
 * `servers`: those are the read-only corpus servers, keyed by corpus name,
 * and a shared scratch of `good` is not the `good` corpus server.
 */
interface SharedSlot {
  readonly server: RunningServer & { readonly root: string };
  /** Content hashes of the fixture this slot was copied from. After restores
   *  to this origin; leftovers against it are a restore that did not take. */
  readonly origin: Map<string, string>;
  readonly fixture: string;
  readonly seenPickles: Set<string>;
}

const sharedScratches = new Map<string, Promise<SharedSlot>>();

/** Successful `startServerChild` returns, for the before/after spawn census. */
let spawned = 0;

/** Every child spawned and not yet seen exit. The promises above are useless
 *  on the hard-exit path — `process.on("exit")` runs no microtasks, so a
 *  `.then` registered there never fires — and this is what that path can act
 *  on synchronously. Not a second cache: nothing looks a corpus up in it. */
const live = new Set<ChildProcess>();

/** Set by the teardown, so a spawn still in flight gives up instead of
 *  retrying its way onto a fresh port after the run is over. */
let stopped = false;

/** Per-worker temp root: one directory per corpus this worker serves, each
 *  holding the copy it serves and the XDG state that server writes. Scratch
 *  servers keep theirs beside the scratch copy; `After` deletes the sibling. */
let workerState: string | undefined;

const workerStateRoot = (): string =>
  (workerState ??= fs.mkdtempSync(
    path.join(os.tmpdir(), `olai-e2e-w${workerId()}-`),
  ));

/** This worker's home for one corpus: `<worker>/<corpus>/served` is the copy
 *  its server reads, and `cache`/`state` are its siblings — beside the served
 *  tree and never inside it, the same rule `scratchState` keeps and for the
 *  same reason. */
const corpusHome = (corpus: string): string =>
  path.join(workerStateRoot(), corpus);

/** A copy of the tracked corpus that belongs to THIS worker, made on the first
 *  ask and kept for the run. See the header: two workers over one directory is
 *  two olai over one vault, which the server refuses. */
const copiedCorpora = new Set<string>();
const workerCopyOf = (corpus: string): string => {
  const root = path.join(corpusHome(corpus), "served");
  if (!copiedCorpora.has(corpus)) {
    fs.cpSync(fixtureDir(corpus), root, { recursive: true });
    writeFixturePolicy(root, { process: { "log-format": "logfmt" } });
    copiedCorpora.add(corpus);
  }
  return root;
};

/** Beside the scratch copy, never inside it. A `@git:repo` scratch is a
 *  real work tree; XDG/HOME written under it would show up as uncommitted
 *  files and flip the Commit pill from `never` to `waiting`. `After`
 *  deletes the sibling with the tree. */
/** WHERE A SCRATCH SERVER'S OWN FILES GO — beside the copy, never inside it:
 *  a `@git:repo` work tree must not gain olai's state. */
const scratchState = (root: string): string => `${root}.xdg`;


// ── the server under test ──────────────────────────────────────────────

/** WHO owns the server process, and WHERE it is. Two decisions, so two
 *  variables: `OLAI_BIN` names an executable this harness spawns — one server
 *  per corpus, which is what `just e2e` does — and `OLAI_URL` names a server
 *  someone else is already running, reused as it is. One variable carrying
 *  both, discriminated by an `http` prefix, would make the reuse guard below
 *  read as a consequence of how the address was spelled rather than as what it
 *  is: a fact about who owns the process. */
type Mode =
  | { readonly kind: "spawn"; readonly bin: string }
  | { readonly kind: "reuse"; readonly baseUrl: string };

const readMode = (): Mode => {
  const bin = process.env.OLAI_BIN;
  const url = process.env.OLAI_URL;
  if (bin && url) {
    throw new Error(
      `OLAI_BIN (${bin}) and OLAI_URL (${url}) are both set, and they are ` +
        "alternatives: OLAI_BIN spawns a server per fixture corpus, OLAI_URL " +
        "reuses one that is already running. Unset whichever you did not mean.",
    );
  }
  if (bin) return { kind: "spawn", bin };
  if (url) return { kind: "reuse", baseUrl: url };
  throw new Error(
    "neither OLAI_BIN nor OLAI_URL is set. Set OLAI_BIN to the olai " +
      "executable (spawned as `<bin> web <dir> --host 127.0.0.1`, one " +
      "server per corpus on an OS-assigned port — this is what `just e2e` " +
      "does), or set OLAI_URL to the base URL of a server you are already " +
      "running.",
  );
};

let mode: Mode | undefined;
/** Read once. The environment cannot change mid-run, and re-deriving it per
 *  scenario would let the same mistake be reported forty times. */
const modeOf = (): Mode => (mode ??= readMode());

/** `bun-types`' `node:net` and `node:child_process` declarations do not carry
 *  EventEmitter's methods, although the objects have them at runtime — a gap in
 *  the types, not in the behaviour (`node:stream`'s do, which is why the pipes
 *  below need no help). One narrowing, named and in one place, beats an `any`
 *  at each call site; when a later bun-types closes the gap, deleting this
 *  function and its callers' wrappers is the whole migration. */
const events = (source: object): EventEmitter =>
  source as unknown as EventEmitter;

const fixtureDir = (corpus: string): string => {
  const dir = path.join(FIXTURES, corpus);
  if (!fs.existsSync(dir)) {
    const available = fs.existsSync(FIXTURES)
      ? fs.readdirSync(FIXTURES).join(", ")
      : "none";
    throw new Error(
      `no fixture corpus named "${corpus}" (looked in ${dir}); available: ${available}. ` +
        `A scenario selects one with a @corpus:<name> tag.`,
    );
  }
  return dir;
};

const killChild = killProcessGroup;

const shuttingDown = (label: string): string =>
  `the run is shutting down; abandoning the server for ${label}`;

const MAX_SPAWN_ATTEMPTS = 3;

/** The address the `serving` line reports, as its own `url=` field. The server
 *  prints the address it ACTUALLY bound, which is not always the one it was
 *  asked for: a port that turns out to be busy is retried on one the OS picks.
 *  So the URL is read out of the line rather than assumed from the argv — the
 *  printed address is the contract, and it is the only thing that knows.
 *
 *  `findLogfmt` rather than a regex of this suite's own: the format belongs to
 *  `@olai/log`, so its decoder does too — and it matches the message EXACTLY,
 *  which matters because the busy-port fallback line carries a `url=` of its
 *  own and a looser match would be a coin toss between the two. */
const servingUrl = (out: string): string | null =>
  findLogfmt(out, "serving")?.url ?? null;

/** Spawn the server against one fixture directory and wait until it says it is
 *  listening. The contract is that line, not a sleep and not a health poll: it
 *  is both the readiness signal and the address. No `--port` unless the caller
 *  pins one: the process default is 0, so two worktrees cannot pick the same
 *  number and cannot squat production.
 *
 *  `fixedPort` is for the ONE caller that cannot take whatever port is free: a
 *  scenario restarting the server under an open page needs the SAME address,
 *  because the page is already pointed at it. There is no retry on that path —
 *  a second attempt would land somewhere else, which is not a slower success
 *  but a different thing entirely, and `startOwnServer` says so out loud. */
/** The knobs a spawned server takes beyond where it looks. An options object
 *  rather than a tail of positionals: three of them are booleans, and a call
 *  site reading `(bin, dir, label, undefined, true)` says nothing. */
interface Spawn {
  /** The one caller that cannot take whatever port is free: a scenario
   *  restarting the server under an open page needs the SAME address. */
  readonly port?: number;
  readonly stored?: boolean;
  readonly fastNodeIdle?: boolean;
  /** Whether this scenario's server runs the sleep pass on test-sized spans
   *  (`@sleep-fast`). Carried for `fastNodeIdle`'s reason: a restart has to
   *  reproduce the first boot. */
  readonly fastSleep?: boolean;
  /** ...and whether it runs one at all (`@sleep-off`), written into the settings
   *  file before the server boots. */
  readonly sleepOff?: boolean;
  /** The node agent's reminder period (`@remind-every:<n>`), written into the
   *  settings file before the server boots; absent is the product default. */
  readonly remindEvery?: number;

  /** The fakes this server is configured to see — the tag words a roster row
   *  answers to. Each descriptor with an `adapter` contributes a knob, each
   *  `program` contributes the engine's own knob, each `path` joins `PATH`,
   *  and each `env` merges its own variables — nothing here spells one
   *  engine's switch, which is the whole of section 13.3. */
  readonly fakes: ReadonlyArray<string>;
  /** The fakes this server DOWNLOADS rather than is handed ({@link
   *  FETCH_TAG}): their program knob is deleted from the child, and the
   *  stand-in index below is what answers for them. */
  readonly fetching: ReadonlyArray<string>;
  /** The fakes whose PROGRAM is switched off while their adapter half stays
   *  on ({@link OFF_TAG}): the row is `not-here` with the engine's own
   *  switched-off sentence, and nothing is fetched. */
  readonly off: ReadonlyArray<string>;
  /** ...and the fakes whose executable sits FIRST on the child's `PATH`
   *  ({@link ON_PATH_TAG}) — a machine olai must go on ignoring. */
  readonly onPath: ReadonlyArray<string>;
  /** Where agent-distro publishes, for a scenario that fetches: this worker's
   *  stand-in index, the row's own (`olai-plugin-agent-distro/testlib`).
   *  Absent is every other scenario, whose server is pointed at no index at
   *  all — the row's own "it can fetch nothing", and never a developer's. */
  readonly distroIndex?: string;
  /** `false` gives that server no publishing schedule, so it never looks for
   *  a newer copy on its own ({@link NO_LOOKS_TAG}). */
  readonly distroLooks?: boolean;
  /** `false` starts the server with no agent at all. */
  readonly agent?: boolean;
  /** `true` makes the scratch copy a repository — see {@link GIT_TAG}. */
  readonly repo?: boolean;
  /** How the server is told to commit. Two facts rather than one: a directory
   *  that is not a repository with commits ON is a state of its own, and the
   *  pill has a face for it. */
  readonly commits?: "off" | "manual";
  /** The socket a `@padi:` scenario's server should dial — passed as
   *  `$PADI_SOCKET`, which is kolu's own "be given the socket" door. Absent is
   *  every other scenario, whose server derives the rendezvous path, finds
   *  nothing there, and reports `absent` — the state a laptop without kolu is
   *  in, and the one the hollow chip is drawn from. */
  readonly padiSocket?: string;
  readonly oduOrigin?: string;
  /** WHICH HIMALAYA this server spawns — `@mail-himalaya:<fixture>`'s value,
   *  the absolute path of the fake's executable. ABSENT is not "the pinned
   *  pin": `./workers.ts` deletes the host's `OLAI_HIMALAYA` and this field is
   *  what sets it, so a scenario with no tag hands the serve the empty string,
   *  which is the row's own off switch and the state the scenario about a serve
   *  with no Nix build asserts against. */
  readonly himalaya?: string;
  /** WHICH GOOGLE this server talks to — `@mail-google:<fixture>`'s origin.
   *  Set on every spawn, for `ODU_WEB_ORIGIN`'s reason: an omitted variable is
   *  not "derived and absent", it is the REAL Google, and no scenario may talk
   *  to it (the default is an un-routable loopback port). */
  readonly mailGoogle?: string;
  /** Whether this server was given the two credential doors (`@mail-doors`).
   *  Their ABSENCE is a scenario of its own — the row names the two doors and
   *  offers no Connect — so there is no default to set. */
  readonly mailDoors?: boolean;
  /** WHICH GOOGLE the google row talks to (`@google:<fixture>`): set on every
   *  spawn, for `mailGoogle`'s reason, to an un-routable port by default. */
  readonly googleEndpoint?: string;
  /** Whether the google row was given its two credentials (`@google-doors`). */
  readonly googleDoors?: boolean;
  /** Repository condition, independent of the default manual commit policy. */
  readonly git?: GitMode;
  /** Explicit policy leaves; absent leaves use the schema defaults. */
  readonly pin?: { readonly commit?: string; readonly push?: string };
  /** Fixture row selection; undefined preserves build defaults. */
  readonly plugins?: string;
  readonly rowsOn?: string;
  readonly rowsOff?: string;

  /** The avatar URL template this server pictures people with, when the
   *  scenario asked for one — see {@link AVATAR_TAG}. Absent is no template,
   *  which is every other scenario. */
  readonly avatar?: string;
  /** Private XDG cache root this child may write to. Required: a spawn
   *  that inherited the host's would share a cache (and a padi) with every
   *  other worker. HOME is not overridden — see `isolateEnv`. */
  readonly stateRoot: string;
}

/** Whether a roster row is ON for this spawn: asked for by its tag, or — for
 *  the default agent alone — on every server unless `@no-agent`. One reading,
 *  used for the adapter knob, the engine's own knob and the descriptor's env,
 *  so the three never disagree about whether a fake is in play. */
const agentOn = (fake: Fake, spawnOptions: Spawn): boolean =>
  spawnOptions.fakes.includes(fake.word) ||
  (fake === DEFAULT_AGENT && spawnOptions.agent !== false);

/**
 * The same environment with the engines this scenario DOWNLOADS taken out of
 * it ({@link FETCH_TAG}).
 *
 * A deletion rather than a value, because the rule being exercised is about
 * the variable not being there: unset is agent-distro's copy, and `""` is the
 * engine switched off. `isolateEnv` cannot strip these the way it strips the
 * wrapper's own knobs — an engine's variable is not one the wrapper bakes —
 * so a developer who exports `OLAI_OPENCODE` in their shell would otherwise
 * hand every fetching scenario a copy of their own.
 */
const withoutFetched = (env: NodeJS.ProcessEnv, spawnOptions: Spawn): NodeJS.ProcessEnv => {
  for (const fake of FAKES) {
    if (fake.program !== undefined && spawnOptions.fetching.includes(fake.word)) {
      delete env[fake.program.knob];
    }
  }
  return env;
};

const startServerChild = async (
  bin: string,
  dir: string,
  label: string,
  spawnOptions: Spawn,
): Promise<RunningServer> => {
  const fixedPort = spawnOptions.port;
  let lastFailure = "";
  const attempts = fixedPort === undefined ? MAX_SPAWN_ATTEMPTS : 1;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    if (stopped) throw new Error(shuttingDown(label));
    // Repository state is prepared before this child starts; policy is in its vault.
    const argv = [
      "web",
      dir,
      "--host",
      "127.0.0.1",
      ...(fixedPort === undefined ? [] : ["--port", String(fixedPort)]),

    ];
    const child = spawn(bin, argv, {
      stdio: ["ignore", "pipe", "pipe"],
      // Own process group so killChild can SIGKILL the server AND the ACP
      // agent it spawned. Same group as the worker would take cucumber down
      // with the servers.
      detached: true,
      env: withoutFetched(isolateEnv(spawnOptions.stateRoot, {
        // TIED TO THIS WORKER. A server arms the kernel's parent-death signal
        // only for a spawner that tied it (`@olai/server`'s `dieWithParent.ts`
        // owns the variable; this suite may not import that package, so the
        // name is spelled here). This one ties, because THIS is the runner
        // #355 was written for: cucumber SIGKILLed by odu's timeout used to
        // leave a server per cancelled run sitting on a deleted `/tmp`. The
        // tie is this process's pid — the spawned server's real parent —
        // which is also what tells "my worker died before I armed" from "my
        // wrapper exited on purpose", the daemonising case that must NOT
        // self-terminate.
        OLAI_DIE_WITH_PARENT: String(process.pid),
        // THE AGENTS, one knob per adapter the roster ships. A descriptor's
        // knob points at the fake's own executable when its row is on, and at
        // nothing — the empty string — otherwise, which keeps a developer's
        // own bake from deciding a scenario. The default agent (the first
        // roster row with an adapter) is on for every server unless
        // `@no-agent`; every other adapter is on only when its tag asks. No
        // engine is named here: the roster is, once (`FAKES`), and each
        // descriptor names its own knob — section 13.3's whole point.
        ...Object.fromEntries(
          FAKES.filter((fake) => fake.adapter !== undefined).map((fake) => [
            fake.adapter!.knob,
            agentOn(fake, spawnOptions) ? fake.adapter!.exe : "",
          ]),
        ),
        // THE ENGINES THEMSELVES, one knob per roster row that HAS a program
        // of its own. The same states the product rules on (issue #748): the
        // fake's executable when the row is on; the EMPTY string when the row
        // is off, which is what keeps a developer's own copy from deciding a
        // scenario; the EMPTY string when `@off:<engine>` asks for exactly
        // that with the adapter half still on; and, for a row this scenario
        // downloads, no variable at all ({@link withoutFetched}, which runs
        // over what this composes). ONE WRITER for the knob, here — a
        // descriptor that also wrote it would win or lose by the order two
        // spreads happened to be in. No engine is named here: the roster is,
        // once (`FAKES`), and each descriptor names its own knob.
        ...Object.fromEntries(
          FAKES.filter((fake) =>
            fake.program !== undefined && !spawnOptions.fetching.includes(fake.word)
          ).map((fake) => [
            fake.program!.knob,
            // OFF BY EITHER ROUTE — the row is not on, or `@off:` asked for
            // its variable alone to be empty — is the same empty string.
            spawnOptions.off.includes(fake.word) || !agentOn(fake, spawnOptions)
              ? ""
              : fake.program!.exe,
          ]),
        ),
        // WHERE AN AGENT IS DOWNLOADED FROM, and by default nowhere: what a
        // serve is told about downloads is the row's own composition
        // (`olai-plugin-agent-distro/testlib`'s `downloadsEnv`, which argues
        // the empty index, the un-routable cache and the one-second
        // schedule), so this module spells no variable of that row's.
        ...downloadsEnv(spawnOptions.distroIndex, { schedule: spawnOptions.distroLooks ?? true }),
        // FIRST, so a real fake on the developer's PATH does not decide a
        // scenario: every `path` the roster ships is ahead of the host's, and
        // the broken git goes ahead of even that, for exactly the same
        // reason. An `@on-path:` engine goes ahead of all of it, which is a
        // claim rather than a convenience: olai must go on ignoring it.
        PATH: [
          ...FAKES.filter(
            (fake) => fake.program !== undefined && spawnOptions.onPath.includes(fake.word),
          ).map((fake) => path.dirname(fake.program!.exe)),
          ...(spawnOptions.git === "broken" ? [BROKEN_GIT_DIR] : []),
          ...FAKES.filter((fake) => fake.path !== undefined).map(
            (fake) => fake.path!,
          ),
          process.env.PATH ?? "",
        ].join(path.delimiter),
        // Each descriptor's own variables — the stored-session flags, and the
        // tenant's live-or-stale answer — asked once with the scenario's votes
        // and merged. Which word a flag answers for is the descriptor's
        // business, not this file's.
        ...Object.assign(
          {},
          ...FAKES.filter((fake) => fake.env !== undefined).map((fake) =>
            fake.env!({
              on: agentOn(fake, spawnOptions),
              stored: spawnOptions.stored === true,
              variants: (fake.variants ?? []).filter((variant) => spawnOptions.fakes.includes(variant)),
            })
          ),
        ),
        // WHERE PADI IS, for a scenario that has one. Set only where it was
        // asked for: the variable being present at all is what makes the
        // server take the told path over the derived one, and every other
        // scenario has to exercise the derived-and-absent case.
        ...(spawnOptions.padiSocket === undefined
          ? {}
          : { PADI_SOCKET: spawnOptions.padiSocket }),
        // ALWAYS set, unlike PADI_SOCKET. Omitting the env is not "derived
        // and absent": odu's client defaults to `127.0.0.1:18440`, which is
        // this machine's real per-user service on CI. A scenario that did
        // not ask for a fake would otherwise connect to the host's odu.
        ODU_WEB_ORIGIN: spawnOptions.oduOrigin ?? "http://127.0.0.1:1",
        // THE MAIL ROW'S FOUR DOORS, on the same reasoning and with one extra
        // twist worth reading. `OLAI_HIMALAYA` is ALWAYS set — the fake's path,
        // or the EMPTY STRING — because the packaged wrapper bakes the pinned
        // Himalaya into this variable with `--set-default` (default.nix), so a
        // scenario that simply did not tag `@mail-himalaya:` would otherwise
        // spawn the REAL binary and read somebody's mailbox. Empty is the row's
        // own off switch — `./src/server.ts`'s `doorOf` reads a blank value as
        // *not set* — and it is what the scenario about a serve with no Nix
        // build asserts against. `--set-default` is what lets the empty string
        // survive the wrapper: a value is already there, so the default does
        // not replace it.
        [MAIL_DOOR.himalaya]: spawnOptions.himalaya ?? "",
        // ...and this one is set for `ODU_WEB_ORIGIN`'s reason verbatim:
        // omitting it is not "derived and absent", it is the REAL Google, which
        // no scenario may talk to. The default is an un-routable loopback port.
        [MAIL_DOOR.google]: spawnOptions.mailGoogle ?? "http://127.0.0.1:1",
        // THE CREDENTIALS ONLY WHERE ASKED FOR, unlike the two above: their
        // ABSENCE is the state one scenario is about (the row names the two
        // doors and offers no Connect), so there is no default to set. The
        // values are fixtures — this suite's own serve and its fake Google
        // (the row's own `appliance/testlib` fixtures) — never a client id anybody's console knows.
        ...(spawnOptions.mailDoors === true
          ? {
              [MAIL_DOOR.client]: DOOR_VALUES.client,
              [MAIL_DOOR.secret]: DOOR_VALUES.secret,
            }
          : {}),
        // THE GOOGLE ROW'S THREE, on the same reasoning: the endpoint always,
        // so no scenario reaches Google; the credentials only where asked for.
        [GOOGLE_DOOR.endpoint]: spawnOptions.googleEndpoint ?? "http://127.0.0.1:1",
        ...(spawnOptions.googleDoors === true
          ? {
              [GOOGLE_DOOR.client]: GOOGLE_DOOR_VALUES.client,
              [GOOGLE_DOOR.secret]: GOOGLE_DOOR_VALUES.secret,
            }
          : {}),
        // The avatar template, when the scenario asked for one (`AVATAR_TAG`).
        // Passed only where it was asked for: the variable being SET at all is
        // what puts the second rung of the picture ladder in play.

        // Every harness server runs on the SAME pretend box, so the word the
        // app names itself with is assertable against a constant (`BOX_NAME`)
        // rather than against `os.hostname()` of wherever the run landed.
        OLAI_HOSTNAME: BOX_NAME,
      }), spawnOptions),
    });
    live.add(child);
    events(child).once("exit", () => live.delete(child));

    // Buffer both streams for the LIFE of the child. Detaching after
    // "serving" dropped the stale-tab line when it arrived in the gap
    // before startOwnServer attached its own listener — the restart flake
    // under load. Verbose still streams; the box is what assertions read.
    const said = { text: "" };
    let err = "";
    child.stdout?.setEncoding("utf8");
    child.stderr?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      said.text += chunk;
      if (process.env.OLAI_TEST_VERBOSE) process.stdout.write(chunk);
    });
    child.stderr?.on("data", (chunk: string) => {
      err += chunk;
      if (process.env.OLAI_TEST_VERBOSE) process.stderr.write(chunk);
    });

    const listening = await new Promise<string | null>((resolve) => {
      let settled = false;
      const finish = (url: string | null) => {
        if (settled) return;
        settled = true;
        clearInterval(poll);
        clearTimeout(timer);
        resolve(url);
      };
      const served = (): string | null => servingUrl(said.text);
      const poll = setInterval(() => {
        const url = served();
        if (url !== null) finish(url);
      }, 50);
      const timer = setTimeout(() => finish(null), SERVER_START_TIMEOUT);
      events(child).once(
        "exit",
        (code: number | null, signal: string | null) => {
          // A child that exited without printing the line never will.
          if (served() === null) {
            lastFailure = `exited early (code ${code}, signal ${signal ?? "none"})`;
            finish(null);
          }
        },
      );
      events(child).once("error", (cause: Error) => {
        lastFailure = `could not be spawned: ${cause.message}`;
        finish(null);
      });
    });

    if (listening !== null) {
      // The teardown may have run while this was coming up; handing the caller
      // a server nothing will ever kill is the leak this whole shape exists to
      // close.
      if (stopped) {
        killChild(child);
        throw new Error(shuttingDown(label));
      }
      spawned += 1;
      return { baseUrl: listening, child, said };
    }

    killChild(child);
    if (!lastFailure) {
      lastFailure =
        `never printed a "serving" line with a url= field within ${SERVER_START_TIMEOUT}ms`;
    }
    // Quote the child's own diagnostics: a bind race, a missing fixture dir and
    // a crash-on-load all look identical from out here otherwise.
    lastFailure +=
      `\n  argv: ${bin} ${argv.join(" ")}` +
      `\n  stdout: ${said.text.trim() || "(empty)"}` +
      `\n  stderr: ${err.trim() || "(empty)"}`;
  }

  throw new Error(
    `the olai server for ${label} never came up after ` +
      `${attempts} attempt(s).\n  ${lastFailure}`,
  );
};

// ── restarting the server a scenario owns ──────────────────────────────

/**
 * Stop and start the server a `@scratch:` scenario owns, WITHOUT touching the
 * page in front of it.
 *
 * This is the one thing the suite could not do until now, and its absence is
 * why a tab left holding a replaced server shipped: every scenario had a server
 * that outlived it, so nothing ever asked what an open page does when its
 * server is not the same process any more.
 *
 * The port is the whole difficulty. The page is pointed at an address, so the
 * replacement has to come back on the SAME one — and the server is entitled to
 * fall back to a port the OS picks when the one it was asked for is busy, which
 * would leave the page talking to nothing and the scenario failing for a reason
 * that has nothing to do with what it is testing. So: stop first and WAIT for
 * the process to actually be gone, then bind the exact port, then check the
 * address that came back is the one we started with, and say so plainly if it
 * is not.
 */
export const stopOwnServer = async (world: OlaiWorld): Promise<void> => {
  const refused = restartGate(world.scratchShare);
  if (refused !== undefined) throw refused;
  const child = ownServerOf(world);
  const port = Number(new URL(world.baseUrl).port);
  await new Promise<void>((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve();
      return;
    }
    events(child).once("exit", () => resolve());
    killChild(child);
  });
  live.delete(child);
  world.ownServer = undefined;
  // Bind the port ourselves until startOwnServer releases it, so nothing on
  // the box can take the address during the kill. The hold covers kill →
  // release, not release → the child's listen: startOwnServer lets the hold
  // go and then spawns, and that window is open. A claimed band below the
  // kernel's ephemeral range used to make a `listen(0)` elsewhere unable
  // to land in it; ports are now OS-assigned from that range, and a
  // collision is a hard restart failure (no retry on the fixed-port path).
  // The bet is the width of the ephemeral pool, not a closed window.
  world.portHold = await holdPort(port);
};

export const startOwnServer = async (world: OlaiWorld): Promise<void> => {
  if (world.ownServer !== undefined) {
    throw new Error(
      "this scenario's server is still running; stop it before starting it again",
    );
  }
  const active = modeOf();
  if (active.kind !== "spawn") {
    throw new Error(
      "restarting the server needs one this harness owns (OLAI_BIN), not one " +
        `someone else is running (OLAI_URL ${active.baseUrl})`,
    );
  }
  const port = Number(new URL(world.baseUrl).port);
  if (world.portHold !== undefined) {
    await releasePort(world.portHold);
    world.portHold = undefined;
  }
  const started = await startServerChild(
    active.bin,
    world.scratch(),
    `the restarted server for corpus "${world.corpus}"`,
    // The SAME agent configuration as the first boot, because that is the whole
    // claim being tested: a restarted server comes up in the conversation it was
    // last in, which it can only do if its agent still keeps the same sessions.
    {
      port,
      stored: world.storedSessions,
      fastNodeIdle: world.fastNodeIdle,
      fastSleep: world.fastSleep,
      sleepOff: world.sleepOff,
      remindEvery: world.remindEvery,
      agent: world.hasAgent,
      fakes: world.fakes,
      fetching: world.fetching,
      off: world.off,
      onPath: world.onPath,
      // ...and the same index on the same sentence, and the same schedule: a
      // restart that came back unable to download — or looking on its own when
      // this scenario's first boot did not — would be a different machine,
      // not the same one.
      ...(world.distroIndex === undefined ? {} : { distroIndex: world.distroIndex.origin }),
      distroLooks: world.distroLooks,
      stateRoot: scratchState(world.scratch()),
      ...(world.gitMode === undefined ? {} : { git: world.gitMode }),
      // ... and the same git POLICY, for the same reason: a restart that came
      // back unpinned would hand the open page its preferences back, which is a
      // different server rather than the same one restarted.
      ...(Object.keys(world.gitPolicy).length === 0 ? {} : { pin: world.gitPolicy }),
      // ... and the same plugin set, on the same sentence: a restart that came
      // back composing more than it did is a different server.
      ...(world.selectedRows === undefined ? {} : { plugins: world.selectedRows }),
      ...(world.rowsOn === undefined ? {} : { rowsOn: world.rowsOn }),
      ...(world.rowsOff === undefined
        ? {}
        : { rowsOff: world.rowsOff }),
      // ...and the same MAIL doors, on the same sentence: `OLAI_HIMALAYA` is a
      // path to a fake this scenario started, and a restart that came back
      // without it would be a serve whose row reports the fault a machine with
      // no Nix build reports — a different server, read as a lost connection.
      // The fakes themselves keep running: they are this scenario's, their
      // lifetimes are the scenario's, and only the restarted CHILD is new.
      ...(world.mailHimalaya === undefined
        ? { himalaya: "" }
        : { himalaya: world.mailHimalaya.path }),
      ...(world.mailGoogle === undefined
        ? {}
        : { mailGoogle: world.mailGoogle.origin }),
      ...(world.mailDoors ? { mailDoors: true } : {}),
      ...(world.google === undefined ? {} : { googleEndpoint: world.google.origin }),
      ...(world.googleDoors ? { googleDoors: true } : {}),
      // ... and the same avatar template, on the same sentence: a restart that
      // came back without it would draw the open page's person off a lower rung.
      ...(world.avatarTemplate === undefined
        ? {}
        : { avatar: world.avatarTemplate }),
    },
  );
  if (started.baseUrl !== world.baseUrl) {
    killChild(started.child);
    throw new Error(
      `the restarted server came up on ${started.baseUrl}, not ${world.baseUrl} — ` +
        "something else took the port while it was free, so the open page would " +
        "have been left pointing at nothing",
    );
  }
  world.ownServer = started.child;
  // The same box the boot wait already filled. A second listener used to
  // attach here, after the first was torn off — and that is the gap the
  // stale-tab line fell through under load.
  world.serverLog = started.said;
};

/** The server this scenario owns, or the diagnostic for a scenario that has
 *  none. Restarting a SHARED corpus server would take it out from under every
 *  other scenario in the run, so the tag is the gate. */
const ownServerOf = (world: OlaiWorld): ChildProcess => {
  if (world.ownServer === undefined) {
    throw new Error(
      `this scenario restarts the server it is served by, so it must be tagged ` +
        `@scratch:${world.corpus} rather than @corpus:${world.corpus} — the shared ` +
        `corpus servers are running for every other scenario too`,
    );
  }
  return world.ownServer;
};

/** A server someone else is running serves ONE directory, and we cannot
 *  repoint it. So the corpus a scenario asks for has to be the one that server
 *  was pointed at — a plain guard on the reuse path, not a consequence of how
 *  the address was spelled. */
const reusedServer = async (
  baseUrl: string,
  corpus: string,
): Promise<RunningServer> => {
  const served = process.env.OLAI_CORPUS ?? DEFAULT_CORPUS;
  if (corpus !== served) {
    throw new Error(
      `this scenario needs the "${corpus}" fixture corpus, but OLAI_URL (${baseUrl}) ` +
        `names a server serving "${served}" (OLAI_CORPUS), and a running server serves ` +
        `one directory. Either point that server at packages/tests/fixtures/${corpus} and ` +
        `set OLAI_CORPUS=${corpus}, or use OLAI_BIN instead so the harness starts a ` +
        `server per corpus.`,
    );
  }
  return { baseUrl, said: { text: "" } };
};

/** The server serving `corpus`, started on first ask and kept for the run. */
const serverFor = (corpus: string): Promise<RunningServer> => {
  const cached = servers.get(corpus);
  if (cached) return cached;

  const active = modeOf();
  const root = workerCopyOf(corpus);
  const started =
    active.kind === "reuse"
      ? reusedServer(active.baseUrl, corpus)
      : startServerChild(
          active.bin,
          root,
          `corpus "${corpus}"`,
          { fakes: [], fetching: [], off: [], onPath: [], stateRoot: corpusHome(corpus) },
        );

  // A FAILED start is not kept: the next scenario asking for this corpus
  // deserves a real attempt rather than a replay of the same rejection.
  const entry: Promise<RunningServer> = started.catch((cause: unknown) => {
    if (servers.get(corpus) === entry) servers.delete(corpus);
    throw cause;
  });
  servers.set(corpus, entry);
  return entry;
};

/** A private, WRITABLE copy of a corpus, and a server watching it, for the one
 *  scenario that asked. Not in the cache: nothing else may reach it, and it
 *  goes away with the scenario rather than with the run. */
const scratchServerFor = async (
  corpus: string,
  spawnOptions: Omit<Spawn, "stateRoot">,
): Promise<RunningServer & { readonly root: string }> => {
  const active = modeOf();
  if (active.kind === "reuse") {
    throw new Error(
      `this scenario edits the files it is served (@scratch:${corpus}), so it needs a ` +
        `server of its own — but OLAI_URL (${active.baseUrl}) names one that is already ` +
        `running against a directory this harness does not own. Use OLAI_BIN instead.`,
    );
  }

  const root = fs.mkdtempSync(path.join(os.tmpdir(), `olai-scratch-${corpus}-`));
  try {
    fs.cpSync(fixtureDir(corpus), root, { recursive: true });
    writeFixturePolicy(root, {
      process: { "log-format": "logfmt" },
      commit: spawnOptions.pin?.commit,
      push: spawnOptions.pin?.push, only: spawnOptions.plugins, extra: spawnOptions.rowsOn,
      without: spawnOptions.rowsOff, avatar: spawnOptions.avatar,
      idle: spawnOptions.fastNodeIdle ? FAST_NODE_IDLE_MS : undefined,
      sleep: spawnOptions.fastSleep ? FAST_SLEEP : undefined,
      sleepOff: spawnOptions.sleepOff,
      remindEvery: spawnOptions.remindEvery,
    });
    if (spawnOptions.git === "repo") makeRepository(root);
    const server = await startServerChild(
      active.bin,
      root,
      `scratch copy of corpus "${corpus}"`,
      { ...spawnOptions, stateRoot: scratchState(root) },
    );
    return { ...server, root };
  } catch (cause) {
    fs.rmSync(root, { recursive: true, force: true });
    throw cause;
  }
};

/**
 * Turn a scratch copy into a real git repository, the way somebody's notes
 * directory is one: a work tree with an identity and a first commit in it.
 *
 * Real git, and a real repository, because what is being tested is what olai
 * makes of one — a fake would only reproduce what we already believe. Its
 * identity is LOCAL so the run does not depend on the developer's global config
 * and does not touch it.
 */
const makeRepository = (root: string): void => {
  const git = (...argv: ReadonlyArray<string>) => {
    execFileSync("git", argv, { cwd: root, stdio: "ignore" });
  };
  git("init", "--quiet");
  git("config", "user.email", "tests@olai.invalid");
  git("config", "user.name", "olai e2e");
  git("add", "-A");
  git("commit", "--quiet", "--no-verify", "-m", "the corpus, as somebody's notes");
};

/** The synchronous half of the teardown: every child that has a process right
 *  now. SIGINT / SIGTERM / `exit` all run this — a cancelled cucumber used
 *  to skip AfterAll and leak every server it had started. */
const killLive = installReaper(live, () => {
  stopped = true;
});

const forgetShared = async (
  entry: Promise<SharedSlot>,
): Promise<void> => {
  try {
    const slot = await entry;
    await reap(slot.server.child);
    fs.rmSync(slot.server.root, { recursive: true, force: true });
    fs.rmSync(scratchState(slot.server.root), { recursive: true, force: true });
  } catch {
    // A failed start already cleaned its tree (scratchServerFor); nothing to
    // kill, and re-throwing from teardown would hide the scenario's error.
  }
};

/** Kill every server, spawned OR still spawning. A start in flight has no
 *  process to kill yet, so the only way to reach it is to wait for it — which
 *  is why the cache holds promises. Shared scratches live in a second map
 *  and own their temp trees; those go here too, not in After. */
const killAll = async (): Promise<void> => {
  const pending = [...servers.values()];
  const pendingShared = [...sharedScratches.values()];
  const reaping = [...live];
  servers.clear();
  sharedScratches.clear();
  killLive();
  await Promise.all([
    ...pending.map((entry) =>
      entry.then(
        (server) => reap(server.child),
        () => undefined,
      ),
    ),
    ...pendingShared.map(forgetShared),
    ...reaping.map(reap),
  ]);
};

// ── hooks ──────────────────────────────────────────────────────────────

/**
 * What `git` says about the tracked fixtures — the sweep's two readings, taken
 * before the run and after it.
 *
 * Copies and `world.scratch()` between them make "a scenario wrote into the
 * repository's fixtures" hard to do, and hard is not the same as impossible: a
 * step that joins a raw path, or a future caller of `fixtureDir` that forgets
 * to copy, would put it back and nothing would say so. Silence is the whole
 * failure mode — a dirty fixture is a change to a file the NEXT run reads as
 * its baseline — so the invariant the copies were made to hold is asserted
 * rather than trusted.
 *
 * TWO readings rather than one, because a clean tree is not the invariant.
 * Somebody adding a fixture has uncommitted work under `fixtures/` and their
 * run must not fail for it; what may not happen is a CHANGE across the run.
 *
 * `null` when git cannot answer (no git, not a work tree) — the sweep is a
 * guard, and a guard that cannot read is not a failure of the thing it guards.
 */
const fixtureStatus = (): string | null => {
  try {
    return execFileSync("git", ["status", "--porcelain", "--", FIXTURES], {
      cwd: FIXTURES,
      encoding: "utf8",
    });
  } catch {
    return null;
  }
};

/**
 * A BUSY BOX, ON A BOX THAT IS NOT — Chromium's own CPU throttle, applied to
 * this scenario's page.
 *
 * The flake this exists for is the shape the suite keeps meeting: a race the
 * loaded CI box loses and a quiet laptop wins, so the person sent to fix it
 * cannot see it and the person reviewing the fix cannot see it either.
 * `zoom_and_navigate.feature`'s scroll restore was measured 60/60 green here
 * and ~10-50% red there. Under `OLAI_TEST_SLOW=20` it went red 29 times in
 * 30, on the same laptop, in a quarter of an hour — and a fix that turns that
 * red green is a fix a reviewer can re-run rather than take on trust.
 *
 * It is the RATE, not a flag: `Emulation.setCPUThrottlingRate` takes the
 * multiplier by which every task in the renderer is slowed, so the number in
 * the environment is the number the browser is given. 1 (or unset) is a
 * browser nobody touched, and the whole of this function is skipped — no CDP
 * session is opened for the seven hundred scenarios that do not want one.
 *
 * ONLY THE RENDERER is slowed. The server, the harness and the wire run at
 * full speed, which is what makes this a load SIMULATOR and not a load test:
 * it widens the window between what the page does and what the page is asked
 * about, which is where every race in this class lives.
 */
const slowThisPage = async (world: OlaiWorld): Promise<void> => {
  const asked = process.env.OLAI_TEST_SLOW;
  if (asked === undefined || asked === "") return;
  const rate = Number(asked);
  if (!Number.isFinite(rate) || rate < 1) {
    throw new Error(
      `OLAI_TEST_SLOW is ${JSON.stringify(asked)}; it is the multiplier ` +
        `Chromium slows the renderer by, so it must be a number >= 1 ` +
        `(1 is a browser nobody touched, 20 is the setting that reproduces ` +
        `the scroll-restore race).`,
    );
  }
  if (rate === 1) return;
  const session = await world.context.newCDPSession(world.page);
  await session.send("Emulation.setCPUThrottlingRate", { rate });
};

let fixturesWere: string | null = null;

BeforeAll(async () => {
  // Fail here rather than in the first scenario: an unset (or doubly set)
  // OLAI_BIN/OLAI_URL is a setup mistake, and reporting it once beats
  // reporting it per scenario.
  modeOf();
  fixturesWere = fixtureStatus();
  browser = await chromium.launch({
    headless: process.env.HEADLESS !== "false",
    // The LAN name only adds a route to loopback for one reserved name; every
    // other scenario resolves exactly as before (./lan.ts).
    args: [...BROWSER_ARGS, LAN_RESOLVER_ARG],
  });
});

AfterAll(async () => {
  // Servers first: a Chromium still holding sockets to a live olai is a
  // `browser.close()` that never returns, and that is the same hang as a
  // grandchild holding stdio — cucumber never reaches the summary.
  await killAll();
  // ...and the stand-in agent-distro index this worker may have started, now
  // that nothing is left to ask it anything. Its temp tree goes with it; the
  // store paths it added stay, as every store path does, behind no root.
  await stopStandInIndex();
  if (browser) await browser.close();
  if (workerState !== undefined) {
    fs.rmSync(workerState, { recursive: true, force: true });
    workerState = undefined;
  }
  // One line per worker, grep-able, for the before/after spawn census. A
  // sharing feature drops this number; a silent no-op would look like a
  // win on wall time that was just the machine being quieter.
  console.error(`olai-e2e: worker ${workerId()} spawned ${spawned} servers`);

  // LAST, and after the servers are down: a server still running is a server
  // still able to write, and this reading has to be of a tree nobody holds.
  const now = fixtureStatus();
  if (fixturesWere !== null && now !== null && now !== fixturesWere) {
    throw new Error(
      "this run changed the tracked fixtures, which no scenario may do — a " +
        "shared corpus is served from a per-worker COPY and a writing scenario " +
        "owns a scratch copy of its own (support/hooks.ts's header).\n" +
        `  before: ${fixturesWere.trim() || "(clean)"}\n` +
        `  after:  ${now.trim() || "(clean)"}\n` +
        "  Restore them with: git checkout -- packages/tests/fixtures",
    );
  }
});

/** A worker leaves a feature for good once it is handed the next one —
 *  cucumber deals scenarios out in feature order — so the shared servers of
 *  every OTHER feature go when a sharing scenario starts. Kept until AfterAll
 *  instead, an unsharded run held one olai per sharing feature per worker
 *  (~160, 42 GB on a localhost CI leg) and starved the box it ran on. If a
 *  feature does come back, `sharedScratchFor` starts it a fresh copy, which is
 *  what After's restore promises the next scenario anyway. */
const leaveOtherFeatures = async (uri: string): Promise<void> => {
  const leaving = [...sharedScratches].filter(([key]) => !key.startsWith(`${uri}::`));
  for (const [key] of leaving) sharedScratches.delete(key);
  await Promise.all(leaving.map(([, entry]) => forgetShared(entry)));
};

const sharedScratchFor = (
  key: string,
  corpus: string,
  spawnOptions: Omit<Spawn, "stateRoot">,
): Promise<SharedSlot> => {
  const cached = sharedScratches.get(key);
  if (cached) return cached;
  const fixture = fixtureDir(corpus);
  const started = scratchServerFor(corpus, spawnOptions).then((server) => ({
    server,
    origin: filesOf(fixture),
    fixture,
    seenPickles: new Set<string>(),
  }));
  const entry: Promise<SharedSlot> = started.catch((cause: unknown) => {
    if (sharedScratches.get(key) === entry) sharedScratches.delete(key);
    throw cause;
  });
  sharedScratches.set(key, entry);
  return entry;
};

Before(
  { timeout: SCENARIO_SETUP_TIMEOUT },
  async function (this: OlaiWorld, scenario) {
    if (!browser) throw new Error("BeforeAll did not launch a browser");
    this.browser = browser;
    const asked = requestOf(scenario.pickle.tags);
    this.corpus = asked.corpus;
    this.fastNodeIdle = scenario.pickle.tags.some((tag) => tag.name === "@node-idle-fast");
    if (this.fastNodeIdle && asked.mode !== "own") {
      throw new Error(
        "@node-idle-fast changes the server's process lifetime and requires a private " +
          "@scratch:<corpus>; use @own-scratch when the feature shares its scratch.",
      );
    }
    // THE SAME RULE for the sleep pass's own spans, and for the same reason:
    // what the tag changes is the SERVER's behaviour, so a scratch it shares
    // with another scenario is a scratch where a pass may run while somebody
    // else is reading it.
    this.fastSleep = scenario.pickle.tags.some((tag) => tag.name === "@sleep-fast");
    if (this.fastSleep && asked.mode !== "own") {
      throw new Error(
        "@sleep-fast shortens the server's sleep spans and requires a private " +
          "@scratch:<corpus>; use @own-scratch when the feature shares its scratch.",
      );
    }
    // THE PASS OFF IS ALSO A PROPERTY OF THE SERVER, so it takes the same rule.
    this.sleepOff = scenario.pickle.tags.some((tag) => tag.name === "@sleep-off");
    if (this.sleepOff && asked.mode !== "own") {
      throw new Error(
        "@sleep-off turns a plugin off in the file before boot and requires a private " +
          "@scratch:<corpus>; use @own-scratch when the feature shares its scratch.",
      );
    }
    // ...AND SO IS HOW OFTEN A NODE AGENT IS REMINDED: `@remind-every:<n>`
    // writes the chat row's `remind-every` before boot, so a scenario can
    // reach the Nth message in three sends rather than twenty.
    const remind = scenario.pickle.tags.find((tag) => tag.name.startsWith(REMIND_TAG));
    this.remindEvery = remind === undefined ? undefined : Number(remind.name.slice(REMIND_TAG.length));
    if (this.remindEvery !== undefined && (!Number.isSafeInteger(this.remindEvery) || this.remindEvery < 0)) {
      throw new Error(`${remind?.name} needs a whole number of messages, like @remind-every:3`);
    }
    if (this.remindEvery !== undefined && asked.mode !== "own") {
      throw new Error(
        `${REMIND_TAG}<n> writes the reminder period into the policy file before boot and requires a private ` +
          "@scratch:<corpus>; use @own-scratch when the feature shares its scratch.",
      );
    }
    this.storedSessions = scenario.pickle.tags.some(
      (tag) => tag.name === STORED_TAG,
    );
    this.hasAgent = !scenario.pickle.tags.some(
      (tag) => tag.name === NO_AGENT_TAG,
    );
    // The per-engine votes are a scenario's flags about itself, spelled as
    // data: `voteFakes` reads the folded roster (and keeps it) so this file
    // never spells an engine's name (section 13.3's fence). That call owns
    // every engine-shaped flag the world now carries — nothing here names
    // one twice.
    this.voteFakes(fakesOf(scenario.pickle.tags));
    this.padiFleet = scenario.pickle.tags
      .map((tag) => PADI_TAG.exec(tag.name)?.[1])
      .find((fleet): fleet is string => fleet !== undefined);
    this.oduFleet = scenario.pickle.tags
      .map((tag) => ODU_SERVICE_TAG.exec(tag.name)?.[1])
      .find((fleet): fleet is string => fleet !== undefined);
    this.mailHimalayaFleet = scenario.pickle.tags
      .map((tag) => MAIL_HIMALAYA_TAG.exec(tag.name)?.[1])
      .find((name): name is string => name !== undefined);
    this.mailGoogleFleet = scenario.pickle.tags
      .map((tag) => MAIL_GOOGLE_TAG.exec(tag.name)?.[1])
      .find((name): name is string => name !== undefined);
    this.mailDoors = scenario.pickle.tags.some(
      (tag) => tag.name === MAIL_DOORS_TAG,
    );
    this.googleFleet = scenario.pickle.tags
      .map((tag) => GOOGLE_TAG.exec(tag.name)?.[1])
      .find((name): name is string => name !== undefined);
    this.googleDoors = scenario.pickle.tags.some((tag) => tag.name === GOOGLE_DOORS_TAG);

    // On the world rather than in a local, because a restart mid-scenario has
    // to reproduce this boot (`startOwnServer`).
    this.avatarTemplate = scenario.pickle.tags.some(
      (tag) => tag.name === AVATAR_TAG,
    )
      ? AVATAR_TEMPLATE
      : undefined;
    const templated = this.avatarTemplate !== undefined;
    this.gitMode = scenario.pickle.tags.flatMap((tag) => {
      const asked = GIT_TAG.exec(tag.name);
      return asked === null ? [] : [asked[1] as GitMode];
    })[0];
    this.gitPolicy = Object.fromEntries(
      scenario.pickle.tags.flatMap((tag) => {
        const asked = POLICY_TAG.exec(tag.name);
        return asked === null ? [] : [[asked[1]!, asked[2]!] as const];
      }),
    );
    // `none` is the EMPTY value rather than a name, because a cucumber tag is a
    // word and a policy with all rows off has none — the one place the two grammars differ.
    this.selectedRows = scenario.pickle.tags.flatMap((tag) => {
      const asked = ROWS_TAG.exec(tag.name);
      return asked === null ? [] : [asked[1] === "none" ? "" : asked[1]!];
    })[0];
    this.rowsOn = scenario.pickle.tags.flatMap((tag) => {
      const asked = ROWS_ON_TAG.exec(tag.name);
      return asked === null ? [] : [asked[1]!];
    })[0];
    this.rowsOff = scenario.pickle.tags.flatMap((tag) => {
      const asked = ROWS_OFF_TAG.exec(tag.name);
      return asked === null ? [] : [asked[1]!];
    })[0];
    // THE ENGINES THIS SCENARIO DOWNLOADS, and the one it leaves lying on
    // `PATH` for olai to ignore. Both are word lists off repeatable tags,
    // folded against the roster — so this file still names no engine — and
    // both are carried on the world, because a restart has to reproduce this
    // boot.
    this.fetching = votedWords(scenario.pickle.tags, FETCH_TAG, "@fetch");
    this.off = votedWords(scenario.pickle.tags, OFF_TAG, "@off");
    this.onPath = votedWords(scenario.pickle.tags, ON_PATH_TAG, "@on-path");
    const both = this.fetching.filter((word) => this.off.includes(word));
    if (both.length > 0) {
      throw new Error(
        `@fetch:${both.join(",")} and @off:${both.join(",")} name the same engine: ` +
          "one deletes its variable and the other sets it empty, and the harness " +
          "writes one value for a knob.",
      );
    }
    // ...AND A WORD WITH NOTHING TO SWITCH OFF is refused rather than silently
    // accepted: `@off:` writes the program knob, and a row whose fake has no
    // `program` (kolu, browsing) has no such knob. {@link programOf} is the
    // same refusal `@fetch:`'s `harnessOf` reaches, so the two tags cannot
    // disagree about which rows have a program.
    for (const word of this.off) programOf(word, "@off", "switch off", FAKES);
    // ...and whether anything on that server ever looks for a newer copy on
    // its own, which is a property of the SCHEDULE it was started with and so
    // one more thing a restart has to reproduce.
    this.distroLooks = !scenario.pickle.tags.some((tag) => tag.name === NO_LOOKS_TAG);
    const pinned = Object.keys(this.gitPolicy).length > 0;
    // Policy scenarios name their repository condition so a refusal has an explicit cause.
    if (pinned && this.gitMode === undefined) {
      throw new Error(
        "@policy:git. states this server's git policy, so the scenario must say which " +
          "git situation it is in too: add @git:repo (or none/broken).",
      );
    }
    // A shared corpus server serves every other scenario too, so whether it
    // commits — and into what — is not this one's to choose. Same rule as
    // `@kolu`, and said here rather than left to an assertion that would fail
    // about a readout instead of about the tag. A feature-shared scratch is
    // still a scratch: this scenario owns the write, even if it shares the
    // process with the rest of its feature.
    const writes = asked.mode !== "corpus";
    // ...and the same rule for WHICH ROWS a serve composes, said here for the
    // reason the two below are said here: a shared corpus server is serving
    // every other scenario too, so the plugins it runs are not this one's to
    // choose — and the pin was simply DROPPED when it was (`writes` gates the
    // spawn options), which is the worst of both, a scenario that reads as a
    // claim about an absent row and is green against a server running it.
    if (this.selectedRows !== undefined && !writes) {
      throw new Error(
        `@rows: decides which rows its server composes, so the scenario must own ` +
          `that server: tag it @scratch:${asked.corpus} rather than @corpus:${asked.corpus}.`,
      );
    }
    if ((this.rowsOn !== undefined || this.rowsOff !== undefined) && !writes) {
      throw new Error(
        `@rows-on: / @rows-off: decide which rows its server composes, so the ` +
          `scenario must own that server: tag it @scratch:${asked.corpus} rather than ` +
          `@corpus:${asked.corpus}.`,
      );
    }
    if (this.gitMode !== undefined && !writes) {
      throw new Error(
        `@git:${this.gitMode} decides what its server commits to, so the scenario must own ` +
          `that server: tag it @scratch:${asked.corpus} rather than @corpus:${asked.corpus}.`,
      );
    }
    // A shared corpus server is running for every other scenario too, so what
    // it finds — an agent on the roster, a tenant on PATH, an agent it would
    // download — is not this one's to choose. Every engine tag is one vote of
    // that kind now (the roster fold, section 13.3), so one check covers them
    // all: any word the scenario named, it must own the server that answers
    // with it. Said here rather than left to an assertion that would fail
    // thirty seconds later about the transcript instead of about the tag.
    const named = [...this.fakes, ...this.fetching, ...this.off, ...this.onPath];
    if (named.length > 0 && !writes) {
      throw new Error(
        `an engine tag (${named.map((word) => `@${word}`).join(", ")}) decides ` +
          `what its server finds, so the scenario must own that server: tag it ` +
          `@scratch:${asked.corpus} rather than @corpus:${asked.corpus}.`,
      );
    }
    // …and the same rule for the avatar template, which is one more thing a
    // shared server would be deciding for every scenario that borrowed it.
    if (templated && !writes) {
      throw new Error(
        `${AVATAR_TAG} decides what its server pictures people with, so the ` +
          `scenario must own that server: tag it @scratch:${asked.corpus} ` +
          `rather than @corpus:${asked.corpus}.`,
      );
    }
    // ...and the same rule ONE STEP STRICTER for an engine this scenario
    // DOWNLOADS, which is the only one of these that changes what the machine
    // holds while its server runs: a feature-shared scratch would hand the
    // downloaded agent, its record and its GC root to every sibling scenario
    // on this worker, so this one wants a private copy rather than merely a
    // written one (`@node-idle-fast`'s rule, for the same reason).
    if (this.fetching.length > 0) {
      if (asked.mode !== "own") {
        throw new Error(
          `@fetch: makes a scenario's server download an agent, which changes ` +
            `what this machine holds, so the copy must be private: tag it ` +
            `@scratch:${asked.corpus} (and @own-scratch when the feature shares ` +
            "its scratch).",
        );
      }
      // ONE INDEX PER WORKER, started on the first scenario that fetches and
      // kept for the run, but RESET here: what it publishes is this
      // scenario's, so a sibling that made it unreachable or published a
      // newer copy cannot be inherited.
      const index = await standInIndex(exeForHarness);
      await index.reset(this.fetching.map(harnessOf));
      this.distroIndex = index;
    }

    // THE PADI FIRST, and before the server that will dial it. A server
    // spawned against a socket nobody is listening on reports `absent` — a
    // legitimate state, so the scenario would not fail; it would quietly test
    // the hollow chip instead of the live one.
    if (this.padiFleet !== undefined) {
      if (!writes) {
        throw new Error(
          `@padi:${this.padiFleet} points a server at a padi of its own, so the ` +
            "scenario must own that server: tag it @scratch:<corpus> rather than " +
            "@corpus:<corpus>.",
        );
      }
      this.padi = await startPadi(this.padiFleet);
    }

    if (this.oduFleet !== undefined) {
      if (!writes) {
        throw new Error(
          `@odu-service:${this.oduFleet} points a server at an odu of its own, so the ` +
            "scenario must own that server: tag it @scratch:<corpus> rather than " +
            "@corpus:<corpus>.",
        );
      }
      this.odu = await startOduService(this.oduFleet);
    }

    // ...AND THE MAIL ROW'S TWO, for the same reason said twice: both arrive as
    // a VARIABLE at spawn (`OLAI_HIMALAYA`, `OLAI_MAIL_GOOGLE`), so a shared
    // corpus server is already deciding them for every other scenario. The
    // check is the same shape as `@odu-service:`'s, deliberately: a reader who
    // has met one of these tags has met all of them.
    if (this.mailHimalayaFleet !== undefined) {
      if (!writes) {
        throw new Error(
          `@mail-himalaya:${this.mailHimalayaFleet} points a server at a mailbox of its own, ` +
            "so the scenario must own that server: tag it @scratch:<corpus> rather than " +
            "@corpus:<corpus>.",
        );
      }
      this.mailHimalaya = await startFakeHimalaya(this.mailHimalayaFleet);
    }
    if (this.mailGoogleFleet !== undefined) {
      if (!writes) {
        throw new Error(
          `@mail-google:${this.mailGoogleFleet} points a server at a Google of its own, ` +
            "so the scenario must own that server: tag it @scratch:<corpus> rather than " +
            "@corpus:<corpus>.",
        );
      }
      this.mailGoogle = await startFakeGoogle(this.mailGoogleFleet);
    }
    if (this.googleFleet !== undefined) {
      if (!writes) {
        throw new Error(
          `@google:${this.googleFleet} points a server at a Google of its own, ` +
            "so the scenario must own that server: tag it @scratch:<corpus> rather than " +
            "@corpus:<corpus>.",
        );
      }
      this.google = await startGoogle(this.googleFleet);
    }

    if (writes) {
      const spawnOptions = {
        stored: this.storedSessions,
        fastNodeIdle: this.fastNodeIdle,
        fastSleep: this.fastSleep,
        sleepOff: this.sleepOff,
        remindEvery: this.remindEvery,
        agent: this.hasAgent,
        fakes: this.fakes,
        fetching: this.fetching,
        off: this.off,
        onPath: this.onPath,
        // THE FIRST BOOT gets it, not just the restart: what this scenario is
        // about is the first paint of an engine this machine downloads.
        ...(this.distroIndex === undefined
          ? {}
          : { distroIndex: this.distroIndex.origin }),
        distroLooks: this.distroLooks,
        ...(this.padi === undefined ? {} : { padiSocket: this.padi.socket }),
        ...(this.odu === undefined ? {} : { oduOrigin: this.odu.origin }),
        // THE MAIL ROW'S THREE, and here the difference between them matters:
        // `himalaya` is passed as the fake's path or as the EMPTY STRING (the
        // row's own off switch, and the arm a scenario with no binary asserts),
        // `mailGoogle` as the fake's origin or the harness's un-routable
        // default, and `doors` only when the scenario asked for credentials.
        ...(this.mailHimalaya === undefined
          ? { himalaya: "" }
          : { himalaya: this.mailHimalaya.path }),
        ...(this.mailGoogle === undefined
          ? {}
          : { mailGoogle: this.mailGoogle.origin }),
        ...(this.mailDoors ? { mailDoors: true } : {}),
        ...(this.google === undefined ? {} : { googleEndpoint: this.google.origin }),
        ...(this.googleDoors ? { googleDoors: true } : {}),
        ...(this.avatarTemplate === undefined
          ? {}
          : { avatar: this.avatarTemplate }),
        ...(this.gitMode === undefined ? {} : { git: this.gitMode }),
        ...(pinned ? { pin: this.gitPolicy } : {}),
        ...(this.selectedRows === undefined ? {} : { plugins: this.selectedRows }),
        ...(this.rowsOn === undefined
          ? {}
          : { rowsOn: this.rowsOn }),
        ...(this.rowsOff === undefined
          ? {}
          : { rowsOff: this.rowsOff }),
      };
      const ownCopy = async (): Promise<void> => {
        const own = await scratchServerFor(asked.corpus, spawnOptions);
        this.baseUrl = own.baseUrl;
        this.served = own.root;
        this.serverState = stateHomeIn(scratchState(own.root));
        this.ownServer = own.child;
        this.serverLog = own.said;
      };
      if (asked.mode === "share") {
        await leaveOtherFeatures(scenario.pickle.uri);
        const featureKey = `${scenario.pickle.uri}::${asked.corpus}::${spawnFingerprint(spawnOptions)}`;
        const slot = await sharedScratchFor(featureKey, asked.corpus, spawnOptions);
        // A retry of a sharing scenario would inherit its first attempt's
        // writes; a private copy is a different server, not a flag on this one
        // (CUCUMBER_RETRY, default 0).
        if (alreadyShared(slot.seenPickles, scenario.pickle.id)) {
          await ownCopy();
        } else {
          slot.seenPickles.add(scenario.pickle.id);
          this.baseUrl = slot.server.baseUrl;
          this.served = slot.server.root;
          this.serverState = stateHomeIn(scratchState(slot.server.root));
          this.ownServer = slot.server.child;
          this.serverLog = slot.server.said;
          this.scratchShare = { key: featureKey };
        }
      } else {
        await ownCopy();
      }
    } else {
      // THE SHARED SERVER'S OUTPUT COMES WITH ITS URL. `world.serverLog` used
      // to be filled only by a scenario that RESTARTED its own server, so the
      // one place a log is most wanted — a failure on an ordinary shared-corpus
      // scenario — retained none. The box is the server's own and is shared
      // deliberately: it is what that process has printed, and a scenario that
      // borrowed the process borrowed the printing.
      const shared = await serverFor(this.corpus);
      this.baseUrl = shared.baseUrl;
      this.serverLog = shared.said;
    }

    const handheld = scenario.pickle.tags.some((tag) => tag.name === PHONE_TAG);
    const zone = scenario.pickle.tags
      .find((tag) => tag.name.startsWith(ZONE_TAG))
      ?.name.slice(ZONE_TAG.length);
    this.context = await browser.newContext({
      ...(handheld ? PHONE : DESKTOP),
      baseURL: this.baseUrl,
      ...(zone === undefined ? {} : { timezoneId: zone }),
    });
    // SOLID'S FINDINGS, heard from before the app boots: an init script only
    // reaches documents not yet created, and a diagnostic raised while the
    // client's modules evaluate is still this scenario's (`./solid_diagnostics.ts`).
    this.solidFindings = [];
    this.currentStep = undefined;
    await listenForSolid(
      this.context,
      () => this.currentStep ?? "(before the first step)",
      (finding) => { this.solidFindings.push(finding); },
    );
    // ...AND THE CLIENT IS THE ONE THE LANE SAID: a lane told to judge Solid's
    // diagnostics fails here, at the start, if its server's client does not
    // hand them over, rather than passing for having heard nothing.
    const expected = expectedClient();
    if (expected !== undefined && (await clientHandsOver(this.baseUrl)) !== (expected === "development")) {
      throw new Error(
        expected === "development"
          ? `OLAI_E2E_SOLID=development, but the client at ${this.baseUrl} does not hand Solid's diagnostics over: this lane needs olai-solid-dev, the development binary.`
          : `OLAI_E2E_SOLID=production, but the client at ${this.baseUrl} hands Solid's diagnostics over: this lane needs .#olai, the shipped binary.`,
      );
    }
    // BEFORE the first page, because an init script only reaches documents
    // that have not been created yet — and the recorder has to be in place
    // before the app's own boot can raise anything. See {@link ALERTS_TAG}.
    const granted = scenario.pickle.tags.some((tag) => tag.name === ALERTS_TAG);
    const refused = scenario.pickle.tags.some(
      (tag) => tag.name === ALERTS_DENIED_TAG,
    );
    if (granted || refused) {
      if (granted) {
        await this.context.grantPermissions(["notifications"], {
          origin: this.baseUrl,
        });
      }
      await this.context.addInitScript(recordAlerts, {
        key: ALERTS,
        consent: granted ? ("granted" as const) : ("denied" as const),
      });
    }
    // Same window, and for the same reason it is here rather than in a step:
    // the paints this watches for are the app's FIRST, so the watcher has to
    // be in the document before the boot that makes them.
    if (scenario.pickle.tags.some((tag) => tag.name === PAINTS_TAG)) {
      await this.context.addInitScript(recordPaints, {
        key: PAINTS,
        illegiblePx: ILLEGIBLE_PX,
        waiting: WAITING,
      });
    }

    this.page = await this.context.newPage();
    await slowThisPage(this);

    // Collected for the whole scenario, asserted on by whichever step cares.
    this.errors = [];
    this.requests = [];
    this.refused = [];
    // ONE listener, recording everything: which of those left this server, and
    // which arrived after a step started watching, are both questions asked of
    // the same list afterwards (see `world.offSite` / `world.watchRequests`).
    this.page.on("request", (request) => {
      this.requests.push(request.url());
    });
    // …and a second recording of a different fact: which of them the browser
    // refused to make, and why it said so. A request is recorded above when a
    // document ASKS for it, which is before a content policy has had its say —
    // so the two lists are what tell "asked and was stopped" apart from "asked
    // and was answered" (`world.refused`).
    this.page.on("requestfailed", (request) => {
      this.refused.push({
        url: request.url(),
        why: request.failure()?.errorText ?? "no reason given",
      });
    });
    // …and the OTHER wire, for the scenarios that asked: what the surface
    // delivered down the socket. It makes no requests, so nothing in the two
    // lists above can see it, and "what did the server send this reader" is a
    // question only this can answer (`world.socketCarried`).
    //
    // BY TAG, unlike its neighbours, because unlike them it retains PAYLOADS —
    // every byte of every frame for the life of the scenario, which for a chat
    // or a document is the whole session's traffic in the worker's heap. The
    // two scenarios that ask are worth that; the other seven hundred are not.
    // A scenario that forgot the tag does not quietly assert over nothing: the
    // list stays `undefined` and the step throws.
    //
    // Registered per SOCKET because a tab that reconnects opens another one,
    // and the recording is of the tab.
    //
    // BOTH DIRECTIONS, because the tag arms a recording of the wire and the two
    // halves answer two kinds of claim: what the server chose to SEND this
    // reader (`world.socketCarried`), and how often this tab ASKED
    // (`world.socketAskedSince`) — which is the only place a client that
    // re-subscribes or re-asks per keystroke shows up at all.
    if (scenario.pickle.tags.some((tag) => tag.name === WIRE_TAG)) {
      const frames: string[] = [];
      const asks: string[] = [];
      this.socketFrames = frames;
      this.socketAsks = asks;
      const text = (payload: string | Buffer): string =>
        typeof payload === "string" ? payload : payload.toString("utf8");
      this.page.on("websocket", (socket) => {
        socket.on("framereceived", (frame) => {
          frames.push(text(frame.payload));
        });
        // ONLY WHAT ASKS IS AN ASK: a count of what a gesture asked must not
        // move because the server pushed something while it was counting (the
        // tab's receipt for it) or because the keepalive came round
        // ({@link asksNothing}).
        socket.on("framesent", (frame) => {
          const sent = text(frame.payload);
          if (asksNothing(sent)) return;
          asks.push(sent);
        });
      });
    }
    this.page.on("pageerror", (error) => {
      this.errors.push(`pageerror: ${error.message}\n${error.stack ?? "(no stack)"}`);
    });
    this.page.on("console", (message) => {
      if (message.type() === "error") {
        this.errors.push(consoleError(message.text(), message.location().url));
      }
    });
  },
);

/**
 * THE VERDICT ON SOLID'S DIAGNOSTICS, after everything else: Cucumber runs
 * `After` hooks in the reverse of the order they are defined in, so this one,
 * defined above the hook that tears a scenario down, runs once that teardown
 * is done, and a scenario it fails has still been cleaned up. Any finding the
 * allowance ledger does not name fails the scenario, and so does one an
 * earlier attempt of it raised (`./solid_diagnostics.ts`).
 */
After(function (this: OlaiWorld, scenario) {
  const where = `${scenario.pickle.uri}#${scenario.pickle.astNodeIds.join(",")}`;
  keepFindings(`${scenario.pickle.uri}: ${scenario.pickle.name}`, this.solidFindings);
  const verdict = solidVerdict(where, this.solidFindings);
  if (verdict !== undefined) throw new Error(verdict);
});

After({ timeout: AFTER_SHARE_TIMEOUT }, async function (this: OlaiWorld, scenario) {
  if (scenario.result?.status === Status.FAILED) {
    // WRAPPED WHOLE, on top of the per-arm catches inside: keeping evidence
    // must not be able to change what a scenario reported.
    await keepEvidence(this, scenario).catch((cause: unknown) => {
      process.stderr.write(`olai-e2e-evidence: could not keep this failure's evidence: ${String(cause)}\n`);
    });
  }
  failingStep = undefined;
  // Closing the CONTEXT (not the browser) is what isolates scenarios: storage,
  // cookies and any in-flight WebSocket go with it, so the next scenario's
  // first frame is a genuine cold load.
  if (this.context) await this.context.close();
  await this.closeHeaderProxy();

  if (this.portHold !== undefined) {
    await releasePort(this.portHold);
    this.portHold = undefined;
  }

  // A terminal agent is a second process watching the same directory, and it
  // goes first for the same reason the server goes before the directory: it is
  // this scenario's, and nothing should still be reading a tree that is about
  // to be removed.
  this.terminalAgent?.stop();

  // ...and the padi this scenario spawned, for the same reason and in the same
  // order: it is a process of this scenario's, and the server that dialed it is
  // already down.
  this.padi?.stop();
  this.padi = undefined;
  this.odu?.stop();
  this.odu = undefined;
  // ...and the mail row's two fakes, one of which is a SERVER in this worker's
  // own process and the other a temp directory: both are this scenario's, they
  // outlive nothing, and a fake left listening would be a port held for the
  // rest of the run. The HTTP one is stopped first only so the directory the
  // binary lives in is not removed while something might still be answering
  // from it.
  await this.mailGoogle?.stop();
  this.mailGoogle = undefined;
  await this.mailHimalaya?.stop();
  this.mailHimalaya = undefined;
  await this.google?.stop();
  this.google = undefined;
  // A feature-shared scratch outlives the scenario: After drains in-flight
  // writes (a blur-on-close, a last key still staging), puts the fixture
  // back under the still-running server, and asks it to re-read, so the
  // next scenario starts from the original corpus. Leftovers after that
  // restore are a restore that did not take, not a collision with an
  // earlier writer. The drain is first because restoring under a live
  // write is how After left `.olai-*.tmp` on the tree.
  const share = this.scratchShare;
  const served = this.served;
  if (share !== undefined && served !== undefined) {
    const slot = await sharedScratches.get(share.key);
    if (slot !== undefined) {
      const left = await restoreShared(
        this.baseUrl,
        served,
        slot.fixture,
        slot.origin,
        SERVER_START_TIMEOUT,
      );
      if (left.length > 0) {
        throw unrestoredError(
          path.basename(scenario.pickle.uri),
          scenario.pickle.name,
          left,
        );
      }
    }
    return;
  }

  // A private scratch owns its server and its directory, and both die here —
  // the server first, so nothing is watching the tree while it is removed.
  if (this.ownServer) {
    killChild(this.ownServer);
    live.delete(this.ownServer);
  }
  // The stand-in index is this WORKER's and outlives the scenario (it is the
  // same published entries every fetching scenario starts from, and
  // `Before` resets it), so nothing of it is torn down here — only the
  // scenario's hold on it goes.
  this.distroIndex = undefined;
  if (this.served) {
    fs.rmSync(this.served, { recursive: true, force: true });
    fs.rmSync(scratchState(this.served), { recursive: true, force: true });
  }
});

