/**
 * NODE AGENTS: the roster in the column, and the door on the row.
 *
 * The steps come in two kinds, and the split is the feature's whole point. Some
 * ask what the SIDEBAR draws — which node agents, how each one stands — and
 * some ask what an outline ROW wears, because the roster and the door are two
 * faces of one answer and a scenario has to be able to catch them disagreeing.
 *
 * Everything is addressed by the NODE'S OWN ID, on both faces, which is what
 * makes that possible: `data-agent` is the node id on the roster row and on the
 * door alike (`olai-plugin-chat`'s `browser/agents/`), so one scenario names one thing twice
 * and never a title that two faces might spell differently.
 *
 * The STANDING is read off `data-standing` rather than off the words, on this
 * suite's standing rule: which colour or which phrase says *asleep* is a
 * decision about pixels, and a scenario that pinned one would go red the next
 * time somebody improved it — tests assert behaviour, not styling. The WORDS are asserted only where the
 * claim is about the words — the door's memory count, and its one line of the
 * agent's latest message, both of which are the feature rather than its paint.
 */

import assert from "node:assert/strict";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sessionStore } from "@olai/tests/agent/session-store.ts";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";

import { selector } from "@olai/web/testlib";
// ...and the ids themselves from the PLUGIN that draws them. The roster, the
// door and the panel are `olai-plugin-chat`'s faces since chat became a
// plugin, so their names are its `./testids` door, merged for this suite by the
// registry — the same route the padi pill's ids take (`support/world.ts`
// argues it where the import sits).
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";

import { pressed } from "@olai/tests/harness/settling.ts";
import { attr } from "@olai/tests/harness/selectors.ts";
import { NOTE_REMINDER, REMINDER } from "../../src/teaching.ts";

import { oneLine, POLL_TIMEOUT, PROP_EDIT, PROP_EDIT_KEY, ZOOM_TITLE } from "@olai/tests/harness/world.ts";
import type { Box, OlaiWorld } from "@olai/tests/harness/world.ts";
import { FAST_NODE_IDLE_MS } from "@olai/tests/harness/node_idle.ts";
import { MARKER } from "@olai/tests/harness/scripted.ts";
import { returnToOutline, openAgentRowInOutline } from "./node_agent_folds_steps.ts";
import { CHATS_ROSTER as ROSTER, CHATS_ROW as ROW, openAsleep } from "../chats_rows.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";

const DOOR = selector(PLUGIN_TESTID.agentDoor);
const SAID = selector(PLUGIN_TESTID.agentSaid);
const REFUSED = selector(PLUGIN_TESTID.agentRefused);
const CHAT_SESSIONS = selector(PLUGIN_TESTID.chatSessions);
const CHAT_INPUT = selector(PLUGIN_TESTID.chatInput);

const rowFor = (world: OlaiWorld, node: string) =>
  world.wholeWindow().locator(`${ROSTER} ${ROW}${attr("data-agent", world.nodeId(node))}`);
/**
 * ONE ROW'S READING, waited for where the list draws it — WITHOUT CLICKING.
 *
 * A row under the shut **Asleep** fold is not in the DOM (`Agents.tsx`), and
 * whether that fold is open is the person's state, not this wait's to
 * change. A step whose claim is about a row the list keeps under that fold
 * opens it itself (`openAsleep`); a step about a seated row waits for the row
 * to arrive as the chat takes its seat.
 */
const untilRow = async (
  world: OlaiWorld,
  node: string,
  reading: (row: Locator) => Promise<boolean>,
  said: string,
): Promise<Locator> => {
  const row = rowFor(world, node);
  await world.waitUntil(async () => await row.count() > 0 && await reading(row), said);
  return row;
};

/** ... and one door, by the same id — which is the point of them sharing it. */
const doorFor = (world: OlaiWorld, node: string) =>
  world.wholeWindow().locator(`${DOOR}${attr("data-agent", world.nodeId(node))}`);

Then(
  "the agents roster lists {string}",
  async function (this: OlaiWorld, node: string) {
    await this.showSidebar();
    const row = rowFor(this, node);
    // A roster row may be asleep or unbound, under the **Asleep** fold: this
    // step speaks about the roster's membership, so it opens that fold itself.
    await this.waitUntil(async () => {
      await openAsleep(this);
      return await row.count() > 0;
    }, `the Chats row for ${node} to be drawn`);
    await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  },
);

/** ... and the same claim for a node that is NOT in the roster — the plain
 *  half of the release: a node whose binding is off is not offered as an
 *  agent any more. Waited for, because the row leaves on a revision. The
 *  fold is opened first: a row the list keeps under it is still a row. */
Then(
  "the agents roster has no row for {string}",
  async function (this: OlaiWorld, node: string) {
    await this.showSidebar();
    await openAsleep(this);
    await rowFor(this, node).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
  },
);

Then("the agents roster is not drawn", async function (this: OlaiWorld) {
  await this.showSidebar();
  await this.wholeWindow().locator(ROSTER).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
});

/** How many node agents the column lists — the half presence cannot answer, and
 *  the one that catches a roster drawing rows the query never asked for. */
Then(
  "the agents roster holds {int} agents",
  async function (this: OlaiWorld, many: number) {
    await this.showSidebar();
    // THE FOLD IS OPENED ON EVERY LOOK, not once: rows the vault has only just
    // tied arrive asleep, under a fold that may not have been drawn yet when
    // the step began, and a shut fold would answer with a number that is not
    // the list's.
    await this.waitUntil(
      async () => { await openAsleep(this); return (await this.wholeWindow().locator(`${ROSTER} ${ROW}`).count()) === many },
      `the roster to hold ${many} agents, and it holds ${await this.wholeWindow().locator(`${ROSTER} ${ROW}`)
        .count()}`,
    );
  },
);

export const agentStands = async (world: OlaiWorld, node: string, standing: string): Promise<void> => {
  await world.showSidebar();
  const reading = async (row: Locator) =>
    await row.getAttribute("data-standing", { timeout: 500 }).catch(() => null) === standing;
  // ASLEEP AND UNBOUND ARE THE ROWS **Chats** KEEPS UNDER THE ASLEEP FOLD:
  // this step opens that fold explicitly for those two, rather than leaving
  // it to a wait that would also open it for a seated row in transit.
  if (standing === "asleep" || standing === "unbound") {
    const row = rowFor(world, node);
    await world.waitUntil(async () => {
      await openAsleep(world);
      return await row.count() > 0 && await reading(row);
    }, `the agent ${node} to stand ${standing}`);
    return;
  }
  await untilRow(world, node, reading, `the agent ${node} to stand ${standing}`);
};

Then(
  "the agent {string} stands {string}",
  async function (this: OlaiWorld, node: string, standing: string) {
    await agentStands(this, node, standing);
  },
);

Then(
  "the agent {string} is named {string}",
  async function (this: OlaiWorld, node: string, name: string) {
    await this.showSidebar();
    const row = rowFor(this, node);
    await this.waitUntil(async () => {
      await openAsleep(this);
      return await row.count() > 0;
    }, `the Chats row for ${node} to be drawn`);
    await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.match((await row.innerText()).replaceAll("\n", " "), new RegExp(name));
  },
);

// ── and the same agent, on its own row in the outline ──────────────────

Then(
  "the door on {string} stands {string}",
  async function (this: OlaiWorld, node: string, standing: string) {
    const door = doorFor(this, node);
    await door.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.strictEqual(await door.getAttribute("data-standing"), standing);
  },
);

/** What the door SAYS — asserted as words, deliberately, where the words are
 *  the claim: how big the agent's memory is, and whether it has a session. */
