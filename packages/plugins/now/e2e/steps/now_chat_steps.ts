/**
 * THE CHAT ON THE NOW PAGE — the card chat's `now.chat` seat draws, and what a
 * person says in it.
 *
 * The conversation inside the card is chat's own surface (its composer, its
 * rows, its tool rows), so these steps only SCOPE those ids to the card and let
 * chat's own steps own their meanings elsewhere. What is asserted here is this
 * row's promise: the card is on the page, it is drawn where the page puts it,
 * and what is asked there is answered there.
 */
import * as assert from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { attr, HYDRATION_TIMEOUT, oneLine, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import { selector } from "@olai/web/testlib";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_AGENT_LINE, NOW_ALSO, NOW_CHAT, NOW_DAY, NOW_NEEDS, NOW_PAGE, NOW_REFUSED } from "../selectors.ts";
import { markRegion, regionHeld } from "@olai/tests/harness/probe.ts";

const card = (world: OlaiWorld) => world.wholeWindow().locator(`${NOW_PAGE} ${NOW_CHAT}`);
const inCard = (world: OlaiWorld, control: string) => card(world).locator(control);

Then("the Now chat is on the page", async function (this: OlaiWorld) {
  await card(this).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

Then("the Now chat is not on the page", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => (await card(this).count()) === 0, "the Now chat to be gone");
});

/** A message sent in the card, through the composer every conversation has. */
When("I ask the Now chat {string}", async function (this: OlaiWorld, text: string) {
  const box = inCard(this, selector(PLUGIN_TESTID.chatInput));
  await box.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await box.fill(text);
  await inCard(this, selector(PLUGIN_TESTID.chatSend)).click({ timeout: POLL_TIMEOUT });
});

/** THE CARD'S WHOLE TRANSCRIPT, hidden rows included: `textContent` rather
 *  than `innerText`, because a conversation scrolled out of view is still a
 *  conversation and this is a question about what was said, not about where
 *  the scroll is. */
const cardText = async (world: OlaiWorld): Promise<string> =>
  oneLine(await inCard(world, selector(PLUGIN_TESTID.chatTranscript)).evaluate((element) => element.textContent ?? ""));

Then("the Now chat's answer mentions {string}", async function (this: OlaiWorld, text: string) {
  await this.waitUntil(async () => (await cardText(this)).includes(text), `the Now chat to mention ${JSON.stringify(text)}`)
    .catch(async (error: unknown) => {
      throw new Error(`${String(error)}; the Now chat ends: ${(await cardText(this)).slice(-300)}`);
    });
});

Then("the Now chat shows my message {string}", async function (this: OlaiWorld, text: string) {
  await this.waitUntil(async () =>
    (await inCard(this, selector(PLUGIN_TESTID.chatMine)).allInnerTexts()).map(oneLine).includes(text),
  `the Now chat to show my message ${JSON.stringify(text)}`);
});

Then("the Now chat has no tool call", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await inCard(this, selector(PLUGIN_TESTID.chatTool)).count()) === 0, "the Now chat to have no tool call");
});

/** ONE MESSAGE OF THE PERSON'S, by what it says, as chat's own row — read
 *  through the entry rather than the bubble so the mark beside it is the
 *  message's own ({@link PLUGIN_TESTID.chatQueued}). */
const mineInCard = (world: OlaiWorld, text: string) =>
  inCard(world, selector(PLUGIN_TESTID.chatEntry))
    .filter({ has: world.wholeWindow().locator(selector(PLUGIN_TESTID.chatMine), { hasText: text }) });

Then("the Now chat shows my message {string} as waiting", async function (this: OlaiWorld, text: string) {
  await this.waitUntil(async () =>
    (await mineInCard(this, text).locator(selector(PLUGIN_TESTID.chatQueued)).count()) > 0,
  `"${text}" in the Now chat to be marked as waiting its turn`);
});

/** THE PROMISE UNDER THE BOX, while olai's own turn is the one running: the
 *  words wait here, so it is drawn for every agent. */
