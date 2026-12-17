import assert from "node:assert/strict";
import { When, Then } from "@olai/tests/harness/runner.ts";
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
  const entry = this.chat(`${CHAT_ENTRY}${attr("data-kind", kind)}`).last();
  const grip = entry.locator("..").locator(CHAT_GRIP).first();
  await grip.scrollIntoViewIfNeeded();
  await grip.hover();
  const source = await this.box(grip, "transcript grip"), target = await this.box(this.chat(CHAT_INPUT), "composer");
  await carryPointer(this, { x: source.x + source.width / 2, y: source.y + source.height / 2 }, { x: target.x + target.width / 2, y: target.y + target.height / 2 });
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
Then("the file {string} is carried", async function(this: OlaiWorld, path: string) {
  const row = this.wholeWindow().locator(SIDEBAR).locator(`a${attr("data-file", path)}`);
  await this.waitUntil(async () => await row.evaluate((el) => el.closest("[data-carried]") !== null),
    `the file ${JSON.stringify(path)} to be carried`, POLL_TIMEOUT);
});
When("I drop the last message above outline row {string}", async function(this: OlaiWorld, id: string) {
  const entry = this.chat(`${CHAT_ENTRY}${attr("data-kind", "user")}`).last();
  await entry.hover();
  const grip = entry.locator("..").locator(CHAT_GRIP).first();
  const source = await this.box(grip, "grip"), target = await this.box(this.nodeTitle(id), "outline row");
  await carryPointer(this, { x: source.x + source.width / 2, y: source.y + source.height / 2 }, { x: target.x + 4, y: target.y - 2 });
  await this.page.mouse.up();
});
Then("the outline contains {string}", async function(this: OlaiWorld, title: string) {
  await this.frontLane().locator(NODE_TITLE).filter({ hasText: title }).first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});
Then("the outline does not contain {string}", async function(this: OlaiWorld, title: string) {
  await this.wholeWindow().locator(NODE_TITLE).filter({ hasText: title }).waitFor({ state: "hidden", timeout: POLL_TIMEOUT });
});
When("I carry the last {string} row over the conversation", async function(this: OlaiWorld, kind: string) {
  const entry = this.chat(`${CHAT_ENTRY}${attr("data-kind", kind)}`).last();
  await entry.hover();
  const source = await this.box(entry.locator("..").locator(CHAT_GRIP).first(), "grip"), target = await this.box(this.chat(CHAT_INPUT), "composer");
  await carryPointer(this, { x: source.x + source.width / 2, y: source.y + source.height / 2 }, { x: target.x + target.width / 2, y: target.y + target.height / 2 });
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
  // THE LAST GRIP, not the last row's: a row with nothing to carry draws none,
  // and the notice olai writes after a conversation's first message can land
  // after the reply, so the last row may be one of those.
  const entries = this.chat(CHAT_ENTRY);
  let at = (await entries.count()) - 1;
  while (at > 0 && (await entries.nth(at).locator("..").locator(CHAT_GRIP).count()) === 0) at -= 1;
  const entry = entries.nth(Math.max(at, 0));
  await entry.hover();
  try {
    await entry.locator("..").locator(CHAT_GRIP).first().click();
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
  await entry.hover();
  const source = await this.box(entry.locator("..").locator(CHAT_GRIP).first(), "source answer grip");
  await this.page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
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
When("I drop the message from pane {int} above row {string} in pane {int}", async function(this: OlaiWorld, sourcePane: number, id: string, targetPane: number) {
  const entry = this.pane(sourcePane).locator(`${CHAT_ENTRY}${attr("data-kind", "user")}`).last();
  await entry.hover();
  const source = await this.box(entry.locator("..").locator(CHAT_GRIP).first(), "grip"), target = await this.box(titleOf(this.pane(targetPane), id), "outline gap");
  await carryPointer(this, { x: source.x + source.width / 2, y: source.y + source.height / 2 }, { x: target.x + 4, y: target.y - 2 });
  await this.page.mouse.up();
});
When("I quote the message from pane {int} into pane {int}", async function(this: OlaiWorld, sourcePane: number, targetPane: number) {
  const entry = this.pane(sourcePane).locator(`${CHAT_ENTRY}${attr("data-kind", "user")}`).last();
  await entry.hover();
  const source = await this.box(entry.locator("..").locator(CHAT_GRIP).first(), "grip"), target = await this.box(this.pane(targetPane).locator(CHAT_INPUT), "composer");
  await carryPointer(this, { x: source.x + source.width / 2, y: source.y + source.height / 2 }, { x: target.x + target.width / 2, y: target.y + target.height / 2 });
  await this.pane(targetPane).locator(CHAT_DROP).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.page.mouse.up();
  await this.waitUntil(async () => this.pane(targetPane).locator(CHAT_INPUT).evaluate(element => element === document.activeElement), "the receiving composer's focus");
});

When("I carry the last message above outline row {string}", async function(this: OlaiWorld, id: string) {
  const entry = this.chat(`${CHAT_ENTRY}${attr("data-kind", "user")}`).last();
  await entry.hover();
  const source = await this.box(entry.locator("..").locator(CHAT_GRIP).first(), "grip"), target = await this.box(this.nodeTitle(id), "outline row");
  await carryPointer(this, { x: source.x + source.width / 2, y: source.y + source.height / 2 }, { x: target.x + 4, y: target.y - 2 });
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
  await this.showFiles();
  await this.wholeWindow().locator(SIDEBAR).locator(`a${attr("data-file", path)}`).click();
});
