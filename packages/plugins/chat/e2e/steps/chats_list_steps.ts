/**
 * THE SIDEBAR'S **CHATS**, AS A LIST — the steps `the_chats_list.feature`
 * spends, and nothing that already has one.
 *
 * What a row IS (`Chats lists …`, `the Chats count reads …`, the `•••` verbs)
 * is `./node_agent_sidebar_steps.ts`'s, a press on one is
 * `./chat_about_steps.ts`'s, and what it says about being unread is
 * `./node_agents_steps.ts`'s. A duplicate step definition breaks every run, so
 * what is here is only the four faces none of those cover:
 *
 *   - the **Asleep** line the chats holding no seat are folded under;
 *   - the WEIGHT of an unread row's name, which `data-unread` cannot claim —
 *     the mark a reader actually sees is the type, and an attribute that said
 *     `true` over a row drawn at 400 would pass every assertion in the suite;
 *   - the folded sidebar's strip of chats, which is the same list one column
 *     narrower and has no steps at all;
 *   - a note whose front matter carries a key olai no longer reads, and the
 *     bytes of it afterwards.
 *
 * The ids come from this row's own table (`../../src/testids.ts`) and every
 * attribute selector is built with the harness's `attr`
 * (`packages/tests/selectors.test.ts` is the fence).
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { selector } from "@olai/web/testlib";
import { attr, HYDRATION_TIMEOUT, oneLine, PANE, POLL_TIMEOUT, TITLE_EDITOR } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import type { Page } from "@olai/tests/harness/playwright.ts";

import { TESTID } from "../../src/testids.ts";
import { chatRow, CHATS_ROSTER, seatedChat } from "../chats_rows.ts";

const NAME = selector(TESTID.chatName);
const ASLEEP_FOLD = selector(TESTID.agentAsleepFold);
const WORKING_FOR = selector(TESTID.agentWorkingFor);
const RAIL_CHAT = selector(TESTID.railChat);

/** One chat's mark on the folded column's strip. */
const markOf = (world: OlaiWorld, name: string) =>
  world.wholeWindow().locator(`${RAIL_CHAT}${attr("data-agent", world.nodeId(name))}`);

// ── the Asleep line ────────────────────────────────────────────────────
//
// Folded at rest and remembered per browser (`../../src/browser/agents/
// asleep-fold.ts`), so both halves — the state and the count — are read off
// the one control rather than inferred from which rows are drawn. `data-count`
// is every chat holding no seat, drawn or not; the fold draws ten.

/** Nothing is asleep, so there is no line at all — which is a different page
 *  from a line reading zero. */
Then("the Chats list draws no Asleep fold", async function (this: OlaiWorld) {
  await this.showChats();
  await this.wholeWindow().locator(CHATS_ROSTER).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.wholeWindow().locator(ASLEEP_FOLD).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
});

const foldStands = async (world: OlaiWorld, open: boolean, count: number): Promise<void> => {
  await world.showChats();
  const fold = world.wholeWindow().locator(ASLEEP_FOLD);
  await fold.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await world.waitUntil(
    async () =>
      (await fold.getAttribute("aria-expanded")) === String(open)
      && (await fold.getAttribute("data-count")) === String(count),
    `the Asleep fold to be ${open ? "open" : "folded"} over ${count}, and it is `
      + `${(await fold.getAttribute("aria-expanded")) === "true" ? "open" : "folded"} over `
      + `${await fold.getAttribute("data-count")}`,
  );
};

Then("the Asleep fold is folded over {int} chat(s)", async function (this: OlaiWorld, count: number) {
  await foldStands(this, false, count);
});

Then("the Asleep fold is open over {int} chat(s)", async function (this: OlaiWorld, count: number) {
  await foldStands(this, true, count);
});

When("I press the Asleep fold", async function (this: OlaiWorld) {
  await this.showChats();
  await this.press(this.wholeWindow().locator(ASLEEP_FOLD));
});

/** HOW MANY OF ITS CHATS ARE UNREAD, read both ways the line says it: the
 *  number on `data-unread`, and the words "N unread" in its text. */
Then("the Asleep fold says {int} unread", async function (this: OlaiWorld, unread: number) {
  await this.showChats();
  const fold = this.wholeWindow().locator(ASLEEP_FOLD);
  await fold.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(
    async () => (await fold.getAttribute("data-unread")) === String(unread)
      && (await fold.innerText()).includes(`${unread} unread`),
    `the Asleep fold to say ${unread} unread, and it says "${(await fold.innerText()).replaceAll("\n", " ")}"`
      + ` with data-unread ${await fold.getAttribute("data-unread")}`,
  );
});