Then("the Now chat says a message would wait", async function (this: OlaiWorld) {
  const line = inCard(this, selector(PLUGIN_TESTID.chatQueues));
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(oneLine(await line.innerText()), "Messages wait their turn");
});

/** ... AND THE OTHER CONTROL IS GONE: there is no turn of the person's to
 *  pre-empt while an update runs. */
Then("the Now chat offers no interruption", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await inCard(this, selector(PLUGIN_TESTID.chatInterrupt)).count()) === 0,
    "the Now chat to offer no interruption", POLL_TIMEOUT);
});

Then("the Now chat's last tool call {string}", async function (this: OlaiWorld, status: string) {
  const last = inCard(this, selector(PLUGIN_TESTID.chatTool)).last();
  await this.waitUntil(async () => (await last.getAttribute("data-tool-status")) === status, `the Now chat's last tool call to be ${status}`);
});

/** THE SENTENCE A RESTRICTED CHAT STANDS UNDER — chat draws it, and which of
 *  the two sentences it says is the Now chat's own restriction
 *  (`../src/index.ts`). */
Then("the Now chat says {string}", async function (this: OlaiWorld, said: string) {
  const line = inCard(this, selector(PLUGIN_TESTID.chatReadOnly));
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(oneLine(await line.innerText()), said);
});

/** ONE FOLDED RANGE OF UPDATES: its newest line, and how many it stands for. */
const range = (world: OlaiWorld) => inCard(world, selector(PLUGIN_TESTID.chatRange)).last();

Then("the Now chat's update line says {string}", async function (this: OlaiWorld, said: string) {
  await this.waitUntil(async () => oneLine(await range(this).innerText()).includes(said), `the Now chat's update line to say ${JSON.stringify(said)}`);
});

Then("the Now chat's update line stands for {int} earlier update(s)", async function (this: OlaiWorld, count: number) {
  await this.waitUntil(async () => (await range(this).getAttribute("data-earlier")) === String(count), `the update line to stand for ${count} earlier`);
});

When("I press the Now chat's update line", async function (this: OlaiWorld) {
  await range(this).click({ timeout: POLL_TIMEOUT });
});

Then("the Now chat's update line is open", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await range(this).getAttribute("data-open")) === "true", "the update line to be open");
});

/** THE ROWS AN OPEN RANGE DRAWS, marked and asked for by identity: one update
 *  landing must append, not rebuild what a reader was looking at. */
const transcript = (world: OlaiWorld) => `${NOW_CHAT} ${selector(PLUGIN_TESTID.chatTranscript)}`;
When("I mark every row of the Now chat", async function (this: OlaiWorld) {
  await markRegion(this, transcript(this), "Now chat's rows");
});
Then("the Now chat kept every row it had", async function (this: OlaiWorld) {
  await regionHeld(this, transcript(this), "Now chat's rows");
});

/** THE UPDATES DRAWN IN THE CARD: a folded range's line, or a lone update's own
 *  `rang` row — one line either way. */
const updateLines = (world: OlaiWorld) =>
  inCard(world, `:is(${selector(PLUGIN_TESTID.chatRange)}, ${selector(PLUGIN_TESTID.chatRang)})`)
    .filter({ hasText: "Update the Now page:" });
Then("the Now chat draws {int} update(s)", async function (this: OlaiWorld, count: number) {
  await this.waitUntil(async () => (await updateLines(this).count()) === count, `the Now chat to draw ${count} updates`);
});

/** WHERE THE CARD IS, measured against the page it is drawn in — the page's
 *  own width is what decides (a container query), never the window. */
const boxOf = async (world: OlaiWorld, control: string) => {
  const at = await world.wholeWindow().locator(`${NOW_PAGE} ${control}`).first().boundingBox();
  assert.ok(at !== null, `${control} has no box`);
  return at;
};
const board = (world: OlaiWorld) => boxOf(world, ".now-board");
const parts = (world: OlaiWorld) => boxOf(world, ".now-parts");

