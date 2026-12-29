/**
 * A DEEP ROW KEEPS ITS NAME (`deep-outline-rows`): a row's line lays itself out
 * by ITS OWN width, not the window's. A line is roomy when the window is at
 * least md and the line is at least 28rem; anything else is tight, which is the
 * phone's arrangement — the facts wrap under the title and an offer waits for
 * the active row.
 *
 * The outline these steps read is invented: a narrowboat refit, one branch
 * twenty levels deep (`I write the boat refit into …`). Every claim is read off
 * the boxes a person sees, and the premise of each — that a line IS narrow, or
 * IS wide — is a step of its own, so a change of window or of indent that moved
 * a row across the threshold fails as that rather than passing over nothing.
 */
import * as assert from "node:assert";
import { TESTID as HARNESS_TESTID } from "@olai/tests/harness/testids.ts";
import { selector } from "@olai/web/testlib";
import { Then, When } from "@olai/tests/harness/runner.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";

import {
  APP_HEADER,
  attr,
  BREADCRUMBS,
  DATE,
  COMPLETIONS,
  DESC,
  DROP_LINE,
  NODE,
  NODE_GUTTER,
  NODE_MENU,
  NODE_MENU_PANEL,
  NODE_TITLE,
  nodeSelector,
  NOTE_MARK,
  POLL_TIMEOUT,
  PROP_EDIT,
  REPEAT_PICKER,
  SIDEBAR_BODY,
  ZOOM_TITLE,
} from "@olai/tests/harness/world.ts";
import { carry } from "@olai/tests/harness/dragging.ts";
import { DATE_PICKER, EDGE_PANEL, MOVE_PICKER, SWEEP_BAND } from "../selectors.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

// ── the outline ───────────────────────────────────────────────────────────

/** One level of the chain. Twenty of them, each the parent of the next.
 *
 *  ONLY THE CHAIN, with no siblings beside it: on an outline of more than
 *  about two dozen rows, opening a row's editor, landing on a row and picking
 *  a run raise Solid's `WIDE_SCOPE_DEPS` in walks of the whole page
 *  (`../../src/browser/edit/editing.tsx`'s `drawn` and `present`, the landing
 *  in `OutlinePage`), on master as on this branch, and the suite fails a
 *  scenario on any finding it does not allow. */
interface Level {
  readonly id: string;
  readonly title: string;
  readonly todo?: true;
  readonly date?: string;
  readonly desc?: string;
}

const CHAIN: ReadonlyArray<Level> = [
  { id: "hull", title: "Hull and engine" },
  { id: "bay", title: "Engine bay" },
  {
    id: "cooling",
    title: "Cooling system: find out why the engine runs hot after an hour at cruising speed and whether the skin tank is big enough for this engine",
    desc: "It only happens on the long pound above the locks, never on short hops; the gauge creeps up after about an hour.",
  },
  { id: "tank", title: "Skin tank" },
  {
    id: "measure",
    title: "Measure the tank against the engine maker's table and write down both numbers before calling the yard",
    todo: true,
    date: "2027-03-04",
  },
  { id: "pipework", title: "Pipework from the tank to the pump" },
  { id: "hose", title: "Replace the perished hose by the bulkhead, the one with the cracked clip that weeps when the engine is warm", todo: true },
  { id: "clips", title: "Clips and fittings" },
  { id: "order-clips", title: "Order stainless clips", todo: true, date: "2027-03-09" },
  {
    id: "threads",
    title: "Check thread sizes against the old ones before ordering, because the last batch from the chandlery was metric and these are not",
    date: "2027-03-10",
  },
  { id: "tin", title: "Old fittings in the tin" },
  { id: "sort", title: "Sort by size" },
  {
    id: "label",
    title: "Label each bag with the size and where on the boat it came from, so the next refit does not start with the same guessing game",
    desc: "Use the paper tags, not tape: tape lifts in the damp and the last set of labels ended up in the bilge.",
  },
  { id: "brass", title: "Brass ones first" },
  { id: "polish", title: "Polish before bagging, lightly, with the cloth from the galley drawer and not the wire wool that scratched the last set", todo: true },
  { id: "cloth", title: "Cloth and polish" },
  { id: "buy-polish", title: "Buy more polish", todo: true, date: "2027-03-12" },
  {
    id: "ask-shop",
    title: "Ask at the marina shop whether they still stock the tin with the blue lid, since the new formula leaves a film on brass",
    todo: true,
    date: "2027-03-14",
    desc: "The shop shuts at four in winter. The old tin is on the shelf above the stove.",
  },
  { id: "blue-lid", title: "Blue-lid tin" },
  { id: "batch", title: "Note the batch number from the old tin in the engine log, so it can be matched if the shop has to order it in", todo: true },
];

/** What each SECTION says under its heading, for the scenarios about what is
 *  drawn between a heading and its branch. */
const SECTION_NOTES: Readonly<Record<string, string>> = {
  refit: "The yard has her from March; everything below is what has to be done before she goes back in the water.",
  mooring: "The mooring renews each April, and the papers live in the blue folder.",
};

/** The records, in file order: the refit and its chain, then a second section
 *  with one shallow row. Marks carry a day the way the corpus's own do. With
 *  `notes`, each section has a note under its heading. */
const boatRefit = (notes = false): string => {
  const noted = (id: string): Record<string, string> => (notes ? { desc: SECTION_NOTES[id]! } : {});
  const records: Array<Record<string, string>> = [{ id: "refit", ord: "a0", title: "Narrowboat refit", ...noted("refit") }];
  let parent = "refit";
  for (const level of CHAIN) {
    records.push({
      id: level.id,
      parent,
      ord: "a0",
      title: level.title,
      ...(level.todo === true ? { todo: "2027-03-01" } : {}),
      ...(level.date === undefined ? {} : { date: level.date }),
      ...(level.desc === undefined ? {} : { desc: level.desc }),
    });
    parent = level.id;
  }
  records.push(
    { id: "mooring", ord: "a1", title: "Mooring paperwork", ...noted("mooring") },
    { id: "licence", parent: "mooring", ord: "a0", title: "Renew the licence", todo: "2027-03-01", date: "2027-04-01" },
  );
  return records.map((record) => JSON.stringify(record)).join("\n");
};

When("I write the boat refit into {string}", function (this: OlaiWorld, file: string) {
  this.writeServed(file, boatRefit());
});

When("I write the boat refit with a note on each section into {string}", function (this: OlaiWorld, file: string) {
  this.writeServed(file, boatRefit(true));
});

// ── where a row is read ───────────────────────────────────────────────────

/** A row in one scope — the page in front, or one pane of a split, where the
 *  same file drawn twice puts every id on screen twice. */
const rowIn = (scope: Locator, world: OlaiWorld, id: string): Locator =>
  scope.locator(`${nodeSelector(world.nodeId(id))}:visible`).first();

const scopeOf = (world: OlaiWorld, pane: number | undefined): Locator =>
  pane === undefined ? world.frontLane() : world.pane(pane);

