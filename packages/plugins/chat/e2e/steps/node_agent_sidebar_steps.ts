import assert from "node:assert/strict";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import { selector } from "@olai/web/testlib";
import { attr, CHAT_PANEL, HYDRATION_TIMEOUT, PALETTE_ITEM, POLL_TIMEOUT, ZOOM_TITLE } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
const recent = selector(PLUGIN_TESTID.agentRoster);
const row = selector(PLUGIN_TESTID.agentRow);
const count = selector(PLUGIN_TESTID.agentNeedCount);
const asleepFold = selector(PLUGIN_TESTID.agentAsleepFold);
/**
 * THE ROW FOR ONE CHAT, WHEREVER THE LIST KEEPS IT.
 *
 * **Chats** draws a row for every chat holding a seat; a chat that holds none
 * is drawn under the folded **Asleep** line, which is shut until somebody
 * opens it. A step that addresses a chat BY ITS CHAT — how it stands, what
 * its row reads, the `•••` on it — is asking about the conversation and not
 * about the fold, so this waits for the row to be drawn, opening the fold
 * whenever it is not: a chat that hands its seat back mid-scenario crosses
 * from the list into that fold, and the fold itself only appears with the
 * first chat under it.
 *
 * It FAILS when the row never comes, fold or no fold: a chat whose row the
 * list never drew is not a chat this step may speak about, and a quiet
 * return let every claim below it pass on an empty locator.
 *
 * The fold's own contract — shut at rest, its count, its memory across a
 * reload — belongs to the list's feature, where it is pressed by hand.
 */
export const revealChat = async (world: OlaiWorld, key: string): Promise<void> => {
  const one = world.wholeWindow().locator(`${recent} ${row}${attr("data-agent", key)}`);
  await world.waitUntil(async () => {
    if (await one.count() > 0) return true;
    await openAsleep(world);
    return await one.count() > 0;
  }, `the Chats list to draw a row for ${key}`);
};
/**
 * ...AND THE ROW OF A CHAT THAT HOLDS A SEAT, which is a different claim.
 *
 * A step saying how a chat STANDS — its standing words, its waiting count,
 * that its row is the current page — is a step about a chat the list draws
 * among the seated ones. Opening the **Asleep** fold to find that row would
 * answer the step with a chat that is asleep and folded away, which is the
 * one answer it must not accept. So this waits for the row where the list
 * keeps the seated ones and fails where the fold is the only place it is.
 */
export const seatedChat = async (world: OlaiWorld, key: string): Promise<void> => {
  const one = world.wholeWindow().locator(`${recent} ${row}${attr("data-agent", key)}`);
  await world.waitUntil(async () => await one.count() > 0,
    `the Chats list to draw a seated row for ${key} — a row under the shut Asleep fold is not one`);
};
/** ...and the same for a claim about the WHOLE list — how many chats it
 *  holds, or that it holds none for this item: a row hidden under a shut
 *  fold would answer both of those with a number that is not the list's. */
export const openAsleep = async (world: OlaiWorld): Promise<void> => {
  const fold = world.wholeWindow().locator(asleepFold);
  if (await fold.count() !== 1) return;
  if (await fold.getAttribute("aria-expanded") === "true") return;
  await world.press(fold);
  await world.waitUntil(async () => await fold.getAttribute("aria-expanded") === "true",
    "the Asleep fold to open");
};
Given("the sidebar has eleven agents with dated vault edits", function(this: OlaiWorld) {
  this.writeServed("recent.olai", Array.from({ length: 11 }, (_, i) => JSON.stringify({ id: `recent-${i}`, ord: `a${i.toString(36)}`, title: `Chats agent ${i}`, changed: `2026-01-${String(i + 1).padStart(2, "0")}T00:00:00Z`, custom: { "chat-agent-session": i === 1 ? "claude" : `claude:fake-session-${i + 1}` } })).join("\n") + "\n");
});
/** Every row the list draws, in its order — the seated chats, then the asleep
 *  ones when their fold is open. */