/** WHERE EACH PART OF THE BRIEFING STANDS, by its visible name. */
const LAYOUT: Readonly<Record<string, string>> = {
  "date line": NOW_DAY,
  "agent line": NOW_AGENT_LINE,
  "headline": `[data-widget="headline"]`,
  "day ribbon": `[data-widget="day"]`,
  "Needs you": NOW_NEEDS,
  "In motion": ".now-motion",
  "Quiet counts": NOW_ALSO,
  "Later": ".now-later",
  "Now chat": NOW_CHAT,
  "Agenda": ".now-parts",
};

/** The named parts, their boxes and their DOM order, read from the page. */
const layoutOf = async (world: OlaiWorld, names: ReadonlyArray<string>) => {
  const selectors = Object.fromEntries(names.map((name) => {
    const one = LAYOUT[name];
    assert.ok(one !== undefined, `no layout selector for ${JSON.stringify(name)}`);
    return [name, one] as const;
  }));
  return await world.page.evaluate(({ selectors, names }) => {
    const found = names.map((name) => {
      const element = document.querySelector(selectors[name]!);
      if (element === null) return { name, missing: true as const };
      const box = element.getBoundingClientRect();
      return { name, missing: false as const, x: box.x, y: box.y, width: box.width, height: box.height, element };
    });
    if (found.some((one) => one.missing)) return { missing: found.filter((one) => one.missing).map((one) => one.name), boxes: [] as ReadonlyArray<{ readonly name: string; readonly x: number; readonly y: number; readonly width: number; readonly height: number }>, domOrder: false };
    const boxes = found.map((one) => {
      const { element: _element, ...box } = one as { readonly element: Element } & typeof one;
      return box as { readonly name: string; readonly x: number; readonly y: number; readonly width: number; readonly height: number };
    });
    const elements = found.map((one) => (one as { readonly element: Element }).element);
    const domOrder = elements.every((element, index) => index === 0
      || (elements[index - 1]!.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
    return { missing: [] as ReadonlyArray<string>, boxes, domOrder };
  }, { selectors, names });
};

const ordered = (world: OlaiWorld, names: string, side?: "left" | "right" | "phone") => {
  const want = names.split(",").map((one) => one.trim());
  return (async () => {
    let got: Awaited<ReturnType<typeof layoutOf>> = { missing: want, boxes: [], domOrder: false };
    await world.waitUntil(async () => {
      got = await layoutOf(world, want);
      return got.missing.length === 0;
    }, `the parts ${names} to be on the Now page`).catch((error: unknown) => {
      throw new Error(`${String(error)}; missing ${JSON.stringify(got.missing)}`);
    });
    const sideOf = async () => await world.page.evaluate(() => {
      const element = document.querySelector(".now-side");
      if (element === null) throw new Error("the Now page has no side column");
      const box = element.getBoundingClientRect();
      return { x: box.x, width: box.width };
    });
    for (let index = 1; index < got.boxes.length; index++) {
      const before = got.boxes[index - 1]!;
      const here = got.boxes[index]!;
      assert.ok(here.y >= before.y + before.height - 1, `${here.name} to be under ${before.name}: ${JSON.stringify(before)} then ${JSON.stringify(here)}`);
    }
    if (side === "left" || side === "right") {
      const column = await sideOf();
      for (const box of got.boxes) {
        if (side === "left") assert.ok(box.x + box.width <= column.x + 1, `${box.name} to be left of the side column: ${JSON.stringify(box)}`);
        else assert.ok(box.x >= column.x - 1, `${box.name} to be right of the left column: ${JSON.stringify(box)}`);
      }
    }
    if (side === "phone") assert.ok(got.domOrder, `the Now page's DOM order to be ${names}`);
  })();
};

Then("the left column of Now reads {string}", async function (this: OlaiWorld, names: string) {
  await ordered(this, names, "left");
});
Then("the right column of Now reads {string}", async function (this: OlaiWorld, names: string) {
  await ordered(this, names, "right");
});
Then("the phone's Now page reads {string}", async function (this: OlaiWorld, names: string) {
  await ordered(this, names, "phone");
});

Then("the Now chat is to the right of the board", async function (this: OlaiWorld) {
  const [one, chat] = [await board(this), await boxOf(this, `${NOW_CHAT}`)];
  assert.ok(chat.x >= one.x + one.width - 1, `the chat starts at ${chat.x}, the board ends at ${one.x + one.width}`);
});

Then("the Agenda is under the board and left of the chat", async function (this: OlaiWorld) {
  const [one, agenda, chat] = [await board(this), await parts(this), await boxOf(this, `${NOW_CHAT}`)];
  assert.ok(agenda.y >= one.y + one.height - 1, `the Agenda starts at ${agenda.y}, the board ends at ${one.y + one.height}`);
  assert.ok(agenda.x + agenda.width <= chat.x + 1, `the Agenda ends at ${agenda.x + agenda.width}, the chat starts at ${chat.x}`);
});

Then("the Now chat is under the board and over the Agenda", async function (this: OlaiWorld) {
  const [one, chat, agenda] = [await board(this), await boxOf(this, `${NOW_CHAT}`), await parts(this)];
  assert.ok(chat.y >= one.y + one.height - 1, `the chat starts at ${chat.y}, the board ends at ${one.y + one.height}`);
  assert.ok(agenda.y >= chat.y + chat.height - 1, `the Agenda starts at ${agenda.y}, the chat ends at ${chat.y + chat.height}`);
});

Then("the board is as wide as the page", async function (this: OlaiWorld) {
  const widths = await this.page.evaluate(() => {
    const columns = document.querySelector(".now-columns")
    const board = document.querySelector(".now-board")
    if (columns === null || board === null) throw new Error("the page has no columns or no board")
    return {
      columns: columns.getBoundingClientRect().width,
      board: board.getBoundingClientRect().width,
      display: getComputedStyle(columns).display,
      chat: document.querySelector(".now-chat") !== null,
    }
  })
  assert.ok(!widths.chat, "a chat is drawn")
  assert.notStrictEqual(widths.display, "grid", `the columns are a ${widths.display}, not one column`)
  assert.ok(Math.abs(widths.board - widths.columns) <= 1, `the board is ${widths.board}px in a ${widths.columns}px page`)
});

Then("the Now page is one column wide", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const widths = await this.page.evaluate(() => {
    const columns = document.querySelector(".now-columns")
    const top = document.querySelector(".now-top")
    const side = document.querySelector(".now-side")
    if (columns === null || top === null || side === null) throw new Error("the page has no columns, top or side")
    return {
      display: getComputedStyle(columns).display,
      columns: columns.getBoundingClientRect().width,
      top: top.getBoundingClientRect().width,
      side: side.children.length,
    }
  })
  assert.notStrictEqual(widths.display, "grid", `the columns are a ${widths.display}, not one column`)
  assert.strictEqual(widths.side, 0, "the side column has something in it before an agent is picked")
  assert.ok(Math.abs(widths.top - widths.columns) <= 1, `the top is ${widths.top}px in a ${widths.columns}px column`)
});

Then("the Now page is no wider than the screen", async function (this: OlaiWorld) {
  await this.waitUntil(async () => await this.page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth
  ), "the Now page to be no wider than the screen");
});

