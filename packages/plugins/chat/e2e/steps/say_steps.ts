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
import { CHAT_TOOL, CHAT_TOOL_DETAIL, CHAT_TOOL_FOLD } from "../selectors.ts";

const ROSTER = selector(TESTID.agentRoster);
const ROW = selector(TESTID.agentRow);
const SAY = selector(TESTID.chatSay);
const LINE = selector(TESTID.chatSayLine);
const CRUMB = selector(NAV.paletteCrumb);
const SUBMIT = selector(NAV.paletteSubmit);

/** A Chats row, by the node its chat is on. */
const chatsRow = (world: OlaiWorld, name: string) =>
  world.wholeWindow().locator(`${ROSTER} ${ROW}${attr("data-agent", world.nodeId(name))}`);

/** Where the window is: its address, which lane is in front, how many lanes
 *  there are, and which pane of the lane in front is focused — the pane the
 *  caret goes back to — which is what a send that "stays" must leave as it
 *  was. */
const whereAmI = async (world: OlaiWorld) => world.page.evaluate(() => {
  const lanes = [...document.querySelectorAll('[data-testid="lane"]')];
  const front = lanes.find((lane) => lane.getAttribute("data-lane-front") === "true") ?? document.body;
  return {
    href: location.href,
    front: lanes.indexOf(front),
    lanes: lanes.length,
    pane: front.querySelector('[data-pane][data-pane-focused="true"]')?.getAttribute("data-pane") ?? null,
  };
});
const noted = new WeakMap<OlaiWorld, Awaited<ReturnType<typeof whereAmI>>>();

When("I press Say on the Chats row {string}", async function (this: OlaiWorld, name: string) {
  await this.showSidebar();
  await revealChat(this, this.nodeId(name));
  const row = chatsRow(this, name);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await row.hover();
  await this.press(this.wholeWindow().locator(`${selector(TESTID.chatSayButton)}${attr("data-agent", this.nodeId(name))}`));
  await this.wholeWindow().locator(PALETTE).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the Chats row {string} offers no Say", async function (this: OlaiWorld, name: string) {
  await this.showSidebar();
  await revealChat(this, this.nodeId(name));
  await this.waitUntil(async () => await this.wholeWindow().locator(`${selector(TESTID.chatSayButton)}${attr("data-agent", this.nodeId(name))}`).count() === 0,
    `the Chats row for ${name} to offer no Say`);
});

/** The chats the choosing step lists, by name, in order. */
Then("Say to a chat lists {string}", async function (this: OlaiWorld, names: string) {
  const want = names === "" ? [] : names.split(",").map((one) => `say-${this.nodeId(one.trim())}`);
  await this.waitUntil(async () => {
    const ids = await this.wholeWindow().locator(`${PALETTE} ${PALETTE_ITEM}`).evaluateAll((rows) => rows.map((row) => row.getAttribute("data-id")));
    return JSON.stringify(ids) === JSON.stringify(want);
  }, `Say to a chat to list ${names}`);
});

/** Each chat the choosing step lists wears its state dot, saying how it
 *  stands as its row in **Chats** does. */
Then("every chat Say to a chat lists wears its state dot", async function (this: OlaiWorld) {
  const rows = this.wholeWindow().locator(`${PALETTE} ${PALETTE_ITEM}`);
  await rows.first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const dots = await rows.evaluateAll((all, dot) => all.map((row) => row.querySelector(dot)?.getAttribute("data-standing") ?? null), selector(TESTID.chatSayDot));
  assert.ok(dots.every((standing) => standing !== null), `a listed chat wears no state dot: ${JSON.stringify(dots)}`);
});

Then("no chat is lit in Say to a chat", async function (this: OlaiWorld) {
  await this.waitUntil(async () => await this.wholeWindow().locator(`${PALETTE} ${PALETTE_ITEM}[data-active="true"]`).count() === 0,
    "no row of the choosing step to be lit");
});

Then("the chat lit in Say to a chat is {string}", async function (this: OlaiWorld, name: string) {
  await this.waitUntil(async () => await this.wholeWindow().locator(`${PALETTE} ${PALETTE_ITEM}[data-active="true"]`).getAttribute("data-id").catch(() => null) === `say-${this.nodeId(name)}`,
    `the choosing step to light ${name}`);
});

