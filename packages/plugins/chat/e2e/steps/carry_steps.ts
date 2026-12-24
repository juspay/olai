import assert from "node:assert/strict";
import type { Locator } from "@olai/tests/harness/playwright.ts";
import { When, Then } from "@olai/tests/harness/runner.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import { selector } from "@olai/web/testlib";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import {
  CHAT_PANEL,
  NODE_TITLE,
  OFFLINE,
  attr,
  CHAT_INPUT,
  SIDEBAR,
  POLL_TIMEOUT,
} from "@olai/tests/harness/world.ts";
import {
  CHAT_DIFF,
  CHAT_ENTRY,
  CHAT_DROP,
  CHAT_GRIP,
} from "../selectors.ts";
import { aimAtVisible, carryPointer, titleOf, pressBullet } from "@olai/tests/harness/dragging.ts";

/** WHERE A PERSON PRESSES A ROW'S GRIP, and proof that a press there reaches
 *  it. A hand on the row reveals the grip, and its box is where it is laid
 *  out — but a box says nothing about what is drawn OVER it: a grip under a
 *  page's pinned head is laid out exactly where it was, and a press on it
 *  lands on the head and selects text. So the point is asked what is topmost
 *  there, and a step that would press something else fails naming it. It
 *  neither scrolls nor waits for the grip to come clear: where the row stands
 *  is the scenario's question, not this helper's to fix. */
const gripPoint = async (world: OlaiWorld, entry: Locator): Promise<{ readonly x: number; readonly y: number }> => {
  await entry.hover();
  const box = await world.box(entry.locator("..").locator(CHAT_GRIP).first(), "transcript grip");
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const there = await world.topmostTestidAt(point.x, point.y);
  assert.equal(there, PLUGIN_TESTID.chatGrip, `the grip's centre is under "${there}", so a press there would not lift the row`);
  return point;
};

/** WHERE THE COMPOSER IS once the conversation has arrived and the composer
 *  has stopped moving. A fold opened a moment ago is still taking its rows,
 *  and each one pushes the composer down: a box measured before they landed
 *  was the place it had left by the time the pointer got there, and the carry
 *  landed on the conversation's header. */