Then(
  "the door on {string} reads {string}",
  async function (this: OlaiWorld, node: string, words: string) {
    const door = doorFor(this, node);
    await door.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.ok(
      (await door.innerText()).replaceAll("\n", " ").includes(words),
      `the door on ${node} to read ${JSON.stringify(words)}, and it reads ${
        JSON.stringify((await door.innerText()).replaceAll("\n", " "))
      }`,
    );
  },
);

/** The same reading, negated — and WAITED for rather than read once, because
 *  what it is about is words a door STOPPED saying: a press writes a file, the
 *  file arrives on the collection, and the door redraws a frame later. Read
 *  once, this would pass on the frame before the write landed. */
Then(
  "the door on {string} does not read {string}",
  async function (this: OlaiWorld, node: string, words: string) {
    const door = doorFor(this, node);
    await door.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    await this.waitUntil(
      async () => !(await door.innerText()).replaceAll("\n", " ").includes(words),
      `the door on ${node} to stop reading ${JSON.stringify(words)}`,
    );
  },
);

Then("there is no door on {string}", async function (this: OlaiWorld, node: string) {
  assert.strictEqual(await doorFor(this, node).count(), 0);
});

/**
 * WHAT OLAI HEARD, on the door — waited for rather than read once, and that is
 * the assertion rather than politeness: the line is written at the turn
 * boundary, forked off it, and the roster is re-assembled on the FRAME that
 * write publishes. A door that only filled in when something else moved the
 * panel is exactly the defect this step is here to catch.
 */
Then(
  "the door on {string} last said {string}",
  async function (this: OlaiWorld, node: string, words: string) {
    const said = doorFor(this, node).locator(SAID);
    await said.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    await this.waitUntil(
      async () => (await said.innerText()).includes(words),
      `the door on ${node} to say it last heard ${JSON.stringify(words)}`,
    );
  },
);

/** An agent olai has not heard yet draws no line at all, which is different
 *  from drawing an empty one. */
Then(
  "the door on {string} has no last message",
  async function (this: OlaiWorld, node: string) {
    await doorFor(this, node).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.strictEqual(await doorFor(this, node).locator(SAID).count(), 0);
  },
);

When("I press the agent {string}", async function (this: OlaiWorld, node: string) {
  await this.showSidebar();
  const row = rowFor(this, node);
  // The Chats list keeps a sleeping or unbound chat under the Asleep fold;
  // this gesture addresses that row wherever the list keeps it, so it opens
  // the fold explicitly rather than hiding the press in a wait helper.
  await this.waitUntil(async () => {
    await openAsleep(this);
    return await row.count() > 0 && await row.isVisible();
  }, `the Chats row for ${node} to be drawn`);
  this.activeAgent = node;
  await this.press(row);
});
When("I press the agent {string} in its outline", async function (this: OlaiWorld, node: string) {
  this.activeAgent = node;
  await openAgentRowInOutline(this, node);
});

// ── what nobody has read, on the Chats row ─────────────────────────────

/**
 * THE MARK ON A CHATS ROW, read off `data-unread` rather than off the weight of
 * the type or the mark's paint — the same rule the standing is read on: which
 * colour says *unread* is a decision about pixels.
 *
 * And WAITED FOR in both directions, which here is more than politeness: the
 * fact is written by the server at a tab's request, so a row that is unread
 * becomes read a round trip later, and a row that is read is never read once —
 * an assertion about the frame before the write landed would be an assertion
 * about nothing. Neither direction is a "wait for it to change": an unread row
 * stays unread until somebody looks, so a run that never acknowledges it fails
 * by TIMEOUT rather than by luck.
 */
Then(
  "the Chats row {string} is unread",
  async function (this: OlaiWorld, node: string) {
    await this.showSidebar();
    await untilRow(this, node, async (row) => await row.getAttribute("data-unread") === "true",
      `the Chats row for ${node} to be marked unread`);
  },
);

Then(
  "the Chats row {string} is not unread",
  async function (this: OlaiWorld, node: string) {
    await this.showSidebar();
    await untilRow(this, node, async (row) => await row.getAttribute("data-unread") === null,
      `the Chats row for ${node} to stop being marked unread`);
  },
);

/** ...AND THE ROW NAMES IT OUT LOUD, which is the half a person who cannot see
 *  the weight of the type is owed. There is no unread DOT — the only dot a
 *  Chats row wears is the standing one — so the word in its text is the whole
 *  of this mark. */
Then(
  "the Chats row {string} says it is unread",
  async function (this: OlaiWorld, node: string) {
    await this.showSidebar();
    await untilRow(this, node, async (row) => (await row.innerText()).includes("Unread"),
      `the Chats row for ${node} to say it is unread`);
  },
);

/** ...AND A ROW WITH NO SEAT WEARS NO DOT: the Chats dot says how a SEATED
 *  chat stands — awake, or stopped with its seat still open — so an asleep or
 *  unbound row draws nothing, and the unread mark remains the title's weight
 *  and the word in its text rather than a second mark. Counted by the role a
 *  dot answers to (`role="img"`; the engine's own glyph is `aria-hidden`),
 *  which is what a scenario can count that a reader can see. */
Then("the Chats row {string} wears no dot", async function (this: OlaiWorld, node: string) {
  await this.showSidebar();
  const row = rowFor(this, node);
  // A row with no seat (asleep or unbound) lives under the Asleep fold; this
  // step opens that fold explicitly to read it.
  await this.waitUntil(async () => {
    await openAsleep(this);
    return await row.count() > 0 && await row.getByRole("img").count() === 0;
  }, `the Chats row for ${node} to draw no standing mark`);
});

/** ...AND A SEATED ONE WEARS ITS OWN. Named rather than coloured: the dot
 *  carries the standing's label for a reader who cannot see it
 *  (`roster.ts`'s `LOOK`), which is also the one thing a scenario can assert
 *  without asserting about a class name. */
Then(
  "the Chats row {string} wears the {string} dot",
  async function (this: OlaiWorld, node: string, label: string) {
    await this.showSidebar();
    await untilRow(this, node, async (row) => await row.getByRole("img", { name: label, exact: true }).count() === 1,
      `the Chats row for ${node} to wear the ${label} dot`);
  },
);

/** ... and the one claim that gesture may only make by NOT drawing: a press
 *  that could not do something says so on the roster's own refused line
 *  (`PLUGIN_TESTID.agentRefused`), so an unbound row — pressed the way it is
 *  SUPPOSED to be pressed — leaves exactly nothing there. Read after the
 *  press's other halves have settled: a refusal worth reading about would
 *  have arrived before the route moved. */
Then("the agents roster says nothing", async function (this: OlaiWorld) {
  await this.showSidebar();
  assert.strictEqual(await this.wholeWindow().locator(REFUSED).count(), 0);
});

/** ... and the other face of the same press: the DOOR under the agent's own
 *  outline row, which switches the panel and navigates nowhere. Reached from
 *  the outline rather than from the column, which is what a reader standing on
 *  the node does — and the one that stays in reach on a board whose roster is
 *  longer than the column. */
When("I press the door on {string}", async function (this: OlaiWorld, node: string) {
  await this.press(doorFor(this, node));
});

// ── the contract that rides on a binding ───────────────────────────────

/**
 * THE CONTRACT'S OPENING WORDS, which are unique to it and to the panel: no
 * other sentence in this app names a node agent, and a person typing them would
 * be typing the thing under test.
 */
const OPENS = ["This conversation is the node agent for"] as const;

const ENTRY = selector(PLUGIN_TESTID.chatEntry);
const NOTICE = selector(PLUGIN_TESTID.chatNotice);
const NOTICE_SAID = selector(PLUGIN_TESTID.chatNoticeSaid);
/** The line olai's note folds to under a node's chat message. */
const NODE_LINE = "olai told the agent how to use this node";