/** ...and with none of its chats unread, nothing about it: no number, no
 *  word, drawn as it was before the line counted them. */
Then("the Asleep fold says nothing unread", async function (this: OlaiWorld) {
  await this.showChats();
  const fold = this.wholeWindow().locator(ASLEEP_FOLD);
  await fold.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(
    async () => (await fold.getAttribute("data-unread")) === null && !(await fold.innerText()).includes("unread"),
    `the Asleep fold to say nothing unread, and it says "${(await fold.innerText()).replaceAll("\n", " ")}"`,
  );
});

/** SLEEPING CHATS EDITED LATER THAN ANY CONVERSATION THE SCENARIO HAS: rows
 *  in `later.olai`, each tied to a stored session, dated in 2099 — so they
 *  stand ahead of every real chat under the line, newest first. */
Given("the vault holds {int} sleeping chat(s) edited after today", function (this: OlaiWorld, many: number) {
  this.writeServed("later.olai", Array.from({ length: many }, (_, i) => JSON.stringify({
    id: `later-${i}`, ord: `a${i.toString(36)}`, title: `Later chat ${i}`,
    changed: `2099-01-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
    custom: { "chat-agent-session": `claude:fake-later-session-${i}` },
  })).join("\n"));
});

// ── what a row's right-hand column says ────────────────────────────────

/**
 * HOW LONG IT HAS BEEN WORKING, as the words rather than as the element's
 * presence: the readout is a live duration (`../../src/browser/chat/
 * elapsed.ts`'s `saidOf`), and an empty span would satisfy any assertion that
 * only waited for one.
 */
Then("the Chats row {string} counts how long it has been working", async function (this: OlaiWorld, name: string) {
  const out = (await chatRow(this, this.nodeId(name))).locator(WORKING_FOR);
  await out.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(
    async () => /^(\d+s|\d+m \d+s|\d+h \d+m)$/.test((await out.innerText()).trim()),
    `the Chats row for ${name} to count a duration, and it reads `
      + `${JSON.stringify((await out.innerText()).trim())}`,
  );
});

/**
 * ...AND THE UNREAD MARK A PERSON ACTUALLY SEES. `data-unread` is the fact and
 * `./node_agents_steps.ts` asserts it; this is the OTHER half, which no
 * attribute can stand in for — the name is drawn heavier, and a stylesheet
 * that stopped doing so would leave every existing unread assertion green.
 * 600 is the threshold because that is what `font-semibold` resolves to, and
 * anything above it is still bold.
 */
Then("the Chats row {string} is drawn bold", async function (this: OlaiWorld, name: string) {
  const row = await chatRow(this, this.nodeId(name));
  await row.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(
    async () => (await row.getAttribute("data-unread")) === "true",
    `the Chats row for ${name} to be marked unread`,
  );
  const weight = await row.locator(NAME).evaluate((element) =>
    Number.parseInt(getComputedStyle(element).fontWeight, 10)
  );
  assert.ok(weight >= 600, `the unread row for ${name} draws its name at ${weight}, which is not bold`);
});

/**
 * THE LINE SOMEBODY IS IN THE MIDDLE OF WRITING, as its open editor holds it.
 *
 * The claim a chord pressed `whileEditing` owes: the key went somewhere else
 * and the words in the box are the words that were there. Read off the open
 * editor rather than off the row's drawn title, because while a row is being
 * edited the title is not drawn at all — and read rather than committed,
 * because what is asserted is the state the typist is looking at.
 */
Then("the open row reads {string}", async function (this: OlaiWorld, text: string) {
  const editor = this.frontLane().locator(`${TITLE_EDITOR}:visible`).first();
  await editor.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.strictEqual(await editor.inputValue(), text, "the line that was being written");
});

// ── the same list, one column narrower ─────────────────────────────────
//
// With the sidebar folded to its strip of icons every chat holding a seat
// keeps a mark on it (`../../src/browser/agents/ChatsRail.tsx`), in the list's
// own order. NO `showChats()` in any of these: expanding the column is
// exactly the state these steps are about not being in.

Then("the Chats strip holds {string}", async function (this: OlaiWorld, names: string) {
  const wanted = names.split(" ").filter((one) => one !== "").map((one) => this.nodeId(one)).join(" ");
  await this.waitUntil(
    async () =>
      (await this.wholeWindow().locator(RAIL_CHAT).evaluateAll((marks) =>
        marks.map((mark) => mark.getAttribute("data-agent"))
      )).join(" ") === wanted,
    `the folded column's strip to hold ${wanted}`,
  );
});

Then("the Chats strip holds no chats", async function (this: OlaiWorld) {
  await this.waitUntil(
    async () => (await this.wholeWindow().locator(RAIL_CHAT).count()) === 0,
    "the folded column's strip to hold no chats",
  );
});

/** HOW A STANDING IS SAID, in the words the app draws (`roster.ts`'s `LOOK`)
 *  — written out here rather than imported, because a test that read the same
 *  table the page reads would pass whatever that table said. */
const SAID: Record<string, string> = {
  "needs-you": "Needs you",
  working: "Working…",
  waking: "Starting…",
  idle: "Idle",
  gone: "Not running",
  asleep: "Asleep",
  unbound: "No agent",
};

/** THE STANDING A READER WITH NO COLUMN GETS: the mark's own name carries it,
 *  since the dot beside the glyph is the only other place it is said and a dot
 *  is not read out. The dot must also be DRAWN — asserted off the painted box
 *  rather than off `data-standing`, which a stylesheet that dropped the dot
 *  would still satisfy. */
Then("the Chats strip mark {string} stands {string}", async function (this: OlaiWorld, name: string, standing: string) {
  const mark = markOf(this, name);
  await mark.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const said = SAID[standing];
  assert.ok(said !== undefined, `no words for the standing ${standing}`);
  await this.waitUntil(
    async () => (await mark.getAttribute("aria-label"))?.endsWith(`, ${said}`) === true,
    `the strip's mark for ${name} to be named "…, ${said}", and it is named ${JSON.stringify(await mark.getAttribute("aria-label"))}`,
  );
  assert.strictEqual(await mark.getAttribute("data-standing"), standing, `the strip's mark for ${name}`);
  const dot = mark.locator(selector(TESTID.railChatDot));
  await dot.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const painted = await dot.evaluate((one) => {
    const box = one.getBoundingClientRect();
    const style = getComputedStyle(one);
    return { width: box.width, height: box.height, background: style.backgroundColor, border: style.borderTopWidth };
  });
  assert.ok(painted.width > 0 && painted.height > 0, `the strip's dot for ${name} has no box: ${JSON.stringify(painted)}`);
  const filled = painted.background !== "rgba(0, 0, 0, 0)" && painted.background !== "transparent";
  assert.ok(filled || parseFloat(painted.border) > 0, `the strip's dot for ${name} is not painted: ${JSON.stringify(painted)}`);
});

/** ...and the first half of that name, which is what the chat is called: the
 *  button's own label, and the tip the pointer finds. */
Then("the Chats strip mark {string} is named {string}", async function (this: OlaiWorld, name: string, label: string) {
  const mark = markOf(this, name);
  await mark.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const said = await mark.getAttribute("aria-label");
  assert.ok(said?.startsWith(`${label}, `) === true, `the strip's mark for ${name} is named ${JSON.stringify(said)}`);
});

When("I press the Chats strip mark {string}", async function (this: OlaiWorld, name: string) {
  const mark = markOf(this, name);
  await mark.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  this.activeAgent = name;
  await this.press(mark);
});

// ── every way of opening a row ─────────────────────────────────────────
//
// A row is a LINK, so a person has four ways of spending it: a plain press,
// *Open in new tab* in the menu a right button opens, `Ctrl`/`Cmd` + click and
// the middle button. The last three are the browser following the row's own
// href, so what that href SPELLS is the whole of whether they agree with the
// press — and the href spells the pair (`../../src/browser/agents/focus.ts`'s
// `pairOf`), which is what these steps read back off the page that opens.

/** The page a gesture opened in a browser tab of its own, kept for the step
 *  that reads it and closed there. */
let openedTab: Page | null = null;

When("I open the link menu of the Chats row {string}", async function (this: OlaiWorld, name: string) {
  const row = await chatRow(this, this.nodeId(name));
  await row.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  this.activeAgent = name;
  await row.click({ button: "right" });
});

When("I choose {string} from the Chats row's link menu", async function (this: OlaiWorld, entry: string) {
  const item = this.wholeWindow().getByRole("menuitem", { name: entry, exact: true });
  await item.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await item.click();
});

/** `Ctrl`/`Cmd` + click and the middle button: the browser's own gestures, so
 *  what they open is a PAGE of its own rather than a tab of this app's strip.
 *  Both are left to the browser by the row's press handler, and both land on
 *  whatever the href says. */
When("I {word}-click the Chats row {string} into a browser tab", async function (this: OlaiWorld, gesture: string, name: string) {
  const row = await chatRow(this, this.nodeId(name));
  await row.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  this.activeAgent = name;
  const coming = this.page.context().waitForEvent("page", { timeout: HYDRATION_TIMEOUT });
  if (gesture === "middle") await row.click({ button: "middle" });
  else await row.click({ modifiers: ["ControlOrMeta"] });
  openedTab = await coming;
  await openedTab.waitForLoadState("domcontentloaded");
});

Then("the browser tab it opened shows {string} beside {string}", async function (this: OlaiWorld, left: string, right: string) {
  const opened = openedTab;
  assert.ok(opened !== null, "no browser tab was opened");
  const paneAt = (index: number) => opened.locator(`${PANE}${attr("data-pane", String(index))}`).first();
  const showing = async () => [
    await paneAt(0).getAttribute("data-href"),
    await paneAt(1).getAttribute("data-href"),
  ];
  await this.waitUntil(
    async () => {
      const [first, second] = await showing();
      return first === left && second === right;
    },
    `the opened browser tab to show ${left} beside ${right}, and it shows ${JSON.stringify(await showing())}`,
    HYDRATION_TIMEOUT,
  );
  await opened.close();
  openedTab = null;
});

// ── a note carrying a key olai stopped reading ─────────────────────────

/**
 * ANOTHER WRITER'S NOTE, WITH A LINE FROM AN OLDER OLAI ON IT. The sibling of
 * `./chat_about_steps.ts`'s tie, and here rather than beside it because what
 * this one is for is the EXTRA line: `chat-opens` is neither read nor written
 * any more, and the promise is that an existing one is left exactly where it
 * is. A scenario spells the line it wants so the step does not have to know
 * which retired key it is about.
 */
Given(
  "another writer ties a chat to the note {string} as {string}, keeping its {string} line",
  function (this: OlaiWorld, note: string, name: string, line: string) {
    const target = path.join(this.scratch(), note);
    const held = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : "";
    this.writeServed(note, `---\nchat-agent-session: claude:fake-session-1\n${line}\n---\n${held}`);
    this.nodeNames.set(name, `/${note}`);
  },
);

/** ...and the bytes afterwards: the line, whole, on a line of its own. Read
 *  off the disk rather than through any parser, because what is claimed is
 *  what a PERSON opening the file would find. */
Then("the file {string} still carries the line {string}", function (this: OlaiWorld, file: string, line: string) {
  const text = fs.readFileSync(path.join(this.scratch(), file), "utf8");
  assert.ok(
    text.split("\n").includes(line),
    `${file} no longer carries ${JSON.stringify(line)}; it holds ${JSON.stringify(text)}`,
  );
});

/** THE GROUP HEADINGS, in order, each as its words then its count: `Needs you
 *  1`, `Working 1`, `Idle 2`. A group holding no chat is not drawn. */
Then("the Chats groups read {string}", async function (this: OlaiWorld, groups: string) {
  await this.showChats();
  await this.wholeWindow().locator(CHATS_ROSTER).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const want = groups.split(",").map((one) => one.trim());
  let seen: ReadonlyArray<string> = [];
  await this.waitUntil(async () => {
    // `textContent`, not `innerText`: the heading is drawn in capitals by CSS
    // (`REGION_LABEL`), and what it SAYS is the words in the source.
    seen = (await this.wholeWindow().locator(`${CHATS_ROSTER} ${selector(TESTID.agentGroup)}`).allTextContents()).map(oneLine);
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `the Chats groups to read ${groups}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; they read ${JSON.stringify(seen)}`);
  });
});

/** THE LAST THING A CHAT'S AGENT SAID, drawn under its name on its row. */
Then("the Chats row {string} shows the last thing it said {string}", async function (this: OlaiWorld, id: string, said: string) {
  const row = await seatedChat(this, this.nodeId(id));
  const line = row.locator(selector(TESTID.agentRowSaid));
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => oneLine(await line.innerText()) === said,
    `the Chats row for ${id} to show ${JSON.stringify(said)}`);
  const [name, words] = [await row.locator(selector(TESTID.chatName)).boundingBox(), await line.boundingBox()];
  assert.ok(name !== null && words !== null && words.y >= name.y + name.height - 1,
    `the said line of ${id} is not under its name: ${JSON.stringify({ name, words })}`);
});

/** THE FILE AN OUTLINE CHAT IS IN, its suffix dropped, beside the chat's name. */
Then("the Chats row {string} names its file {string}", async function (this: OlaiWorld, id: string, file: string) {
  const row = await seatedChat(this, this.nodeId(id));
  const mark = row.locator(selector(TESTID.agentRowFile));
  await mark.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => oneLine(await mark.innerText()) === file,
    `the Chats row for ${id} to name its file ${JSON.stringify(file)}`);
  const [name, label] = [await row.locator(selector(TESTID.chatName)).boundingBox(), await mark.boundingBox()];
  assert.ok(name !== null && label !== null && label.x >= name.x + name.width - 1,
    `the file name of ${id} is not beside its name: ${JSON.stringify({ name, label })}`);
});
