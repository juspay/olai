/**
 * THE SWITCH CLOCK — how long a press on a **Chats** row takes to put that
 * chat in front, read in the page rather than from the test runner, so the
 * round trip to Playwright is not in the number.
 *
 * It starts at `pointerdown` on the row, read in a capture listener with
 * `performance.now()`, and stops on the animation frame AFTER the first frame
 * in which all three of these hold:
 *
 * 1. the pressed row is `aria-current="page"`;
 * 2. the lane in front holds that chat's page (`data-item`);
 * 3. that page's newest transcript row is inside the viewport — a row of the
 *    conversation, never a waiting state, which draws no transcript row.
 *
 * The third is what a person waits for, and a frame that drew the page's
 * waiting state first cannot stop the clock early: there is no row in it.
 *
 * A step learns which build it is timing from `OLAI_E2E_SOLID` (`support/
 * solid_diagnostics.ts`), and says so on every line it prints.
 */
import assert from "node:assert/strict";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { selector } from "@olai/web/testlib";
import { attr } from "@olai/tests/harness/selectors.ts";
import { expectedClient } from "@olai/tests/harness/solid_diagnostics.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import { TESTID } from "../../src/testids.ts";
import { TESTID as LAYOUT } from "olai-plugin-layout/testids";

const ROSTER = selector(TESTID.agentRoster);
const ROW = selector(TESTID.agentRow);

/** The names a step was given, one comma-separated list. */
const names = (list: string): ReadonlyArray<string> => list.split(",").map((one) => one.trim()).filter((one) => one !== "");

/** One press on a Chats row, timed by the clock above. */
const timePress = async (world: OlaiWorld, name: string): Promise<number> => {
  const key = world.nodeId(name);
  const row = world.page.locator(`${ROSTER} ${ROW}${attr("data-agent", key)}`);
  await row.waitFor({ state: "visible" });
  await world.intoReach(row);
  const point = await row.boundingBox();
  assert.ok(point, `the Chats row for ${name} has no box`);
  await world.page.evaluate(({ row, lane, page, entry, key }) => {
    const clock = Promise.withResolvers<number>();
    Object.assign(window, { switchClock: clock.promise });
    document.addEventListener("pointerdown", () => {
      const start = performance.now();
      const ready = (): boolean => {
        if (document.querySelector(row)?.getAttribute("aria-current") !== "page") return false;
        const shown = document.querySelector(`${lane}[data-lane-front="true"] ${page}[data-item="${CSS.escape(key)}"]`);
        if (shown === null) return false;
        const rows = shown.querySelectorAll(entry);
        const newest = rows[rows.length - 1];
        if (newest === undefined) return false;
        const box = newest.getBoundingClientRect();
        return box.height > 0 && box.bottom > 0 && box.top < innerHeight;
      };
      const tick = (): void => {
        if (performance.now() - start > 30_000) { clock.reject(new Error(`the switch to ${key} did not finish in 30s`)); return; }
        if (ready()) requestAnimationFrame(() => clock.resolve(performance.now() - start));
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { once: true, capture: true });
  }, {
    row: `${ROSTER} ${ROW}[data-agent="${key}"]`,
    lane: selector(LAYOUT.lane),
    page: selector(TESTID.chatPage),
    entry: selector(TESTID.chatEntry),
    key,
  });
  await world.page.mouse.click(point.x + point.width / 3, point.y + point.height / 2);
  const elapsed = await world.page.evaluate(() => Reflect.get(window, "switchClock") as Promise<number>);
  // THE POINTER LEAVES THE ROW, as a hand does after a press: a pointer left
  // resting on a Chats row opens that chat's link card over the rows below
  // it, and the next press would land on the card.
  await world.page.mouse.move(1, 1);
  return elapsed;
};

/** The summary of one round: its samples in order, the median, and the 19th
 *  fastest of 20 — the one number a round is judged by. */
const summary = (samples: ReadonlyArray<number>) => {
  const sorted = samples.toSorted((a, b) => a - b);
  const at = (fraction: number) => sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)]!;
  return { samples: sorted, medianMs: at(0.5), p95Ms: at(0.95) };
};

/** ONE PRESS ON EACH, timed and printed as one case: for a chat with no tab
 *  of its own yet, this is the press that opens it. */
When("I time one press on each of the Chats rows {string} as {string}", { timeout: 600_000 }, async function (this: OlaiWorld, list: string, label: string) {
  await this.showSidebar();
  const samples: number[] = [];
  for (const name of names(list)) samples.push(await timePress(this, name));
  console.log(`chat-switch-benchmark ${JSON.stringify({ case: label, build: expectedClient() ?? "unset", rows: 300, samples })}`);
});

/** THE MARK THE LIST WEARS for how many awake chats have their page drawn in
 *  some tab, in front or hidden: what a reload waits on before restored tabs
 *  count as drawn ahead of time. */
Then("the Chats list has {int} awake chats drawn", async function (this: OlaiWorld, count: number) {
  await this.showSidebar();
  await this.waitUntil(async () => await this.page.locator(ROSTER).getAttribute("data-drawn-chats") === String(count),
    `the Chats list to have ${count} awake chats drawn`, 60_000);
});

/**
 * ROUNDS OF PRESSES GOING ROUND THE CHATS, each timed. The fastest round is
 * the one reported as judged, because a busy machine only ever adds time; all
 * rounds are printed. Nothing is asserted here but that every press finished.
 */
Then(
  "I time {int} rounds of {int} presses going round the Chats rows {string} as {string}",
  { timeout: 600_000 },
  async function (this: OlaiWorld, rounds: number, presses: number, list: string, label: string) {
    await this.showSidebar();
    const order = names(list);
    const all = [];
    for (let round = 0; round < rounds; round++) {
      const samples: number[] = [];
      for (let press = 0; press < presses; press++) samples.push(await timePress(this, order[press % order.length]!));
      all.push(summary(samples));
    }
    const judged = all.toSorted((a, b) => a.p95Ms - b.p95Ms)[0]!;
    console.log(`chat-switch-benchmark ${JSON.stringify({
      case: label, build: expectedClient() ?? "unset", rows: 300, chats: order.length,
      medianMs: judged.medianMs, p95Ms: judged.p95Ms, judged: judged.samples,
      rounds: all.map((one) => ({ medianMs: one.medianMs, p95Ms: one.p95Ms })),
    })}`);
  },
);