/** HOW MANY OF THE AGENT'S ANSWERS SAY BACK `words`, each under a message
 *  that wears olai's line.
 *
 *  THE ECHO IS THE AGENT'S HALF: the scripted agent SAYS THE PROMPT BACK
 *  (`@olai/tests/agent/scripted-acp.ts` echoes what it was given), so each
 *  teaching or reminder is in exactly one answer — what the agent was
 *  actually handed. THE LINE IS THE PERSON'S HALF: olai's note rides the
 *  message it went with, folded to one line under it (`Notice.tsx`), so the
 *  message an answer replies to must wear that line. An echo whose message
 *  wears none is a teaching nobody was shown, and fails here by name rather
 *  than being counted. The note's own words are not counted: they are on the
 *  page only while somebody has opened them. */
const echoedUnderLine = async (world: OlaiWorld, words: string): Promise<number> => {
  const facts = await world.wholeWindow().locator(ENTRY).evaluateAll((rows, { words, line }) => {
    let shown = false, times = 0, unshown = 0;
    for (const row of rows) {
      const kind = row.getAttribute("data-kind");
      if (kind === "user") shown = row.querySelector(line) !== null;
      else if (kind === "agent" && (row as HTMLElement).innerText.includes(words)) {
        times += 1;
        if (!shown) unshown += 1;
      }
    }
    return { times, unshown };
  }, { words, line: NOTICE });
  assert.equal(facts.unshown, 0, `${facts.unshown} answer(s) say back what olai told the agent under a message that wears no line from olai`);
  return facts.times;
};

Then(
  "the agent was told its contract {int} time(s)",
  async function (this: OlaiWorld, times: number) {
    await this.waitUntil(
      async () => (await echoedUnderLine(this, OPENS[0])) === times,
      `the conversation to carry the contract ${times} time(s), and it carries ` +
        `${await echoedUnderLine(this, OPENS[0])}`,
    );
  },
);

/** My last message, the agent's answer to it, and olai's line between. */
const myMessage = (world: OlaiWorld): Locator => world.chat(`${ENTRY}${attr("data-kind", "user")}`).last();
const theLine = (world: OlaiWorld): Locator => myMessage(world).locator(NOTICE);
const theNote = (world: OlaiWorld): Locator => myMessage(world).locator(NOTICE_SAID);

/** The line's own words: what it draws, less the mark a reader is not read. */
const lineWords = (line: Locator): Promise<string> => line.evaluate((element) =>
  [...element.childNodes]
    .filter((node) => !(node instanceof Element && node.getAttribute("aria-hidden") === "true"))
    .map((node) => node.textContent ?? "").join("").trim());

/** UNDER MY MESSAGE AND ABOVE THE AGENT'S ANSWER, by place: the line under the
 *  bubble, and the answer after it. */
const lineStandsUnderMyMessage = async (world: OlaiWorld): Promise<void> => {
  const message = myMessage(world);
  const answer = world.chat(`${ENTRY}${attr("data-kind", "agent")}`).last();
  await answer.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const [bubble, line, after] = await Promise.all([
    world.box(message.locator(selector(PLUGIN_TESTID.chatMine)).first(), "my message"),
    world.box(theLine(world), "olai's line"),
    world.box(answer, "the agent's answer"),
  ]);
  assert.ok(line.y >= bubble.y + bubble.height - 1, `olai's line is above my message (message ${bubble.y}+${bubble.height}, line ${line.y})`);
  assert.ok(line.y + line.height <= after.y + 1, `olai's line is below the agent's answer (line ${line.y}+${line.height}, answer ${after.y})`);
};

/** SAYS ITS WORDS AND IS SHUT: the line's words, `aria-expanded` false, and
 *  the note's words not on the page under it. */
const lineSaysAndIsClosed = async (world: OlaiWorld, words: string): Promise<void> => {
  const line = theLine(world);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.equal(await lineWords(line), words, "olai's line says something else");
  assert.equal(await line.getAttribute("aria-expanded"), "false", "olai's line says it is open");
  assert.equal(await theNote(world).count(), 0, "olai's note is drawn while its line is shut");
  assert.equal(await myMessage(world).getByText("[olai] ", { exact: false }).count(), 0, "olai's words are on my message while its line is shut");
};

/** OPEN, DIRECTLY UNDER THE LINE: the note's paragraphs, each one olai's, and
 *  above the agent's answer where there is one. */
const noteStandsOpen = async (world: OlaiWorld, lines: number): Promise<string> => {
  const line = theLine(world);
  await world.waitUntil(async () => await line.getAttribute("aria-expanded") === "true", "olai's line to say it is open");
  const note = theNote(world);
  const [lineBox, noteBox] = await Promise.all([world.box(line, "olai's line"), world.box(note, "olai's note")]);
  assert.ok(noteBox.y >= lineBox.y + lineBox.height - 1 && noteBox.y <= lineBox.y + lineBox.height + 8,
    `olai's note is not directly under its line (line ${lineBox.y}+${lineBox.height}, note ${noteBox.y})`);
  const answer = world.chat(`${ENTRY}${attr("data-kind", "agent")}`).last();
  if (await answer.count() > 0) {
    const after = await world.box(answer, "the agent's answer");
    assert.ok(noteBox.y + noteBox.height <= after.y + 1, `olai's note runs into the agent's answer (note ${noteBox.y}+${noteBox.height}, answer ${after.y})`);
  }
  const said = (await note.innerText()).split("\n").filter((one) => one.trim() !== "");
  assert.equal(said.length, lines, `olai's note is ${said.length} paragraph(s): ${JSON.stringify(said)}`);
  assert.ok(said.every((one) => one.startsWith("[olai] ")), `olai's note has words that are not olai's: ${JSON.stringify(said)}`);
  return said.join("\n");
};

const noteFoldedAgain = async (world: OlaiWorld): Promise<void> => {
  await world.waitUntil(async () => await theLine(world).getAttribute("aria-expanded") === "false", "olai's line to say it is shut");
  await theNote(world).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
};

/** WHERE THE LINE WAS before and after a press, per scenario. */
const pressedAt = new WeakMap<OlaiWorld, { readonly before: Box; readonly after: Box }>();

/** The place, then the words after opening it — and shut again, so the
 *  scenario goes on with the line as a person first finds it. */
Then(
  "the contract notice stands under my message and above the agent's answer",
  async function (this: OlaiWorld) {
    await lineSaysAndIsClosed(this, NODE_LINE);
    await lineStandsUnderMyMessage(this);
    await this.press(theLine(this));
    const said = await noteStandsOpen(this, 4);
    assert.ok(said.includes(OPENS[0]), `olai's note is not the contract: ${JSON.stringify(said)}`);
    await this.press(theLine(this));
    await noteFoldedAgain(this);
  },
);

Then("olai's line stands under my message and above the agent's answer", async function (this: OlaiWorld) {
  await lineStandsUnderMyMessage(this);
});

Then("olai's line under my message says {string} and is closed", async function (this: OlaiWorld, words: string) {
  await lineSaysAndIsClosed(this, words);
});

/** NOWHERE BUT IN THE AGENT'S ANSWER: the scripted agent says its prompt
 *  back, so the contract is on the page once, in that answer; anywhere else
 *  — under my message — is olai's note drawn while its line is shut. */
Then("the contract's words are drawn nowhere but in the agent's answer", async function (this: OlaiWorld) {
  const count = (text: string) => text.split(OPENS[0]).length - 1;
  const page = count(await this.wholeWindow().locator("body").innerText());
  const answers = (await this.wholeWindow().locator(`${ENTRY}${attr("data-kind", "agent")}`).allInnerTexts()).reduce((sum, text) => sum + count(text), 0);
  assert.equal(page, answers, `the contract is on the page ${page} time(s), and in the agent's answers ${answers}`);
  assert.equal(await this.wholeWindow().locator(NOTICE_SAID).count(), 0, "olai's note is drawn");
});

