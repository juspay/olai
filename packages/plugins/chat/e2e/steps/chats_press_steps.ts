/**
 * WHERE A PRESS ON A CHAT LANDS — the two readings
 * `../features/a_press_goes_to_the_chats_tab.feature` needs and that no step
 * file had.
 *
 * THE OTHER PRESS on a Chats row: `Alt` + click, which puts the conversation
 * in the pane to the RIGHT of the focused one instead of going to the chat's
 * own tab (`../../src/browser/agents/focus.ts`'s `besideAgent`). It is the
 * row's ordinary press with a modifier on it, so it is spelled here as one —
 * the same hover, the same reach, the same `activeAgent`, so the chat
 * vocabulary addresses whatever it opens.
 *
 * ...AND HOW MANY TABS ARE DRAWN WHERE NOBODY CAN SEE THEM. A restored tab is
 * an address until it is first shown, except for a tab whose page is an awake
 * chat: those are drawn hidden ahead of the press (`olai-plugin-tabs`'
 * `desks.ts`). `there are {int} live lanes` counts every lane; this counts
 * the ones drawn out of sight, which is the half of that claim that says the
 * drawing happened BEFORE anybody pressed the tab.
 */
import { Then, When } from "@olai/tests/harness/runner.ts";
import { selector } from "@olai/web/testlib";
import { attr, HYDRATION_TIMEOUT, PANE } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { chatRow } from "../chats_rows.ts";
import { TESTID as LAYOUT } from "olai-plugin-layout/testids";

const LANE = selector(LAYOUT.lane);

When("I alt-click the Chats row {string}", async function (this: OlaiWorld, name: string) {
  const row = await chatRow(this, this.nodeId(name));
  await row.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  this.activeAgent = name;
  await this.press(row, "click", ["Alt"]);
});

Then("there {word} {int} tab(s) drawn out of sight", async function (this: OlaiWorld, _are: string, count: number) {
  await this.waitUntil(
    async () => await this.wholeWindow().locator(`${LANE}${attr("data-lane-front", "false")}`).count() === count,
    `${count} tabs to be drawn out of sight`,
  );
});

/**
 * WHERE A PRESS THAT NAMES NO CHAT LANDED — a "needs you" notification's, or
 * `Cmd`/`Ctrl` + `J`'s. The step does TWO things, and its words say only the
 * first:
 *
 *   - the pair's RIGHT PANE (pane 1) shows this chat's page, which is the
 *     same claim `pane {int} is showing {string}` makes, made through the
 *     same assertion (`support/world.ts`'s `paneShows`);
 *   - the steps after it address this chat, because it is now `activeAgent`.
 */
Then("the chat in front is {string}", async function (this: OlaiWorld, name: string) {
  this.activeAgent = name;
  await this.paneShows(1, `/chat/${this.nodeId(name)}`);
});