/** NOT IN THE PERSON'S LANE: an update the agent opened is a `rang` row, and a
 *  first update drawn as a bubble somebody typed is the one thing this fold
 *  exists to avoid. */
Then("the Now chat draws no update as my message", async function (this: OlaiWorld) {
  await this.waitUntil(async () =>
    !(await inCard(this, selector(PLUGIN_TESTID.chatMine)).allInnerTexts()).some((one) => one.includes("Update the Now page:")),
  "no update to be drawn as the person's");
});

/** WHAT A NOTE THE CHAT WROTE NOW SAYS, off the note's own rendered body — the
 *  proof that a write asked for in a person's turn reached the file rather than
 *  stopping at the tool row. */
Then("the note holds {string}", async function (this: OlaiWorld, text: string) {
  const body = this.documentBody();
  await body.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => oneLine(await body.innerText()).includes(text), `the note to hold ${JSON.stringify(text)}`);
});

// ── what an update may not do ─────────────────────────────────────────────

/** THE CALLS AN UPDATE ALSO MAKES, out of the scripted stand-in's own vocabulary:
 *  a JSON list of `{tool, args}` put where it reads for the next update. It is
 *  how a scenario asks AN UPDATE to try a change no widget can, and the refusal
 *  is olai's rather than the agent's. */