/** A press on the line, at the middle of where it stands — no scroll to bring
 *  it into view, which would move it — with where it stood just before and
 *  two frames after: the frames a follower takes to move a row that grew. */
When("I press olai's line under my message", async function (this: OlaiWorld) {
  const line = theLine(this);
  const before = await this.box(line, "olai's line");
  await this.page.mouse.click(before.x + before.width / 2, before.y + before.height / 2);
  await this.waitForFrame();
  await this.waitForFrame();
  pressedAt.set(this, { before, after: await this.box(line, "olai's line") });
});

Then("olai's line stayed where it was pressed", async function (this: OlaiWorld) {
  const at = pressedAt.get(this);
  assert.ok(at !== undefined, "olai's line was not pressed in this scenario");
  const { before, after } = at;
  assert.ok(Math.abs(before.x - after.x) <= 0.5 && Math.abs(before.y - after.y) <= 0.5 && Math.abs(before.height - after.height) <= 0.5,
    `olai's line moved when it was pressed: ${JSON.stringify(at)}`);
});

Then("olai's note stands open under its line, in {int} line(s) from olai", async function (this: OlaiWorld, lines: number) {
  await noteStandsOpen(this, lines);
});

Then("olai's note under my message is the writing rule reminder", async function (this: OlaiWorld) {
  assert.ok((await noteStandsOpen(this, 1)).includes(REMINDER), "olai's note is not the writing rule reminder");
});

Then("olai's note under my message is folded again", async function (this: OlaiWorld) {
  await noteFoldedAgain(this);
});

Then("my last message has no line from olai", async function (this: OlaiWorld) {
  await myMessage(this).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitForFrame();
  assert.equal(await theLine(this).count(), 0, "my last message wears a line from olai");
});

/** THE KEYBOARD'S WAY IN: the control before the line in my message's row is
 *  its grip, so Tab from there is the next stop. */
When("I tab from my message's grip", async function (this: OlaiWorld) {
  await myMessage(this).locator("..").locator(selector(PLUGIN_TESTID.chatGrip)).first().focus();
  await pressed(this, "Tab");
});

Then("olai's line has the keyboard", async function (this: OlaiWorld) {
  assert.ok(await theLine(this).evaluate((element) => element === document.activeElement), "the keyboard is not on olai's line");
});

/** WHAT A SCREEN READER FINDS: a button, by its words alone — the mark is not
 *  part of its name — and which way it is. */
Then("olai's line is a button named {string} that is {word}", async function (this: OlaiWorld, name: string, state: string) {
  assert.ok(state === "open" || state === "shut", `a line is "open" or "shut", not ${JSON.stringify(state)}`);
  const found = myMessage(this).getByRole("button", { name, exact: true, expanded: state === "open" });
  assert.equal(await found.count(), 1, `no button named ${JSON.stringify(name)} that is ${state} under my message`);
});

/** A FINGER'S TAP, on the line where a person would have it: in the middle of
 *  the screen. Just above a phone's thumb bar the emulated tap's click went
 *  to the page's root instead of the control under the finger, so the tap is
 *  made where nothing pinned is near. */
When("I tap olai's line under my message", async function (this: OlaiWorld) {
  await theLine(this).evaluate((element) => element.scrollIntoView({ block: "center" }));
  await this.waitForFrame();
  await this.press(theLine(this), "tap");
});

When("I hold olai's line under my message", async function (this: OlaiWorld) {
  await this.holdDown(theLine(this));
});

/** A FINGER'S HEIGHT, the transcript's other fold buttons' on a phone. */
Then("olai's line is a finger's height", async function (this: OlaiWorld) {
  const box = await this.box(theLine(this), "olai's line");
  assert.ok(box.height >= 44, `olai's line is ${box.height}px tall on a phone`);
});

/** A refused message draws no line: the row already says it did not go. */
Then("the chat draws no contract notice", async function (this: OlaiWorld) {
  await this.waitForFrame();
  assert.equal(await this.chat(NOTICE).count(), 0, "a refused message drew olai's line");
  assert.equal(await this.chat(ENTRY).getByText(OPENS[0], { exact: false }).count(), 0, "a refused message drew olai's note");
});

/** ... and what it SAYS, which is the half that matters: the node it names,
 *  that the node's note is its charter, that the subtree is a knowledge base
 *  written only when a durable fact changed, and the line every contract
 *  carries — the agent has no memory of its own here. */
Then(
  "the contract names {string} and its subtree",
  async function (this: OlaiWorld, title: string) {
    const said = await this.wholeWindow().locator("body").innerText();
    for (const [words, claim] of [
      [title, `the contract to name ${JSON.stringify(title)}`],
      ["own note is your charter", "the contract to make the node's note the charter"],
      ["SUBTREE is your knowledge base", "the contract to say the subtree is the knowledge base"],
      ["write to it only when a durable fact changed", "the contract to say when to write"],
      ["One node per fact", "the contract to say what shape a write takes"],
      [
        "You have no memory of your own here: this subtree is the only memory.",
        "the contract to say the agent has no memory of its own",
      ],
    ] as const) {
      assert.ok(said.includes(words), `${claim}, and it says ${JSON.stringify(said)}`);
    }
  },
);

/** How many times olai reminded this agent, counted by the reminder's own
 *  words the way the contract is ({@link echoedUnderLine}). */
const remindedExactly = async (world: OlaiWorld, words: string, times: number): Promise<void> => {
  await world.waitUntil(
    async () => (await echoedUnderLine(world, words)) === times,
    `the conversation to carry the reminder ${times} time(s), and it carries ` +
      `${await echoedUnderLine(world, words)}`,
  );
};

Then(
  "the agent was reminded of its writing rule {int} time(s)",
  async function (this: OlaiWorld, times: number) {
    await remindedExactly(this, REMINDER, times);
  },
);

/** A NOTE'S REMINDER is counted by the words that open it: the sentence names
 *  `version` and `fields: []` in backticks, which a drawn echo may render as
 *  code, so the count reads the plain clause before the first dash. */
const NOTE_REMINDER_OPENS = NOTE_REMINDER.split(" — ")[0] ?? NOTE_REMINDER;

Then(
  "the agent was reminded to check its note {int} time(s)",
  async function (this: OlaiWorld, times: number) {
    await remindedExactly(this, NOTE_REMINDER_OPENS, times);
  },
);

// ── the node agent's own sessions, in the panel header's pill ─────────

const PAST = selector(PLUGIN_TESTID.chatPastSessions);
const PAST_SESSION = selector(PLUGIN_TESTID.chatPastSession);
const FRESH = selector(PLUGIN_TESTID.chatFreshSession);

Then(
  "the panel says this agent has had {int} past session(s)",
  async function (this: OlaiWorld, many: number) {
    const line = this.chat(PAST);
    await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.strictEqual(await line.getAttribute("data-count"), String(many));
  },
);