/** A row's LINE — the element that is its group and its container
 *  (`LINE_SCOPE`) — and the width it was laid out at, in the root's rem. */
const lineOf = async (world: OlaiWorld, id: string, pane?: number) => {
  const line = rowIn(scopeOf(world, pane), world, id).locator(NODE_GUTTER).first();
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  return line;
};

const lineRem = (line: Locator): Promise<number> =>
  line.evaluate((node) => node.getBoundingClientRect().width /
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize));

/** The threshold the line asks its container (`LINE_SCOPE`, Tailwind's `@md`). */
const ROOMY_REM = 28;

Then("the line of {string} is narrower than 28rem", async function (this: OlaiWorld, id: string) {
  const rem = await lineRem(await lineOf(this, id));
  assert.ok(rem < ROOMY_REM, `the line of "${id}" is ${rem.toFixed(2)}rem — this scenario needs a narrow one`);
});

Then(
  "the line of {string} in pane {int} is narrower than 28rem",
  async function (this: OlaiWorld, id: string, pane: number) {
    const rem = await lineRem(await lineOf(this, id, pane));
    assert.ok(rem < ROOMY_REM, `the line of "${id}" in pane ${pane} is ${rem.toFixed(2)}rem — this scenario needs a narrow one`);
  },
);

Then("the line of {string} is at least 28rem wide", async function (this: OlaiWorld, id: string) {
  const rem = await lineRem(await lineOf(this, id));
  assert.ok(rem >= ROOMY_REM, `the line of "${id}" is ${rem.toFixed(2)}rem — this scenario needs a wide one`);
});

// ── the title and what sits beside it ────────────────────────────────────

/** The boxes a claim about a row's layout is made of, read in one frame. */
const layoutOf = async (world: OlaiWorld, id: string) => {
  const line = await lineOf(world, id);
  return await line.evaluate((node, selectors) => {
    const box = (el: Element | null) => {
      if (el === null) return null;
      const at = el.getBoundingClientRect();
      return { top: at.top, bottom: at.bottom, left: at.left, right: at.right, width: at.width };
    };
    const title = node.querySelector(selectors.title);
    if (title === null) throw new Error("a row line with no title");
    return {
      line: box(node)!,
      title: box(title)!,
      lineHeight: Number.parseFloat(getComputedStyle(title).lineHeight),
      mark: box(node.querySelector(selectors.mark)),
      date: box(node.querySelector(selectors.date)),
      gap: Number.parseFloat(getComputedStyle(title.parentElement!).columnGap) || 0,
    };
  }, { title: NODE_TITLE, mark: NOTE_MARK, date: DATE });
};

/** The title takes the line: from where it starts to the line's end, less
 *  only its own ¶ and the gap before it. A line that keeps room for an
 *  invisible offer leaves a band there instead. */
Then("the title of {string} spans its line", async function (this: OlaiWorld, id: string) {
  await this.waitUntil(async () => {
    const now = await layoutOf(this, id);
    const pilcrow = now.mark === null ? 0 : now.mark.width + now.gap;
    return now.line.right - now.title.right <= pilcrow + 2;
  }, `the title of "${id}" to reach the end of its line`).catch(async () => {
    const now = await layoutOf(this, id);
    assert.fail(`the title of "${id}" ends at ${now.title.right}px on a line that ends at ${now.line.right}px (¶ ${now.mark?.width ?? 0}px)`);
  });
});

/** Each line the fold shows carries words, not letters: at least three whole
 *  words stand on each of the first two lines of the title. */
Then(
  "each of the two lines of the title of {string} holds words",
  async function (this: OlaiWorld, id: string) {
    const title = rowIn(this.frontLane(), this, id).locator(NODE_TITLE).first();
    await title.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    const perLine = await title.evaluate((node) => {
      const line = Number.parseFloat(getComputedStyle(node).lineHeight);
      const clip = node.getBoundingClientRect();
      const tops: Array<{ top: number; words: number }> = [];
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      for (let text = walker.nextNode(); text !== null; text = walker.nextNode()) {
        const words = text.textContent ?? "";
        for (const found of words.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(text, found.index);
          range.setEnd(text, found.index + found[0].length);
          const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0);
          // A word broken across two lines is not a whole word on either. (The
          // last line a clamp draws reports its words twice, at the same top.)
          const at = rects[0];
          if (at === undefined || rects.some((rect) => Math.abs(rect.top - at.top) > 1)) continue;
          if (at.bottom > clip.bottom + 1 || at.right > clip.right + 1) continue;
          const row = tops.find((one) => Math.abs(one.top - at.top) < line / 2);
          if (row === undefined) tops.push({ top: at.top, words: 1 });
          else row.words += 1;
        }
      }
      return tops.sort((a, b) => a.top - b.top).map((one) => one.words);
    });
    assert.strictEqual(perLine.length, 2, `the title of "${id}" shows ${JSON.stringify(perLine)} whole words on its lines`);
    for (const words of perLine) {
      assert.ok(words >= 3, `the title of "${id}" draws ${JSON.stringify(perLine)} whole words a line — letters, not a name`);
    }
  },
);

Then("the date of {string} sits under its title", async function (this: OlaiWorld, id: string) {
  await this.waitUntil(async () => {
    const now = await layoutOf(this, id);
    return now.date !== null && now.date.top >= now.title.bottom - 2;
  }, `the date of "${id}" to drop under its title`).catch(async () => {
    const now = await layoutOf(this, id);
    assert.fail(`the date of "${id}" is at ${JSON.stringify(now.date)}, its title ends at y=${now.title.bottom}`);
  });
});

Then("the date of {string} sits beside its title", async function (this: OlaiWorld, id: string) {
  const now = await layoutOf(this, id);
  assert.ok(now.date !== null, `the row "${id}" draws no date`);
  const middle = (now.date.top + now.date.bottom) / 2;
  assert.ok(
    middle >= now.title.top && middle <= now.title.top + now.lineHeight && now.date.left >= now.title.right,
    `the date of "${id}" is at ${JSON.stringify(now.date)}, beside a title at ${JSON.stringify(now.title)}`,
  );
});

// ── the offer ─────────────────────────────────────────────────────────────
//
// Chat's `Start an agent` (`OFFER_REVEAL`). On a roomy line it is in place and
// transparent until a hand is on the row; on a tight one it is not laid out at
// all until the row is the active one. Presence is a different claim from
// being SEEN, so the two are asked apart: Playwright counts a transparent box
// as visible.

const offerIn = (world: OlaiWorld, id: string, pane?: number): Locator =>
  rowIn(scopeOf(world, pane), world, id)
    .locator(`${selector(HARNESS_TESTID.agentStart)}${attr("data-agent", world.nodeId(id))}`)
    .first();

const offerState = (offer: Locator) =>
  offer.evaluate((node) => {
    const style = getComputedStyle(node);
    return { display: style.display, opacity: Number.parseFloat(style.opacity) };
  });