/** Aimed: the crumb names the chat, and its face is drawn for that chat. */
Then("Say to a chat is aimed at {string}", async function (this: OlaiWorld, name: string) {
  const id = this.nodeId(name);
  await this.wholeWindow().locator(`${SAY}${attr("data-chat", id)}`).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => await this.wholeWindow().locator(CRUMB).last().getAttribute("data-id") === `say-${id}`,
    `the last crumb to be the step for ${name}`);
});

Then("Say to a chat is not aimed", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(SAY).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
});

/** The chat's name in front of the line: the crumb's words, and its dot. */
Then("the Say crumb reads {string} with its state dot", async function (this: OlaiWorld, words: string) {
  const crumb = this.wholeWindow().locator(CRUMB).last();
  await this.waitUntil(async () => (await crumb.innerText()).trim() === `${words} ›`, `the crumb to read ${words}`);
  assert.equal(await crumb.locator(selector(TESTID.chatSayDot)).count(), 1, "the crumb wears the chat's state dot");
});

Then("the line above Enter reads {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => (await this.wholeWindow().locator(LINE).innerText().catch(() => "")).trim() === words,
    `the line above Enter to read "${words}"`);
});

Then("the line above Enter means {string}", async function (this: OlaiWorld, meaning: string) {
  const line = this.wholeWindow().locator(LINE);
  let seen: string | null = null;
  // WHAT IT SAID INSTEAD, when it never says this: a line that stops short is
  // a report about the chat, and the report is the words.
  await this.waitUntil(async () => (seen = await line.getAttribute("data-meaning").catch(() => null)) === meaning,
    `the line above Enter to mean ${meaning}`).catch(async (error: unknown) => {
    throw new Error(`${String(error)}; it means ${JSON.stringify(seen)} and reads ${JSON.stringify((await line.innerText().catch(() => "")).trim())}`);
  });
});

/** LOUD BY MORE THAN A COLOUR: the warning glyph drawn before the words, the
 *  heavier weight, and the line announced when it changes. */
Then("the line above Enter is drawn so it cannot be missed", async function (this: OlaiWorld) {
  const line = this.wholeWindow().locator(LINE);
  assert.equal(await line.getAttribute("data-loud"), "true");
  assert.equal(await line.getAttribute("aria-live"), "polite", "the line is announced when it changes");
  const drawn = await line.evaluate((element) => ({
    glyph: getComputedStyle(element, "::before").content,
    weight: Number(getComputedStyle(element).fontWeight),
  }));
  assert.equal(drawn.glyph, '"⚠"', "a loud line wears a warning glyph, not only a colour");
  assert.ok(drawn.weight >= 500, `a loud line is set heavier than the plain one (weight ${drawn.weight})`);
});

Then("the line above Enter is drawn plain", async function (this: OlaiWorld) {
  const line = this.wholeWindow().locator(LINE);
  assert.equal(await line.getAttribute("data-loud"), "false");
  assert.equal(await line.evaluate((element) => getComputedStyle(element, "::before").content), "none", "a plain line wears no warning glyph");
});

Then("the Enter hint reads {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => (await this.wholeWindow().locator(SUBMIT).innerText().catch(() => "")).replace(/\s+/g, " ").trim() === `↵ ${words}`,
    `the Enter hint to read "${words}"`);
});

Then("the Say box holds {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => await this.wholeWindow().locator(PALETTE_INPUT).inputValue() === words, `the box to hold "${words}"`);
});

When("I note where I am", async function (this: OlaiWorld) {
  noted.set(this, await whereAmI(this));
});

Then("I am where I was", async function (this: OlaiWorld) {
  const was = noted.get(this);
  assert.ok(was !== undefined, "nothing was noted");
  assert.ok(was.pane !== null, "the note found no focused pane, so it holds nothing about one");
  assert.deepEqual(await whereAmI(this), was);
});

