import assert from "node:assert/strict";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import { selector } from "@olai/web/testlib";
import {
  attr,
  NODE_GUTTER,
  NODE_MENU,
  NODE_MENU_ITEM,
  NODE_MENU_PANEL,
  POLL_TIMEOUT,
  HYDRATION_TIMEOUT,
  CHAT_PANEL,
  CHAT_INPUT,
  PANE,
  PANE_CLOSE,
  PANE_HEADER,
  PANE_TAB,
  ZOOM_TITLE,
} from "@olai/tests/harness/world.ts";
import {
  CHAT_SESSION_LIST,
  CHAT_SESSIONS,
  CHAT_TRANSCRIPT,
} from "../selectors.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";
import { CHATS_ROSTER, CHATS_ROW, revealChat } from "../chats_rows.ts";

const fold = (world: OlaiWorld, node: string) => world.frontLane().locator(`${selector(PLUGIN_TESTID.agentFold)}${attr("data-agent", world.nodeId(node))}:visible`);
const marginOf = (world: OlaiWorld, node: string) => world.frontLane().locator(`${selector(PLUGIN_TESTID.chatMargin)}${attr("data-agent", world.nodeId(node))}`);
const standing = (world: OlaiWorld, node: string) => world.node(node).locator(`${selector(PLUGIN_TESTID.agentStanding)}${attr("data-agent", world.nodeId(node))}`);

/**
 * A CONVERSATION HAS TWO FACES, and a scenario that opened its agent from a
 * Chats row, the palette or a permalink is looking at the second one: the
 * chat's own page (`/chat/<item>`), which IS the conversation. The fold lives
 * on the node's row in its outline.
 *
 * A fold VERB therefore comes back to the outline first, through the sidebar's
 * own row for the file the page says the node is written in — in the same tab,
 * so drafts and folds survive. Reading readiness never navigates.
 *
 * The node's OWN page (`/zoom/#id`) is a conversation face too: it draws the
 * same page head, and a scenario that zoomed into a node is on it.
 */
const chatPageOf = (world: OlaiWorld, node: string) =>
  world.frontLane().locator(`${selector(PLUGIN_TESTID.chatPage)}${attr("data-item", world.nodeId(node))}`);

/** IN THE FRONT LANE, like every other face step: a press in the window may
 *  leave another page behind it, and a conversation found there is one nobody
 *  is looking at. */
export const onConversationPage = async (world: OlaiWorld, node: string) =>
  (await world.frontLane().locator(`${ZOOM_TITLE}${attr("data-node-id", world.nodeId(node))}`).count()) > 0
  || (await chatPageOf(world, node).count()) > 0;

/** The file the page in front says it is about: the pane's own drawn file on a
 *  node's zoom page, and the chat page's mono line — the outline the node is
 *  written in — on a chat page, which draws no breadcrumb at all. */
const fileBehind = async (world: OlaiWorld, node: string): Promise<string | null> => {
  const page = chatPageOf(world, node);
  if (await page.count() > 0) return (await page.locator(selector(PLUGIN_TESTID.chatPageWhere)).innerText()).trim();
  // The file the PANE says it is drawing, not the crumb in slot #0: the first
  // crumb is navigation's layout, and a leading one would move it.
  return await world.frontLane().locator(`${PANE}[data-pane-focused="true"]`).first().getAttribute("data-drawn-file");
};

/** EITHER FACE OF THE PAIR a press on a chat opens, as a selector: the
 *  subject's zoom page and the chat's own page. */
const conversationFace = (world: OlaiWorld, node: string) =>
  `:is(${ZOOM_TITLE}${attr("data-node-id", world.nodeId(node))}, ${selector(PLUGIN_TESTID.chatPage)}${attr("data-item", world.nodeId(node))})`;

/**
 * THE OTHER PANES AROUND A CONVERSATION, PUT AWAY — so that the outline can be
 * what the front lane SHOWS, rather than a third thing beside it.
 *
 * An *Open beside* press puts the chat in a pane beside the one the caret is
 * in. The node's zoom page draws the same row, with the same standing control
 * and the same fold under it, so the front lane would hold the row twice and
 * every step asking for "the fold of kitchen" would be asking a question with
 * two answers.
 *
 * THE × ON THE PANE'S HEADER is what a person has for a pane they are done
 * with, and it is the gesture to use here rather than opening the outline in
 * a tab of its own: a fold is remembered by the tab it was opened in, and the
 * scenarios this door serves go on to press the fold the press left open.
 *
 * Only the conversation's OWN faces are closed — a pane a scenario put beside
 * the outline on purpose is left where it is — and never the LAST pane, which
 * the app refuses to close: the one that survives is the one the press below
 * takes back to the outline.
 *
 * A PHONE draws one pane at a time under a strip of pane tabs, with no × on a
 * header; there the pane is brought in front with its pane tab and closed
 * with the close chord, which is that layout's verb for it.
 */
