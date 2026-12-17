/**
 * THE CAPACITY FIXTURE, said once: nine tasks in one outline, and the chats a
 * scenario starts on them before the thing it is actually about.
 *
 * Eight awake chats is the pool's whole room, so every scenario about what
 * happens at the ninth one has to fill the first eight first — and filling
 * them was written out in full, six or eight lines a chat, a hundred times
 * across six features. None of those lines was the scenario's subject; all of
 * them had to be read to find the two that were.
 *
 * What is here is that backdrop and nothing else. The chat a scenario is ABOUT
 * — the ninth start, a start that is refused, a block that remembers a
 * conversation or presses a row — stays written out in the feature, where a
 * reader can see it.
 *
 * NO STEP BODY IS COPIED HERE. Each line a replaced block used to spell is the
 * exported body of the step that spells it, called in the order the block had
 * it: the row's menu and its entry from the outlines row, the outline from the
 * files row, the header, the fold, the question, the answer and the standing
 * from the chat row, the tab from the tabs row. A mode that read the panel
 * header reads it; one whose blocks never did, does not. That is why the
 * modes are a CLOSED set with an unknown one failing loudly rather than a
 * handful of flags: the step may not quietly grow a second behaviour.
 *
 * It lives in the harness rather than in a row's `e2e/` because no single row
 * owns it: the gesture it folds crosses four of them, and a row's steps may
 * not reach into another row's.
 */

import * as assert from "node:assert";
import { Given, When } from "@cucumber/cucumber";

import type { OlaiWorld } from "../support/world.ts";
import { attr, HYDRATION_TIMEOUT, PALETTE_INPUT, PALETTE_ITEM, POLL_TIMEOUT } from "../support/world.ts";
import { pressed } from "../support/settling.ts";

import { chatPageConversationIsReady } from "../../plugins/chat/e2e/steps/chat_page_steps.ts";
import {
  answeredExactlyOnce,
  askTheAgent,
  chatShowsAQuestion,
  closeTheAgentFold,
  nodeAgentFoldIsReady,
} from "../../plugins/chat/e2e/steps/chat_steps.ts";
import {
  agentStands,
  panelHeaderNamesNodeAgent,
} from "../../plugins/chat/e2e/steps/node_agents_steps.ts";
import { openOutline } from "../../plugins/files/e2e/steps/outline_list_steps.ts";
import {
  chooseFromNodeMenu,
  openNodeMenu,
} from "../../plugins/outlines/e2e/steps/menu_steps.ts";

/** One more than the pool's room, which is the whole point of the fixture. */
const TASKS = 9;

const nodeOf = (task: number): string => `task-${task}`;
const titleOf = (task: number): string => `capacity task ${task}`;
const messageOf = (task: number): string => `message for task ${task}`;

/** The outline itself — the same nine rows the features used to carry as a
 *  doc-string, written through the world's served-file writer, which is what
 *  `I rewrite {string} as:` does with the bytes a doc-string holds. */
const NINE_TASKS = Array.from(
  { length: TASKS },
  (_, at) =>
    JSON.stringify({ id: nodeOf(at + 1), ord: `a${at}`, title: titleOf(at + 1) }),
).join("\n");

Given('I rewrite "capacity.olai" as its nine tasks', function (this: OlaiWorld) {
  this.writeServed("capacity.olai", NINE_TASKS);
});

/** The start itself: the row's `•••`, chat's entry on it, and the panel it
 *  leaves behind — with the header read only where the blocks being folded
 *  read it, since a mode that added the claim would be asserting something
 *  those scenarios never did, and one that dropped it would be asserting less.
 */
const start = async (world: OlaiWorld, task: number, named: boolean): Promise<void> => {
  await openNodeMenu(world, nodeOf(task));
  await chooseFromNodeMenu(world, "Start an agent");
  if (named) await panelHeaderNamesNodeAgent(world, titleOf(task));
  await nodeAgentFoldIsReady(world);
};

/** A chat left holding a question, which is the one standing no reaper may
 *  take a seat from. */
const asking = async (world: OlaiWorld, task: number, named: boolean): Promise<void> => {
  await start(world, task, named);
  await askTheAgent(world, "askstrict");
  await chatShowsAQuestion(world);
};

/** ...and a chat that said its piece and was folded away: awake, quiet, and
 *  the oldest such seat when a ninth chat needs one. */
const answered = async (world: OlaiWorld, task: number): Promise<void> => {
  await start(world, task, true);
  await askTheAgent(world, messageOf(task));
  await answeredExactlyOnce(world, messageOf(task));
  await closeTheAgentFold(world);
};

/** Every way a backdrop chat is started, by the words the feature says. */
const MODES: Readonly<
  Record<string, (world: OlaiWorld, task: number) => Promise<void>>
> = {
  "asking a question": async (world, task) => {
    await asking(world, task, true);
  },
  // The same block in the two scenarios whose chats were started without the
  // header ever being read. Its own entry rather than a flag on the one
  // above, so neither run can silently gain or lose that claim.
  "asking a question, the header unread": async (world, task) => {
    await asking(world, task, false);
  },
  "asking a question it stands waiting on": async (world, task) => {
    await asking(world, task, true);
    await agentStands(world, nodeOf(task), "needs-you");
  },
  "answered, with its fold closed": answered,
  "answered, with its fold closed, away to the yard and back": async (world, task) => {
    await answered(world, task);
    await openOutline(world, "yard.olai");
    await openOutline(world, "capacity.olai");
  },
  "answered, with its fold closed, then its chat page and Back": async (
    world,
    task,
  ) => {
    await answered(world, task);
    await pressed(world, "ControlOrMeta+k");
    const box = world.wholeWindow().locator(PALETTE_INPUT);
    await box.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    await box.fill("Agents");
    await world.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", `agent-${nodeOf(task)}`)}`).click();
    world.activeAgent = nodeOf(task);
    await chatPageConversationIsReady(world);
    await world.page.goBack();
    await world.waitForFrame();
  },
};

/**
 * THE STEP'S OWN KILL ENVELOPE, and nothing else is widened by it.
 *
 * Cucumber's default (`support/world.ts`) is one step's worth: the widest wait
 * a step makes, with a guard above it. This step runs a whole block per task,
 * so its envelope is that same shape once per task the fixture holds. Every
 * wait inside it keeps the deadline its own step had — this only stops the
 * runner killing the step while those are still running.
 */
const EVERY_TASK_TIMEOUT = TASKS * (HYDRATION_TIMEOUT + POLL_TIMEOUT);

When(
  "I start chats on tasks {int} to {int}, each {string}",
  { timeout: EVERY_TASK_TIMEOUT },
  async function (this: OlaiWorld, from: number, to: number, mode: string) {
    const each = MODES[mode];
    assert.ok(
      each,
      `no capacity chat is started by ${JSON.stringify(mode)} — the ways are ${
        JSON.stringify(Object.keys(MODES))
      }`,
    );
    assert.ok(
      from >= 1 && to <= TASKS && from <= to,
      `tasks ${from} to ${to} are not inside the ${TASKS} this fixture writes`,
    );
    for (let task = from; task <= to; task++) await each(this, task);
  },
);
