/**
 * WHERE A PRESS ON A CHAT LANDS — the readings
 * `../features/a_press_goes_to_the_chat.feature` needs and that no step file
 * had.
 *
 * THE OTHER PRESS on a Chats row: `Alt` + click, which puts the conversation
 * in the pane to the RIGHT of the focused one instead of opening the chat's
 * desk where the reader is (`../../src/browser/agents/focus.ts`'s
 * `besideAgent`). It is the row's ordinary press with a modifier on it, so it
 * is spelled here as one — the same hover, the same reach, the same
 * `activeAgent`, so the chat vocabulary addresses whatever it opens.
 *
 * ...AND WHAT A PLAIN PRESS OPENS, said once. Every scenario whose subject is
 * something else — a key, a notification, the Say step — asserts the landing
 * through `the chat {string} is open as a press opens it` rather than spelling
 * the panes out, so what a press opens is described in one place.
 */
import { Then, When } from "@olai/tests/harness/runner.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import { selector } from "@olai/web/testlib";
import { attr, HYDRATION_TIMEOUT, PANE } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { revealChat } from "../chats_rows.ts";
import { chatPageConversationIsReady } from "./chat_page_steps.ts";

When("I show the Chats list", async function (this: OlaiWorld) {
  await this.showChats();
});

When("I alt-click the Chats row {string}", async function (this: OlaiWorld, name: string) {
  const row = await revealChat(this, this.nodeId(name));
  await row.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  this.activeAgent = name;
  await this.press(row, "click", ["Alt"]);
});

/**
 * THE CHAT'S OWN PAGE, ALONE: one pane showing the conversation with the
 * caret, and the conversation itself arrived. The chat becomes the one the
 * steps after this address.
 */
Then("the chat {string} is open as a press opens it", async function (this: OlaiWorld, name: string) {
  this.activeAgent = name;
  await this.waitUntil(
    async () => await this.frontLane().locator(`${PANE}:visible`).count() === 1,
    "the chat's own page to be the one pane",
  );
  await this.paneShows(0, `/chat/${this.nodeId(name)}`);
  await this.expectAttribute(`${PANE}${attr("data-pane", "0")}`, "data-pane-focused", "true", "pane 0");
  const here = this.frontLane().locator(`${selector(PLUGIN_TESTID.chatPage)}${attr("data-item", this.nodeId(name))}`);
  const foot = here.locator(selector(PLUGIN_TESTID.agentPageFoot));
  const about = here.locator(selector(PLUGIN_TESTID.chatAbout));
  await this.waitUntil(async () => await foot.count() > 0 || await about.isVisible().catch(() => false),
    "the chat page to draw its conversation or its door", HYDRATION_TIMEOUT);
  if (await foot.count() > 0) await chatPageConversationIsReady(this);
  else await about.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

/**
 * WHERE A PRESS THAT NAMES NO CHAT LANDED — a "needs you" notification's, or
 * `Cmd`/`Ctrl` + `J`'s. The focused pane shows this chat's own page, and the
 * steps after it address this chat because it is now `activeAgent`.
 */
Then("the chat in front is {string}", async function (this: OlaiWorld, name: string) {
  this.activeAgent = name;
  const focused = this.frontLane().locator(`${PANE}[data-pane-focused="true"]`).first();
  await this.waitUntil(
    async () => (await focused.getAttribute("data-href")) === `/chat/${this.nodeId(name)}`,
    `the focused pane to show the chat of ${JSON.stringify(name)}`,
  );
});
