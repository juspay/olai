/**
 * A CHAT'S OWN PAGE — `/chat/<item>`, what it says about the item it belongs
 * to, and the two verbs on it.
 *
 * The CONVERSATION on this page is addressed by the ordinary chat vocabulary
 * (`./chat_steps.ts`): the page draws the same `agentPageHead`/`agentPageFoot`
 * a node's page does, under the same `data-agent`, so `world.chat(…)` finds it
 * with no special case. What is here is what the PAGE adds — its head and
 * *Open <name> beside*.
 */
import assert from "node:assert/strict";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { opaque } from "@olai/tests/harness/paint.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import { selector } from "@olai/web/testlib";
import {
  APP_HEADER,
  attr,
  BREADCRUMBS,
  CHAT_PANEL,
  CHAT_SAID,
  HYDRATION_TIMEOUT,
  oneLine,
  PANE,
  PANE_TABS,
  POLL_TIMEOUT,
  ZOOM_TITLE,
} from "@olai/tests/harness/world.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { TESTID } from "../../src/testids.ts";
import { revealChat } from "../chats_rows.ts";
import {
  ASK_INPUT,
  ASK_SEND,
  CHAT_ABOUT,
  CHAT_AGENT,
  CHAT_FILE_MARK,
  CHAT_SUBJECT_DOOR,
  CHAT_PAGE,
  CHAT_PAGE_GONE,
  CHAT_CONTROLS_PANEL,
  CHAT_MODEL_CONTROLS,
  CHAT_PAGE_HEAD,
  CHAT_PAGE_STANDING,
  CHAT_PAGE_TITLE,
  CHAT_PAGE_UNTIED,
  CHAT_PAGE_WHERE,
  CHAT_RETIE,
  CHAT_SEND,
  CHAT_STATUS_BAR,
  CHAT_TRANSCRIPT,
  CHAT_WATCHING,
  CHAT_WATCHING_TASK,
} from "../selectors.ts";

/** The chat page in front, whatever it is about. */
const page = (world: OlaiWorld): Locator => world.frontLane().locator(CHAT_PAGE);

/** ...and the page about one item, by the key its address names. */
const pageOf = (world: OlaiWorld, item: string): Locator =>
  world.frontLane().locator(`${CHAT_PAGE}${attr("data-item", item)}`);

/** WHERE A CHAT'S DOOR LANDED: the item's own page, or the chat's. One step
 *  for the two because a door that opens a conversation is allowed to land on
 *  either — the node's zoom page draws the conversation at its foot, and the
 *  chat page draws it whole. */