Then(
  "the agent offer on {string} waits unseen in its place",
  async function (this: OlaiWorld, id: string) {
    const offer = offerIn(this, id);
    await offer.waitFor({ state: "attached", timeout: POLL_TIMEOUT });
    await this.waitUntil(async () => {
      const now = await offerState(offer);
      return now.display !== "none" && now.opacity < 0.1;
    }, `the agent offer on "${id}" to hold its place, transparent`).catch(async () => {
      assert.fail(`the agent offer on "${id}" is ${JSON.stringify(await offerState(offer))}`);
    });
  },
);

const expectSeen = async (world: OlaiWorld, offer: Locator, what: string) => {
  await offer.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await world.waitUntil(async () => (await offerState(offer)).opacity > 0.9, `${what} to be seen`)
    .catch(async () => {
      assert.fail(`${what} is ${JSON.stringify(await offerState(offer))}`);
    });
};

Then("the agent offer on {string} is seen", async function (this: OlaiWorld, id: string) {
  await expectSeen(this, offerIn(this, id), `the agent offer on "${id}"`);
});

Then(
  "the agent offer on {string} in pane {int} is seen",
  async function (this: OlaiWorld, id: string, pane: number) {
    await expectSeen(this, offerIn(this, id, pane), `the agent offer on "${id}" in pane ${pane}`);
  },
);

Then(
  "the agent offer on {string} in pane {int} is not drawn",
  async function (this: OlaiWorld, id: string, pane: number) {
    const offer = offerIn(this, id, pane);
    await offer.waitFor({ state: "attached", timeout: POLL_TIMEOUT });
    await this.waitUntil(async () => !(await offer.isVisible()), `the agent offer on "${id}" in pane ${pane} to be put away`);
  },
);

When("I hover the node {string} in pane {int}", async function (this: OlaiWorld, id: string, pane: number) {
  const line = await lineOf(this, id, pane);
  await line.hover();
  await this.waitForFrame();
});

When("I click the title of {string} in pane {int}", async function (this: OlaiWorld, id: string, pane: number) {
  const title = rowIn(this.pane(pane), this, id).locator(NODE_TITLE).first();
  await title.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.press(title);
  await this.waitForFrame();
});

// ── the floor, and the branch that scrolls ─────────────────────────────────
//
// A row is never narrower than 10rem (`ROW_FLOOR`); past it the child list of
// its section scrolls sideways (`BRANCH_SCROLL`), and nothing else does.

/** The FLOOR, in the root's own rem — the number `ROW_FLOOR` spells. */
const FLOOR_REM = 10;

/** A section's branch: the list under it that scrolls (`data-branch`). */
const branchOf = (world: OlaiWorld, id: string): Locator =>
  rowIn(world.frontLane(), world, id).locator(":scope > [data-branch]").first();

/**
 * Every row of a section's branch against the floor, read in one frame: how
 * wide each row's LINE is against how wide its list would have made it, and
 * where the row starts against its parent. A row whose list has room FILLS it,
 * as every row always did; a row whose list has less than the floor is the
 * floor wide; and every row starts one indent in from its parent, measured off
 * the first one.
 * The level the floor starts at is predicted from the branch's own width and
 * indent — the window the scenario runs in, not a number written here.
 */
const floorOf = async (world: OlaiWorld, id: string) => {
  const branch = branchOf(world, id);
  await branch.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  return await branch.evaluate((list, { node, gutter, floorRem }) => {
    const floor = floorRem * Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    const inner = (ul: Element) => {
      const style = getComputedStyle(ul);
      return ul.getBoundingClientRect().width - Number.parseFloat(style.borderLeftWidth) -
        Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
    };
    const section = list.closest(node)!;
    // Where a row is DRAWN is its line: a first-level row's item reaches back
    // over the strip beside it (`ROOT_RAIL`), so items do not line up with
    // what a reader sees and lines do.
    const lineOf = (row: Element) => row.querySelector(`:scope > ${gutter}`)!.getBoundingClientRect();
    const rows = [...list.querySelectorAll(node)].map((row) => {
      const parent = row.parentElement!.closest(node)!;
      let depth = 0;
      for (let at: Element | null = row; at !== null && at !== section; at = at.parentElement!.closest(node)) depth++;
      return {
        id: row.getAttribute("data-node-id"),
        depth,
        width: lineOf(row).width,
        list: inner(row.parentElement!),
        step: lineOf(row).left - lineOf(parent).left,
      };
    });
    const indent = rows[0]?.step ?? 0;
    const room = inner(list);
    // The first level whose list is narrower than the floor: the branch's own
    // width, less one indent per level below the first.
    let first = 1;
    while (room - (first - 1) * indent >= floor) first++;
    return { floor, indent, first, rows };
  }, { node: NODE, gutter: NODE_GUTTER, floorRem: FLOOR_REM });
};

Then(
  "every row of {string} past the floor is exactly the floor wide, one indent in from its parent",
  async function (this: OlaiWorld, id: string) {
    const read = await floorOf(this, id);
    const wrong = read.rows.filter((row) => {
      const want = Math.max(read.floor, row.list);
      return Math.abs(row.width - want) > 0.5 || Math.abs(row.step - read.indent) > 0.5;
    });
    assert.deepStrictEqual(wrong, [], `rows off the floor or the indent (floor ${read.floor}px, indent ${read.indent}px)`);
    const floored = read.rows.filter((row) => row.list < read.floor);
    assert.ok(floored.length > 0, `no row of "${id}" reaches the floor — this scenario needs one that does`);
    // Floored rows are exactly the levels the window predicts, and they are the
    // floor wide; the levels above it fill their lists, as they always did.
    for (const row of read.rows) {
      assert.strictEqual(
        row.list < read.floor,
        row.depth >= read.first,
        `"${row.id}" at level ${row.depth}: the floor starts at level ${read.first} in this window`,
      );
    }
  },
);

Then("the branch of {string} holds more than it shows", async function (this: OlaiWorld, id: string) {
  const branch = branchOf(this, id);
  await branch.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const box = await branch.evaluate((list) => ({ scroll: list.scrollWidth, client: list.clientWidth }));
  assert.ok(box.scroll > box.client + 1, `the branch of "${id}" is ${box.scroll}px of rows in a ${box.client}px box`);
});

/** Scrolled the way a person scrolls it: the wheel, sideways, over the
 *  branch — which is what a trackpad's sideways swipe and a shift-wheel send. */
When("I scroll the branch of {string} sideways to its end", async function (this: OlaiWorld, id: string) {
  const branch = branchOf(this, id);
  await branch.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const box = await branch.boundingBox();
  assert.ok(box !== null, `the branch of "${id}" has no box`);
  // Over the part of the branch that is on screen.
  const view = this.viewport();
  const top = Math.max(box.y, 0);
  const bottom = Math.min(box.y + box.height, view.height);
  assert.ok(bottom - top > 20, `the branch of "${id}" is not on screen`);
  await this.page.mouse.move(box.x + box.width / 2, (top + bottom) / 2);
  await this.waitUntil(async () => {
    await this.page.mouse.wheel(600, 0);
    return await branch.evaluate((list) => list.scrollLeft >= list.scrollWidth - list.clientWidth - 1);
  }, `the branch of "${id}" to reach its far end`);
  await this.waitForFrame();
});