Then("Chats lists {string}", async function(this: OlaiWorld, ids: string) {
  await this.showSidebar();
  await this.wholeWindow().locator(recent).getByRole("heading", { name: "Chats", exact: true }).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await this.wholeWindow().locator(`${recent} ${row}`).evaluateAll(elements => elements.map(el => el.getAttribute("data-agent")))).join(" ") === ids, `Chats to list ${ids}`);
});
/** The count beside the heading, by its words: *1 needs you*, *2 need you*. */
Then("the Chats count reads {string}", async function(this: OlaiWorld, words: string) {
  await this.showSidebar();
  await this.waitUntil(async () => await this.wholeWindow().locator(count).count() === 1
    && (await this.wholeWindow().locator(count).innerText()).trim() === words, `the Chats count to read "${words}"`);
});
Then("the Chats count is not drawn", async function(this: OlaiWorld) {
  await this.showSidebar();
  await this.wholeWindow().locator(count).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
});
When("I press the Chats count", async function(this: OlaiWorld) {
  await this.showSidebar();
  await this.press(this.wholeWindow().locator(count));
});
Then("the Chats list is absent", async function(this: OlaiWorld) { await this.wholeWindow().locator(recent).waitFor({ state: "detached", timeout: POLL_TIMEOUT }); });
/** HOW MANY QUESTIONS ARE WAITING, by the number the row draws. The count is
 *  the whole claim: a row that said *1* where two were asked is a row that
 *  lost one, and "more than none" could never see it. */