Then("the page is the agent {string}", async function (this: OlaiWorld, node: string) {
  const id = this.nodeId(node);
  await this.frontLane()
    .locator(`${ZOOM_TITLE}${attr("data-node-id", id)}, ${CHAT_PAGE}${attr("data-item", id)}`)
    .first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/** The head's three facts: what kind of item, what it is called, and where it
 *  is. Asserted together because they are one line a person reads. */
const heads = async (world: OlaiWorld, item: string, kind: string, name: string, where: string): Promise<void> => {
  const here = pageOf(world, item);
  await here.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.equal(await here.getAttribute("data-kind"), kind, `the chat page of ${item} is not about a ${kind}`);
  await world.waitUntil(async () => (await here.locator(CHAT_PAGE_TITLE).innerText()).trim() === name,
    `the chat page to be titled ${JSON.stringify(name)}`, HYDRATION_TIMEOUT);
  await world.waitUntil(async () => (await here.locator(CHAT_PAGE_WHERE).innerText()).trim() === where,
    `the chat page to say it is at ${JSON.stringify(where)}`, HYDRATION_TIMEOUT);
};

Then("the chat page is about the note {string} named {string}", async function (this: OlaiWorld, note: string, name: string) {
  await heads(this, `/${note}`, "note", name, note);
  // A NOTE'S CHAT WEARS ITS FILE'S MARK, as every list of chats draws it.
  assert.equal(await pageOf(this, `/${note}`).locator(CHAT_FILE_MARK).count(), 1, "the chat page wears no file mark");
});

Then("the chat page is about the node {string} named {string} in {string}", async function (this: OlaiWorld, node: string, name: string, file: string) {
  await heads(this, this.nodeId(node), "node", name, file);
});

/** THE PAGE DRAWS NO BREADCRUMB. A chat is not inside anything — it belongs to
 *  one item, and that item is the title. Asked of the chat's OWN pane: the
 *  item beside it is an ordinary page and wears whatever an ordinary page
 *  wears. */
Then("the chat page shows no breadcrumb", async function (this: OlaiWorld) {
  const here = page(this);
  await here.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const pane = this.frontLane().locator(PANE).filter({ has: this.wholeWindow().locator(CHAT_PAGE) });
  assert.equal(await pane.locator(BREADCRUMBS).count(), 0, "the chat page drew a breadcrumb");
});

/** HOW IT STANDS, at the right of the head. */
Then("the chat page stands {string}", async function (this: OlaiWorld, standing: string) {
  const mark = page(this).locator(CHAT_PAGE_STANDING);
  await mark.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => await mark.getAttribute("data-standing") === standing,
    `the chat page to stand ${standing}`, HYDRATION_TIMEOUT);
});

/** A NODE'S SLEEP LINE is on its chat page exactly as it is on the node's own
 *  page — and a NOTE'S chat has none at all, with no *Tidy memory* beside it:
 *  the note IS the memory of its chat. */
Then("the chat page offers to put the chat to sleep", async function (this: OlaiWorld) {
  const sleep = await this.uncover(page(this).locator(selector(TESTID.chatSleeping)));
  await sleep.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

Then("the chat page never offers sleep or tidying", async function (this: OlaiWorld) {
  const here = page(this);
  await here.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  // The agent line is on screen — in the head on a phone, on the composer on
  // a desktop — so a conversation HAS been drawn: an absence read before that
  // would pass on every page.
  await here.locator(CHAT_AGENT).first().waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.equal(await here.locator(selector(TESTID.chatSleeping)).count(), 0, "a note's chat page offered sleep");
  assert.equal(await here.locator(selector(TESTID.chatTidyMemory)).count(), 0, "a note's chat page offered tidying");
  assert.ok(!(await here.innerText()).includes("Memory"), "a note's chat page says Memory");
});

export const chatPageConversationIsReady = async (world: OlaiWorld): Promise<void> => {
  const here = page(world);
  await here.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const item = await here.getAttribute("data-item");
  assert.ok(item, "the chat page names no item");
  await here.locator(`${selector(TESTID.agentPageFoot)}${attr("data-agent", item)}`)
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  // SCOPED TO THE PAGE, not to the harness's conversation hosts: the same
  // chat can be drawn under its row's fold at the same time, and a locator
  // matching both is a strict-mode failure rather than an answer.
  const panel = here.locator(`${selector(TESTID.agentPageFoot)}${attr("data-agent", item)} ${CHAT_PANEL}`);
  await world.waitUntil(async () => await panel.getAttribute("data-session-id") !== null,
    "the chat page's conversation identity", HYDRATION_TIMEOUT);
};

Then("the chat page conversation is ready", async function (this: OlaiWorld) {
  await chatPageConversationIsReady(this);
});

When("I press the chat page's way back to Chats", async function (this: OlaiWorld) {
  await this.frontLane().getByRole("link", { name: "Chats", exact: true }).first().click();
});

// ── the door on a page whose item has no chat yet ──────────────────────

Then("the chat page offers to chat about {string}", async function (this: OlaiWorld, name: string) {
  const door = page(this).locator(`${CHAT_ABOUT}${attr("data-where", "page")}`);
  await door.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.equal(await door.locator(ASK_INPUT).getAttribute("placeholder"), `Ask about ${name}…`);
});

Then("the chat page offers no chat box", async function (this: OlaiWorld) {
  await this.waitUntil(async () => await page(this).locator(CHAT_ABOUT).count() === 0,
    "the chat page to stop offering a box", HYDRATION_TIMEOUT);
});

// ── a note that went, and a note that stopped naming its chat ──────────

/** THE NOTE IS GONE — renamed or deleted under the open page. The page says
 *  so where the conversation was, and `the chat page offers no chat box` is
 *  what the scenario asserts beside it: there is nothing here to start. */
Then("the chat page says the note is gone", async function (this: OlaiWorld) {
  const said = page(this).locator(CHAT_PAGE_GONE);
  await said.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.ok((await said.innerText()).includes("This note is gone"),
    `the chat page did not say the note is gone: ${JSON.stringify(await said.innerText())}`);
});

/** THE NOTE IS THERE AND NO LONGER NAMES THIS CONVERSATION. The page says
 *  which note, and never that the conversation ended — it has not. */
Then("the chat page says {string} no longer names this conversation", async function (this: OlaiWorld, name: string) {
  const said = page(this).locator(CHAT_PAGE_UNTIED);
  await said.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const words = await said.innerText();
  assert.ok(words.includes(`${name} no longer names this conversation`),
    `the chat page did not say ${JSON.stringify(name)} lost the tie: ${JSON.stringify(words)}`);
  await said.locator(CHAT_RETIE).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

When("I press tie it again", async function (this: OlaiWorld) {
  const button = page(this).locator(CHAT_RETIE);
  await button.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.press(button);
});

/** THE PERSON'S OWN CLOSE, pressed where the conversation is drawn whole.
 *  Scoped to the page rather than to `world.chat(…)` so that it is this
 *  page's control and not a fold's somewhere behind it. */
When("I close the chat from the chat page", async function (this: OlaiWorld) {
  const close = page(this).locator(selector(TESTID.chatCloseAgent));
  if (!(await close.isVisible().catch(() => false))) {
    const controls = page(this).locator(CHAT_MODEL_CONTROLS);
    if (await controls.isVisible().catch(() => false)) {
      await this.press(controls);
    }
  }
  await close.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.press(close);
});

/** ...AND WHAT THE PAGE MUST NOT SAY AFTERWARDS. A close the person made is
 *  not a tie an outside writer took away: no untied face, no press offering
 *  the conversation back, and nothing saying the note stopped naming it. (The
 *  door it falls back to names the front matter itself, truthfully — that is
 *  where a chat about a note is kept — so the words held here are the untied
 *  face's own.) */
Then("the chat page never offers to tie it again", async function (this: OlaiWorld) {
  const here = page(this);
  await here.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => await here.locator(CHAT_RETIE).count() === 0,
    "the chat page to offer no way back", HYDRATION_TIMEOUT);
  assert.equal(await here.locator(CHAT_PAGE_UNTIED).count(), 0, "the chat page drew the untied face");
  const words = await here.innerText();
  assert.ok(!words.includes("no longer names this conversation") && !words.includes("the tie has gone"),
    `the chat page said an outside writer took the tie: ${JSON.stringify(words)}`);
});

When("I ask from the chat page {string}", async function (this: OlaiWorld, text: string) {
  const door = page(this).locator(`${CHAT_ABOUT}${attr("data-where", "page")}`);
  await door.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await door.locator(ASK_INPUT).fill(text);
  await door.locator(ASK_SEND).click();
});

/** WHICH NOTE THE AGENT WAS TOLD IT BELONGS TO, read where a person reads it:
 *  in the transcript, under their own words. The sentence is the server's
 *  (`../../src/teaching.ts`); what this holds is that the PATH is in it. */
Then("the chat page's first message names the note {string}", async function (this: OlaiWorld, note: string) {
  await this.waitUntil(async () => (await page(this).innerText()).includes(`\`${note}\``),
    `the first message to name the note ${note}`, HYDRATION_TIMEOUT);
});

/** WHEN THE AGENT IS TOLD TO READ THE NOTE, read where a person reads it: before
 *  it answers FROM the note or changes it, holding the note's `version` and
 *  asking for that alone after — and never "before every answer", which is the
 *  contract this replaced. The sentence is the server's
 *  (`../../src/teaching.ts`); what this holds is its promise. */
Then(
  "the chat page's first message says to check the note {string} before answering from it",
  async function (this: OlaiWorld, note: string) {
    await this.waitUntil(async () => (await page(this).innerText()).includes(`Before you answer from \`${note}\` or change it`),
      `the first message to say when to read ${note}`, HYDRATION_TIMEOUT);
    const words = await page(this).innerText();
    assert.ok(words.includes("`version`"), `the first message names no version: ${JSON.stringify(words)}`);
    assert.ok(words.includes("`fields: []`"), `the first message names no cheap check: ${JSON.stringify(words)}`);
    assert.ok(!words.includes("before every answer"), `the first message still says "before every answer"`);
  },
);

/** NOTHING HAS BEEN ANSWERED in the conversation on this page — the half of
 *  "the words waited" that says they were not sent on somebody's behalf. */
Then("the agent has said nothing yet", async function (this: OlaiWorld) {
  assert.equal(await page(this).locator(CHAT_SAID).count(), 0, "the agent answered something nobody sent");
});

// ── the item, beside its chat: the chat's name is the door ──────────────

When("I press the chat's name on its page", async function (this: OlaiWorld) {
  const door = page(this).locator(CHAT_SUBJECT_DOOR);
  await door.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.press(door);
});

When("I alt-click the chat's name on its page", async function (this: OlaiWorld) {
  const door = page(this).locator(CHAT_SUBJECT_DOOR);
  await door.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.press(door, "click", ["Alt"]);
});

/** What the name offers, read off the link's DESCRIPTION: the door is an
 *  anchor whose own accessible name is the chat's name (the heading keeps its
 *  title), and what a press does is said after it. The step also holds that
 *  the name is not renamed after the verb. */
const offers = async (world: OlaiWorld, said: string) => {
  const door = page(world).locator(CHAT_SUBJECT_DOOR);
  await door.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await world.waitUntil(async () => await door.getAttribute("aria-description") === said,
    `the chat's name to say "${said}"`, HYDRATION_TIMEOUT);
  assert.equal(await door.getAttribute("aria-label"), null, "the chat's name is renamed after an action");
  assert.equal((await door.innerText()).trim().length > 0, true, "the chat's name draws no words");
  return door;
};

Then("the chat's name offers to open {string} beside", async function (this: OlaiWorld, name: string) {
  await offers(this, `Open ${name} beside`);
});

/** ...AND ON A PHONE IT IS THE SAME VERB WITHOUT THE COLUMN: the panes are a
 *  strip of tabs there, so the press puts the item in the next tab. */
Then("the chat's name offers to open {string}", async function (this: OlaiWorld, name: string) {
  await offers(this, `Open ${name}`);
});

Then("the chat's name says {string} is shown beside", async function (this: OlaiWorld, name: string) {
  const door = await offers(this, `${name} is shown beside`);
  assert.equal(await door.getAttribute("data-beside"), "true");
});

/**
 * THE PHONE'S WHOLE SCREEN. One pane at a time there, so a chat opened on a
 * phone IS the screen: its head, the conversation and the composer are all
 * inside the viewport, with the composer in its bottom quarter where a thumb
 * is.
 *
 * EVERYTHING IS READ AT THE TOP OF THE SCROLL, in the same frame as the
 * scroll: the head is pinned under the app's chrome, so what it covers while
 * a reader is half-way down a long conversation is a different question
 * (`the chat page's head stays in view` below), and the transcript's own
 * stick-to-the-bottom would otherwise land between the scroll and the
 * reading. What is asserted here is the screen a person ARRIVES at.
 */
Then("the chat page fills the phone screen", async function (this: OlaiWorld) {
  const here = page(this);
  await here.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await here.locator(CHAT_SEND).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await here.locator(CHAT_TRANSCRIPT).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const { width, height } = this.viewport();
  const seen = await here.evaluate((root, ids) => {
    let host: HTMLElement | null = root as HTMLElement;
    while (host !== null && !/auto|scroll/.test(getComputedStyle(host).overflowY)) host = host.parentElement;
    if (host !== null) host.scrollTop = 0;
    window.scrollTo(0, 0);
    const box = (id: string) => {
      const rect = root.querySelector(id)?.getBoundingClientRect();
      return rect === undefined ? null : { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    };
    return { head: box(ids.head), body: box(ids.body), composer: box(ids.composer) };
  }, { head: CHAT_PAGE_TITLE, body: CHAT_TRANSCRIPT, composer: CHAT_SEND });
  const said = JSON.stringify({ ...seen, screen: [width, height] });
  const inside = (box: { x: number; y: number; width: number; height: number } | null): boolean => box !== null
    && box.x >= -1 && box.y >= -1 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1;
  assert.ok(inside(seen.head), `the chat page's head is not on the phone's screen: ${said}`);
  assert.ok(inside(seen.body), `the conversation is not on the phone's screen: ${said}`);
  assert.ok(inside(seen.composer), `the composer is not on the phone's screen: ${said}`);
  // AT THE BOTTOM, under the conversation: a phone's chat with its composer
  // anywhere else is a page somebody has to scroll to type into.
  assert.ok(seen.composer !== null && seen.body !== null
    && seen.composer.y >= seen.body.y && seen.composer.y > height * 0.75,
    `the composer is not at the bottom of the phone's screen: ${said}`);
});

/**
 * THE PAGE IS NO WIDER THAN THE SCREEN. A phone that is handed a page wider
 * than itself zooms out to fit it: the window then reports a wider and taller
 * viewport than the handset has, and everything measured against the window
 * (where the scroll's floor is, what a follower calls the bottom) moves under
 * the reader. Read as the browser sees it, and against the handset's own
 * width, so a zoom that already happened is caught as well as an overflow.
 */
Then("the page is no wider than the screen", async function (this: OlaiWorld) {
  await this.waitForFrame();
  const screen = this.viewport().width;
  const seen = await this.page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    window: window.innerWidth,
    widest: (() => {
      let right = 0;
      let what = "nothing";
      for (const el of Array.from(document.body.querySelectorAll("*"))) {
        const box = el.getBoundingClientRect();
        if (box.right > right) {
          right = box.right;
          what = (el as HTMLElement).dataset?.testid ?? el.tagName.toLowerCase();
        }
      }
      return { right: Math.round(right), what };
    })(),
  }));
  assert.ok(
    seen.content <= screen && seen.window <= screen,
    `the page is wider than the ${screen}px screen: ${JSON.stringify(seen)}`,
  );
});

/**
 * THE WAY BACK, AFTER A SCROLL — the chat page's head, still pinned under
 * whatever the app has above it.
 *
 * WITH THE CHAT ALONE on a phone there is no tab strip, so this head IS the
 * way back to the note: the button on it reads *Open plan ›*. A reader
 * half-way down a long conversation who has to scroll to the top to find it
 * is the complaint this step exists for, so the scroll is asserted here too —
 * a head at the top of an unscrolled page says nothing.
 *
 * UNDER THE STRIP WHERE THERE IS ONE (the same page as a tab of two), and
 * under the bar where there is not: both are what `--height-chrome` is.
 */
Then("the chat page's head stays in view", async function (this: OlaiWorld) {
  const head = page(this).locator(CHAT_PAGE_HEAD);
  await head.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const scrolled = await this.page.evaluate(() => window.scrollY);
  assert.ok(scrolled > 0, "the page is not scrolled, so nothing here is about staying in view");
  const tabs = this.frontLane().locator(PANE_TABS);
  const above = (await tabs.count()) > 0
    ? await tabs.boundingBox()
    : await this.wholeWindow().locator(APP_HEADER).boundingBox();
  const box = await head.boundingBox();
  assert.ok(above && box && Math.abs(box.y - above.y - above.height) <= 1,
    `the chat page's head scrolled away: ${JSON.stringify({ above, box, scrolled })}`);
});

/**
 * ...AND ON A PHONE NOTHING ELSE OF THE HEAD IS PINNED WITH IT: the agent
 * line — and the tool row and sleep line under it — has gone up past the
 * item's line with the conversation, so it ends at or above that line's
 * bottom edge rather than holding a band of the screen below it.
 */
Then("the rest of the chat page's head has scrolled away under it", async function (this: OlaiWorld) {
  const here = page(this);
  const line = await here.locator(CHAT_PAGE_HEAD).boundingBox();
  const agent = await here.locator(selector(TESTID.agentPageHead)).boundingBox();
  assert.ok(line && agent && agent.y + agent.height <= line.y + line.height + 1,
    `the agent line is still pinned under the item's line: ${JSON.stringify({ line, agent })}`);
});

/**
 * AFTER A SCROLL, A DESKTOP CHAT PAGE PINS TWO THINGS: the item's line at the
 * top of whatever scrolls the page, and the folded agent line as a status bar
 * on the box somebody types in — the agent and its one **Model & controls**
 * button — with the conversation scrolling between them, and nothing else of
 * the head over it.
 *
 * WHATEVER SCROLLS: the document on a lone desktop page, the column in a
 * desktop split. Where the item's line belongs is read off its own `top`
 * against that scroller rather than off the chrome above it, so one step says
 * the same thing about both. A phone pins the item's line alone, which the
 * step after `the chat page's head stays in view` holds.
 *
 * ON TOP, NOT ONLY IN PLACE: the middle of every control on the bar is
 * hit-tested, so one the conversation paints over fails here. OPAQUE: the
 * ground is read off the foot the bar is pinned in, because the bar's own is
 * a tint and a hit test cannot see through paint.
 */
Then("the chat page keeps only its name line at the top and its status bar on the box", async function (this: OlaiWorld) {
  const head = page(this).locator(CHAT_PAGE_HEAD);
  await head.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await page(this).locator(CHAT_STATUS_BAR).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const controls = {
    "the agent": CHAT_AGENT,
    "Model & controls": CHAT_MODEL_CONTROLS,
  };
  const seen = await head.evaluate((line, ids) => {
    // THE DOCUMENT IS THE WINDOW, whatever its own `overflow` says: its box
    // moves with the scroll, so it cannot be what a pinned line is held to.
    let host: HTMLElement | null = line.parentElement;
    while (host !== null && host !== document.body
      && !(/auto|scroll/.test(getComputedStyle(host).overflowY) && host.scrollHeight > host.clientHeight + 1)) {
      host = host.parentElement;
    }
    if (host === document.body) host = null;
    const frame = host === null ? { top: 0, bottom: window.innerHeight } : host.getBoundingClientRect();
    const main = line.parentElement!;
    const bar = main.querySelector(ids.bar)!;
    const missing: string[] = [];
    const covered: string[] = [];
    for (const [name, id] of Object.entries(ids.controls)) {
      const control = bar.querySelector(id);
      if (control === null) {
        missing.push(name);
        continue;
      }
      const at = control.getBoundingClientRect();
      const hit = document.elementFromPoint(at.x + at.width / 2, at.y + at.height / 2);
      if (hit === null || !bar.contains(hit)) {
        covered.push(`${name} under ${hit?.closest("[data-testid]")?.getAttribute("data-testid") ?? hit?.tagName ?? "nothing"}`);
      }
    }
    const box = (element: Element | null) => {
      const rect = element?.getBoundingClientRect();
      return rect === undefined ? null : { top: rect.top, bottom: rect.bottom };
    };
    return {
      scrolled: host === null ? window.scrollY : host.scrollTop,
      belongs: frame.top + parseFloat(getComputedStyle(line).top),
      line: box(line)!,
      frame: { top: frame.top, bottom: frame.bottom },
      bar: box(bar)!,
      ground: getComputedStyle(bar.parentElement!).backgroundColor,
      transcript: box(main.querySelector(ids.transcript))?.top ?? null,
      typed: box(main.querySelector(ids.typed)),
      missing,
      covered,
    };
  }, { controls, bar: CHAT_STATUS_BAR, transcript: CHAT_TRANSCRIPT, typed: selector(TESTID.chatInput) });
  const said = JSON.stringify(seen);
  assert.ok(seen.scrolled > 0, `nothing is scrolled, so nothing here is about staying in view: ${said}`);
  assert.ok(Math.abs(seen.line.top - seen.belongs) <= 1, `the chat page's name line scrolled away: ${said}`);
  assert.deepEqual(seen.missing, [], `the status bar is missing a control: ${said}`);
  assert.deepEqual(seen.covered, [], `a control on the status bar is painted over: ${said}`);
  assert.ok(opaque(seen.ground), `the conversation shows through the status bar's ground: ${said}`);
  assert.ok(seen.transcript !== null && seen.transcript < seen.line.bottom,
    `the conversation has not scrolled under the name line: ${said}`);
  assert.ok(seen.bar.top >= seen.line.bottom,
    `the agent line is still pinned at the top: ${said}`);
  assert.ok(seen.typed !== null && seen.bar.bottom <= seen.typed.top + 1 && seen.typed.bottom <= seen.frame.bottom + 1,
    `the status bar is not on the box somebody types in: ${said}`);
});

/** THE MODEL & CONTROLS BUTTON on the status bar, and the panel it opens. */
const controlsButton = (world: OlaiWorld): Locator =>
  page(world).locator(`${CHAT_STATUS_BAR} ${CHAT_MODEL_CONTROLS}`);
const controlsPanel = (world: OlaiWorld): Locator => page(world).locator(CHAT_CONTROLS_PANEL);

When("I press Model & controls on the chat page", async function (this: OlaiWorld) {
  const button = controlsButton(this);
  await button.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.press(button);
});

/** THE PANEL HANGS ABOVE THE BOX: over the conversation, clear of the screen's
 *  edges, its bottom at or above the status bar's and the box's top. */
Then("the model and controls panel opens above the box", async function (this: OlaiWorld) {
  const panel = controlsPanel(this);
  await panel.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const at = await panel.boundingBox();
  const bar = await page(this).locator(CHAT_STATUS_BAR).boundingBox();
  const box = await page(this).locator(selector(TESTID.chatInput)).boundingBox();
  const { height } = this.viewport();
  const said = JSON.stringify({ panel: at, bar, box, height });
  assert.ok(at && bar && box !== null, `the panel, status bar or box is not drawn: ${said}`);
  assert.ok(at.y + at.height <= bar.y + 1, `the panel is not above the status bar: ${said}`);
  assert.ok(at.y + at.height <= box.y + 1, `the panel is not above the box: ${said}`);
  assert.ok(at.y >= 0 && at.y + at.height <= height, `the panel runs off the window: ${said}`);
});

Then("the model and controls panel is shut", async function (this: OlaiWorld) {
  await controlsPanel(this).waitFor({ state: "hidden", timeout: HYDRATION_TIMEOUT });
});

Then("the caret is back on Model & controls", async function (this: OlaiWorld) {
  await this.waitUntil(async () =>
    await this.page.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? null) === TESTID.chatModelControls,
    "the caret to be back on Model & controls", HYDRATION_TIMEOUT);
});

/** THE FOLDED LINE: the engine mark and name, the context usage, and exactly
 *  one button — the one that opens everything else. */
Then("the chat page's status bar shows the agent, what it is doing, its context usage and one button {string}", async function (this: OlaiWorld, label: string) {
  const bar = page(this).locator(CHAT_STATUS_BAR);
  await bar.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const agent = bar.locator(CHAT_AGENT).first();
  await agent.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.ok(await agent.locator("svg").count() >= 1, "the status bar shows no engine mark");
  await bar.locator(selector(TESTID.chatUsage)).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const buttons = bar.getByRole("button");
  await this.waitUntil(async () => await buttons.count() === 1, "the status bar to offer one button");
  assert.strictEqual(oneLine(await buttons.first().innerText()), label, `the status bar's one button is not ${JSON.stringify(label)}`);
});

Then("the chat page's status bar says {string}", async function (this: OlaiWorld, words: string) {
  const said = page(this).locator(`${CHAT_STATUS_BAR} ${selector(TESTID.chatWorking)}`);
  await said.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => oneLine(await said.innerText()).includes(words),
    `the status bar to say ${JSON.stringify(words)}`, HYDRATION_TIMEOUT);
});