Then("the branch of {string} is not scrolled", async function (this: OlaiWorld, id: string) {
  const branch = branchOf(this, id);
  await branch.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(await branch.evaluate((list) => list.scrollLeft), 0, `the branch of "${id}" moved sideways`);
});

/** The branch scrolls sideways and never up and down: nothing in it reaches
 *  past its box vertically, so there is nowhere for it to go. */
Then("the branch of {string} has nowhere to scroll up or down", async function (this: OlaiWorld, id: string) {
  const branch = branchOf(this, id);
  await branch.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const box = await branch.evaluate((list) => ({ top: list.scrollTop, scroll: list.scrollHeight, client: list.clientHeight }));
  assert.ok(box.top === 0 && box.scroll <= box.client + 1, `the branch of "${id}" scrolls up and down: ${JSON.stringify(box)}`);
});

/** An offer wider than its row at the floor is still WHOLE and can be reached:
 *  the branch scrolls to the whole of it, and it is the thing under the
 *  pointer at its middle there. */
Then("the agent offer on {string} can be brought whole into view", async function (this: OlaiWorld, id: string) {
  const offer = offerIn(this, id);
  await offer.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const branch = rowIn(this.frontLane(), this, id).locator("xpath=ancestor::*[@data-branch][1]");
  const seen = await offer.evaluate((button, list) => {
    button.scrollIntoView({ block: "nearest", inline: "nearest" });
    const box = button.getBoundingClientRect();
    const clip = list!.getBoundingClientRect();
    const right = clip.left + (list as HTMLElement).clientLeft + (list as HTMLElement).clientWidth;
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return {
      inside: box.left >= clip.left - 0.5 && box.right <= right + 0.5,
      hit: hit !== null && (hit === button || button.contains(hit)),
      box: { left: box.left, right: box.right },
      clip: { left: clip.left, right },
    };
  }, await branch.elementHandle());
  assert.ok(seen.inside && seen.hit, `the agent offer on "${id}" cannot be seen whole: ${JSON.stringify(seen)}`);
});

/** HOW FAR A ROW DRAWS PAST ITS OWN LINE: the focus ring, two pixels at a
 *  two-pixel offset (`@olai/appearance`'s `chrome.css`). */
const RING_PX = 4;

/** Nothing a row draws is cut by its branch's box: the first line's top, the
 *  last line's bottom and — scrolled to the far end — the far edge of the
 *  widest line all have a ring's room inside the box the branch clips at. */
Then("the rows of the branch of {string} have room for their rings", async function (this: OlaiWorld, id: string) {
  const branch = branchOf(this, id);
  await branch.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const room = await branch.evaluate((list, { gutter, ring }) => {
    const box = list.getBoundingClientRect();
    // The box a scroller clips at: inside its borders, above its scrollbar.
    const clip = {
      top: box.top + list.clientTop,
      right: box.left + list.clientLeft + list.clientWidth,
      bottom: box.top + list.clientTop + list.clientHeight,
    };
    const lines = [...list.querySelectorAll(gutter)].map((line) => line.getBoundingClientRect());
    const atEnd = list.scrollLeft >= list.scrollWidth - list.clientWidth - 1;
    return {
      top: lines[0]!.top - ring - clip.top,
      bottom: clip.bottom - (lines[lines.length - 1]!.bottom + ring),
      right: atEnd ? clip.right - (Math.max(...lines.map((line) => line.right)) + ring) : null,
    };
  }, { gutter: NODE_GUTTER, ring: RING_PX });
  assert.ok(room.top >= -0.5 && room.bottom >= -0.5 && (room.right === null || room.right >= -0.5),
    `the branch of "${id}" cuts what its rows draw (room past a ring: ${JSON.stringify(room)})`);
});

/** Where one piece of the page's chrome stands. */
interface Standing {
  readonly what: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

/** A section's heading: the line of a top-level row (`Tree.tsx`'s
 *  `olai-section` item, the one its pinned band is measured off). */
const HEADINGS = `.olai-section > ${NODE_GUTTER}`;

/** WHAT MUST NOT MOVE when a branch scrolls sideways: the bar, the sidebar,
 *  the trail and the page's name when the page has them, and every section's
 *  heading. Noted, then asked again. */
const chromeOf = async (world: OlaiWorld): Promise<ReadonlyArray<Standing>> => {
  const read = async (scope: Locator, what: string): Promise<ReadonlyArray<Standing>> => {
    const one = scope.first();
    if (!(await one.isVisible())) return [];
    const box = await one.boundingBox();
    return box === null ? [] : [{ what, x: box.x, y: box.y, width: box.width }];
  };
  const headings = world.frontLane().locator(HEADINGS);
  const count = await headings.count();
  return [
    ...await read(world.wholeWindow().locator(APP_HEADER), "the bar"),
    ...await read(world.wholeWindow().locator(SIDEBAR_BODY), "the sidebar"),
    ...await read(world.frontLane().locator(BREADCRUMBS), "the trail"),
    ...await read(world.frontLane().locator(ZOOM_TITLE), "the page's name"),
    ...(await Promise.all(Array.from({ length: count }, (_, at) => read(headings.nth(at), `section heading ${at}`)))).flat(),
  ];
};

const noted = new WeakMap<OlaiWorld, ReadonlyArray<Standing>>();

/** A section heading PINNED under the bar — its top at the bar's bottom edge,
 *  held there by `position: sticky` rather than sitting there by chance — and
 *  sideways exactly where it was noted: the branch under it scrolled, and it
 *  did not. */
Then(
  "the heading of {string} is pinned under the bar where it stood",
  async function (this: OlaiWorld, id: string) {
    const before = noted.get(this)?.find((one) => one.what.startsWith("section heading"));
    assert.ok(before !== undefined, "no section heading was noted");
    const heading = rowIn(this.frontLane(), this, id).locator(NODE_GUTTER).first();
    await heading.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    const bar = await this.wholeWindow().locator(APP_HEADER).first().boundingBox();
    assert.ok(bar !== null, "the bar has no box");
    const now = await heading.evaluate((line) => {
      const box = line.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, moved: scrollY > 0, sticky: getComputedStyle(line).position };
    });
    assert.ok(now.moved && now.sticky === "sticky", `the page has not scrolled the heading into its pin: ${JSON.stringify(now)}`);
    assert.ok(Math.abs(now.y - (bar.y + bar.height)) <= 1, `the heading of "${id}" is at y=${now.y}, the bar ends at ${bar.y + bar.height}`);
    assert.deepStrictEqual({ x: now.x, width: now.width }, { x: before.x, width: before.width }, `the heading of "${id}" slid sideways`);
  },
);

When("I note where the page's chrome stands", async function (this: OlaiWorld) {
  noted.set(this, await chromeOf(this));
});