Then("the Chats row {string} has {int} waiting questions", async function(this: OlaiWorld, id: string, asked: number) {
  await this.showSidebar();
  await seatedChat(this, this.nodeId(id));
  const waiting = this.wholeWindow().locator(`${recent} ${row}${attr("data-agent", this.nodeId(id))} ${selector(PLUGIN_TESTID.agentWaiting)}`);
  await waiting.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => Number(await waiting.innerText()) === asked,
    `the Chats row for ${id} to count ${asked} waiting question${asked === 1 ? "" : "s"}`);
  assert.equal(Number(await waiting.innerText()), asked);
});
Then("the Chats row {string} says {string}", async function(this: OlaiWorld, id: string, words: string) {
  await this.showSidebar();
  await seatedChat(this, this.nodeId(id));
  const one = this.wholeWindow().locator(`${recent} ${row}${attr("data-agent", this.nodeId(id))}`);
  await this.waitUntil(async () => (await one.innerText()).includes(words), `the Chats row for ${id} to say "${words}"`);
});
Then("the Agents palette lists {int} agents", async function(this: OlaiWorld, count: number) {
  await this.waitUntil(async () => await this.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", "agent-", "^=")}`).count() === count, "the palette's complete agent list");
});
When("I pick the Agents palette row {string}", async function(this: OlaiWorld, id: string) {
  this.activeAgent = id;
  await this.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", `agent-${this.nodeId(id)}`)}`).click();
});

/** THE ROOT OF THE PAGE, by the conversation's id — the assertion the report
 *  needs, because "the row is selected in the file the reader was on" was the
 *  bug: a page rooted at that file can also mark a chat row. */
Then("the conversation {string} is the root of the page", async function(this: OlaiWorld, id: string) {
  const node = this.nodeId(id);
  await this.waitUntil(async () => await this.frontLane().locator(ZOOM_TITLE).getAttribute("data-node-id") === node, `the page to be rooted at ${node}`);
});

/** An unbound node's page draws the plain composer and no conversation at all:
 *  a palette row that opened someone else's chat would fail this. */
Then("the node page offers no conversation", async function(this: OlaiWorld) {
  await this.wholeWindow().locator(selector(PLUGIN_TESTID.agentPlainComposer)).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.equal(await this.chat(CHAT_PANEL).count(), 0, "an unbound node's page drew a conversation");
});

// ── the `•••` on a Chats row ──────────────────────────────────────────────
//
// The verbs about a chat, where a person is LOOKING at what is awake. Same
// objects the outline row's menu hangs (`browser/verbs.tsx`'s `chatVerbs`), so
// a scenario that drives one of them is driving both catalogs.

const menu = selector(PLUGIN_TESTID.chatRowMenu);
const panel = selector(PLUGIN_TESTID.chatRowMenuPanel);
const item = selector(PLUGIN_TESTID.chatRowMenuItem);
const menuSaid = selector(PLUGIN_TESTID.chatRowMenuSaid);

/** The row is hovered first, for the beside door's reason: the `•••` is revealed
 *  on hover, so the press lands on a control a person could have seen. */
When("I open the Chats menu of {string}", async function (this: OlaiWorld, id: string) {
  await this.showSidebar();
  await revealChat(this, this.nodeId(id));
  const seat = this.wholeWindow().locator(`${recent} ${row}${attr("data-agent", this.nodeId(id))}`);
  await seat.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await seat.hover();
  const dots = this.wholeWindow().locator(`${menu}${attr("data-agent", this.nodeId(id))}`);
  await dots.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await dots.click();
  await this.wholeWindow().locator(`${panel}${attr("data-agent", this.nodeId(id))}`)
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/**
 * THE SAME DOTS, ON A SCREEN WITH NO HOVER TO REVEAL THEM.
 *
 * The step above hovers the row first because that is how a pointer finds the
 * `•••`. A tablet cannot, and the column is drawn there in full: the button is
 * `hidden` below md for want of ROOM and opaque above it for want of a hover
 * (`@olai/ui-primitives`'s `SHOWN_WITHOUT_HOVER`). Opacity is what is asked,
 * because that is the contract — Playwright counts a transparent button as
 * visible, and so would a step that only waited for one.
 */
Then("the Chats ••• of {string} is drawn without a hover", async function (this: OlaiWorld, id: string) {
  await this.showSidebar();
  await revealChat(this, this.nodeId(id));
  const dots = this.wholeWindow().locator(`${menu}${attr("data-agent", this.nodeId(id))}`);
  await dots.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.equal(
    await dots.evaluate((el) => getComputedStyle(el).opacity),
    "1",
    `the ••• on the Chats row for "${id}" is drawn transparent on a screen with no hover`,
  );
});

When("I tap the Chats ••• of {string}", async function (this: OlaiWorld, id: string) {
  await this.showSidebar();
  await revealChat(this, this.nodeId(id));
  await this.press(this.wholeWindow().locator(`${menu}${attr("data-agent", this.nodeId(id))}`), "tap");
  await this.wholeWindow().locator(`${panel}${attr("data-agent", this.nodeId(id))}`)
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

When("I choose {string} from the Chats menu", async function (this: OlaiWorld, label: string) {
  const entry = this.wholeWindow().locator(panel).locator(item).filter({ hasText: label }).first();
  await entry.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await entry.click();
});

Then("the Chats menu offers {string}", async function (this: OlaiWorld, labels: string) {
  await this.waitUntil(
    async () => (await this.wholeWindow().locator(panel).locator(item).allInnerTexts())
      .map(one => one.trim()).join(", ") === labels,
    `the Chats menu to offer ${labels}`,
  );
});

/** What a verb pressed from that menu had to say, ON THE ROW IT WAS PRESSED
 *  FROM. The line is drawn inside the row's own `<li>` (unlike the outline
 *  menu's, which is portalled and single), so the id in the step is a claim
 *  rather than decoration: scoped to the list item holding that agent's row,
 *  a sentence that landed on the neighbour fails here. */
Then("the Chats menu of {string} says {string}", async function (this: OlaiWorld, id: string, text: string) {
  const seat = this.wholeWindow().locator(`${recent} li`)
    .filter({ has: this.wholeWindow().locator(`${row}${attr("data-agent", this.nodeId(id))}`) });
  const line = seat.locator(menuSaid);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual((await line.innerText()).trim(), text, `what the menu of "${id}" said`);
  assert.strictEqual(await line.getAttribute("data-tone"), "alarm");
});