Then("the chat page's status bar shows no Fresh start, Close, model, sign-in or plan", async function (this: OlaiWorld) {
  const bar = page(this).locator(CHAT_STATUS_BAR);
  await bar.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  for (const [name, one] of [
    ["Fresh start", selector(TESTID.chatFreshSession)],
    ["Close", selector(TESTID.chatCloseAgent)],
    ["model", selector(TESTID.chatModel)],
    ["sign-in", selector(TESTID.chatIdentity)],
    ["plan", '[aria-label="Execution plan"]'],
  ] as const) assert.strictEqual(await bar.locator(one).count(), 0, `the status bar draws ${name}`);
});

Then("the model and controls panel shows what is running", async function (this: OlaiWorld) {
  const panel = controlsPanel(this);
  await panel.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await panel.locator(selector(TESTID.chatWatching)).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

Then("the model and controls panel shows the model, the sign-in, the plan, the tools, sleep, Fresh start and Close", async function (this: OlaiWorld) {
  const panel = controlsPanel(this);
  await panel.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  for (const [name, one] of [
    ["the model", selector(TESTID.chatModel)],
    ["the sign-in", selector(TESTID.chatIdentity)],
    ["the plan", '[aria-label="Execution plan"]'],
    ["the tools", selector(TESTID.chatRoster)],
    ["sleep", selector(TESTID.chatSleeping)],
    ["Fresh start", selector(TESTID.chatFreshSession)],
    ["Close", selector(TESTID.chatCloseAgent)],
  ] as const) {
    await panel.locator(one).first().waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
      .catch(() => { throw new Error(`the model and controls panel does not show ${name}`); });
  }
});

/** ...AND A PHONE DRAWS NO BAR AT ALL: its foot is the box and its keyboard.
 *  Read once the agent line has been drawn in the head, so the absence is an
 *  answer rather than a page that has not drawn yet. */
Then("the chat page draws no status bar", async function (this: OlaiWorld) {
  const here = page(this);
  await here.locator(selector(TESTID.agentPageHead)).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
  assert.equal(await here.locator(CHAT_STATUS_BAR).count(), 0, "a phone's chat page pinned a status bar on its box");
});

// ── how much of the screen the conversation gets ───────────────────────

/**
 * THE SHARE OF THE SCREEN LEFT FOR THE CONVERSATION, measured between the
 * chrome pinned over the page and the box somebody types in, pinned under it.
 *
 * This is the complaint, as a number. With the whole head pinned, a portrait
 * handset spent 450 of its 844 pixels on chrome and a landscape one 310 of
 * 390 — the conversation was a slot, and on its side there was none at all.
 * What a scenario asserts is therefore not "the head is small" but what is
 * LEFT: the band from the lowest thing pinned at the top (the bar, the strip
 * of tabs where there is one, and the page's own pinned line) down to the TOP
 * OF THE TEXT BOX.
 *
 * THE TOP OF THE BOX, and not the *Send* button on the row under it: what a
 * person READS is the conversation, and a measure that stopped at the send
 * counted the box being typed into — two lines of transcript and a composer
 * reported as a third of the screen. Everything from the box down is the
 * writing half of the page.
 *
 * READ AFTER A SCROLL, by the scenario's own doing: a pinned band is only
 * pinned once the page has moved under it, and these numbers at the top of an
 * unscrolled page would be about nothing.
 */
Then("the conversation gets at least {int}% of the screen", async function (this: OlaiWorld, share: number) {
  const here = page(this);
  await here.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const box = here.locator(selector(TESTID.chatInput)).first();
  await box.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const { width, height } = this.viewport();
  const bottomOf = async (locator: Locator): Promise<number | null> => {
    if (await locator.count() === 0) return null;
    const box = await locator.first().boundingBox();
    return box === null ? null : box.y + box.height;
  };
  const chrome = Math.max(...[
    await bottomOf(this.wholeWindow().locator(APP_HEADER)),
    await bottomOf(this.frontLane().locator(PANE_TABS)),
    await bottomOf(here.locator(CHAT_PAGE_HEAD)),
  ].filter((edge): edge is number => edge !== null));
  const typed = await box.boundingBox();
  assert.ok(typed !== null, "the chat page draws no box to measure against");
  const room = Math.min(typed.y, height) - Math.max(chrome, 0);
  const got = Math.round((room / height) * 100);
  const said = JSON.stringify({ chrome: Math.round(chrome), box: Math.round(typed.y), room: Math.round(room), screen: [width, height] });
  assert.ok(got >= share,
    `the conversation gets ${got}% of a ${width}×${height} screen (${Math.round(room)}px), under the ${share}% this asks for: ${said}`);
});

/** How tall the phone's home indicator is, as the page reads it: what every
 *  pinned foot clears under itself whatever else is there. Nought on a screen
 *  with none, which is every browser this suite drives. */
const insetOf = (world: OlaiWorld): Promise<number> => world.lengthOf("env(safe-area-inset-bottom,0px)");

/** One `rem` of this page, in pixels: the root's own size, which the reader's
 *  Size preference moves. */
const remOf = (world: OlaiWorld): Promise<number> =>
  world.page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));