Then("the Chats row {string} says Sent", async function (this: OlaiWorld, name: string) {
  await this.showSidebar();
  await chatsRow(this, name).locator(selector(TESTID.agentSent)).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/** NOTHING WENT TO ANY CHAT: no message and no answer left this tab since the
 *  mark. Counted on the wire, because "nothing reached the chat" is not a
 *  thing the page can show by leaving something out. */
Then("nothing was sent to a chat since the mark", async function (this: OlaiWorld) {
  assert.equal(this.socketAskedSince("conversation/send"), 0, "a message was sent");
  assert.equal(this.socketAskedSince("conversation/answer"), 0, "an answer was sent");
});

When("I press Open this chat", async function (this: OlaiWorld) {
  await this.press(this.wholeWindow().locator(selector(TESTID.chatSayOpen)));
});

// ── the last two turns ──────────────────────────────────────────────────

const TURNS = selector(TESTID.chatSayTurns);
const turnsText = async (world: OlaiWorld) => (await world.wholeWindow().locator(TURNS).innerText().catch(() => "")).replace(/\s+/g, " ");
/** The area's scroll, read off the element. */
const scrollOf = async (world: OlaiWorld) => world.wholeWindow().locator(TURNS).evaluate((area) =>
  ({ top: area.scrollTop, height: area.scrollHeight, client: area.clientHeight }));

Then("the Say turns show {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => (await turnsText(this)).includes(words), `the last two turns to show "${words}"`);
});

Then("the Say turns do not show {string}", async function (this: OlaiWorld, words: string) {
  await this.wholeWindow().locator(TURNS).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.ok(!(await turnsText(this)).includes(words), `the last two turns show "${words}"`);
});

Then("the Say turns say earlier messages are in the chat", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(`${TURNS} ${selector(TESTID.chatSayEarlier)}`).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/** A TOOL CALL IN THE TWO TURNS IS ITS ONE-LINE HEAD: its line is drawn, what
 *  it was called with is folded away, and it stands no taller than a line. */
Then("the Say turns draw a tool call as one line", async function (this: OlaiWorld) {
  const tool = this.wholeWindow().locator(`${TURNS} ${CHAT_TOOL}`).first();
  await tool.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const head = tool.locator(CHAT_TOOL_FOLD).first();
  await head.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.equal(await this.wholeWindow().locator(`${TURNS} ${CHAT_TOOL_DETAIL}`).count(), 0, "a tool call's detail is drawn open in the two turns");
  const tall = await tool.evaluate((element) => ({ height: element.getBoundingClientRect().height, line: parseFloat(getComputedStyle(element).lineHeight) || 20 }));
  assert.ok(tall.height < tall.line * 2.5, `the tool call stands ${tall.height}px, more than one line of ${tall.line}px`);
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
  await this.wholeWindow().locator(TURNS).evaluate((area) => { area.scrollTop = 0; area.dispatchEvent(new Event("scroll")); });
  scrolledTo.set(this, (await scrollOf(this)).top);
});

Then("the Say turns stay where I left them", async function (this: OlaiWorld) {
  const at = await scrollOf(this);
  assert.equal(at.top, scrolledTo.get(this), "the area moved while the person had scrolled up");
  assert.ok(at.top + at.client < at.height - 4, "the area followed to its end although the person had scrolled up");
});

/** ...ASKED AFTER THE REPLY IS OVER, which is the half the step above cannot
 *  say: that one is satisfied the first moment the area is at its end, while a
 *  reply is still being written. Here the line above `Enter` has gone back to
 *  idle, two frames have been drawn for whatever the last words moved, and
 *  only then is the area read, once. */
Then("once the reply is over the Say turns stand at their end", async function (this: OlaiWorld) {
  await this.waitUntil(async () => await this.wholeWindow().locator(LINE).getAttribute("data-meaning") === "idle",
    "the chat under the box to be idle");
  await this.page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const at = await scrollOf(this);
  assert.ok(at.top + at.client >= at.height - 4,
    `the last two turns stand ${Math.round(at.height - at.top - at.client)}px short of their end`);
});

// ── the box's room ─────────────────────────────────────────────────────

When("the window is {int} by {int}", async function (this: OlaiWorld, width: number, height: number) {
  await this.page.setViewportSize({ width, height });
});

/** The palette's dialog, the box the step is drawn in, read off the page. */
const box = (world: OlaiWorld) => world.wholeWindow().locator(PALETTE);

/** EVERY ELEMENT IN THE BOX THAT SCROLLS, the dialog included: allowed to
 *  scroll, and holding more than it shows. Named by its test id, or its tag
 *  where it has none. */
Then("the Say turns are the one thing in the box that scrolls", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(TURNS).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const scrolling = await box(this).evaluate((palette) => {
    const dialog = palette.closest("dialog")!;
    return [dialog, ...dialog.querySelectorAll("*")].filter((element) => {
      const overflow = getComputedStyle(element).overflowY;
      return (overflow === "auto" || overflow === "scroll") && element.scrollHeight > element.clientHeight + 1;
    }).map((element) => element.getAttribute("data-testid") ?? element.tagName.toLowerCase());
  });
  assert.deepEqual(scrolling, [TESTID.chatSayTurns], `what scrolls in the box is ${JSON.stringify(scrolling)}`);
});

/** NOTHING IN THE BOX REACHES PAST IT, whatever its overflow says. */
Then("the box does not scroll", async function (this: OlaiWorld) {
  const at = await box(this).evaluate((palette) => {
    const dialog = palette.closest("dialog")!;
    return { height: dialog.scrollHeight, client: dialog.clientHeight };
  });
  assert.ok(at.height <= at.client + 1, `the box holds ${at.height}px in ${at.client}px`);
});

/** THE BOX'S CAP on a wide window at the default text size: 490 px, the
 *  height it had before the scrolling fix. Written down here, not read off
 *  the page: the palette's dialog carries it as 27.25rem
 *  (`olai-plugin-navigation`'s `Palette.tsx`), which is 490.5 px at the
 *  default size's 18 px root, the one size these scenarios run at. */
const BOX_CAP = 490;
const boxHeight = (world: OlaiWorld) =>
  box(world).evaluate((palette) => palette.closest("dialog")!.getBoundingClientRect().height);
Then("the box is no taller than its cap", async function (this: OlaiWorld) {
  const height = await boxHeight(this);
  assert.ok(height <= BOX_CAP + 1, `the box is ${Math.round(height)}px tall, past its ${BOX_CAP}px cap`);
});

/** ...and with more than it can hold, it stands AT its cap: a box that had
 *  collapsed would pass the step above. */
Then("the box reaches its cap", async function (this: OlaiWorld) {
  const height = await boxHeight(this);
  assert.ok(height >= BOX_CAP - 1, `the box is ${Math.round(height)}px tall, short of its ${BOX_CAP}px cap`);
});

Then("the box is shorter than its cap", async function (this: OlaiWorld) {
  const height = await boxHeight(this);
  assert.ok(height < BOX_CAP - 1, `the box is ${Math.round(height)}px tall, at its ${BOX_CAP}px cap`);
});

/** NOTHING IN THE BOX SCROLLS: nothing in it that may scroll holds more than
 *  it shows. With `the box does not scroll`, everything fits. */
Then("nothing in the box scrolls", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(TURNS).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const scrolling = await box(this).evaluate((palette) => {
    const dialog = palette.closest("dialog")!;
    return [dialog, ...dialog.querySelectorAll("*")]
      .filter((element) => element.scrollHeight > element.clientHeight + 1 && ["auto", "scroll"].includes(getComputedStyle(element).overflowY))
      .map((element) => element.getAttribute("data-testid") ?? element.tagName.toLowerCase());
  });
  assert.deepEqual(scrolling, [], `what holds more than it shows in the box is ${JSON.stringify(scrolling)}`);
});