Given("the agent's update also calls {string}", function (this: OlaiWorld, calls: string) {
  this.writeServed(".olai-now-extra.json", calls);
});

Then("the agent's newest update was refused {string}", async function (this: OlaiWorld, tool: string) {
  const file = join(this.scratch(), ".olai-now-refused.json");
  const runs = join(this.scratch(), ".olai-now-runs");
  await this.waitUntil(async () => {
    if (!existsSync(file) || !existsSync(runs)) return false;
    const newest = readFileSync(runs, "utf8").split("\n").filter(Boolean).at(-1);
    const seen = JSON.parse(readFileSync(file, "utf8")) as { readonly run?: string; readonly refused?: ReadonlyArray<string> };
    return newest !== undefined && seen.run === newest && (seen.refused ?? []).includes(tool);
  }, `the newest update to be refused ${tool}`);
});

// ── the folds ──────────────────────────────────────────────────────────

/** The update MESSAGES drawn in the card, each its own `rang` row: after a range
 *  is opened, its rows are these. */
const updateMessages = (world: OlaiWorld) =>
  inCard(world, selector(PLUGIN_TESTID.chatRang)).filter({ hasText: "Update the Now page:" });
Then("the Now chat shows {int} update message(s)", async function (this: OlaiWorld, count: number) {
  await this.waitUntil(async () => (await updateMessages(this).count()) === count, `the Now chat to show ${count} update messages`);
});

/** The line a running range says so with. */
Then("the Now chat's update line says it is working", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await range(this).getAttribute("data-running")) === "true", "the update line to say it is working");
});

// ── beside the page ────────────────────────────────────────────────────

When("I open the Now chat beside", async function (this: OlaiWorld) {
  await this.press(card(this).locator(selector(PLUGIN_TESTID.chatBeside)));
});

Then("the Now page says the Now chat is shown beside", async function (this: OlaiWorld) {
  const line = card(this).locator(selector(PLUGIN_TESTID.chatBesideLine));
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => oneLine(await line.innerText()) === "Shown beside", "the page to say the chat is shown beside");
});

Then("the Now chat's conversation is not drawn on the page", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await card(this).locator(selector(PLUGIN_TESTID.chatPanel)).count()) === 0,
    "the conversation not to be drawn in the card");
});

// ── the card's own controls ────────────────────────────────────────────

When("I press {string} in the Now chat", async function (this: OlaiWorld, name: string) {
  await this.press(card(this).getByRole("button", { name, exact: false }).first());
});

/** WAIT FOR THE TURN THE CHAT IS IN TO END, by the chat's own strip: it is
 *  drawn while a turn runs and gone when it does, whether the turn was a
 *  person's or an update's. Refresh is not the control to ask — a person's turn
 *  never disables it. */
Then("the turn ends", async function (this: OlaiWorld) {
  const working = inCard(this, selector(PLUGIN_TESTID.chatWorking));
  await this.waitUntil(async () => (await working.count()) === 0, "the turn to end");
});


/** THE STRIP A CHAT SHOWS WHILE A TURN IS IN FLIGHT. */
Then("the Now chat is working", async function (this: OlaiWorld) {
  const working = inCard(this, selector(PLUGIN_TESTID.chatWorking));
  await working.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/** WHAT A PRESS ON THE PAGE WAS REFUSED WITH — the one line under the header,
 *  which is where a press's answer lands. */
Then("the Now page refuses with {string}", async function (this: OlaiWorld, said: string) {
  const line = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_REFUSED}`);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.strictEqual(oneLine(await line.innerText()), said);
});