/** The bottom of the conversation's **Send** in front, measured. */
const sendBottom = async (world: OlaiWorld): Promise<number> => {
  const send = world.frontLane().locator(CHAT_SEND).first();
  await send.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const box = await send.boundingBox();
  assert.ok(box !== null, "Send is not drawn");
  return box.y + box.height;
};

/**
 * NOTHING UNDER THE BOX BUT ITS OWN EDGE — at most a line of room (`1rem`)
 * and the home indicator between the bottom of **Send** and the bottom of the
 * screen. The room the page keeps at its foot is the PAGE's: a foot pinned to
 * it reaches through it (`olai-plugin-layout`'s `FOOT_CLEARANCE`), and the
 * thumb bar is not drawn on a chat's own page.
 */
Then("Send is at most a line above the foot of the screen", async function (this: OlaiWorld) {
  const bottom = await sendBottom(this);
  const { height } = this.viewport();
  const allowed = (await remOf(this)) + (await insetOf(this));
  const under = height - bottom;
  assert.ok(under >= -1 && under <= allowed + 1,
    `${Math.round(under)}px lie under Send on a ${height}px screen, where ${Math.round(allowed)}px is the most there may be`);
});

/** ...AND ON A NODE'S PAGE, WHERE THE THUMB BAR IS DRAWN, the same box stands
 *  on the bar: at most `1.5rem` between the bottom of **Send** and its top. */
