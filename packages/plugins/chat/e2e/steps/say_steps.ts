/**
 * SAY TO A CHAT — the palette's quick send (`../../src/browser/agents/say.tsx`).
 *
 * The step is read the way a person reads it: which chats it lists and whether
 * one is lit, the crumb it is aimed by, the line above `Enter`, the hint on the
 * send, and what the window looks like before and after a send.
 */
import assert from "node:assert/strict";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { selector } from "@olai/web/testlib";
import { attr } from "@olai/tests/harness/selectors.ts";
import { PALETTE, PALETTE_INPUT, PALETTE_ITEM, POLL_TIMEOUT, type OlaiWorld } from "@olai/tests/harness/world.ts";
import { TESTID as NAV } from "olai-plugin-navigation/testids";
import { TESTID } from "../../src/testids.ts";
import { revealChat } from "./node_agent_sidebar_steps.ts";
import { titleOf } from "@olai/tests/harness/dragging.ts";
import { TITLE_EDITOR } from "@olai/tests/harness/world.ts";

const ROSTER = selector(TESTID.agentRoster);
const ROW = selector(TESTID.agentRow);
const SAY = selector(TESTID.chatSay);
const LINE = selector(TESTID.chatSayLine);
const CRUMB = selector(NAV.paletteCrumb);
const SUBMIT = selector(NAV.paletteSubmit);

/** A Chats row, by the node its chat is on. */
const chatsRow = (world: OlaiWorld, name: string) =>
  world.page.locator(`${ROSTER} ${ROW}${attr("data-agent", world.nodeId(name))}`);

/** Where the window is: its address, which lane is in front and which pane
 *  has the caret — what a send that "stays" must leave as it was. */
const whereAmI = async (world: OlaiWorld) => world.page.evaluate(() => ({
  href: location.href,
  front: [...document.querySelectorAll('[data-testid="lane"]')].findIndex((lane) => lane.getAttribute("data-lane-front") === "true"),
  lanes: document.querySelectorAll('[data-testid="lane"]').length,
}));
const noted = new WeakMap<OlaiWorld, Awaited<ReturnType<typeof whereAmI>>>();

When("I press Say on the Chats row {string}", async function (this: OlaiWorld, name: string) {
  await this.showSidebar();
  await revealChat(this, this.nodeId(name));
  const row = chatsRow(this, name);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await row.hover();
  await this.press(this.page.locator(`${selector(TESTID.chatSayButton)}${attr("data-agent", this.nodeId(name))}`));
  await this.page.locator(PALETTE).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the Chats row {string} offers no Say", async function (this: OlaiWorld, name: string) {
  await this.showSidebar();
  await revealChat(this, this.nodeId(name));
  await this.waitUntil(async () => await this.page.locator(`${selector(TESTID.chatSayButton)}${attr("data-agent", this.nodeId(name))}`).count() === 0,
    `the Chats row for ${name} to offer no Say`);
});

/** The chats the choosing step lists, by name, in order. */
Then("Say to a chat lists {string}", async function (this: OlaiWorld, names: string) {
  const want = names === "" ? [] : names.split(",").map((one) => `say-${this.nodeId(one.trim())}`);
  await this.waitUntil(async () => {
    const ids = await this.page.locator(`${PALETTE} ${PALETTE_ITEM}`).evaluateAll((rows) => rows.map((row) => row.getAttribute("data-id")));
    return JSON.stringify(ids) === JSON.stringify(want);
  }, `Say to a chat to list ${names}`);
});

Then("no chat is lit in Say to a chat", async function (this: OlaiWorld) {
  await this.waitUntil(async () => await this.page.locator(`${PALETTE} ${PALETTE_ITEM}[data-active="true"]`).count() === 0,
    "no row of the choosing step to be lit");
});

Then("the chat lit in Say to a chat is {string}", async function (this: OlaiWorld, name: string) {
  await this.waitUntil(async () => await this.page.locator(`${PALETTE} ${PALETTE_ITEM}[data-active="true"]`).getAttribute("data-id").catch(() => null) === `say-${this.nodeId(name)}`,
    `the choosing step to light ${name}`);
});

/** Aimed: the crumb names the chat, and its face is drawn for that chat. */
Then("Say to a chat is aimed at {string}", async function (this: OlaiWorld, name: string) {
  const id = this.nodeId(name);
  await this.page.locator(`${SAY}${attr("data-chat", id)}`).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => await this.page.locator(CRUMB).last().getAttribute("data-id") === `say-${id}`,
    `the last crumb to be the step for ${name}`);
});

Then("Say to a chat is not aimed", async function (this: OlaiWorld) {
  await this.page.locator(SAY).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
});

/** The chat's name in front of the line: the crumb's words, and its dot. */
Then("the Say crumb reads {string} with its state dot", async function (this: OlaiWorld, words: string) {
  const crumb = this.page.locator(CRUMB).last();
  await this.waitUntil(async () => (await crumb.innerText()).trim() === `${words} ›`, `the crumb to read ${words}`);
  assert.equal(await crumb.locator(selector(TESTID.chatSayDot)).count(), 1, "the crumb wears the chat's state dot");
});