Then("the page's chrome stands where it stood", async function (this: OlaiWorld) {
  const before = noted.get(this);
  assert.ok(before !== undefined, "nothing was noted");
  assert.ok(before.some((one) => one.what.startsWith("section heading")), "no section heading was noted");
  assert.deepStrictEqual(await chromeOf(this), before);
});

/** A note under a row is the row's own width — past the controls, to the
 *  row's right edge — and never squeezed to nothing. */
Then("the note of {string} is as wide as its row", async function (this: OlaiWorld, id: string) {
  const row = rowIn(this.frontLane(), this, id);
  const note = row.locator(DESC).first();
  await note.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const [line, words] = [await row.locator(NODE_GUTTER).first().boundingBox(), await note.boundingBox()];
  assert.ok(line !== null && words !== null, `the note of "${id}" has no box`);
  assert.ok(words.width > 0 && Math.abs(words.x + words.width - (line.x + line.width)) <= 1,
    `the note of "${id}" spans ${words.x}–${words.x + words.width}px under a line spanning ${line.x}–${line.x + line.width}px`);
});

// ── a panel opened in place under a row at the floor ──────────────────────

/** Every panel that opens IN PLACE under a row, by the name a scenario gives
 *  it (`../../src/browser/Tree.tsx` draws them in the row's item). */
const PANELS: Readonly<Record<string, string>> = {
  "date picker": DATE_PICKER,
  "repeat picker": REPEAT_PICKER,
  "property editor": PROP_EDIT,
  "link panel": EDGE_PANEL,
  "move picker": MOVE_PICKER,
};

/** The controls of one panel open under one row: whatever in it a person
 *  types in or presses — the panel itself when it is the one box. */
const panelControls = (world: OlaiWorld, panel: string, id: string): Locator => {
  const spelled = PANELS[panel];
  assert.ok(spelled !== undefined, `no panel called ${JSON.stringify(panel)}; one of ${Object.keys(PANELS).join(", ")}`);
  const CONTROL = "input, button, select, textarea";
  return rowIn(world.frontLane(), world, id).locator(`${spelled}:is(${CONTROL}), ${spelled} :is(${CONTROL})`);
};

const widths = new WeakMap<OlaiWorld, ReadonlyArray<number>>();

/** The width each control of a panel is drawn at under a row with room, which
 *  is its natural width in this window. */
When(
  "I note how wide the controls of the {string} under {string} are",
  async function (this: OlaiWorld, panel: string, id: string) {
    const controls = panelControls(this, panel, id);
    await controls.first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    widths.set(this, await controls.evaluateAll((all) => all.map((control) => control.getBoundingClientRect().width)));
  },
);

/** At least as wide as under a row with room — or, for a box that declares
 *  the narrowest it may be drawn (a `min-width` of its own), at least that —
 *  and every control can be brought into view and pressed: the branch scrolls
 *  to it, and nothing else is on top of it there. */
Then(
  "every control of the {string} under {string} is as wide as noted, and can be reached",
  async function (this: OlaiWorld, panel: string, id: string) {
    const before = widths.get(this);
    assert.ok(before !== undefined, "no widths were noted");
    const controls = panelControls(this, panel, id);
    await controls.first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    const now = await controls.evaluateAll((all) => all.map((control) => {
      const box = control.getBoundingClientRect();
      const holder = control.parentElement!.getBoundingClientRect();
      return {
        width: box.width,
        least: Number.parseFloat(getComputedStyle(control).minWidth) || 0,
        // Inside the box that draws around it: a holder squeezed narrower
        // than the control spills the control out through its own border.
        held: box.left >= holder.left - 0.5 && box.right <= holder.right + 0.5,
      };
    }));
    assert.strictEqual(now.length, before.length, `the ${panel} draws a different set of controls here`);
    now.forEach(({ width, least, held }, at) => {
      const room = before[at]!;
      const want = least > 0 ? Math.min(room, least) : room;
      assert.ok(width >= want - 0.5, `control ${at} of the ${panel} is ${width}px, ${room}px under a row with room (its own least ${least}px)`);
      assert.ok(held, `control ${at} of the ${panel} spills out of the box drawn around it`);
    });
    for (let at = 0; at < now.length; at++) {
      const reached = await controls.nth(at).evaluate((control) => {
        control.scrollIntoView({ block: "nearest", inline: "nearest" });
        const box = control.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return hit !== null && (hit === control || control.contains(hit));
      });
      assert.ok(reached, `control ${at} of the ${panel} under "${id}" cannot be reached`);
    }
  },
);

// ── gestures over a branch scrolled sideways ───────────────────────────────
//
// The drop line and the sweep's band are drawn on the document body, where
// nothing clips them, from the lines a gesture measured (`drag/lines.ts`). So
// they are asked of the branch's box: what a person sees the rows through.

/** The box a branch is seen through, in the viewport: inside its borders and
 *  above its scrollbar. */
const seenThrough = (world: OlaiWorld, id: string) =>
  branchOf(world, id).evaluate((list) => {
    const box = list.getBoundingClientRect();
    const left = box.left + list.clientLeft;
    const top = box.top + list.clientTop;
    return { left, right: left + list.clientWidth, top, bottom: top + list.clientHeight };
  });

const insideBranch = async (world: OlaiWorld, drawn: Locator, what: string, id: string) => {
  await drawn.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const box = await drawn.boundingBox();
  assert.ok(box !== null, `${what} has no box`);
  const seen = await seenThrough(world, id);
  assert.ok(
    box.x >= seen.left - 0.5 && box.x + box.width <= seen.right + 0.5 && box.width > 0,
    `${what} runs ${box.x}–${box.x + box.width}px, and the branch of "${id}" shows ${seen.left}–${seen.right}px`,
  );
};

Then("the drop line lies inside the branch of {string}", async function (this: OlaiWorld, id: string) {
  await insideBranch(this, this.wholeWindow().locator(DROP_LINE).first(), "the drop line", id);
});

/** The band spans the rows' own width — every row's on the page, section
 *  headings included, which stand left of the branch — so what a branch
 *  scrolled sideways must not do is carry it past its right edge, where the
 *  rows run on unseen. */
Then("the band reaches no further right than the branch of {string} shows", async function (this: OlaiWorld, id: string) {
  const band = this.wholeWindow().locator(SWEEP_BAND).first();
  await band.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const box = await band.boundingBox();
  assert.ok(box !== null, "the band has no box");
  const seen = await seenThrough(this, id);
  assert.ok(box.x + box.width <= seen.right + 0.5, `the band ends at ${box.x + box.width}px, past the branch's ${seen.right}px`);
});

/** Where the drop line is, and what it names — noted, for the scroll after. */
interface Noted {
  readonly left: number;
  readonly parent: string | null;
  readonly after: string | null;
  readonly moved: number;
}
const dropNoted = new WeakMap<OlaiWorld, Noted>();

When("I note where the drop line is", async function (this: OlaiWorld) {
  const line = this.wholeWindow().locator(DROP_LINE).first();
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const box = await line.boundingBox();
  assert.ok(box !== null, "the drop line has no box");
  dropNoted.set(this, {
    left: box.x,
    parent: await line.getAttribute("data-parent"),
    after: await line.getAttribute("data-after"),
    moved: 0,
  });
});