const closeTheFacesBeside = async (world: OlaiWorld, node: string) => {
  const panes = world.frontLane().locator(PANE);
  for (let left = await panes.count(); left > 1; left = await panes.count()) {
    const face = panes.filter({ has: world.wholeWindow().locator(conversationFace(world, node)) }).first();
    if (await face.count() === 0) return;
    const index = await face.getAttribute("data-pane");
    assert.ok(index !== null, `the pane drawing ${node}'s conversation does not say which it is`);
    const close = world.frontLane().locator(`${PANE_HEADER}${attr("data-pane", index)} ${PANE_CLOSE}`);
    if (await close.count() > 0) {
      await close.first().click();
    } else {
      const tab = world.frontLane().locator(`${PANE_TAB}${attr("data-pane", index)}`);
      if (await tab.count() === 0) return;
      await tab.click();
      await world.page.keyboard.press("ControlOrMeta+Shift+w");
    }
    await world.waitUntil(async () => await panes.count() < left,
      `the pane beside ${node}'s outline to close`);
  }
};

export const returnToOutline = async (world: OlaiWorld, node: string) => {
  if (!(await onConversationPage(world, node))) return;
  // Read where the node lives while the chat's page is still there to say so.
  const file = await fileBehind(world, node);
  assert.ok(file, `the page in front says nothing about where ${node} is`);
  // THE PAIR IS PUT AWAY FIRST, so that one pane is left to move. Closing
  // after the press below would be a race against it: the press lands a frame
  // or two later, and the pane closed in between is whichever half had not
  // changed yet — which left the chat's page alone in the tab.
  await closeTheFacesBeside(world, node);
  // THE SIDEBAR'S OWN ROW for that file, rather than a crumb: a chat page has
  // no breadcrumb — it belongs to one item, and the trail above a file it is
  // not drawing would be a trail to somewhere else. The press is in-app, so
  // this tab keeps its folds and its drafts. A tab that already held the
  // outline beside the chat needs no press at all — closing the chat's pane
  // left it showing — and the conversation's own face going is what says the
  // press landed.
  if (await onConversationPage(world, node)) {
    if (await world.crumbs().getByText(file, { exact: true }).count() > 0) {
      await world.crumbs().getByText(file, { exact: true }).first().click();
    } else if (await world.wholeWindow().locator(`${selector(PLUGIN_TESTID.room)}${attr("data-room", "files")}`).first().isVisible().catch(() => false)) {
      await world.showFiles();
      const link = world.outlineLink(file);
      await link.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
      await link.click();
    } else {
      // A phone's chat page has no bottom bar to reach Files through.
      await world.openDocument(file);
    }
    await world.waitUntil(async () => !(await onConversationPage(world, node)),
      `the outline to take the place of ${node}'s conversation in the front lane`,
      HYDRATION_TIMEOUT);
  }
  // THE DOOR PROMISES THE OUTLINE, not just an address: a step that presses
  // the row's history a frame later used to meet a tree (and a fold) still
  // being built. Wait for the row to be drawn, and — when the row says its
  // fold is open — for that fold's box to hold still across a frame.
  const control = standing(world, node);
  await control.waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
  if (await control.getAttribute("aria-expanded") === "true"
    && await world.frontLane().locator(selector(PLUGIN_TESTID.chatMargin)).count() === 0) {
    const box = world.frontLane().locator(`${selector(PLUGIN_TESTID.agentFold)}${attr("data-agent", world.nodeId(node))}`);
    await box.waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
    await world.waitUntil(async () => {
      const before = await box.boundingBox();
      await world.waitForFrame();
      const after = await box.boundingBox();
      return before !== null && after !== null
        && before.x === after.x && before.y === after.y
        && before.width === after.width && before.height === after.height;
    }, `the fold of ${node} to hold still`, HYDRATION_TIMEOUT);
  }
};

/** Press a row that opens a conversation, then come back to its outline row
 *  with that conversation open under it — which is what the press did before
 *  a chat had a tab of its own, and what every scenario using this door goes
 *  on to read. The row's own fold is pressed open where the press left it
 *  folded: the face the press itself made went away with the pair.
 *
 *  A row whose agent is not bound has no conversation and no fold; this door
 *  still gets back to it, which is what the palette and menu steps want. */