Then("the line above Enter reads {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => (await this.page.locator(LINE).innerText().catch(() => "")).trim() === words,
    `the line above Enter to read "${words}"`);
});

Then("the line above Enter means {string}", async function (this: OlaiWorld, meaning: string) {
  await this.waitUntil(async () => await this.page.locator(LINE).getAttribute("data-meaning").catch(() => null) === meaning,
    `the line above Enter to mean ${meaning}`);
});

Then("the line above Enter is drawn so it cannot be missed", async function (this: OlaiWorld) {
  assert.equal(await this.page.locator(LINE).getAttribute("data-loud"), "true");
});

Then("the Enter hint reads {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => (await this.page.locator(SUBMIT).innerText().catch(() => "")).replace(/\s+/g, " ").trim() === `↵ ${words}`,
    `the Enter hint to read "${words}"`);
});

Then("the Say box holds {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => await this.page.locator(PALETTE_INPUT).inputValue() === words, `the box to hold "${words}"`);
});

When("I note where I am", async function (this: OlaiWorld) {
  noted.set(this, await whereAmI(this));
});

Then("I am where I was", async function (this: OlaiWorld) {
  const was = noted.get(this);
  assert.ok(was !== undefined, "nothing was noted");
  assert.deepEqual(await whereAmI(this), was);
});

Then("the Chats row {string} says Sent", async function (this: OlaiWorld, name: string) {
  await this.showSidebar();
  await chatsRow(this, name).locator(selector(TESTID.agentSent)).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the Chats row {string} no longer says Sent", async function (this: OlaiWorld, name: string) {
  await chatsRow(this, name).locator(selector(TESTID.agentSent)).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
});

When("I press Open this chat", async function (this: OlaiWorld) {
  await this.press(this.page.locator(selector(TESTID.chatSayOpen)));
});

// ── the last two turns ──────────────────────────────────────────────────

const TURNS = selector(TESTID.chatSayTurns);
const turnsText = async (world: OlaiWorld) => (await world.page.locator(TURNS).innerText().catch(() => "")).replace(/\s+/g, " ");
/** The area's scroll, read off the element. */
const scrollOf = async (world: OlaiWorld) => world.page.locator(TURNS).evaluate((area) =>
  ({ top: area.scrollTop, height: area.scrollHeight, client: area.clientHeight }));

Then("the Say turns show {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => (await turnsText(this)).includes(words), `the last two turns to show "${words}"`);
});

Then("the Say turns do not show {string}", async function (this: OlaiWorld, words: string) {
  await this.page.locator(TURNS).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.ok(!(await turnsText(this)).includes(words), `the last two turns show "${words}"`);
});

Then("the Say turns say earlier messages are in the chat", async function (this: OlaiWorld) {
  await this.page.locator(`${TURNS} ${selector(TESTID.chatSayEarlier)}`).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the Say turns scroll, and stand at their end", async function (this: OlaiWorld) {
  await this.waitUntil(async () => {
    const at = await scrollOf(this);
    return at.height > at.client + 20 && at.top + at.client >= at.height - 4;
  }, "the last two turns to overflow their area and stand at its end");
});

Then("the Say turns stand at their end", async function (this: OlaiWorld) {
  await this.waitUntil(async () => {
    const at = await scrollOf(this);
    return at.top + at.client >= at.height - 4;
  }, "the last two turns to stand at their end");
});

const scrolledTo = new WeakMap<OlaiWorld, number>();
When("I scroll the Say turns up", async function (this: OlaiWorld) {
  await this.page.locator(TURNS).evaluate((area) => { area.scrollTop = 0; area.dispatchEvent(new Event("scroll")); });
  scrolledTo.set(this, (await scrollOf(this)).top);
});

Then("the Say turns stay where I left them", async function (this: OlaiWorld) {
  const at = await scrollOf(this);
  assert.equal(at.top, scrolledTo.get(this), "the area moved while the person had scrolled up");
  assert.ok(at.top + at.client < at.height - 4, "the area followed to its end although the person had scrolled up");
});

// ── answers ─────────────────────────────────────────────────────────────

const QUESTION = selector(TESTID.chatSayQuestion);
const CHOICE = selector(TESTID.chatSayChoice);

Then("the Say box asks {string} with the choices {string}", async function (this: OlaiWorld, words: string, choices: string) {
  const question = this.page.locator(`${QUESTION}[data-whole="true"]`);
  await question.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await question.innerText()).includes(words), `the box to ask "${words}"`);
  const values = await question.locator(CHOICE).evaluateAll((buttons) => buttons.map((button) => button.getAttribute("data-value")));
  assert.deepEqual(values, choices.split(",").map((one) => one.trim()));
});