const settledComposer = async (world: OlaiWorld) => {
  await world.waitUntil(async () => await world.chat(CHAT_PANEL).first().getAttribute("data-session-id") !== null,
    "the conversation to arrive");
  let box = await world.box(world.chat(CHAT_INPUT), "composer");
  await world.waitUntil(async () => {
    await world.waitForFrame();
    const now = await world.box(world.chat(CHAT_INPUT), "composer");
    const still = now.x === box.x && now.y === box.y && now.width === box.width && now.height === box.height;
    box = now;
    return still;
  }, "the composer to hold still");
  return box;
};
When("I carry row {string} over the conversation", async function(this: OlaiWorld, id: string) {
  const box = await settledComposer(this);
  await pressBullet(this, this.frontLane(), id);
  await this.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  await this.chat(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});
When("I drop row {string} into the conversation", async function(this: OlaiWorld, id: string) {
  const box = await settledComposer(this);
  await pressBullet(this, this.frontLane(), id);
  await this.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  await this.chat(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.page.mouse.up();
});
When("I release the carry", async function(this: OlaiWorld) { await this.page.mouse.up(); });
When("I cancel the carry", async function(this: OlaiWorld) { await this.page.keyboard.press("Escape"); await this.page.mouse.up(); });
Then("the conversation offers {string}", async function(this: OlaiWorld, sentence: string) {
  await this.waitUntil(async () => (await this.chat(CHAT_DROP).textContent())?.trim() === sentence, sentence);
});
Then("no conversation is lit for a carry", async function(this: OlaiWorld) {
  await this.wholeWindow().locator(`${CHAT_DROP}[data-carrying]`).waitFor({ state: "hidden", timeout: POLL_TIMEOUT });
});
When("I quote the last {string} row into the conversation", async function(this: OlaiWorld, kind: string) {
  const source = await gripPoint(this, this.chat(`${CHAT_ENTRY}${attr("data-kind", kind)}`).last());
  const target = await this.box(this.chat(CHAT_INPUT), "composer");
  await carryPointer(this, source, { x: target.x + target.width / 2, y: target.y + target.height / 2 });
  await this.chat(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.page.mouse.up();
});
When("I drop sidebar file {string} into the conversation", async function(this: OlaiWorld, path: string) {
  const source = await this.box(this.wholeWindow().locator(SIDEBAR).locator(`a${attr("data-file", path)}`), "file row");
  const target = await this.box(this.chat(CHAT_INPUT), "composer");
  await carryPointer(this, { x: source.x + source.width / 2, y: source.y + source.height / 2 }, { x: target.x + target.width / 2, y: target.y + target.height / 2 });
  await this.chat(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.page.mouse.up();
});
Then("the composer contains exactly:", async function(this: OlaiWorld, text: string) {
  await this.waitUntil(async () => (await this.chat(CHAT_INPUT).inputValue()).trimEnd() === text, "carried text in composer");
});
When("I drag the held finger into the conversation", async function(this: OlaiWorld) {
  const box = await this.box(this.chat(CHAT_INPUT), "composer");
  await this.dragFinger({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await this.chat(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});
When("I hold the last {string} transcript row", async function(this: OlaiWorld, kind: string) {
  const row = this.chat(`${CHAT_ENTRY}${attr("data-kind", kind)}`).last();
  await row.evaluate(element => element.scrollIntoView({ block: "center" }));
  await this.waitForFrame();
  await this.holdDown(row);
});
When("I hold sidebar file {string}", async function(this: OlaiWorld, path: string) {
  await this.wholeWindow().locator(SIDEBAR).locator(`a${attr("data-file", path)}`).scrollIntoViewIfNeeded();
  await this.holdDown(this.wholeWindow().locator(SIDEBAR).locator(`a${attr("data-file", path)}`));
});
When("I drop the last message above outline row {string}", async function(this: OlaiWorld, id: string) {
  const source = await gripPoint(this, this.chat(`${CHAT_ENTRY}${attr("data-kind", "user")}`).last());
  const target = await this.box(this.nodeTitle(id), "outline row");
  await carryPointer(this, source, { x: target.x + 4, y: target.y - 2 });
  await this.page.mouse.up();
});
Then("the outline contains {string}", async function(this: OlaiWorld, title: string) {
  await this.frontLane().locator(NODE_TITLE).filter({ hasText: title }).first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});
Then("the outline does not contain {string}", async function(this: OlaiWorld, title: string) {
  await this.wholeWindow().locator(NODE_TITLE).filter({ hasText: title }).waitFor({ state: "hidden", timeout: POLL_TIMEOUT });
});
When("I carry the last {string} row over the conversation", async function(this: OlaiWorld, kind: string) {
  const source = await gripPoint(this, this.chat(`${CHAT_ENTRY}${attr("data-kind", kind)}`).last());
  const target = await this.box(this.chat(CHAT_INPUT), "composer");
  await carryPointer(this, source, { x: target.x + target.width / 2, y: target.y + target.height / 2 });
  await this.chat(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});
/** The last answer's row and the grip beside it. The grip is mounted for any
 *  row with words to carry, whatever the pointer; what differs is whether it
 *  is drawn. */
const lastAnswerGrip = async (world: OlaiWorld) => {
  const entry = world.chat(`${CHAT_ENTRY}${attr("data-kind", "agent")}`).last();
  await entry.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const grip = entry.locator("..").locator(CHAT_GRIP);
  assert.equal(await grip.count(), 1, "the answer has no grip mounted beside it");
  return { entry, grip };
};

/** WHERE THE POINTER IS A FINGER the answer draws no grip: the row itself is
 *  the handle (a hold on it carries the words), and the grip is not displayed
 *  at all — no box, so nothing a finger could land on beside the words. */
Then("the last answer draws no grip beside it", async function(this: OlaiWorld) {
  const { entry, grip } = await lastAnswerGrip(this);
  await entry.tap();
  assert.equal(await grip.evaluate((element) => getComputedStyle(element).display), "none", "the grip is displayed on a phone");
  assert.equal(await grip.boundingBox(), null, "the grip has a box on a phone");
});

/** ...AND WHERE IT IS A MOUSE, the grip is drawn beside the answer, and shows
 *  under the pointer. */
Then("the last answer shows its grip under the pointer", async function(this: OlaiWorld) {
  const { entry, grip } = await lastAnswerGrip(this);
  await entry.hover();
  assert.notEqual(await grip.evaluate((element) => getComputedStyle(element).display), "none", "the grip is not displayed on a desktop");
  const box = await grip.boundingBox();
  assert.ok(box !== null && box.width > 0 && box.height > 0, "the grip has no box on a desktop");
  await this.waitUntil(async () => Number(await grip.evaluate((element) => getComputedStyle(element).opacity)) > 0,
    "the grip to show under the pointer");
});

When("I press the last transcript grip without travelling", async function(this: OlaiWorld) {
  // THE LAST GRIP, not the last row's: a row with nothing to carry draws none.
  const entries = this.chat(CHAT_ENTRY);
  let at = (await entries.count()) - 1;
  while (at > 0 && (await entries.nth(at).locator("..").locator(CHAT_GRIP).count()) === 0) at -= 1;
  const entry = entries.nth(Math.max(at, 0));
  try {
    const point = await gripPoint(this, entry);
    await this.page.mouse.click(point.x, point.y);
  } catch (cause) {
    // WHAT THE TRANSCRIPT HELD when the grip never came: a grip is drawn only
    // for a row with words to carry (an agent row that is not streaming, a
    // user row, a tool row with something to show), so each row's kind, its
    // streaming mark and whether a grip stands beside it say which held.
    const rows = await this.chat(CHAT_ENTRY)
      .evaluateAll((nodes, grip) => nodes.map((node) =>
        `${node.getAttribute("data-kind")} streaming=${node.getAttribute("data-streaming")} grip=${node.parentElement?.querySelector(grip) != null}`), CHAT_GRIP)
      .catch((failure: unknown) => [`(rows unreadable: ${String(failure)})`]);
    const read = (where: ReturnType<OlaiWorld["chat"]>, name: string) =>
      where.getAttribute(name, { timeout: 2_000 }).catch(() => "(unreadable)");
    const panel = this.chat(CHAT_PANEL).first();
    assert.fail(
      `${cause instanceof Error ? cause.message : String(cause)}\n` +
        `transcript rows, in order:\n  ${rows.join("\n  ")}\n` +
        `panel data-status=${await read(panel, "data-status")} data-pending-sends=${await read(panel, "data-pending-sends")}\n` +
        `connection data-connection=${await read(this.wholeWindow().locator(OFFLINE).first(), "data-connection")}`,
    );
  }
});
When("I flick the last transcript row", async function(this: OlaiWorld) { await this.flick(this.chat(CHAT_ENTRY).last()); });
When("I carry the row away from the conversation above {string}", async function(this: OlaiWorld, id: string) {
  const target = await this.box(this.nodeTitle(id), "outline row");
  await this.page.mouse.move(target.x + 4, target.y - 2, { steps: 12 });
});
When("I drop row {string} from pane {int} into the conversation", async function(this: OlaiWorld, id: string, pane: number) {
  const target = await this.box(this.chat(CHAT_INPUT), "composer");
  await pressBullet(this, this.pane(pane), id);
  await this.page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await this.chat(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.page.mouse.up();
});
When("I quote the answer from node {string} into this conversation", async function(this: OlaiWorld, node: string) {
  const destination = this.activeAgent;
  this.activeAgent = node;
  const entry = this.chat(`${CHAT_ENTRY}${attr("data-kind", "agent")}`).last();
  this.activeAgent = destination;
  const source = await gripPoint(this, entry);
  await this.page.mouse.move(source.x, source.y);
  await this.page.mouse.down();
  await aimAtVisible(this, this.chat(CHAT_INPUT));
  await this.chat(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.page.mouse.up();
});
Then("the quote contains {string}", async function(this: OlaiWorld, words: string) {
  await this.waitUntil(async () => (await this.chat(CHAT_INPUT).inputValue()).includes(words), "quoted source words");
});
When("I quote the last diff into the conversation", async function(this: OlaiWorld) {
  const block = this.chat(CHAT_DIFF).last();
  await block.hover();
  const source = await this.box(block.locator(CHAT_GRIP), "diff grip"), target = await this.box(this.chat(CHAT_INPUT), "composer");
  await carryPointer(this, { x: source.x + source.width / 2, y: source.y + source.height / 2 }, { x: target.x + target.width / 2, y: target.y + target.height / 2 });
  await this.chat(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.page.mouse.up();
});
Then("the streaming answer has no grip", async function(this: OlaiWorld) {
  const row = this.chat(`${CHAT_ENTRY}${attr("data-streaming", "true")}`).first();
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await row.locator("..").locator(CHAT_GRIP).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
});
When("I carry sidebar file {string} over the conversation", async function(this: OlaiWorld, path: string) {
  const source = await this.box(this.wholeWindow().locator(SIDEBAR).locator(`a${attr("data-file", path)}`), "file row"), target = await this.box(this.chat(CHAT_INPUT), "composer");
  await carryPointer(this, { x: source.x + source.width / 2, y: source.y + source.height / 2 }, { x: target.x + target.width / 2, y: target.y + target.height / 2 });
  await this.chat(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});
When("I send these words to the agent:", async function(this: OlaiWorld, text: string) {
  await this.chat(CHAT_INPUT).fill(text);
  await this.chat(CHAT_INPUT).press("Enter");
});
Then("the carried node has the note {string}", async function(this: OlaiWorld, note: string) {
  await this.frontLane().getByText(note, { exact: true }).first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});
/** WHAT A DROPPED MESSAGE WROTE, read off the file it was written to: so many
 *  rows titled with the message's words alone, none with a note, and nothing
 *  of olai's note in any of them. */
Then("{string} holds {int} row(s) titled {string}, none with a note", async function(this: OlaiWorld, file: string, many: number, title: string) {
  const titled = () => this.servedNodesSoFar(file).filter((node) => node.title === title);
  await this.waitUntil(async () => titled().length === many, `${file} to hold ${many} row(s) titled ${JSON.stringify(title)}`);
  for (const node of titled()) {
    assert.equal(node.desc, undefined, `a dropped message wrote a note: ${JSON.stringify(node)}`);
    assert.ok(!JSON.stringify(node).includes("[olai]"), `a dropped message carried olai's note: ${JSON.stringify(node)}`);
  }
});
When("I drop the message from pane {int} above row {string} in pane {int}", async function(this: OlaiWorld, sourcePane: number, id: string, targetPane: number) {
  const source = await gripPoint(this, this.pane(sourcePane).locator(`${CHAT_ENTRY}${attr("data-kind", "user")}`).last());
  const target = await this.box(titleOf(this.pane(targetPane), id), "outline gap");
  await carryPointer(this, source, { x: target.x + 4, y: target.y - 2 });
  await this.page.mouse.up();
});
When("I quote the message from pane {int} into pane {int}", async function(this: OlaiWorld, sourcePane: number, targetPane: number) {
  const source = await gripPoint(this, this.pane(sourcePane).locator(`${CHAT_ENTRY}${attr("data-kind", "user")}`).last());
  const target = await this.box(this.pane(targetPane).locator(CHAT_INPUT), "composer");
  await carryPointer(this, source, { x: target.x + target.width / 2, y: target.y + target.height / 2 });
  await this.pane(targetPane).locator(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.page.mouse.up();
  await this.waitUntil(async () => this.pane(targetPane).locator(CHAT_INPUT).evaluate(element => element === document.activeElement), "the receiving composer's focus");
});

When("I carry the last message above outline row {string}", async function(this: OlaiWorld, id: string) {
  const source = await gripPoint(this, this.chat(`${CHAT_ENTRY}${attr("data-kind", "user")}`).last());
  const target = await this.box(this.nodeTitle(id), "outline row");
  await carryPointer(this, source, { x: target.x + 4, y: target.y - 2 });
});

/** THE ROW IS TALLER THAN ITS WINDOW — the whole scrollport it is read
 *  through (a fold's pane, the page's scroller, or the window), which is more
 *  room than the band between what is pinned at its top and its bottom. A
 *  tall-row scenario asks this before it drags, so a row that has come to fit
 *  on screen fails here rather than passing a test about something else. */
Then("the last message is taller than the window it is read through", async function(this: OlaiWorld) {
  const entry = this.chat(`${CHAT_ENTRY}${attr("data-kind", "user")}`).last();
  await entry.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const { row, room } = await entry.evaluate((element) => {
    const row = element.parentElement!;
    let scroller = row.parentElement;
    while (scroller !== null && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    return { row: row.getBoundingClientRect().height, room: Math.min(scroller?.clientHeight ?? window.innerHeight, window.innerHeight) };
  });
  assert.ok(row > room, `the message's row is ${row}px, and its window ${room}px: it fits on screen`);
});

/** THE RULE ITSELF, on a node's page: the last message scrolled through four
 *  places against the band's top — the bottom of the page's pinned head,
 *  measured off the head itself — and its grip read at each. Its top inside
 *  the band: the grip is at the row's top-left, where it has always been.
 *  Its top above the band: the grip stops at the band's top. Only its last
 *  lines left: still there, and clear of the next row's grip. Its end a
 *  few pixels into the band: the grip has gone up with it and stays inside
 *  its row. Wherever it is inside the band it is the topmost thing at its
 *  centre — what a press there would reach. */
Then("the last message's grip stays beside what is left of it on screen", async function(this: OlaiWorld) {
  const entry = this.chat(`${CHAT_ENTRY}${attr("data-kind", "user")}`).last();
  await entry.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const read = (place: "top inside" | "top above" | "last lines" | "end") => entry.evaluate(async (element, { place, ids }) => {
    const row = element.parentElement!;
    let scroller = row.parentElement;
    while (scroller !== null && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    const head = row.closest(ids.node)?.querySelector(":scope > header");
    if (scroller === null || head == null) throw new Error("the message is not on a node's page with a scroller and a pinned head");
    const band = head.getBoundingClientRect().bottom;
    const box = row.getBoundingClientRect();
    const to = { "top inside": box.top - (band + 40), "top above": box.top - (band - 200), "last lines": box.bottom - (band + 60), end: box.bottom - (band + 12) }[place];
    scroller.scrollTop += to;
    await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    const grips = [...scroller.querySelectorAll<HTMLElement>(ids.grip)];
    const grip = row.querySelector<HTMLElement>(ids.grip)!;
    const next = grips[grips.indexOf(grip) + 1];
    const rect = (target: Element) => { const r = target.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; };
    const at = grip.getBoundingClientRect();
    const hit = document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2);
    return {
      band: head.getBoundingClientRect().bottom,
      // WHERE THE GRIP HAS ALWAYS RESTED: one `rem` left of the row's padding
      // edge (`-left-4`), at its top.
      row: { ...rect(row), rest: row.getBoundingClientRect().left + Number.parseFloat(getComputedStyle(row).borderLeftWidth) - Number.parseFloat(getComputedStyle(document.documentElement).fontSize) },
      grip: rect(grip),
      next: next === undefined ? null : rect(next),
      topmost: hit?.closest("[data-testid]")?.getAttribute("data-testid") ?? hit?.tagName ?? "nothing",
    };
  }, { place, ids: { node: selector(PLUGIN_TESTID.node), grip: CHAT_GRIP } });
  const near = (a: number, b: number) => Math.abs(a - b) <= 0.5;
  const clear = (a: { top: number; bottom: number }, b: { top: number; bottom: number } | null) => b === null || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5;

  const inside = await read("top inside");
  assert.ok(near(inside.grip.top, inside.row.top) && near(inside.grip.left, inside.row.rest),
    `with the row's top in the band the grip has left its place: ${JSON.stringify(inside)}`);
  assert.equal(inside.topmost, PLUGIN_TESTID.chatGrip, `with the row's top in the band the grip is under "${inside.topmost}"`);

  const above = await read("top above");
  assert.ok(above.row.top < above.band - 100, `the row's top did not go above the band: ${JSON.stringify(above)}`);
  assert.ok(near(above.grip.top, above.band), `with the row's top above the band the grip is not at the band's top: ${JSON.stringify(above)}`);
  assert.equal(above.topmost, PLUGIN_TESTID.chatGrip, `with the row's top above the band the grip is under "${above.topmost}"`);

  const last = await read("last lines");
  assert.ok(last.grip.top >= last.band - 0.5 && last.grip.bottom <= last.row.bottom + 0.5,
    `with only the row's last lines left the grip is out of the band or its row: ${JSON.stringify(last)}`);
  assert.equal(last.topmost, PLUGIN_TESTID.chatGrip, `with only the row's last lines left the grip is under "${last.topmost}"`);
  assert.ok(clear(last.grip, last.next), `with only the row's last lines left the grip lies over the next row's: ${JSON.stringify(last)}`);

  const end = await read("end");
  assert.ok(end.grip.bottom <= end.row.bottom + 0.5 && end.grip.top < end.band, `the grip stayed behind when its row's end went up: ${JSON.stringify(end)}`);
  assert.ok(clear(end.grip, end.next), `at its row's end the grip lies over the next row's: ${JSON.stringify(end)}`);
});
When("I aim the carry at pane {int}", async function(this: OlaiWorld, pane: number) {
  const target = await this.box(this.pane(pane), "document pane");
  await this.page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
});
When("I try carrying sidebar folder {string} into the conversation", async function(this: OlaiWorld, path: string) {
  const source = await this.box(this.fileDir(path), "folder"), target = await this.box(this.chat(CHAT_INPUT), "composer");
  await carryPointer(this, { x: source.x + source.width / 2, y: source.y + source.height / 2 }, { x: target.x + target.width / 2, y: target.y + target.height / 2 });
  await this.page.mouse.up();
});
Then("the address still contains {string}", async function(this: OlaiWorld, path: string) {
  await this.waitUntil(async () => decodeURIComponent(this.page.url()).includes(path), `address to contain ${path}`);
});
Then("the carry refusal names {string}", async function(this: OlaiWorld, words: string) {
  const { SELECTION_SAID } = await import("@olai/tests/harness/world.ts");
  await this.waitUntil(async () => (await this.frontLane().locator(SELECTION_SAID).textContent())?.includes(words) ?? false, "carry refusal");
});

Then("transcript grips leave the lane rail and words clear", async function(this: OlaiWorld) {
  const { CHAT_LANE, CHAT_PREVIEW } = await import("../selectors.ts");
  const lanes = this.frontLane().locator(CHAT_PREVIEW).locator(CHAT_LANE);
  assert.ok(await lanes.count() > 0, "the shelf draws lane rows");
  for (const lane of await lanes.all()) {
    const grip = lane.locator(CHAT_GRIP).first();
    if (!await grip.count()) continue;
    await lane.hover();
    const handle = await this.box(grip, "lane grip"), rail = await this.box(lane, "lane rail");
    assert.ok(handle.x + handle.width <= rail.x, "the grip is outside the rail");
    const inset = await lane.evaluate(element => Number.parseFloat(getComputedStyle(element).paddingLeft));
    assert.ok(inset >= 8, "the lane keeps its rail padding");
  }
});

When("I click sidebar file {string}", async function(this: OlaiWorld, path: string) {
  await this.wholeWindow().locator(SIDEBAR).locator(`a${attr("data-file", path)}`).click();
});