Then("Send is at most a line and a half above the thumb bar", async function (this: OlaiWorld) {
  const bar = this.wholeWindow().locator(selector(PLUGIN_TESTID.thumbs));
  await bar.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const top = (await bar.boundingBox())?.y;
  assert.ok(top !== undefined, "the thumb bar is not drawn");
  const bottom = await sendBottom(this);
  const allowed = 1.5 * (await remOf(this));
  const between = top - bottom;
  assert.ok(between >= -1 && between <= allowed + 1,
    `${Math.round(between)}px lie between Send and the thumb bar, where ${Math.round(allowed)}px is the most there may be`);
});

/**
 * THE BOX DOES NOT SLIDE. Where the foot sits at the end of the page and
 * where it is pinned while the page scrolls are one place, so the top of the
 * box somebody types in is the same at the end and two hundred pixels above
 * it — read on the document, which is what a phone scrolls.
 */
Then("the typing box stays where it is while the page scrolls 200 pixels up from its end", async function (this: OlaiWorld) {
  const box = this.frontLane().locator(selector(TESTID.chatInput)).first();
  await box.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const before = await box.boundingBox();
  const at = await this.page.evaluate(() => window.scrollY);
  await this.page.evaluate(() => window.scrollBy(0, -200));
  await this.waitUntil(async () => await this.page.evaluate(() => window.scrollY) <= at - 199,
    "the page to have scrolled 200 pixels up");
  await this.waitForFrame();
  const after = await box.boundingBox();
  assert.ok(before !== null && after !== null, "the typing box is not drawn");
  assert.ok(Math.abs(after.y - before.y) <= 1,
    `the typing box moved from ${Math.round(before.y)} to ${Math.round(after.y)} while the page scrolled up from its end`);
});

// ── a keyboard over the page ─────────────────────────────────────────────

/** The six fields a thumb types in on a chat, by what a person calls them. */
const FIELDS: Readonly<Record<string, string>> = {
  "chat box": selector(TESTID.chatInput),
  "plain composer": selector(TESTID.agentPlainInput),
  "question's other box": `${selector(TESTID.chatAskText)}[data-field$="_custom"]`,
  "model filter": selector(TESTID.chatModelFilter),
  "document line's box": `${selector(TESTID.chatAbout)}[data-where="line"] ${selector(TESTID.agentPlainInput)}`,
  "sign-in code box": selector(TESTID.chatSignInInput),
};

/** SET AT 16 PIXELS OR MORE, read as the browser computes it: under that,
 *  Safari zooms the page into the field when a thumb puts the caret in it. */
Then("the {string} is set at 16 pixels or more", async function (this: OlaiWorld, name: string) {
  const field = this.frontLane().locator(FIELDS[name] ?? assert.fail(`no field is called ${name}`)).first();
  await field.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const size = await field.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  assert.ok(size >= 16, `the ${name} is set at ${size}px`);
});

/** A thumb on the box: the caret goes in, and on a phone the keyboard comes up. */
When("I tap the typing box", async function (this: OlaiWorld) {
  const box = this.frontLane().locator(selector(TESTID.chatInput)).first();
  await this.press(box, "tap");
  await this.waitUntil(async () => await box.evaluate((element) => element === document.activeElement),
    "the caret to be in the typing box");
});

When("I type a draft of {int} lines into the chat", async function (this: OlaiWorld, lines: number) {
  const box = this.frontLane().locator(selector(TESTID.chatInput)).first();
  await box.fill(Array.from({ length: lines }, (_, at) => `line ${at + 1} of the draft`).join("\n"));
  await this.waitForFrame();
});

/** The box grows with its draft and stops at a share of the page, so the
 *  conversation above it is still there. */
Then("the typing box is no taller than {int}% of the page", async function (this: OlaiWorld, share: number) {
  const box = await this.frontLane().locator(selector(TESTID.chatInput)).first().boundingBox();
  const { height } = this.viewport();
  assert.ok(box !== null, "the typing box is not drawn");
  assert.ok(box.height <= (height * share) / 100 + 1,
    `the typing box is ${Math.round(box.height)}px tall on a ${height}px page, over ${share}%`);
  assert.ok(box.height > 40, `the typing box did not grow with its draft: ${Math.round(box.height)}px`);
});

// ── the row under the box, and the line above it ─────────────────────────

/** The row of controls under the box in front: Send's own row. */
const controlRow = (world: OlaiWorld): Locator =>
  world.frontLane().locator(selector(TESTID.chatSend)).first().locator("xpath=..");

/**
 * ONE ROW: every control under the box stands at the same top. A row that
 * wrapped put Send, or Cancel, on a line of its own, and the foot of the
 * page grew by that line for the length of every turn.
 */
Then("the controls under the box stand on one row", async function (this: OlaiWorld) {
  const row = controlRow(this);
  await row.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const tops = await row.evaluate((element) => [...element.querySelectorAll<HTMLElement>("button")]
    .filter((button) => button.offsetParent !== null && button.closest("[role=menu]") === null)
    .map((button) => ({ name: button.getAttribute("aria-label") ?? button.innerText.trim(), top: Math.round(button.getBoundingClientRect().top) })));
  const { width } = this.viewport();
  assert.ok(tops.length > 1, `the row under the box has ${tops.length} controls`);
  assert.ok(tops.every((one) => Math.abs(one.top - tops[0]!.top) <= 1),
    `the controls under the box wrap at ${width} wide: ${JSON.stringify(tops)}`);
});

Then("Send says {string}", async function (this: OlaiWorld, words: string) {
  const send = this.frontLane().locator(selector(TESTID.chatSend)).first();
  await this.waitUntil(async () => oneLine(await send.innerText()) === words, `Send to say ${words}`);
});

/** Where the box's top stood, for the next step to compare with. One per
 *  world, and a world is one scenario. */
const boxStood = new WeakMap<OlaiWorld, number>();
const boxTop = async (world: OlaiWorld): Promise<number> => {
  const box = await world.frontLane().locator(selector(TESTID.chatInput)).first().boundingBox();
  assert.ok(box !== null, "the typing box is not drawn");
  return box.y;
};

When("I remember where the typing box stands", async function (this: OlaiWorld) {
  boxStood.set(this, await boxTop(this));
});

/**
 * WHILE A TURN RUNS THE FOOT IS TALLER BY ONE LINE AND NOTHING ELSE: the box
 * stands higher than it did by no more than the height of the status line
 * above it, read once that line is on screen.
 */
Then("the typing box stands no more than the status line higher than it did", async function (this: OlaiWorld) {
  const was = boxStood.get(this);
  assert.ok(was !== undefined, "nothing remembered where the box stood");
  const line = this.frontLane().locator(selector(TESTID.chatFootLine)).first();
  await line.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitForFrame();
  const tall = (await line.boundingBox())?.height ?? 0;
  const now = await boxTop(this);
  assert.ok(was - now <= tall + 1 && was - now >= 0,
    `the box rose ${Math.round(was - now)}px for a status line ${Math.round(tall)}px tall`);
});

Then("the typing box stands where it did", async function (this: OlaiWorld) {
  const was = boxStood.get(this);
  assert.ok(was !== undefined, "nothing remembered where the box stood");
  await this.waitForFrame();
  const now = await boxTop(this);
  assert.ok(Math.abs(now - was) <= 1, `the box stands at ${Math.round(now)}, not at ${Math.round(was)}`);
});

/** SAID ONCE in the foot of the page: the status line carries it, and the
 *  note row under the box does not say it again. */