/** The wheel, sideways, with the row still held — a trackpad's swipe under a
 *  hand that has not let go. How far the branch went is noted beside the line. */
When(
  "I scroll the branch of {string} back a little while holding the row",
  async function (this: OlaiWorld, id: string) {
    const before = dropNoted.get(this);
    assert.ok(before !== undefined, "the drop line was not noted");
    const branch = branchOf(this, id);
    const was = await branch.evaluate((list) => list.scrollLeft);
    await this.page.mouse.wheel(-60, 0);
    await this.waitUntil(async () => (await branch.evaluate((list) => list.scrollLeft)) < was - 1,
      `the branch of "${id}" to scroll back`);
    await this.waitForFrame();
    const now = await branch.evaluate((list) => list.scrollLeft);
    dropNoted.set(this, { ...before, moved: was - now });
  },
);

Then("the drop line has moved with the rows", async function (this: OlaiWorld) {
  const before = dropNoted.get(this);
  assert.ok(before !== undefined && before.moved > 0, "the branch did not scroll under the held row");
  const line = this.wholeWindow().locator(DROP_LINE).first();
  await this.waitUntil(async () => {
    const box = await line.boundingBox();
    return box !== null && Math.abs(box.x - (before.left + before.moved)) <= 1;
  }, `the drop line to move ${before.moved}px with the rows`).catch(async () => {
    assert.fail(`the drop line is at ${(await line.boundingBox())?.x}px; it was at ${before.left}px and the rows moved ${before.moved}px`);
  });
  assert.strictEqual(await line.getAttribute("data-parent"), before.parent);
  assert.strictEqual(await line.getAttribute("data-after"), before.after);
});

// ── arriving at a row ──────────────────────────────────────────────────────

/** Where a row's LINE starts against the box its branch is seen through, and
 *  whether it is on the screen up and down. */
interface Start {
  readonly start: number;
  readonly seen: Span | null;
  readonly onScreen: boolean;
}
interface Span {
  readonly left: number;
  readonly right: number;
}

const startOf = async (world: OlaiWorld, id: string): Promise<Start> => {
  const line = await lineOf(world, id);
  return await line.evaluate((node, branchMark) => {
    const box = node.getBoundingClientRect();
    const branch = node.closest(branchMark);
    const seen = branch === null ? null : (() => {
      const at = branch.getBoundingClientRect();
      const left = at.left + branch.clientLeft;
      return { left, right: left + branch.clientWidth };
    })();
    return {
      start: box.left,
      seen,
      onScreen: box.top >= 0 && box.bottom <= innerHeight,
    };
  }, "[data-branch]");
};

Then("the start of {string} is out of view", async function (this: OlaiWorld, id: string) {
  const at = await startOf(this, id);
  assert.ok(at.seen !== null && (at.start < at.seen.left - 0.5 || at.start >= at.seen.right),
    `the start of "${id}" is in view: ${JSON.stringify(at)}`);
});

Then("the start of {string} is in view", async function (this: OlaiWorld, id: string) {
  const inView = (at: Start) =>
    at.onScreen && (at.seen === null || (at.start >= at.seen.left - 0.5 && at.start < at.seen.right));
  await this.waitUntil(async () => inView(await startOf(this, id)), `the start of "${id}" to come into view`)
    .catch(async () => {
      assert.fail(`the start of "${id}" is not in view: ${JSON.stringify(await startOf(this, id))}`);
    });
});

/** A click on the part of a cut row a person can see: the middle of what
 *  shows of its line, on its first line of words. */
When("I click the part of the line of {string} that shows", async function (this: OlaiWorld, id: string) {
  const line = await lineOf(this, id);
  const at = await line.evaluate((node, title) => {
    const box = node.getBoundingClientRect();
    const words = node.querySelector(title)!.getBoundingClientRect();
    const branch = node.closest("[data-branch]")!;
    const seen = branch.getBoundingClientRect();
    const left = Math.max(box.left, seen.left + branch.clientLeft);
    const right = Math.min(box.right, seen.left + branch.clientLeft + branch.clientWidth);
    return { x: (left + right) / 2, y: words.top + Number.parseFloat(getComputedStyle(node).paddingTop) + 8 };
  }, NODE_TITLE);
  await this.page.mouse.click(at.x, at.y);
  await this.waitForFrame();
});

/** The page and the branch STAY where an arrival put them: sampled frame by
 *  frame, and nothing moves — an arrival with less motion is a landing, not a
 *  glide that happens to have started. */
Then("the page and the branch of {string} hold still", async function (this: OlaiWorld, id: string) {
  const branch = branchOf(this, id);
  await branch.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const frames = await branch.evaluate(async (list) => {
    const seen: Array<string> = [];
    for (let at = 0; at < 12; at++) {
      seen.push(`${Math.round(scrollY)},${Math.round(list.scrollLeft)}`);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    return seen;
  });
  assert.strictEqual(new Set(frames).size, 1, `the page and the branch moved after the arrival: ${frames.join(" → ")}`);
});

// ── what hangs off a deep row in a scrolled branch ─────────────────────────

/** A panel hung from something: under it or — near the window's foot —
 *  flipped above it, and across its start sideways (at it, or shifted left
 *  where the window's edge would cut the panel off). */
const hangsFrom = (panel: { x: number; y: number; width: number; height: number }, from: { x: number; y: number; width: number; height: number }) =>
  panel.x <= from.x + 4 && panel.x + panel.width >= from.x + 4 &&
  (Math.abs(panel.y - (from.y + from.height)) <= 8 || Math.abs(panel.y + panel.height - from.y) <= 8);

Then("the node menu hangs from the row {string}", async function (this: OlaiWorld, id: string) {
  const trigger = rowIn(this.frontLane(), this, id).locator(NODE_MENU).first();
  const panel = this.wholeWindow().locator(NODE_MENU_PANEL).first();
  await panel.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => {
    const [p, t] = [await panel.boundingBox(), await trigger.boundingBox()];
    return p !== null && t !== null && hangsFrom(p, t);
  }, `the node menu to hang from the ••• of "${id}"`).catch(async () => {
    assert.fail(`the node menu is at ${JSON.stringify(await panel.boundingBox())}, the ••• of "${id}" at ${JSON.stringify(await trigger.boundingBox())}`);
  });
});

Then("the completions hang from the title of {string}", async function (this: OlaiWorld, id: string) {
  const title = rowIn(this.frontLane(), this, id).locator(NODE_TITLE).first();
  const panel = this.wholeWindow().locator(COMPLETIONS).first();
  await panel.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => {
    const [p, t] = [await panel.boundingBox(), await title.boundingBox()];
    return p !== null && t !== null && hangsFrom(p, t);
  }, `the completions to hang from the title of "${id}"`).catch(async () => {
    assert.fail(`the completions are at ${JSON.stringify(await panel.boundingBox())}, the title of "${id}" at ${JSON.stringify(await title.boundingBox())}`);
  });
});