Then("the Say box asks {string} and offers to open the chat instead of a form", async function (this: OlaiWorld, words: string) {
  const question = this.page.locator(`${QUESTION}[data-whole="false"]`);
  await question.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await question.innerText()).includes(words), `the box to ask "${words}"`);
  assert.equal(await question.locator(CHOICE).count(), 0, "a question with several parts is drawn with no choices");
  await question.locator(selector(TESTID.chatSayQuestionOpen)).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

When("I press the Say choice {string}", async function (this: OlaiWorld, value: string) {
  await this.press(this.page.locator(`${QUESTION} ${CHOICE}${attr("data-value", value)}`));
});

Then("the Say box asks nothing", async function (this: OlaiWorld) {
  await this.page.locator(QUESTION).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
});

When("I press Open this chat on the question", async function (this: OlaiWorld) {
  await this.press(this.page.locator(`${QUESTION} ${selector(TESTID.chatSayQuestionOpen)}`));
});

// ── the second way ──────────────────────────────────────────────────────

const SECOND = selector(NAV.paletteSubmitSecond);

/** The second way's hint, its key spelled for this machine and the words. */
Then("the second hint reads {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => {
    const said = (await this.page.locator(SECOND).innerText().catch(() => "")).replace(/\s+/g, " ").trim();
    return said.endsWith(` ${words}`) && /^(⌘↵|Ctrl\+↵) /.test(said);
  }, `the second hint to read "${words}"`);
});

Then("the palette offers no second way", async function (this: OlaiWorld) {
  await this.page.locator(selector(NAV.paletteSubmit)).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.equal(await this.page.locator(SECOND).count(), 0, "a step that declares no second way drew a second button");
});

When("I press Send and open", async function (this: OlaiWorld) {
  await this.press(this.page.locator(SECOND));
});

Then("no new tab was opened", async function (this: OlaiWorld) {
  const was = noted.get(this);
  assert.ok(was !== undefined, "nothing was noted");
  assert.equal((await whereAmI(this)).lanes, was.lanes, "a tab was opened");
});

Then("a new tab was opened", async function (this: OlaiWorld) {
  const was = noted.get(this);
  assert.ok(was !== undefined, "nothing was noted");
  await this.waitUntil(async () => (await whereAmI(this)).lanes === was.lanes + 1, "one new tab to open");
});

/** A row's own words, read where they are drawn once nobody is typing them —
 *  or off the editor while somebody still is. */
Then("the row {string} still reads {string}", async function (this: OlaiWorld, id: string, words: string) {
  await this.waitUntil(async () => {
    const editor = this.frontLane().locator(`${TITLE_EDITOR}:visible`).first();
    if (await editor.count() > 0) return await editor.inputValue() === words;
    return (await titleOf(this.frontLane(), this.nodeId(id)).innerText().catch(() => "")).trim() === words;
  }, `the row ${id} to read "${words}"`);
});

// ── where the caret was, and what crossed the wire ──────────────────────

/** What has the caret: its test id, the node it is about, and its tag. */
const caretAt = async (world: OlaiWorld) => world.page.evaluate(() => {
  const at = document.activeElement as HTMLElement | null;
  return at === null ? null : {
    tag: at.tagName,
    testid: at.getAttribute("data-testid"),
    node: at.closest("[data-node-id]")?.getAttribute("data-node-id") ?? null,
  };
});
const caret = new WeakMap<OlaiWorld, Awaited<ReturnType<typeof caretAt>>>();

When("I note where the caret is", async function (this: OlaiWorld) {
  caret.set(this, await caretAt(this));
});

Then("the caret is back where it was", async function (this: OlaiWorld) {
  const was = caret.get(this);
  await this.waitUntil(async () => JSON.stringify(await caretAt(this)) === JSON.stringify(was),
    `the caret to be back on ${JSON.stringify(was)}`);
});

/** OPENING THE BOX ASKS THE SERVER FOR NOTHING NEW: no subscription, no rows.
 *  Counted off what this tab sent on its socket after the mark: every frame
 *  about a conversation, less the one a reading that is watched sends to say
 *  it has read the reply (`conversation/seen`). */
When("I press Say on the Chats row {string}, marking the wire first", async function (this: OlaiWorld, name: string) {
  this.markWire();
  await this.showSidebar();
  await revealChat(this, this.nodeId(name));
  const row = chatsRow(this, name);
  await row.hover();
  await this.press(this.page.locator(`${selector(TESTID.chatSayButton)}${attr("data-agent", this.nodeId(name))}`));
  await this.page.locator(`${SAY}${attr("data-chat", this.nodeId(name))}`).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the box asked the server for no conversation", async function (this: OlaiWorld) {
  const about = this.socketAskedSince("conversation");
  const read = this.socketAskedSince("conversation/seen");
  assert.equal(about - read, 0, `opening the box asked the server about a conversation ${about - read} time(s)`);
});