export const openRowInOutline = async (world: OlaiWorld, row: Locator, node: string) => {
  await row.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await world.press(row);
  await world.waitUntil(() => onConversationPage(world, node),
    `the conversation's own page for ${node}`, POLL_TIMEOUT);
  await returnToOutline(world, node);
  const control = standing(world, node);
  if (await control.count() === 0) return;
  if (await control.getAttribute("data-standing") === "unbound") return;
  if (await control.getAttribute("aria-expanded") !== "true") await world.press(control);
  await world.waitUntil(async () => await fold(world, node).isVisible().catch(() => false) || await marginOf(world, node).count() > 0,
    `the conversation for ${node} in its fold or margin`, HYDRATION_TIMEOUT);
};

/** ...BY ITS ROSTER ROW, wherever **Chats** keeps it: a chat holding no seat
 *  is under the folded **Asleep** line, which this opens first
 *  (`../chats_rows.ts`'s `revealChat`). */
export const openAgentRowInOutline = async (world: OlaiWorld, node: string) => {
  await revealChat(world, world.nodeId(node));
  await openRowInOutline(world, world.wholeWindow().locator(`${CHATS_ROSTER} ${CHATS_ROW}${attr("data-agent", world.nodeId(node))}`), node);
};

/** The row's own standing control, pressed: the shared half of both doors
 *  below. A newly opened browser can draw the outline before its agent
 *  property face arrives, so the sidebar is used only when the row is
 *  absent. */
const pressTheFoldOpen = async (world: OlaiWorld, node: string) => {
  await world.waitForFrame();
  if (!(await world.node(node).isVisible())) await openAgentRowInOutline(world, node);
  const control = standing(world, node);
  await control.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const dozing = world.frontLane().locator(`${selector(PLUGIN_TESTID.chatMarginAsleep)}${attr("data-agent", world.nodeId(node))}`);
  const open = await fold(world, node).isVisible().catch(() => false)
    || await marginOf(world, node).count() > 0
    || await dozing.isVisible().catch(() => false);
  if (!open || await control.getAttribute("aria-expanded") !== "true") await world.press(control);
  await world.waitForFrame();
  const wide = await world.frontLane().locator(selector(PLUGIN_TESTID.pageMargin)).count() > 0;
  if (wide) {
    await world.waitUntil(async () => await marginOf(world, node).count() > 0 || await dozing.isVisible().catch(() => false),
      `the margin for ${node} to answer`, HYDRATION_TIMEOUT);
    if (await marginOf(world, node).count() === 0 && await dozing.isVisible().catch(() => false)) {
      await world.press(dozing);
      await world.waitUntil(async () => await marginOf(world, node).count() > 0, `the conversation for ${node} to wake`, HYDRATION_TIMEOUT);
    }
    return;
  }
  await fold(world, node).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
};

/** EITHER FACE OF THE CONVERSATION — the fold below its outline row, or its
 *  own page in a pane of the front lane (a restored layout, an *Open
 *  beside*). For a step that only needs the conversation to be addressable:
 *  a conversation is drawn once, so where a pane already holds its page the
 *  row's fold is one line saying so and there is nothing to unfold.
 *
 *  Asked of the page itself rather than of its agent line: on a desktop
 *  column that line is the status bar on the composer, and the head above it
 *  is drawn hidden. */
export const openFold = async (world: OlaiWorld, node: string) => {
  world.activeAgent = node;
  const drawn = async () => await chatPageOf(world, node).count() > 0;
  const inMargin = async () => await marginOf(world, node).count() > 0;
  if (await drawn() || await inMargin()) return;
  if (!(await world.node(node).isVisible())) await openAgentRowInOutline(world, node);
  if (await drawn() || await inMargin()) return;
  await pressTheFoldOpen(world, node);
  // EITHER FACE: a restored desk can arrive in the pane beside this row while
  // the press is in flight, and then the fold is that one line for good.
  await world.waitUntil(async () => await fold(world, node).isVisible() || await drawn() || await inMargin(),
    `a face for ${node}'s conversation`, HYDRATION_TIMEOUT);
};

/** ...AND THE FOLD ITSELF, for a scenario that is ABOUT the fold — what it
 *  holds, that it opens again mid-turn, what a sleeping pass wrote under the
 *  row. Those claims are made of the fold's own transcript, so a page face
 *  standing in for it would leave every one of them reading an empty
 *  locator: this one fails there instead. */