/** The wheel over the branch, sideways by a little: on, or back. */
const nudge = async (world: OlaiWorld, id: string, by: number) => {
  const branch = branchOf(world, id);
  const was = await branch.evaluate((list) => list.scrollLeft);
  const box = await branch.boundingBox();
  assert.ok(box !== null, `the branch of "${id}" has no box`);
  const view = world.viewport();
  await world.page.mouse.move(box.x + box.width / 2, (Math.max(box.y, 0) + Math.min(box.y + box.height, view.height)) / 2);
  await world.page.mouse.wheel(by, 0);
  await world.waitUntil(async () => Math.abs((await branch.evaluate((list) => list.scrollLeft)) - was) > 1,
    `the branch of "${id}" to scroll`);
  await world.waitForFrame();
};

When("I scroll the branch of {string} back a little", async function (this: OlaiWorld, id: string) {
  await nudge(this, id, -60);
});

When("I scroll the branch of {string} sideways a little", async function (this: OlaiWorld, id: string) {
  await nudge(this, id, 60);
});

// ── a landing outside a scrolled branch, and the first one inside it ───────

/** Under a row, at the START of another — the top level's own start, when the
 *  other is a section: where a person points to ask for that level. */
When(
  "I pick up the bullet of {string} and hold it under the title of {string} where {string} starts",
  async function (this: OlaiWorld, id: string, under: string, level: string) {
    const title = await this.box(rowIn(this.frontLane(), this, under).locator(NODE_TITLE).first(), `the title of "${under}"`);
    const start = await (await lineOf(this, level)).evaluate((node) => node.getBoundingClientRect().left);
    await carry(this, this.frontLane(), id, { x: start + 2, y: title.y + title.height + 2 });
  },
);

Then("the drop line would put it at the top level", async function (this: OlaiWorld) {
  await this.expectChromeAttribute(DROP_LINE, "data-parent", "", "the drop line");
});

const dropLineLeft = async (world: OlaiWorld): Promise<number> => {
  const line = world.wholeWindow().locator(DROP_LINE).first();
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const box = await line.boundingBox();
  assert.ok(box !== null, "the drop line has no box");
  return box.x;
};

Then("the drop line starts where the line of {string} starts", async function (this: OlaiWorld, id: string) {
  const start = await (await lineOf(this, id)).evaluate((node) => node.getBoundingClientRect().left);
  const left = await dropLineLeft(this);
  assert.ok(Math.abs(left - start) <= 1, `the drop line starts at ${left}px, and "${id}" at ${start}px`);
});

/** Where the rows of a branch are drawn: its first row's line, as much of it
 *  as the branch shows — which is where a first child would be drawn. */
Then("the drop line starts where the rows of the branch of {string} are drawn", async function (this: OlaiWorld, id: string) {
  const drawn = await branchOf(this, id).evaluate((list, gutter) => {
    const first = list.querySelector(gutter)!.getBoundingClientRect();
    const seen = list.getBoundingClientRect().left + list.clientLeft;
    return Math.max(first.left, seen);
  }, NODE_GUTTER);
  const left = await dropLineLeft(this);
  assert.ok(Math.abs(left - drawn) <= 1, `the drop line starts at ${left}px, and the rows of "${id}" at ${drawn}px`);
});

Then("the node {string} is a top-level row right after {string}", async function (this: OlaiWorld, id: string, before: string) {
  const row = rowIn(this.frontLane(), this, id);
  await this.waitUntil(async () => {
    if ((await row.count()) === 0) return false;
    return await row.evaluate((item, { node, before }) => {
      const above = item.previousElementSibling;
      return item.parentElement?.closest(node) === null && above?.getAttribute("data-node-id") === before;
    }, { node: NODE, before: this.nodeId(before) });
  }, `"${id}" to be a top-level row right after "${before}"`);
});

// ── arriving leaves the room a row has at rest ─────────────────────────────

/** The row's ring on the side an arrival brings it in from: its line's start,
 *  less the ring, is inside the box its branch is seen through — not on the
 *  rail, not cut. Up and down too. */
Then("the ring of {string} is whole on its left inside its branch", async function (this: OlaiWorld, id: string) {
  const line = await lineOf(this, id);
  const read = async () => await line.evaluate((node, ring) => {
    const branch = node.closest("[data-branch]")!;
    const at = branch.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    const clip = { left: at.left + branch.clientLeft, top: at.top + branch.clientTop, bottom: at.top + branch.clientTop + branch.clientHeight };
    return { left: box.left - ring - clip.left, top: box.top - ring - clip.top, bottom: clip.bottom - (box.bottom + ring) };
  }, RING_PX);
  await this.waitUntil(async () => {
    const room = await read();
    return room.left >= -0.5 && room.top >= -0.5 && room.bottom >= -0.5;
  }, `the ring of "${id}" to be whole inside its branch`).catch(async () => {
    assert.fail(`the branch of "${id}" cuts its ring (room past it: ${JSON.stringify(await read())})`);
  });
});

Then("the branch of {string} is back at rest", async function (this: OlaiWorld, id: string) {
  const branch = branchOf(this, id);
  await this.waitUntil(async () => (await branch.evaluate((list) => list.scrollLeft)) === 0, `the branch of "${id}" to be at rest`)
    .catch(async () => {
      assert.fail(`the branch of "${id}" is scrolled ${await branch.evaluate((list) => list.scrollLeft)}px`);
    });
});

// ── the branch's own box is not scaffolding ────────────────────────────────

/** A press on the branch's OWN box, where its scrollbar is drawn — the room
 *  under its last row — and a pull from there, as a hand dragging the bar
 *  makes. Headless, the suite's browser draws no bar; what it can hold is that
 *  the box the bar belongs to is not a press a sweep begins on. */
When("I press the branch of {string} under its last row and pull", async function (this: OlaiWorld, id: string) {
  const branch = branchOf(this, id);
  await branch.evaluate((list) => { list.scrollIntoView({ block: "end" }); });
  await this.waitForFrame();
  const at = await branch.evaluate((list) => {
    const box = list.getBoundingClientRect();
    return { x: box.left + list.clientLeft + list.clientWidth / 2, y: box.top + list.clientTop + list.clientHeight - 1 };
  });
  const hit = await this.page.evaluate(({ x, y }) => {
    const on = document.elementFromPoint(x, y);
    return on === null ? "nothing" : on.hasAttribute("data-branch") ? "branch" : `${on.tagName} ${on.getAttribute("class") ?? ""}`;
  }, at);
  assert.strictEqual(hit, "branch", `the point pressed (${JSON.stringify(at)}) is not on the branch of "${id}" itself`);
  await this.page.mouse.move(at.x, at.y);
  await this.page.mouse.down();
  await this.page.mouse.move(at.x + 80, at.y - 120, { steps: 10 });
  await this.waitForFrame();
});

// ── a finger on a branch ───────────────────────────────────────────────────

/** A point on the part of a row's line that shows: the middle of what shows
 *  of it, on its first line of words. */