Then("the past sessions hold {string}", async function (this: OlaiWorld, title: string) {
  await this
    .chat(PAST_SESSION, { hasText: title })
    .first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/** WHAT THE FRESH SESSION SAYS, asserted as words: the label is the whole
 *  reason the gesture is safe to press, so it is the feature rather than its
 *  paint. It is the BUTTON'S OWN NAME now rather than a `title` — the drawn
 *  words plus an sr-only run saying where the memory stays — so a reader who
 *  never hovers gets the same promise a pointer does. */
Then(
  "the panel offers a fresh session, saying {string}",
  async function (this: OlaiWorld, words: string) {
    const fresh = this.chat(FRESH).first();
    await fresh.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    const says = (await fresh.innerText()).replace(/\s+/g, " ").trim();
    assert.ok(
      says.includes(words),
      `the fresh session to say ${JSON.stringify(words)}, and it says ${JSON.stringify(says)}`,
    );
    assert.equal(
      await fresh.getAttribute("title"),
      null,
      "the fresh session still wears a native tooltip beside this app's own",
    );
  },
);

/** PRESS THE AGENT LINE'S FRESH SESSION — the one gesture that re-points a
 *  node's property, through the confirmation that is the whole reason it is
 *  safe to press.
 *
 *  THE CONFIRM GROUP IS NAMED, and that is not decoration: the refusal body
 *  below the line now carries a *Start fresh chat* of its own — one press, no
 *  question, because a chat the engine has no record of cannot be moved to
 *  earlier chats. Two buttons with one name are on screen together whenever
 *  that body is drawn, so an unscoped `getByRole` would be ambiguous exactly
 *  where the trap scenarios live. */
const confirmFresh = async (world: OlaiWorld) => {
  await world.frontLane().getByRole("group", { name: "Confirm fresh start", exact: true })
    .getByRole("button", { name: "Start fresh chat", exact: true }).click();
};

When("I start a fresh session", async function (this: OlaiWorld) {
  const fresh = this.chat(FRESH);
  await fresh.first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await fresh.first().click();
  await confirmFresh(this);
});

/** PRESS THE FRESH SESSION AND NAME THE ENGINE — the multi-engine form of the
 *  same gesture: with several engines installed the pill opens the engine
 *  menu, and this step picks one from it by the name a person sees. Relies on
 *  the menu being a real Kobalte menu of `menuitem` rows, so it is the engine
 *  `{string}` is expected to appear as. */
When("I start a fresh session with {string}", async function (this: OlaiWorld, engine: string) {
  const fresh = this.chat(FRESH);
  await fresh.first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await fresh.first().click();
  await this.wholeWindow().locator(selector(PLUGIN_TESTID.agentEngineMenu)).getByRole("menuitem", { name: engine, exact: true }).click();
  await confirmFresh(this);
});

/** PRESS THE CLOSE sentinel in the agent line — the gesture that takes the
 *  node's tie off. Nothing re-files the conversation: it stays in the
 *  engine's own store, and the node becomes a PLAIN row again, so the release
 *  is read where a plain row shows it: the start pill replacing the fold. */
When("I press the close-agent control", async function (this: OlaiWorld) {
  const close = this.chat(selector(PLUGIN_TESTID.chatCloseAgent));
  await close.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await close.click();
  await startFor(this, "install").waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/** WHAT THE CLOSE CONTROL SAYS IT WILL DO — its own name, which is the word
 *  on it plus the sentence only a reader and the tip get (`../../src/browser/
 *  agents/closing.ts`). VERBATIM, because the whole point of the sentence is
 *  the loss it names: the tie comes off, and nothing lists that conversation
 *  afterwards. */
Then("the close control says {string}", async function (this: OlaiWorld, words: string) {
  const close = this.chat(selector(PLUGIN_TESTID.chatCloseAgent));
  await close.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const says = (await close.innerText()).replace(/\s+/g, " ").trim();
  assert.strictEqual(says, words);
  assert.equal(await close.getAttribute("title"), null);
});

/** A conversation no node claims has no sessions control at all — the header
 *  offers its own history only where there IS one, and the way to every other
 *  stored conversation is the sidebar. Waited for rather than read once: the
 *  panel is drawn before `bound` has arrived, and the claim is about where it
 *  settles. */
Then("the panel offers no sessions of its own", async function (this: OlaiWorld) {
  await this.chat(CHAT_INPUT).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(
    async () => (await this.chat(CHAT_SESSIONS).count()) === 0,
    "the panel to offer no sessions control",
  );
});

/** WHAT THE PANEL REFUSED, where a person is looking — the panel's own
 *  talk-back at the foot of the transcript, which is where a verb's refusal has
 *  always landed (`chat/state.ts`'s `verb`). Its own step here because the
 *  claim is about a refusal reaching the reader at all: the door that raised it
 *  is a list that has already dismissed itself. */
Then(
  "the panel refuses, saying {string}",
  async function (this: OlaiWorld, words: string) {
    const line = this.chat(selector(PLUGIN_TESTID.chatRefused));
    await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.ok(
      (await line.innerText()).replaceAll("\n", " ").includes(words),
      `the panel to refuse saying ${JSON.stringify(words)}, and it says ` +
        JSON.stringify((await line.innerText()).replaceAll("\n", " ")),
    );
  },
);

/** WHOSE CONVERSATION THE PANEL IS IN, off the header's own line
 *  (`PLUGIN_TESTID.chatNode`) — the node agent, by the title a person reads it
 *  under rather than by its id.
 *
 *  Its own step because of the one place it is asserted from: a REFUSED open,
 *  where the panel has no conversation at all and used to have no node either.
 *  The node is what draws that agent's session control, which is the only way
 *  out of a conversation the engine has lost — so "the header still names the
 *  agent" is the claim the way out stands on, and it is worth making before
 *  pressing anything. */
export const panelHeaderNamesNodeAgent = async (world: OlaiWorld, title: string): Promise<void> => {
  assert.ok(world.activeAgent);
  const id = world.nodeId(world.activeAgent);
  const line = world.frontLane().locator(`${selector(PLUGIN_TESTID.agentFold)}${attr("data-agent", id)}`);
  // THE PAGE'S AGENT LINE: in its head on a node's page and a phone's chat
  // page, the status bar on the composer of a desktop chat page. IN THE TAB
  // IN FRONT, like the fold above: a chat's own tab drawn behind it holds a
  // page head and a title too, and the panel a person reads is the front one.
  const agentLine = world.frontLane().locator(`${selector(PLUGIN_TESTID.agentPageHead)}${attr("data-agent", id)}, ${selector(PLUGIN_TESTID.agentPageFoot)}${attr("data-agent", id)} ${selector(PLUGIN_TESTID.chatStatusBar)}`).first();
  // The conversation's two page faces name their subject in one line each:
  // the node's own page heads with the node's title, and the chat's own page
  // heads with the name of the item the chat belongs to.
  const titled = world.frontLane().locator(`${ZOOM_TITLE}, ${selector(PLUGIN_TESTID.chatPageTitle)}`).first();
  await world.waitUntil(
    async () => (await line.count()) > 0
      ? (await line.getAttribute("aria-label")) === title
      : await agentLine.isVisible() && oneLine(await titled.innerText()) === title,
    `the panel header to name the node agent ${JSON.stringify(title)}`,
  );
};

Then(
  "the panel header names the node agent {string}",
  async function (this: OlaiWorld, title: string) {
    await panelHeaderNamesNodeAgent(this, title);
  },
);

When("I open the past session {string}", async function (this: OlaiWorld, title: string) {
  const row = this.chat(PAST_SESSION, { hasText: title }).first();
  const session = await row.getAttribute("data-session-id");
  assert.ok(session);
  await row.click();
  await this.waitUntil(async () =>
    await this.chat(selector(PLUGIN_TESTID.chatPanel)).getAttribute("data-session-id") === session,
    "the selected past conversation to open",
  );
});

Then("the past session {string} is selected", async function (this: OlaiWorld, title: string) {
  const row = this.chat(PAST_SESSION, { hasText: title }).first();
  await this.waitUntil(async () => await row.getAttribute("data-current") === "true", "the past conversation to be selected");
  assert.ok(await row.isDisabled());
});

When("I return to the node agent's current session", async function (this: OlaiWorld) {
  const button = this.chatRoot().getByRole("button", { name: "Back to current chat ↩", exact: true });
  const session = await button.getAttribute("data-session-id");
  assert.ok(session);
  await button.click();
  await this.waitUntil(async () => {
    const panel = this.chat(selector(PLUGIN_TESTID.chatPanel));
    return await panel.getAttribute("data-session-id") === session
      && await panel.getAttribute("data-status") === "idle";
  }, "the node's current conversation to be ready");
});

const notedSessions = new WeakMap<OlaiWorld, Map<string, string>>();
When("I remember this conversation as {string}", async function (this: OlaiWorld, name: string) {
  const panel = this.chat(selector(PLUGIN_TESTID.chatPanel));
  await this.waitUntil(async () => await panel.getAttribute("data-status") === "idle", "the conversation to be ready");
  const id = await panel.getAttribute("data-session-id");
  assert.ok(id);
  const sessions = notedSessions.get(this) ?? new Map<string, string>();
  sessions.set(name, id);
  notedSessions.set(this, sessions);
});

Then("the panel is in the remembered conversation {string}", async function (this: OlaiWorld, name: string) {
  const id = notedSessions.get(this)?.get(name);
  assert.ok(id, `no conversation remembered as ${name}`);
  await this.waitUntil(async () => {
    const panel = this.chat(selector(PLUGIN_TESTID.chatPanel));
    return await panel.getAttribute("data-session-id") === id
      && await panel.getAttribute("data-status") === "idle";
  }, `the panel to open ${name}`);
});

Then("the panel is ready in a new conversation after {string}", async function (this: OlaiWorld, name: string) {
  const previous = notedSessions.get(this)?.get(name);
  assert.ok(previous, `no conversation remembered as ${name}`);
  // Clicking fresh starts an asynchronous switch. Idle on its own can still
  // describe the old conversation; require the new identity before typing.
  await this.waitUntil(async () => {
    const panel = this.chat(selector(PLUGIN_TESTID.chatPanel));
    const current = await panel.getAttribute("data-session-id");
    return current !== null && current !== "" && current !== previous
      && await panel.getAttribute("data-status") === "idle";
  }, "the fresh conversation to replace the old one and become ready");
});

Then("the panel is in the working conversation {string}", async function (this: OlaiWorld, name: string) {
  const id = notedSessions.get(this)?.get(name);
  assert.ok(id, `no conversation remembered as ${name}`);
  await this.waitUntil(async () => {
    const panel = this.chat(selector(PLUGIN_TESTID.chatPanel));
    return await panel.getAttribute("data-session-id") === id
      && await panel.getAttribute("data-status") === "thinking";
  }, `the panel to show the running conversation ${name}`);
});

/** THE HOLD IS ON THE FRESH START'S OWN OPEN: the agent takes the marker as it
 *  reads it at `session/new`, and the first chat was opened before the marker
 *  was armed, so the only open that can have taken it is the fresh start's. */
Then("the fresh start's own open is held", async function (this: OlaiWorld) {
  await this.waitUntil(async () => !existsSync(join(this.scratch(), MARKER.holdOpen)),
    "the fresh start's open to reach the agent and wait there");
});

/** WHAT THE HOLD SHOWS while a message waits for the conversation a fresh
 *  start is opening: the old conversation reads as starting, with my message
 *  on its way, and the line by the box says so in the words a boot has. A
 *  check of what the old conversation holds waits on this first, so it reads
 *  after the send has been dealt with rather than before. */
Then("the old box says the agent is starting, with my message waiting", async function (this: OlaiWorld) {
  const panel = this.chat(selector(PLUGIN_TESTID.chatPanel));
  await this.waitUntil(async () => await panel.getAttribute("data-status") === "booting"
    && Number(await panel.getAttribute("data-pending-sends")) > 0,
  "the old conversation to read as starting, with a message waiting");
  const busy = this.chat(selector(PLUGIN_TESTID.chatBusy)).first();
  await busy.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.match(await busy.innerText(), /^Starting\b/, "what the line by the box says while a message waits");
});

/** WHAT THE OLD CONVERSATION HOLDS, read where it is: still on the page while
 *  the fresh start is held, with no message of mine reading `text`. */
Then("the conversation {string} holds no message {string}", async function (this: OlaiWorld, name: string, text: string) {
  const id = notedSessions.get(this)?.get(name);
  assert.ok(id, `no conversation remembered as ${name}`);
  const panel = this.chat(selector(PLUGIN_TESTID.chatPanel));
  assert.equal(await panel.getAttribute("data-session-id"), id, `${name} is no longer on the page`);
  assert.equal(await panel.locator(selector(PLUGIN_TESTID.chatMine)).filter({ hasText: text }).count(), 0,
    `${name} holds my message ${JSON.stringify(text)}`);
});

/** Two of my messages, the first above the second. */
Then("my messages {string} and {string} stand in that order", async function (this: OlaiWorld, first: string, second: string) {
  const said = await this.chat(selector(PLUGIN_TESTID.chatMine)).allInnerTexts();
  const at = [first, second].map((text) => said.findIndex((row) => row.includes(text)));
  assert.ok(at[0]! >= 0 && at[1]! > at[0]!, `my messages stand as ${JSON.stringify(said)}`);
});

Then("the panel has a different conversation from {string}", async function (this: OlaiWorld, name: string) {
  const id = notedSessions.get(this)?.get(name);
  assert.ok(id, `no conversation remembered as ${name}`);
  await this.waitUntil(async () => {
    const panel = this.chat(selector(PLUGIN_TESTID.chatPanel));
    const current = await panel.getAttribute("data-session-id");
    return current !== null && current !== id && await panel.getAttribute("data-status") === "idle";
  }, `a fresh conversation replacing ${name}`);
});

When("I press the fresh-session button position again", async function (this: OlaiWorld) {
  const button = this.chat(FRESH).first();
  const box = await button.boundingBox();
  assert.ok(box, "the pending fresh-session button must remain visible");
  // A physical repeat press must land even if the control is now disabled.
  await this.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
});

Then("the fresh-session request is pending", async function (this: OlaiWorld) {
  const button = this.chat(FRESH).first();
  await this.waitUntil(() => button.isDisabled(), "the fresh-session button to block repeat submissions");
  assert.equal(await button.getAttribute("aria-busy"), "true");
});

Then("the fresh-session control refuses {string} and allows retry", async function (this: OlaiWorld, text: string) {
  const refusal = this.chat(selector(PLUGIN_TESTID.chatFreshSaid));
  await refusal.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await refusal.innerText()).includes(text), "the fresh-session refusal to explain the failed request");
  await this.waitUntil(async () => !(await this.chat(FRESH).first().isDisabled()), "the fresh-session button to allow retry");
});

Then("the node session control counts {int} conversations", async function (this: OlaiWorld, count: number) {
  const button = this.chat(CHAT_SESSIONS);
  await this.waitUntil(async () => await button.getAttribute("data-count") === String(count), "the node's session count to reflect its current history");
});

Then("the agent {string} remains {string} across two idle deadlines", async function (this: OlaiWorld, node: string, standing: string) {
  assert.ok(this.fastNodeIdle, "this observation requires @node-idle-fast");
  const row = this.wholeWindow().locator(`${ROW}${attr("data-agent", this.nodeId(node))}`);
  const until = Date.now() + FAST_NODE_IDLE_MS * 2;
  do {
    assert.equal(await row.getAttribute("data-standing"), standing);
    await this.page.waitForTimeout(100);
  } while (Date.now() < until);
});

/** THE ROW'S FOLD, FOLDED. On master the press opened the chat in the same
 *  tab, so coming back to the outline found the fold the scenario had opened;
 *  a Chats press now opens the chat's own tab, whose outline may never have
 *  had the fold open. The standing is pressed only when it says the fold is
 *  open, and the claim is the fold gone either way. */
When("I fold node agent {string}", async function (this: OlaiWorld, node: string) {
  await returnToOutline(this, node);
  const standing = this.frontLane().locator(`${selector(PLUGIN_TESTID.agentStanding)}${attr("data-agent", this.nodeId(node))}`);
  await standing.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  if (await standing.getAttribute("aria-expanded") === "true") await this.press(standing);
  // GONE FROM THE WINDOW, which is the claim: no fold of this chat is drawn
  // anywhere a person could see it. Counted rather than waited on as one
  // element, since a tab behind may hold the row too.
  const fold = `${selector(PLUGIN_TESTID.agentFold)}${attr("data-agent", this.nodeId(node))}`;
  await this.waitUntil(async () => (await this.wholeWindow().locator(`${fold}:visible`).count()) === 0,
    `no fold of ${node} to be drawn`);
});

/** THE ROW'S OWN FACES, IN THE TAB IN FRONT. A press on a chat opens its own
 *  tab, and the tab it was pressed from is drawn still — so a face addressed
 *  across the whole window is two elements, neither of them wrong. */
const asideFor = (world: OlaiWorld, node: string) =>
  world.frontLane().locator(`${selector(PLUGIN_TESTID.agentStanding)}${attr("data-agent", world.nodeId(node))}`);
const startFor = (world: OlaiWorld, node: string) =>
  world.frontLane().locator(`${selector(PLUGIN_TESTID.agentStart)}${attr("data-agent", world.nodeId(node))}`);
Then("the aside on {string} stands {string}", async function (this: OlaiWorld, node: string, standing: string) {
  await this.waitUntil(async () => await asideFor(this, node).getAttribute("data-standing") === standing, "the aside standing to arrive");
});
Then("the aside on {string} reads {string}", async function (this: OlaiWorld, node: string, words: string) {
  assert.ok((await asideFor(this, node).innerText()).includes(words));
});
Then("the standing on {string} cannot be pressed", async function (this: OlaiWorld, node: string) {
  assert.ok(await asideFor(this, node).isDisabled());
});
When("I hover the agent start pill on {string}", async function (this: OlaiWorld, node: string) {
  await startFor(this, node).hover({ force: true });
});
When("I press the agent start pill on {string}", async function (this: OlaiWorld, node: string) {
  this.activeAgent = node;
  await this.press(startFor(this, node));
});
/** The same offer, taken with a thumb: no hover before it and no `force` on
 *  it, because a screen with no hover draws the pill rather than fading it in
 *  (`@olai/ui-primitives`'s `SHOWN_WITHOUT_HOVER`). */
/** THE OFFER, TAKEN BY A KEYBOARD: focus the pill and press Enter. The menu
 *  opens with the caret on its first entry, and Enter again starts that agent
 *  — one key per step, which is what #762 asked for. */
When("I press the agent start pill on {string} with the keyboard", async function (this: OlaiWorld, node: string) {
  this.activeAgent = node;
  const pill = startFor(this, node);
  await pill.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await pill.focus();
  await pressed(this, "Enter");
  await this.wholeWindow().locator(selector(PLUGIN_TESTID.agentEngineMenu)).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});
Then("the agent menu's first entry has the caret", async function (this: OlaiWorld) {
  const first = this.wholeWindow().locator(selector(PLUGIN_TESTID.agentEngineMenu)).getByRole("menuitem").first();
  await this.waitUntil(async () => first.evaluate((el) => el === document.activeElement), "the agent menu's first entry to have the caret");
});
/** A POINTER open leaves the caret on the panel, where the press put it. */
Then("no entry of the agent menu has the caret", async function (this: OlaiWorld) {
  const shown = this.wholeWindow().locator(selector(PLUGIN_TESTID.agentEngineMenu));
  await this.waitUntil(async () => shown.evaluate((el) => el === document.activeElement), "the agent menu's panel to hold the caret");
  const onEntry = await shown.getByRole("menuitem").evaluateAll((items) => items.some((one) => one === document.activeElement));
  assert.equal(onEntry, false, "a pointer open leaves the caret on the panel, not on an entry");
});

When("I tap the agent start pill on {string}", async function (this: OlaiWorld, node: string) {
  this.activeAgent = node;
  await this.press(startFor(this, node), "tap");
});
Then("the agent start pill on {string} is visible", async function (this: OlaiWorld, node: string) {
  await startFor(this, node).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.equal(await startFor(this, node).evaluate(el => getComputedStyle(el).opacity), "1");
});
Then("the agent start pill on {string} is absent", async function (this: OlaiWorld, node: string) {
  await startFor(this, node).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
});
Then("node agent {string} is unfolded", async function (this: OlaiWorld, node: string) {
  await this.frontLane().locator(`${selector(PLUGIN_TESTID.agentFold)}${attr("data-agent", this.nodeId(node))}`).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});
Then("the agent engine menu offers {string}", async function (this: OlaiWorld, engine: string) {
  await this.wholeWindow().locator(selector(PLUGIN_TESTID.agentEngineMenu)).getByRole("menuitem", { name: engine, exact: true }).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

When("I type the binding for remembered conversation {string} into the property editor", async function (this: OlaiWorld, name: string) {
  const id = notedSessions.get(this)?.get(name);
  assert.ok(id, `no conversation remembered as ${name}`);
  const editor = this.frontLane().locator(PROP_EDIT);
  await editor.fill(`claude:${id}`);
  await editor.press("Enter");
});

/** NAMING A CONVERSATION ON A ROW BY HAND, in the boxes the `+` at the end of
 *  a property run opens: the key, then the engine and the conversation this
 *  scenario watched being made. The recovery a person has after closing an
 *  agent — nothing files a freed conversation anywhere, and the engine still
 *  has it, so writing the tie again is the whole of going back to it. */
When("I name the chat tie of remembered conversation {string} on {string}", async function (this: OlaiWorld, name: string, node: string) {
  const id = notedSessions.get(this)?.get(name);
  assert.ok(id, `no conversation remembered as ${name}`);
  const key = this.node(node).locator(PROP_EDIT_KEY).first();
  await key.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await key.fill("chat-agent-session");
  const editor = this.node(node).locator(PROP_EDIT).first();
  await editor.fill(`claude:${id}`);
  await editor.press("Enter");
});

Then("all bound node agents are asleep", async function (this: OlaiWorld) {
  await this.showSidebar();
  // EVERY ROW, the asleep ones included: they sit under the **Asleep** fold,
  // and a shut fold holds none of them.
  await this.waitUntil(async () => {
    await openAsleep(this);
    const standings = await this.wholeWindow().locator(`${ROSTER} ${ROW}`).evaluateAll(rows =>
      rows.map(row => row.getAttribute("data-standing")).filter(value => value !== "unbound"));
    return standings.length > 0 && standings.every(value => value === "asleep");
  }, "every bound node agent to remain asleep before a conversation is opened");
});

/**
 * A NODE TIED TO A CONVERSATION THE ENGINE ALREADY HAS — the one way into a
 * stored conversation, and the seeding step every scenario about one uses.
 *
 * Nothing files an engine's stored conversations any more: a conversation is
 * reachable because an ITEM names it, so the fixture names it the way a person
 * (or a `git pull`) would — `chat-agent-session: <engine>:<session>` on the
 * row, written into the served outline before the chat is opened. The press
 * that follows is an ordinary one: the roster row, or the node's own fold.
 *
 * WHICH SESSION a title means is the fake agent's own constant, and the four
 * fakes are named here rather than in each scenario: a feature says the words
 * a person reads in the picker, and nothing in it spells an id.
 */
const STORED_SESSIONS: Record<string, Record<string, string>> = {
  // `@olai/tests/agent/scripted-acp.ts`, which both claude and codex run.
  claude: { "the last conversation": "fake-stored-new", "an older conversation": "fake-stored-old" },
  codex: { "the last conversation": "fake-stored-new", "an older conversation": "fake-stored-old" },
  opencode: { "an opencode conversation": "ses_opencode_stored" },
  omp: { "an Oh My Pi conversation": "ses_omp_stored" },
  pi: { "a pi conversation": "pi_stored_session" },
  antigravity: { "an Antigravity conversation": "fake-agy-stored" },
};

Given(
  "node {string} in {string} is tied to the stored {string} conversation {string}",
  function (this: OlaiWorld, node: string, file: string, engine: string, title: string) {
    const session = STORED_SESSIONS[engine]?.[title];
    assert.ok(session, `no stored ${engine} conversation called ${JSON.stringify(title)}`);
    const id = this.nodeId(node);
    const rows = this.servedNodes(file);
    assert.ok(rows.some((row) => row.id === id), `no node "${node}" in ${file}`);
    this.writeServed(
      file,
      rows
        .map((row) =>
          JSON.stringify(
            row.id === id
              ? {
                ...row,
                custom: {
                  ...(row.custom as Record<string, unknown> | undefined),
                  "chat-agent-session": `${engine}:${session}`,
                },
              }
              : row,
          )
        )
        .join("\n"),
    );
  },
);

Then("the node {string} keeps the session {string} in file {string}", async function (this: OlaiWorld, name: string, session: string, file: string) {
  await this.waitUntil(async () => {
    const node = this.servedNodesSoFar(file).find(node => node.id === this.nodeId(name));
    return node !== undefined && Object.values(node.custom as Record<string, unknown>).includes(session);
  }, `${name} to keep ${session} in ${file}`);
});

/** The face the migration had — the sidebar's *Unassigned* row and the panel it
 *  opened — is gone from the app, so this is read as a name a person would
 *  see rather than through a test id nothing draws any more. */
Then("the Unassigned row and list are absent", async function (this: OlaiWorld) {
  await this.showSidebar();
  assert.equal(await this.wholeWindow().getByRole("button", { name: /^Unassigned/ }).count(), 0);
});

When("a terminal stores a conversation titled {string}", function (this: OlaiWorld, title: string) {
  const store = sessionStore(this.scratch());
  assert.ok(store.enabled, "the scenario must enable distinct disk sessions");
  store.prompt(store.newId(), title);
});

Then("node {string} still binds remembered conversation {string} in {string}", async function(this: OlaiWorld, node: string, name: string, file: string) {
  const id = notedSessions.get(this)?.get(name);
  assert.ok(id, `no conversation remembered as ${name}`);
  await this.waitUntil(async () => {
    const row = this.servedNodesSoFar(file).find(row => row.id === this.nodeId(node));
    return row !== undefined && Object.values(row.custom as Record<string, unknown>).some(value => typeof value === "string" && value.endsWith(`:${id}`));
  }, `${node}'s binding to remain on ${name}`);
});

/**
 * THE ENGINE LOSES A CHAT IT STILL NAMES — the second machine, reachable.
 *
 * A dot-file per session id in the served directory, read at the moment of the
 * `session/load` (`@olai/tests/agent/scripted-acp.ts`'s `missingHere`), so the
 * conversation stays in `session/list` — a row in past sessions a person can
 * press — and only the transcript behind it is unreadable. The agent answers
 * ACP's `-32002` for it, which is the one code the panel's *this chat isn't on
 * this machine* face is drawn out of.
 */
When("the engine has no record of the chat remembered as {string}", function (this: OlaiWorld, name: string) {
  const id = notedSessions.get(this)?.get(name);
  assert.ok(id, `no conversation remembered as ${name}`);
  writeFileSync(join(this.scratch(), `.agent-missing-${id}`), "");
});

/** ...AND FINDS IT AGAIN, which is what *Try again* exists for: a history
 *  volume that was not mounted a second ago answers the same `-32002` and then
 *  opens the chat on the very next press. */
When("the engine finds the chat remembered as {string} again", function (this: OlaiWorld, name: string) {
  const id = notedSessions.get(this)?.get(name);
  assert.ok(id, `no conversation remembered as ${name}`);
  rmSync(join(this.scratch(), `.agent-missing-${id}`), { force: true });
});

/** THE PROPERTY MOVED, asserted as a change rather than as a value: a fresh
 *  start mints an id nobody can write down in advance, and what the trap's way
 *  out owes is that the node no longer names the chat that could not be
 *  opened. Both halves — it names SOMETHING on the same engine, and it is not
 *  that one — because an `agent-session` that had merely been emptied would
 *  pass the second alone. */
Then(
  "the vault node {string} has property {string} naming a chat other than {string}",
  async function (this: OlaiWorld, name: string, key: string, was: string) {
    const file = await this.node(name).getAttribute("data-file");
    assert.ok(file);
    const engine = `${was.split(":")[0]}:`;
    await this.waitUntil(async () => {
      const node = this.servedNodes(file).find(row => row.id === this.nodeId(name));
      const value = (node?.custom as Record<string, unknown> | undefined)?.[key];
      return typeof value === "string" && value.startsWith(engine) && value !== was;
    }, `the stored property ${key} on ${name} to name a chat other than ${was}`);
  },
);

When("I begin opening the past session {string}", async function(this: OlaiWorld, title: string) {
  await this.chat(PAST_SESSION, { hasText: title }).click();
});

When("I request a fresh session without confirming", async function (this: OlaiWorld) {
  await this.chat(FRESH).first().click();
  await this.frontLane().getByRole("group", { name: "Confirm fresh start", exact: true }).waitFor({ state: "visible" });
});

/** What the confirmation says will happen — the sentence that makes the
 *  gesture safe to press, read where it is asked. */
Then("the fresh-session confirmation says {string}", async function (this: OlaiWorld, words: string) {
  const asking = this.frontLane().getByRole("group", { name: "Confirm fresh start", exact: true });
  await asking.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => oneLine(await asking.innerText()).includes(words),
    `the fresh-session confirmation to say ${JSON.stringify(words)}`);
});

When("I cancel the fresh session", async function (this: OlaiWorld) {
  await this.frontLane().getByRole("group", { name: "Confirm fresh start", exact: true }).getByRole("button", { name: "Cancel", exact: true }).click();
});

When("I confirm the fresh session", async function (this: OlaiWorld) {
  await this.frontLane().getByRole("button", { name: "Start fresh chat", exact: true }).click();
});

Then("the fresh-session confirmation is absent", async function (this: OlaiWorld) {
  await this.wholeWindow().getByRole("group", { name: "Confirm fresh start", exact: true }).waitFor({ state: "hidden" });
});

When("I request a fresh session with {string} without confirming", async function (this: OlaiWorld, engine: string) {
  await this.chat(FRESH).first().click();
  await this.wholeWindow().locator(selector(PLUGIN_TESTID.agentEngineMenu)).getByRole("menuitem", { name: engine, exact: true }).click();
  await this.frontLane().getByRole("group", { name: "Confirm fresh start", exact: true }).waitFor({ state: "visible" });
});

When("I open the fresh-session engine menu", async function (this: OlaiWorld) {
  await this.chat(FRESH).first().click();
  await this.wholeWindow().locator(selector(PLUGIN_TESTID.agentEngineMenu)).waitFor({ state: "visible" });
});