const footerOf = (world: OlaiWorld) => world.wholeWindow().locator(selector(NAV.paletteFooter));

Then("the palette's footer ends at the bottom of the box", async function (this: OlaiWorld) {
  const at = await footerOf(this).evaluate((footer) => {
    const dialog = footer.closest("dialog")!;
    return { footer: footer.getBoundingClientRect().bottom,
      box: dialog.getBoundingClientRect().bottom - parseFloat(getComputedStyle(dialog).borderBottomWidth) };
  });
  assert.ok(Math.abs(at.footer - at.box) <= 1, `the footer ends at ${at.footer}px and the box at ${at.box}px`);
});

Then("the palette's footer is inside the window", async function (this: OlaiWorld) {
  const at = await footerOf(this).evaluate((footer) => ({ bottom: footer.getBoundingClientRect().bottom, window: window.innerHeight }));
  assert.ok(at.bottom <= at.window, `the footer ends ${Math.round(at.bottom - at.window)}px below the window`);
});

/** NOTHING STANDS BETWEEN THE TYPED LINE AND THE TWO TURNS — the step's body
 *  starts under the box row, its rule line apart. */
Then("the Say turns start under the typed line", async function (this: OlaiWorld) {
  const gap = await this.wholeWindow().locator(TURNS).evaluate((turns, input) => {
    const row = document.querySelector(input)!.parentElement!;
    return turns.getBoundingClientRect().top - row.getBoundingClientRect().bottom;
  }, PALETTE_INPUT);
  assert.ok(gap <= 2, `${Math.round(gap)}px stand between the typed line and the two turns`);
});

