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
  attr,
  DATE,
  NODE_GUTTER,
  NODE_TITLE,
  nodeSelector,
  NOTE_MARK,
  POLL_TIMEOUT,
} from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

// ── the outline ───────────────────────────────────────────────────────────

/** One level of the chain. Twenty of them, each the parent of the next.
 *
 *  ONLY THE CHAIN, with no siblings beside it: opening a row's editor on an
 *  outline of more than about two dozen drawn rows raises Solid's
 *  `WIDE_SCOPE_DEPS` in the editor's own walk of the page (`flatten` in
 *  `../../src/browser/edit/editing.tsx`'s `drawn`), on master as on this
 *  branch, and the suite fails a scenario on any finding it does not allow. */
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
    desc: "The shop shuts at four in winter. The old tin is on the shelf above the stove.",
  },
  { id: "blue-lid", title: "Blue-lid tin" },
  { id: "batch", title: "Note the batch number from the old tin in the engine log, so it can be matched if the shop has to order it in", todo: true },
];

/** The records, in file order: the refit and its chain, then a second section
 *  of two shallow rows. Marks carry a day the way the corpus's own do. */
const boatRefit = (): string => {
  const records: Array<Record<string, string>> = [{ id: "refit", ord: "a0", title: "Narrowboat refit" }];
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
    { id: "mooring", ord: "a1", title: "Mooring paperwork" },
    { id: "licence", parent: "mooring", ord: "a0", title: "Renew the licence", todo: "2027-03-01", date: "2027-04-01" },
    { id: "insurer", parent: "mooring", ord: "a1", title: "Send the insurer the survey", done: "2027-03-02" },
  );
  return records.map((record) => JSON.stringify(record)).join("\n");
};

When("I write the boat refit into {string}", function (this: OlaiWorld, file: string) {
  this.writeServed(file, boatRefit());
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