export const openFoldItself = async (world: OlaiWorld, node: string) => {
  world.activeAgent = node;
  await pressTheFoldOpen(world, node);
  await world.waitUntil(async () => await fold(world, node).isVisible().catch(() => false) || await marginOf(world, node).count() > 0,
    `the conversation for ${node} in its fold or margin`, HYDRATION_TIMEOUT).catch(() => {
      throw new Error(`no agent fold under ${node}'s row — this scenario is about the fold, and the conversation's page is not one`);
    });
};
/** THE FOLD ARRIVING ON ITS OWN, and this step only waits for it. The other
 *  fold steps ensure it by PRESSING the row's standing control, which is a
 *  toggle — so a scenario that has already asked the app to open the fold
 *  (`the start pill`, `Enter`) cannot use one of them: the app's open and the
 *  step's press can cross, and the press then shuts what just arrived. This
 *  clicks nothing and gives the start the suite's thirty-second limit. */
Given("the conversation on node agent {string} appears", async function(this: OlaiWorld, node: string) {
  await this.waitUntil(async () => await fold(this, node).isVisible().catch(() => false) || await marginOf(this, node).count() > 0,
    `the conversation for ${node} to appear`, HYDRATION_TIMEOUT);
});

Given("I open the {string} agent on node {string}", async function(this: OlaiWorld, engine: string, node: string) {
  this.activeAgent = node;
  const bound = standing(this, node);
  await this.waitUntil(async () => await bound.count() > 0 || await this.node(node).locator(`${selector(PLUGIN_TESTID.agentStart)}${attr("data-agent", this.nodeId(node))}`).count() > 0, "the node's agent controls to arrive", HYDRATION_TIMEOUT);
  if (await bound.count() > 0 && await bound.getAttribute("data-standing") !== "unbound") {
    await openFold(this, node);
    return;
  }
  const pill = this.node(node).locator(`${selector(PLUGIN_TESTID.agentStart)}${attr("data-agent", this.nodeId(node))}`).first();
  // The pill is an OFFER: on a phone it is in the row but not drawn until the
  // row is tapped, so a phone takes the row menu (a long press) instead.
  if (await pill.count() && await pill.isVisible()) {
    await this.press(pill);
    const menu = this.wholeWindow().locator(selector(PLUGIN_TESTID.agentEngineMenu));
    await this.waitUntil(async () => await menu.isVisible() || await fold(this, node).isVisible() || await marginOf(this, node).count() > 0, "a choice or the new conversation", HYDRATION_TIMEOUT);
    if (await menu.isVisible()) {
      // Scenarios name an engine by id or by its full display name. Neither
      // may substring-match another engine's absence sentence.
      await menu.locator(attr("data-engine", engine))
        .or(menu.getByRole("menuitem", { name: engine, exact: true })).click();
    }
  } else {
    const trigger = this.within(node, NODE_MENU);
    if (await trigger.isVisible()) await trigger.click({ force: true });
    // A phone draws no `•••`: a finger held on the row's OWN line opens its
    // menu — the gutter, as outlines' "I hold a finger on the node" does. The
    // node's whole box is the wrong target: with children, its middle is a
    // child's row, and the menu that opens is the child's.
    else await this.hold(this.within(node, NODE_GUTTER));
    const menu = this.wholeWindow().locator(NODE_MENU_PANEL);
    await menu.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    // One entry, however many agents: the verb itself with one, a submenu of
    // the agents with several (`data-action` is the bare `chat:start-agent`).
    // Read BEFORE the press: the one-agent entry shuts the menu it is in.
    const start = menu.locator(`${NODE_MENU_ITEM}${attr("data-action", "chat:start-agent", "^=")}`);
    await start.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    const opens = await start.getAttribute("data-action") === "chat:start-agent";
    await start.click();
    if (opens) {
      const sub = this.wholeWindow().locator(`${selector(PLUGIN_TESTID.nodeMenuSub)}${attr("data-sub", "chat:start-agent")}`);
      await sub.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
      await sub.locator(attr("data-action", `chat:start-agent-${engine}`))
        .or(sub.getByRole("menuitem", { name: engine, exact: true })).click();
    }
  }
  await this.waitUntil(async () => await fold(this, node).isVisible() || await marginOf(this, node).count() > 0 || await chatPageOf(this, node).count() > 0, "the new conversation", HYDRATION_TIMEOUT);
});
/** BACK TO THE CONVERSATION, whichever face it has: most scenarios that say
 *  this are on their way to the panel after a reload or a restart, and a
 *  conversation whose page a restored tab already holds has no fold to
 *  open. */