/** THE TWO TURNS GIVE WAY FIRST: in a window too short for them their area is
 *  drawn with less room than one line of text takes. */
Then("the Say turns get no room for a line", async function (this: OlaiWorld) {
  const room = await this.wholeWindow().locator(TURNS).evaluate((turns) => turns.clientHeight);
  assert.ok(room < 20, `the two turns are given ${room}px, which holds a line`);
});

// ── answers ─────────────────────────────────────────────────────────────

const QUESTION = selector(TESTID.chatSayQuestion);
const CHOICE = selector(TESTID.chatSayChoice);

Then("the Say box asks {string} with the choices {string}", async function (this: OlaiWorld, words: string, choices: string) {
  const question = this.wholeWindow().locator(`${QUESTION}[data-whole="true"]`);
  await question.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await question.innerText()).includes(words), `the box to ask "${words}"`);
  const values = await question.locator(CHOICE).evaluateAll((buttons) => buttons.map((button) => button.getAttribute("data-value")));
  assert.deepEqual(values, choices.split(",").map((one) => one.trim()));
});

Then("the Say box asks {string} and offers to open the chat instead of a form", async function (this: OlaiWorld, words: string) {
  const question = this.wholeWindow().locator(`${QUESTION}[data-whole="false"]`);
  await question.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await question.innerText()).includes(words), `the box to ask "${words}"`);
  assert.equal(await question.locator(CHOICE).count(), 0, "a question with several parts is drawn with no choices");
  await question.locator(selector(TESTID.chatSayQuestionOpen)).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

When("I press the Say choice {string}", async function (this: OlaiWorld, value: string) {
  await this.press(this.wholeWindow().locator(`${QUESTION} ${CHOICE}${attr("data-value", value)}`));
});

Then("the Say box asks nothing", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(QUESTION).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
});

When("I press Open this chat on the question", async function (this: OlaiWorld) {
  await this.press(this.wholeWindow().locator(`${QUESTION} ${selector(TESTID.chatSayQuestionOpen)}`));
});

// ── the second way ──────────────────────────────────────────────────────

const SECOND = selector(NAV.paletteSubmitSecond);

/** The second way's hint, its key spelled for this machine and the words. */
Then("the second hint reads {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => {
    const said = (await this.wholeWindow().locator(SECOND).innerText().catch(() => "")).replace(/\s+/g, " ").trim();
    return said.endsWith(` ${words}`) && /^(⌘↵|Ctrl\+↵) /.test(said);
  }, `the second hint to read "${words}"`);
});

// ── what the box does not take ──────────────────────────────────────────

/** A FILE GIVEN TO THE BOX, by a drop and by a paste — the two ways the
 *  chat's own box takes one — built as the browser builds them. */
When("I give the Say box a file, by a drop and by a paste", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(PALETTE_INPUT).evaluate((box) => {
    const transfer = () => {
      const given = new DataTransfer();
      given.items.add(new File([new Uint8Array(5).fill(97)], "notes.txt", { type: "text/plain" }));
      return given;
    };
    for (const kind of ["dragenter", "dragover", "drop"]) {
      box.dispatchEvent(new DragEvent(kind, { dataTransfer: transfer(), bubbles: true, cancelable: true }));
    }
    box.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer(), bubbles: true, cancelable: true }));
  });
});