const shownPartOf = async (world: OlaiWorld, id: string) => {
  const line = await lineOf(world, id);
  // Up and down only: the page brings the row to the middle of the screen,
  // and the branch stays where the finger left it.
  await line.evaluate((node) => { const box = node.getBoundingClientRect(); window.scrollBy(0, box.top - innerHeight / 2); });
  await world.waitForFrame();
  return await line.evaluate((node, title) => {
    const box = node.getBoundingClientRect();
    const words = node.querySelector(title)!.getBoundingClientRect();
    const branch = node.closest("[data-branch]")!;
    const seen = branch.getBoundingClientRect();
    const left = Math.max(box.left, seen.left + branch.clientLeft, 0);
    const right = Math.min(box.right, seen.left + branch.clientLeft + branch.clientWidth, innerWidth);
    return { x: (left + right) / 2, y: words.top + 8 };
  }, NODE_TITLE);
};

/** Where the page stood when a finger went down — read again after. */
const pageAt = new WeakMap<OlaiWorld, { readonly x: number; readonly y: number }>();
const scrollOfPage = (world: OlaiWorld) => world.page.evaluate(() => ({ x: scrollX, y: scrollY }));

When("I drag a finger sideways across the rows of {string} by {int} pixels", async function (this: OlaiWorld, id: string, by: number) {
  const branch = branchOf(this, id);
  await branch.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  // On the first of its rows that is on screen, a little in from its start.
  const at = await branch.evaluate((list, gutter) => {
    const seen = list.getBoundingClientRect();
    // Beside the first row on screen, near the right edge of what the branch
    // shows, so the finger travels left across the branch.
    const line = [...list.querySelectorAll(gutter)].map((one) => one.getBoundingClientRect())
      .find((box) => box.top >= 60 && box.bottom <= innerHeight)!;
    return { x: seen.right - 20, y: line.top + line.height / 2 };
  }, NODE_GUTTER);
  pageAt.set(this, await scrollOfPage(this));
  await this.slide(at, { x: -by, y: 0 });
});

Then("the branch of {string} has scrolled sideways and the page has not", async function (this: OlaiWorld, id: string) {
  const was = pageAt.get(this);
  assert.ok(was !== undefined, "no finger was put on the page");
  const shift = await branchOf(this, id).evaluate((list) => list.scrollLeft);
  assert.ok(shift > 20, `the branch of "${id}" moved ${shift}px under the finger`);
  assert.deepStrictEqual(await scrollOfPage(this), was, "the page moved under a sideways finger");
});

Then("the branch of {string} is at its far end", async function (this: OlaiWorld, id: string) {
  const at = await branchOf(this, id).evaluate((list) => ({ left: list.scrollLeft, end: list.scrollWidth - list.clientWidth }));
  assert.ok(at.left >= at.end - 1, `the branch of "${id}" is at ${at.left}px of ${at.end}px`);
});

When("I hold a finger on the part of the line of {string} that shows", async function (this: OlaiWorld, id: string) {
  await this.holdDownAt(await shownPartOf(this, id));
  await this.letGo();
});

// ── the row's own page, in a line too narrow for its offer ─────────────────

/** The page's name and the line it heads (`NodePage.tsx`, `LINE_SCOPE`). */
const pageName = (world: OlaiWorld): Locator => world.frontLane().locator(ZOOM_TITLE).first();
const pageNameLine = async (world: OlaiWorld): Promise<number> => {
  const name = pageName(world);
  await name.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  return await name.evaluate((node) => node.closest('[class*="@container/line"]')!.getBoundingClientRect().width /
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
};

Then("the line of the page's name is narrower than 28rem", async function (this: OlaiWorld) {
  const rem = await pageNameLine(this);
  assert.ok(rem < ROOMY_REM, `the page's name has a ${rem}rem line`);
});

Then("the line of the page's name is at least 28rem wide", async function (this: OlaiWorld) {
  const rem = await pageNameLine(this);
  assert.ok(rem >= ROOMY_REM, `the page's name has a ${rem}rem line`);
});

When("I hover the page's name", async function (this: OlaiWorld) {
  await pageName(this).hover();
  await this.waitForFrame();
});

const pageOffer = (world: OlaiWorld): Locator =>
  world.frontLane().locator(`header ${selector(HARNESS_TESTID.agentStart)}`).first();

Then("the agent offer on the page's name is not drawn", async function (this: OlaiWorld) {
  const offer = pageOffer(this);
  await offer.waitFor({ state: "attached", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => !(await offer.isVisible()), "the agent offer on the page's name to be put away");
});

Then("the agent offer on the page's name is seen", async function (this: OlaiWorld) {
  await expectSeen(this, pageOffer(this), "the agent offer on the page's name");
});

// ── what the branch's top room lies over ───────────────────────────────────

Then("the note of {string} is shown", async function (this: OlaiWorld, id: string) {
  await rowIn(this.frontLane(), this, id).locator(DESC).first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/**
 * A PRESS IN THE TOP ROOM OF A BRANCH reaches what is drawn there. The room is
 * the branch's padding with a matching negative margin, so its box starts a
 * ring's room above its first row; whatever its section draws above it — the
 * heading's line, its note, a panel open under it — keeps its own presses:
 * wherever one of them reaches into the room, a press there lands in it.
 */
Then("a press in the top room of the branch of {string} reaches what is drawn there", async function (this: OlaiWorld, id: string) {
  const branch = branchOf(this, id);
  await branch.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  // The section's top a little below the bar, where its heading is not yet
  // pinned: the heading, whatever is open under it and the branch's first row
  // are all on screen, each where the page lays it out.
  await branch.evaluate((list) => { window.scrollBy(0, list.parentElement!.getBoundingClientRect().top - 160); });
  await this.waitForFrame();
  const missed = await branch.evaluate((list, gutter) => {
    const room = list.getBoundingClientRect();
    const first = list.querySelector(gutter)!.getBoundingClientRect();
    if (first.top - room.top < 3) return [`the branch has ${first.top - room.top}px of room above its first row`];
    const above = [...list.parentElement!.children].filter((one) => one !== list &&
      (one.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
    const out: Array<string> = [];
    for (const one of above) {
      const box = one.getBoundingClientRect();
      if (box.height === 0 || box.width === 0) continue;
      // Only what reaches into the room: below its top, above the first row.
      const top = Math.max(box.top, room.top);
      const bottom = Math.min(box.bottom, first.top);
      if (bottom - top <= 0.5) continue;
      const y = (top + bottom) / 2;
      for (const x of [box.left + 8, (box.left + box.right) / 2, box.right - 8]) {
        if (x < room.left || x > room.right) continue;
        const hit = document.elementFromPoint(x, y);
        if (hit === null || !one.contains(hit)) out.push(`${one.getAttribute("data-testid") ?? one.tagName} at ${Math.round(x)},${y.toFixed(1)} -> ${hit?.tagName ?? "nothing"}`);
      }
    }
    return out;
  }, NODE_GUTTER);
  assert.deepStrictEqual(missed, [], `a press in the room of the branch of "${id}" lands on the branch instead`);
});