Then("the foot says {string} once", async function (this: OlaiWorld, words: string) {
  const foot = this.frontLane().locator(selector(TESTID.agentPageFoot)).first();
  await foot.getByText(words, { exact: true }).first().waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.strictEqual(await foot.getByText(words, { exact: true }).count(), 1, `the foot says "${words}" more than once`);
});

// ── the mark beside the name, and the agent line it hangs ────────────────

const mark = (world: OlaiWorld): Locator => page(world).locator(CHAT_PAGE_STANDING).first();
const linePanel = (world: OlaiWorld): Locator => page(world).locator(selector(TESTID.chatPageLinePanel));

When("I tap the mark beside the chat's name", async function (this: OlaiWorld) {
  await this.press(mark(this), "tap");
});

/**
 * THE AGENT LINE, HUNG UNDER THE PINNED NAME — its model, **Fresh start** and
 * **Close** on the screen and on top (hit-tested at their middles), and the
 * mark saying it is open.
 */
Then("the agent line hangs under the chat's name, with its model, Fresh start and Close on screen", async function (this: OlaiWorld) {
  const panel = linePanel(this);
  await panel.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.strictEqual(await mark(this).getAttribute("aria-expanded"), "true", "the mark does not say the line is open");
  const head = await page(this).locator(CHAT_PAGE_HEAD).boundingBox();
  const hung = await panel.boundingBox();
  assert.ok(head !== null && hung !== null && Math.abs(hung.y - (head.y + head.height)) <= 2,
    `the line does not hang under the name: ${JSON.stringify({ head, hung })}`);
  const { height } = this.viewport();
  for (const [name, control] of [
    ["the model", panel.getByRole("button", { name: "Change model", exact: true })],
    ["Fresh start", panel.locator(selector(TESTID.chatFreshSession))],
    ["Close", panel.locator(selector(TESTID.chatCloseAgent))],
  ] as const) {
    await control.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    const box = await control.boundingBox();
    assert.ok(box !== null && box.y >= 0 && box.y + box.height <= height, `${name} is not on the screen: ${JSON.stringify(box)}`);
    const onTop = await control.evaluate((element) => {
      const at = element.getBoundingClientRect();
      const hit = document.elementFromPoint(at.x + at.width / 2, at.y + at.height / 2);
      return hit !== null && element.contains(hit);
    });
    assert.ok(onTop, `${name} is painted over`);
  }
});

Then("the agent line under the chat's name is shut", async function (this: OlaiWorld) {
  await linePanel(this).waitFor({ state: "detached", timeout: HYDRATION_TIMEOUT });
  assert.strictEqual(await mark(this).getAttribute("aria-expanded"), "false", "the mark says the line is open");
});

When("I choose the model {string} from the line under the chat's name", async function (this: OlaiWorld, name: string) {
  const panel = linePanel(this);
  await this.press(panel.getByRole("button", { name: "Change model", exact: true }), "tap");
  await this.press(panel.getByRole("list", { name: "Models", exact: true }).getByRole("button", { name, exact: true }), "tap");
});

When("I start fresh from the line under the chat's name", async function (this: OlaiWorld) {
  const panel = linePanel(this);
  await this.press(panel.locator(selector(TESTID.chatFreshSession)), "tap");
  await this.press(panel.getByRole("group", { name: "Confirm fresh start", exact: true })
    .getByRole("button", { name: "Start fresh chat", exact: true }), "tap");
});