Then("nothing was uploaded since the mark", async function (this: OlaiWorld) {
  assert.equal(this.socketAskedSince("conversation/attach"), 0, "a file was uploaded through the box");
});

/** NO COMMAND LIST: a `/` typed in the box is a slash, offered nothing — no
 *  completion list in the palette, and no rows of the palette's. (The words
 *  are the chat's draft, so a composer of that chat open behind the palette
 *  may offer its own list for them; that list is the composer's, not the
 *  box's.) */
Then("the Say box offers no command list", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await this.wholeWindow().locator(PALETTE_INPUT).inputValue()).includes("/"), "the slash to be typed");
  // READ AFTER TWO FRAMES, not polled: the absence has to be true once the
  // keystroke has been drawn, and a poll would pass on a list that came late.
  await this.page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  assert.equal(await this.wholeWindow().locator(`${PALETTE} ${selector(TESTID.chatCompletion)}`).count(), 0, "the box draws a command list");
  assert.equal(await this.wholeWindow().locator(`${PALETTE} ${PALETTE_ITEM}`).count(), 0, "the palette lists rows under the box");
});

When("I press Send and open", async function (this: OlaiWorld) {
  await this.press(this.wholeWindow().locator(SECOND));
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

/** OPENING THE BOX ASKS THE SERVER FOR NO CONVERSATION. Counted off
 *  EVERYTHING this tab sent on its socket after the mark — every subscription
 *  and every call, whatever it is about (a conversation's state or transcript,
 *  a link's card) — less two that are not about a conversation: the call a
 *  reading that is watched sends to say it has read the reply
 *  (`conversation/seen`), and the one a drawn message makes for the names of
 *  the rows it is about (`nodes/named`), which the transcript's row makes
 *  wherever it is drawn. */
const wireFrom = new WeakMap<OlaiWorld, number>();
When("I press Say on the Chats row {string}, marking the wire first", async function (this: OlaiWorld, name: string) {
  await this.showSidebar();
  await revealChat(this, this.nodeId(name));
  const row = chatsRow(this, name);
  await row.hover();
  const button = this.wholeWindow().locator(`${selector(TESTID.chatSayButton)}${attr("data-agent", this.nodeId(name))}`);
  await button.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  this.markWire();
  wireFrom.set(this, this.socketAsks?.length ?? 0);
  await this.press(button);
  await this.wholeWindow().locator(`${SAY}${attr("data-chat", this.nodeId(name))}`).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  // THE TWO TURNS ARE DRAWN before anything is counted: what the box shows is
  // what it would have had to ask for.
  await this.wholeWindow().locator(TURNS).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/** A HOVER ON A CHAT'S ROW in **Chats**, which draws the link preview's card
 *  for the chat — found under **Asleep** when it sleeps. The pointer stays. */
When("I hover the Chats row {string}", async function (this: OlaiWorld, name: string) {
  await this.showSidebar();
  await revealChat(this, this.nodeId(name));
  await chatsRow(this, name).hover();
});

/** ...with the wire marked first, so everything the hover asks the server is
 *  counted by the step after. */
When("I hover the Chats row {string}, marking the wire first", async function (this: OlaiWorld, name: string) {
  await this.showSidebar();
  await revealChat(this, this.nodeId(name));
  const row = chatsRow(this, name);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  this.markWire();
  wireFrom.set(this, this.socketAsks?.length ?? 0);
  await row.hover();
});

const ALLOWED = ["conversation/seen", "nodes/named"];
Then("nothing was asked of the server about a conversation since the mark", async function (this: OlaiWorld) {
  const frames = (this.socketAsks ?? []).slice(wireFrom.get(this) ?? 0).filter((frame) => !ALLOWED.some((tag) => frame.includes(tag)));
  const asked = this.socketAskedSince() - ALLOWED.reduce((sum, tag) => sum + this.socketAskedSince(tag), 0);
  assert.equal(asked, 0, `since the mark the tab asked the server ${asked} time(s): ${frames.map((frame) => frame.slice(0, 160)).join(" | ")}`);
});