When("I unfold node agent {string}", async function(this: OlaiWorld, node: string) {
  await returnToOutline(this, node);
  await openFold(this, node);
});
/** ...AND THE FOLD ITSELF, for a scenario that is about the fold: it must end
 *  with a fold open under the row, and fails where the conversation's page
 *  stands in for one. */
When("I unfold node agent {string} under its row", async function(this: OlaiWorld, node: string) {
  await returnToOutline(this, node);
  await openFoldItself(this, node);
});
When("I use the fold on node {string}", async function(this: OlaiWorld, node: string) {
  await returnToOutline(this, node);
  await fold(this, node).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  this.activeAgent = node;
});
/** The face switch itself, named: fold verbs already say it; a scenario that
 *  needs a row (a menu, a sibling, a property) says it here. THE
 *  CONVERSATION'S outline, so the conversation is under its row when it
 *  ends: an outline reached from a chat's own tab may never have had the
 *  row's fold open. */
When("I return to the conversation's outline", async function(this: OlaiWorld) {
  assert.ok(this.activeAgent, "open a named node agent first");
  const node = this.activeAgent;
  await returnToOutline(this, node);
  const control = standing(this, node);
  if (await control.count() === 0 || await control.getAttribute("data-standing") === "unbound") return;
  if (await control.getAttribute("aria-expanded") !== "true") await this.press(control);
  await this.waitUntil(async () =>
    await fold(this, node).isVisible().catch(() => false) || await marginOf(this, node).count() > 0,
    `the conversation for ${node} in its fold or margin`, HYDRATION_TIMEOUT);
});
Then("the history picker on {string} is still open", async function(this: OlaiWorld, node: string) {
  const fold = this.frontLane().locator(`${selector(PLUGIN_TESTID.agentFold)}${attr("data-agent", this.nodeId(node))}`);
  const trigger = fold.locator(CHAT_SESSIONS);
  await trigger.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.equal(await trigger.getAttribute("aria-expanded"), "true", "the history picker shut under a roster frame");
  await fold.locator(CHAT_SESSION_LIST).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});
Then("node agent {string} is folded", async function(this: OlaiWorld, node: string) {
  await fold(this, node).waitFor({ state: "hidden", timeout: POLL_TIMEOUT });
});
Then("no agent fold is open", async function(this: OlaiWorld) {
  await this.waitUntil(async () => await this.frontLane().locator(`${selector(PLUGIN_TESTID.agentFold)}:visible`).count() === 0, "all conversation folds to be hidden");
});
Then("the fold on {string} holds its transcript and composer", async function(this: OlaiWorld, node: string) {
  const owned = fold(this, node);
  await owned.locator(CHAT_INPUT).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.equal(await owned.locator(CHAT_TRANSCRIPT).count(), 1);
  assert.equal(await owned.locator(CHAT_PANEL).count(), 1);
  assert.ok(await owned.evaluate((el, node) => el.closest(node.selector)?.getAttribute("data-node-id") === node.id,
    { selector: selector(PLUGIN_TESTID.node), id: this.nodeId(node) }));
});

When("I point at row {string} in outline {string}", async function(this: OlaiWorld, node: string, file: string) {
  await this.node(node).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.equal(await this.node(node).getAttribute("data-file"), file);
  await this.focusWithin(node, NODE_MENU);
  await this.waitUntil(async () => await this.node(node).getAttribute("data-focused") === "true", "the permalink to focus its row");
});
When("I press the standing on outline record {string}", async function(this: OlaiWorld, record: string) {
  await this.node(record).locator(selector(PLUGIN_TESTID.agentStanding)).click()
})
Then("only outline record {string} has an agent fold", async function(this: OlaiWorld, record: string) {
  assert.equal(await this.frontLane().locator(`${selector(PLUGIN_TESTID.agentFold)}:visible`).count(), 1)
  assert.equal(await this.node(record).locator(selector(PLUGIN_TESTID.agentFold)).count(), 1)
})
Then("both outline records {string} and {string} have an agent fold", async function(this: OlaiWorld, one: string, two: string) {
  for (const record of [one, two]) await this.node(record).locator(selector(PLUGIN_TESTID.agentFold)).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  assert.equal(await this.frontLane().locator(`${selector(PLUGIN_TESTID.agentFold)}:visible`).count(), 2)
})