/** The two halves of that: Fresh start pressed, and its question asked... */
When("I press Fresh start on the line under the chat's name", async function (this: OlaiWorld) {
  const panel = linePanel(this);
  await this.press(panel.locator(selector(TESTID.chatFreshSession)), "tap");
  await panel.getByRole("group", { name: "Confirm fresh start", exact: true }).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

/** ...and answered with the one that starts over. */
When("I confirm the fresh start", async function (this: OlaiWorld) {
  await this.press(linePanel(this).getByRole("group", { name: "Confirm fresh start", exact: true })
    .getByRole("button", { name: "Start fresh chat", exact: true }), "tap");
});

When("I close the chat from the line under the chat's name", async function (this: OlaiWorld) {
  await this.press(linePanel(this).locator(selector(TESTID.chatCloseAgent)), "tap");
});

/** A tap on the words of the conversation, in the middle of the screen —
 *  outside the line hung over it. */
When("I tap the conversation", async function (this: OlaiWorld) {
  const { width, height } = this.viewport();
  const at = { x: width / 2, y: height * 0.6 };
  const outside = await linePanel(this).evaluate((panel, point) => {
    const box = panel.getBoundingClientRect();
    return point.y > box.bottom || point.y < box.top;
  }, at);
  assert.ok(outside, "the tap would land on the line it is meant to shut");
  await this.page.touchscreen.tap(at.x, at.y);
  await this.waitForFrame();
});

/** WHERE THE AGENT LINE IS THE PAGE'S STATUS BAR, the mark beside the name
 *  says how the chat stands and does nothing more. */
Then("the mark beside the chat's name is not a button", async function (this: OlaiWorld) {
  await mark(this).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.notStrictEqual(await mark(this).evaluate((element) => element.tagName), "BUTTON", "the mark is a button");
  assert.strictEqual(await mark(this).getAttribute("aria-expanded"), null, "the mark opens something");
});

/**
 * THE FOOT LINE SAYS WHAT THE AGENT IS DOING WHOLE, with the promise that a
 * message waits its turn beside it and giving way to it: the busy words are
 * not cut short and stand inside the line, and the promise is there, in what
 * room is left.
 */
Then("the foot line says what the agent is doing whole, and the promise gives way", async function (this: OlaiWorld) {
  const line = this.frontLane().locator(selector(TESTID.chatFootLine));
  await line.locator(selector(TESTID.chatQueues)).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const busy = line.locator(selector(TESTID.chatBusy));
  await busy.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const said = await busy.evaluate((element) => {
    const words = element.lastElementChild ?? element;
    const own = element.getBoundingClientRect();
    const around = element.parentElement?.getBoundingClientRect();
    return { text: words.textContent, scroll: words.scrollWidth, client: words.clientWidth, right: own.right, lineRight: around?.right ?? Number.NaN };
  });
  assert.ok(said.scroll <= said.client, `the busy words are cut short: ${JSON.stringify(said)}`);
  assert.ok(said.right <= said.lineRight + 0.5, `the busy words run past the line: ${JSON.stringify(said)}`);
});

// ── a finger's size ─────────────────────────────────────────────────────

/**
 * EVERY CONTROL ON THE CHAT PAGE THAT IS ON SCREEN IS A FINGER'S SIZE — 44 by
 * 44 CSS pixels, the number both mobile platforms print: every button, link,
 * select and field inside the page whose box is on the screen. THE PINNED
 * NAME'S LINK is held to the width alone when it spans its whole line: a link
 * the line's width wide is a target a thumb cannot miss sideways, and its
 * height is the name's own type. A FIELD INSIDE A LABEL is measured by its
 * label, which is what a tap lands on to reach it. A LINK INSIDE A SENTENCE —
 * an inline link with words of its own around it — is exempt, as it is by
 * every guideline that sets this size: it is the sentence's type, and growing
 * it would pull the lines of the sentence apart.
 */
Then("every control on the chat page that is on screen is a finger's size", async function (this: OlaiWorld) {
  const here = page(this);
  await here.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitForFrame();
  const small = await here.evaluate((root, ids) => {
    const found: string[] = [];
    const door = root.querySelector(ids.door);
    for (const one of root.querySelectorAll<HTMLElement>("button, a[href], select, textarea, input:not([type=hidden]):not([type=file]), [role=button]")) {
      const inSentence = one.tagName === "A" && getComputedStyle(one).display === "inline"
        && [...(one.parentElement?.childNodes ?? [])].some((node) => node !== one && node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "");
      if (inSentence) continue;
      const label = one.tagName === "INPUT" ? one.closest("label") : null;
      const box = (label ?? one).getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      if (box.bottom <= 0 || box.top >= window.innerHeight) continue;
      const spans = one === door && box.width >= (one.closest("h1")?.getBoundingClientRect().width ?? Infinity) - 1;
      if (box.width >= 44 - 0.5 && (spans || box.height >= 44 - 0.5)) continue;
      const name = one.getAttribute("data-testid") ?? one.getAttribute("aria-label") ?? one.textContent?.trim().slice(0, 24) ?? one.tagName;
      found.push(`${name} ${Math.round(box.width)}×${Math.round(box.height)}`);
    }
    return found;
  }, { door: CHAT_SUBJECT_DOOR });
  assert.deepStrictEqual(small, [], `controls under a finger's 44px: ${JSON.stringify(small)}`);
});

When("I open the model list on the line under the chat's name", async function (this: OlaiWorld) {
  const panel = linePanel(this);
  await this.press(panel.getByRole("button", { name: "Change model", exact: true }), "tap");
  await panel.getByRole("list", { name: "Models", exact: true }).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

When("I open + with a finger", async function (this: OlaiWorld) {
  await this.press(plus(this), "tap");
  await this.frontLane().locator(selector(TESTID.chatPlusMenu)).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

/** The model's button on the page's own agent line (its head's). */
const headModel = (world: OlaiWorld): Locator =>
  world.frontLane().locator(selector(TESTID.agentPageHead)).first().getByRole("button", { name: "Change model", exact: true });

/** THE PAGE'S AGENT LINE, brought to the middle of the screen the way a hand
 *  scrolls to a control. */
When("I bring the page's agent line to the middle of the screen", async function (this: OlaiWorld) {
  const model = headModel(this);
  await model.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await model.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
  await this.waitForFrame();
});

/** ...WHERE IT STANDS TOO LOW for a whole model list — up to `20rem` — to hang
 *  under it above the bar of buttons: the case a list cut to its room is
 *  about, asserted so the next step is not about nothing. */
Then("the page's agent line stands too low for a whole model list above the thumb bar", async function (this: OlaiWorld) {
  const line = await headModel(this).boundingBox();
  const bar = await this.wholeWindow().locator(selector(PLUGIN_TESTID.thumbs)).boundingBox();
  const rem = await remOf(this);
  assert.ok(line !== null && bar !== null && line.y + line.height + 20 * rem > bar.y,
    `a whole list fits under the line: ${JSON.stringify({ line, bar, rem })}`);
});

/** THE OPEN MODEL LIST ENDS ABOVE THE BAR OF BUTTONS: hung down from its line
 *  and cut to the room the bars at the foot of the page leave. */
Then("the open model list ends above the thumb bar", async function (this: OlaiWorld) {
  const list = this.frontLane().getByRole("list", { name: "Models", exact: true }).first();
  await list.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const bar = this.wholeWindow().locator(selector(PLUGIN_TESTID.thumbs));
  await bar.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const hung = await list.boundingBox();
  const under = await bar.boundingBox();
  assert.ok(hung !== null && under !== null && hung.y + hung.height <= under.y + 1,
    `the model list runs under the thumb bar: ${JSON.stringify({ hung, under })}`);
});

/**
 * WHERE NOTHING HOVERS, A CHAT'S ROW KEEPS ROOM FOR SAY: its box and the time
 * beside it do not overlap, and Say is a finger's height.
 */
Then("the Chats row {string} keeps Say clear of its time", async function (this: OlaiWorld, name: string) {
  const row = (await revealChat(this, this.nodeId(name))).locator("xpath=ancestor::li[1]");
  const say = row.locator(selector(TESTID.chatSayButton));
  const time = row.locator(selector(TESTID.agentAgo));
  await say.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await time.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const a = await say.boundingBox();
  const b = await time.boundingBox();
  assert.ok(a !== null && b !== null, "Say or the time is not drawn");
  const apart = a.x >= b.x + b.width || b.x >= a.x + a.width || a.y >= b.y + b.height || b.y >= a.y + a.height;
  assert.ok(apart, `Say lies over the time: ${JSON.stringify({ say: a, time: b })}`);
  assert.ok(a.height >= 44, `Say is ${Math.round(a.height)}px tall`);
});

// ── "+" from the keyboard ────────────────────────────────────────────────

const plus = (world: OlaiWorld): Locator => world.frontLane().locator(selector(TESTID.chatAttachButton)).first();

When("I open + from the keyboard", async function (this: OlaiWorld) {
  await plus(this).focus();
  await this.page.keyboard.press("Enter");
  await this.frontLane().locator(selector(TESTID.chatPlusMenu)).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

Then("the caret is on the first row of +", async function (this: OlaiWorld) {
  const first = this.frontLane().locator(`${selector(TESTID.chatPlusMenu)} [role="menuitem"]`).first();
  await this.waitUntil(async () => await first.evaluate((row) => row === document.activeElement), "the caret to land on the first row of +");
});

Then("+ is shut with the caret on it", async function (this: OlaiWorld) {
  await this.frontLane().locator(selector(TESTID.chatPlusMenu)).waitFor({ state: "detached", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => await plus(this).evaluate((button) => button === document.activeElement), "the caret to go back to +");
});

// ── a hand on the page, and the way back to the newest words ────────────

/** Where the page stood when a finger left it: its top, and how far above its
 *  end that was. One per world, and a world is one scenario. */
const leftBy = new WeakMap<OlaiWorld, { readonly top: number; readonly short: number }>();

/** THE CONVERSATION IN FRONT, and what it scrolls in: the page itself on a
 *  chat's page (the document, at every width this suite drives), the
 *  conversation's own pane in a fold. */
const conversation = (world: OlaiWorld): Locator => world.frontLane().locator(selector(TESTID.chatTranscript)).first();

/** WHERE THE CONVERSATION IN FRONT STANDS in what it scrolls in — the
 *  nearest ancestor of its rows that scrolls and has somewhere to go, or the
 *  document — after scrolling it `by` that much (up is less), or to its top,
 *  when asked. */
const scrollerAt = (world: OlaiWorld, by?: number | "top") => conversation(world).evaluate((pane, by) => {
  let at: Element | null = pane;
  while (at !== null && !(/(auto|scroll)/.test(getComputedStyle(at).overflowY) && at.scrollHeight > at.clientHeight)) at = at.parentElement;
  const scroller = at ?? document.documentElement;
  if (by === "top") scroller.scrollTo({ top: 0, behavior: "instant" });
  else if (by !== undefined) scroller.scrollBy({ top: by, behavior: "instant" });
  return { top: scroller.scrollTop, short: scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight, height: scroller.scrollHeight };
}, by);
const pageAt = (world: OlaiWorld) => scrollerAt(world);
const scrollConversation = (world: OlaiWorld, by: number | "top") => scrollerAt(world, by);

/**
 * A SLOW FINGER, PULLING THE PAGE BACK FROM ITS END — a thumb moved down the
 * conversation a few pixels a frame (`world.drag`), started on the words in
 * the middle of the screen. It fails when the page did not move: a drag that
 * scrolled nothing says nothing about what the page does next.
 */
When("a slow finger pulls the page back {int} pixels", async function (this: OlaiWorld, by: number) {
  const { width, height } = this.viewport();
  const before = await pageAt(this);
  await this.drag({ x: width / 2, y: height * 0.4 }, by);
  const after = await pageAt(this);
  // AWAY FROM THE END, which is what the finger did: the top itself may still
  // have gone down with words that arrived before the hand took the page.
  assert.ok(after.short > 1 && after.short > before.short, `the finger moved the page nowhere: ${JSON.stringify({ before, after })}`);
  leftBy.set(this, { top: after.top, short: after.short });
});

/**
 * THE PAGE WAS NOT PULLED BACK TO ITS END by anything but a person. A taller
 * page (a browser bar sliding away) lowers the top to fit, which is the
 * browser's and may put the view at the end; what may not happen is the view
 * being written back to the end afterwards, so it stands no lower than the
 * finger left it and at least as far above the end.
 */
Then("the page has not been pulled back to its end", async function (this: OlaiWorld) {
  const left = leftBy.get(this);
  assert.ok(left !== undefined, "no finger has left the page anywhere");
  await this.waitForFrame();
  const now = await pageAt(this);
  const said = JSON.stringify({ left, now });
  assert.ok(now.top <= left.top + 1, `the page was moved down towards its end: ${said}`);
  assert.ok(now.short >= left.short - 1, `the page was pulled back towards its end: ${said}`);
});

/** WHILE THE REPLY GROWS UNDER IT, the page stands where the finger left it:
 *  waited on the page growing by a screen's worth, and read then. */
Then("the page stays where the finger left it while the reply grows", async function (this: OlaiWorld) {
  const left = leftBy.get(this);
  assert.ok(left !== undefined, "no finger has left the page anywhere");
  const from = (await pageAt(this)).height;
  await this.waitUntil(async () => (await pageAt(this)).height > from + 200, "the reply to grow the page", HYDRATION_TIMEOUT);
  const now = await pageAt(this);
  assert.ok(Math.abs(now.top - left.top) <= 1, `the page moved while the reply grew: ${JSON.stringify({ left, now })}`);
});

/** The way back to the newest words, on the foot of the conversation in front. */
const latest = (world: OlaiWorld): Locator => world.frontLane().locator(selector(TESTID.chatLatest));

Then("the way back to the newest words is offered", async function (this: OlaiWorld) {
  await latest(this).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.ok(/Latest/.test(await latest(this).innerText()), "the way back does not say Latest");
});

Then("the way back to the newest words is not offered", async function (this: OlaiWorld) {
  await latest(this).waitFor({ state: "detached", timeout: HYDRATION_TIMEOUT });
});

/** The live dot on it, which says words have arrived since the reader left. */
Then("the way back says nothing new has arrived", async function (this: OlaiWorld) {
  await latest(this).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.equal(await latest(this).getAttribute("data-arrived"), null, "the way back says words arrived while nothing did");
});

Then("the way back says new words have arrived", async function (this: OlaiWorld) {
  await this.waitUntil(async () => await latest(this).getAttribute("data-arrived") === "true",
    "the way back to carry the live dot", HYDRATION_TIMEOUT);
});

When("I tap Latest", async function (this: OlaiWorld) {
  await this.press(latest(this), "tap");
});

/** At the end of the page, at once: a tap on the way back is an arrival. */
Then("the page is at its end", async function (this: OlaiWorld) {
  await this.waitForFrame();
  const now = await pageAt(this);
  assert.ok(now.short <= 1, `the page is ${Math.round(now.short)}px above its end`);
});

/** A programmatic scroll, which the page hears as a hand: up from the end. A
 *  fold's conversation scrolls in its own pane, and the same hand moves it. */
const scrollUp = async (world: OlaiWorld, by: number): Promise<void> => {
  const before = await pageAt(world);
  await scrollConversation(world, -by);
  await world.waitUntil(async () => (await pageAt(world)).top <= before.top - by + 1, `the conversation to scroll up ${by} pixels`);
  await world.waitForFrame();
};
When("I scroll the page up {int} pixels", async function (this: OlaiWorld, by: number) {
  await scrollUp(this, by);
});
When("I scroll the fold's conversation up {int} pixels", async function (this: OlaiWorld, by: number) {
  await scrollUp(this, by);
});

/** All the way up, to the first thing the page draws. */
When("I scroll the page to its top", async function (this: OlaiWorld) {
  await scrollConversation(this, "top");
  await this.waitUntil(async () => (await pageAt(this)).top <= 0, "the page to stand at its top");
  await this.waitForFrame();
});

/** At the end of the fold's own pane: the fold's own scroll, not the page's. */
Then("the fold's conversation is at its end", async function (this: OlaiWorld) {
  await this.waitForFrame();
  const now = await pageAt(this);
  assert.ok(now.short <= 1, `the fold's conversation is ${Math.round(now.short)}px above its end`);
});

/** A pointer's press on the way back, as a desktop has it. */
When("I press Latest", async function (this: OlaiWorld) {
  await latest(this).click();
});

/**
 * IN A FOLD THE WAY BACK STANDS OVER THE FOLD'S OWN LAST LINES: inside the
 * fold, over the bottom of its conversation's pane, on screen, and whole — no
 * edge of it cut off by the fold or the page around it (each corner, just
 * inside it, is the button itself to a pointer).
 */
Then("the way back stands inside the fold, over its last lines, whole and on screen", async function (this: OlaiWorld) {
  await latest(this).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const fold = await this.box(this.frontLane().locator(selector(TESTID.agentFold)).first(), "the fold");
  const pane = await this.box(conversation(this), "the fold's conversation");
  const way = await this.box(latest(this), "the way back");
  const { width, height } = this.viewport();
  const said = JSON.stringify({ fold, pane, way });
  assert.ok(way.x >= fold.x && way.x + way.width <= fold.x + fold.width && way.y >= fold.y && way.y + way.height <= fold.y + fold.height,
    `the way back stands outside the fold: ${said}`);
  assert.ok(way.y >= pane.y && way.y + way.height <= pane.y + pane.height + 1 && way.y + way.height >= pane.y + pane.height - 3 * way.height,
    `the way back is not over the fold's last lines: ${said}`);
  assert.ok(way.x >= 0 && way.y >= 0 && way.x + way.width <= width && way.y + way.height <= height, `the way back is off screen: ${said}`);
  const whole = await latest(this).evaluate((button) => {
    const box = button.getBoundingClientRect();
    const inset = 2;
    return [[box.left + inset, box.top + inset], [box.right - inset, box.top + inset], [box.left + inset, box.bottom - inset], [box.right - inset, box.bottom - inset]]
      .every(([x, y]) => { const hit = document.elementFromPoint(x!, y!); return hit !== null && button.contains(hit); });
  });
  assert.ok(whole, `an edge of the way back is covered or cut off: ${said}`);
});

/**
 * A FOLD'S AGENT LINE IN THE LAST STRETCH OF THE WINDOW: the window is made to
 * end just under the line's model button, the way a short window or a page
 * scrolled that far would leave it, and the step asserts it got there.
 */
When("the window ends just under the fold's agent line", async function (this: OlaiWorld) {
  const model = this.chatLine().getByRole("button", { name: "Change model", exact: true }).first();
  await model.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const box = await this.box(model, "the fold's model button");
  await this.sizeWindow(this.viewport().width, Math.ceil(box.y + box.height + 60));
  await this.waitForFrame();
  const now = await this.box(model, "the fold's model button");
  const { height } = this.viewport();
  assert.ok(now.y + now.height <= height && now.y + now.height >= height - 100,
    `the fold's agent line ends at ${Math.round(now.y + now.height)} on a ${height}px window`);
});

/** THE MODEL LIST, opened there, is whole, on screen, and tall enough for its
 *  rows: nothing of it past either edge of the window; as tall as it is when
 *  nothing cuts it — its rows, up to its own `20rem` — rather than cut to the
 *  room on one side of its line; and every model it offers inside what it
 *  shows, with no scroll. */
Then("the open model list is whole, on screen, and holds its rows", async function (this: OlaiWorld) {
  const list = this.chatLine().getByRole("list", { name: "Models", exact: true }).first();
  await list.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const box = await this.box(list, "the model list");
  const { height } = this.viewport();
  assert.ok(box.y >= 0 && box.y + box.height <= height, `the model list runs off the window: ${JSON.stringify({ box, height })}`);
  const fits = await list.evaluate((element) => {
    const shown = element.getBoundingClientRect();
    const rows = [...element.querySelectorAll("button[aria-selected]")].map((row) => row.getBoundingClientRect());
    return {
      scroll: element.scrollHeight,
      client: element.clientHeight,
      cap: 20 * parseFloat(getComputedStyle(document.documentElement).fontSize),
      rows: rows.length,
      hidden: rows.filter((row) => row.top < shown.top - 0.5 || row.bottom > shown.bottom + 0.5).length,
    };
  });
  const said = JSON.stringify(fits);
  assert.ok(fits.client >= Math.min(fits.scroll, fits.cap) - 4, `the model list is cut shorter than its rows: ${said}`);
  assert.ok(fits.rows > 0 && fits.hidden === 0, `the model list shows no models, or hides some: ${said}`);
});

/**
 * THE SAME HANDSET, TURNED — 844×390, which is 390×844's other orientation
 * and the width at which this app stops being a phone (`md` is 48rem). One
 * rule at every width is what the head is written to, so a scenario measures
 * the same thing on both and this is how it gets there.
 */
When("I turn the phone on its side", async function (this: OlaiWorld) {
  const { width, height } = this.viewport();
  await this.page.setViewportSize({ width: height, height: width });
  await this.waitForFrame();
});

// ── a row whose title is a link, with no chat on it ────────────────────

/**
 * THE ROW THE ONE-TIME MOVE LEAVES BEHIND, in a corpus of its own: a row
 * titled as one markdown link and no longer carrying a chat. Written as its
 * own outline so the scenario names the file it is in, and with the id it is
 * asked for so the scenario can open `/chat/<id>` by hand — which is how a
 * person reaches the chat page of a row that is on no list of chats.
 */
Given("the vault holds the row {string} titled {string} with no chat", function (this: OlaiWorld, id: string, title: string) {
  this.writeServed(`${id}.olai`, `${JSON.stringify({ id, ord: "a0", title })}\n`);
});
