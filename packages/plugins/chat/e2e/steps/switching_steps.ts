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
import * as fs from "node:fs";
import * as path from "node:path";
import { MARKER } from "@olai/tests/harness/scripted.ts";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { selector } from "@olai/web/testlib";
import { attr } from "@olai/tests/harness/selectors.ts";
import { expectedClient } from "@olai/tests/harness/solid_diagnostics.ts";
import { CHAT_INPUT, CHAT_PANEL, FRONT_LANE, type OlaiWorld } from "@olai/tests/harness/world.ts";
import { TESTID } from "../../src/testids.ts";
import { TESTID as LAYOUT } from "olai-plugin-layout/testids";
import { CHAT_TOOL_FOLD } from "../selectors.ts";

const ROSTER = selector(TESTID.agentRoster);
const ROW = selector(TESTID.agentRow);

/** The names a step was given, one comma-separated list. */
const names = (list: string): ReadonlyArray<string> => list.split(",").map((one) => one.trim()).filter((one) => one !== "");

/** One press on a Chats row, timed by the clock above. */
const timePress = async (world: OlaiWorld, name: string): Promise<number> => {
  const key = world.nodeId(name);
  const row = world.wholeWindow().locator(`${ROSTER} ${ROW}${attr("data-agent", key)}`);
  await row.waitFor({ state: "visible" });
  await world.intoReach(row);
  const point = await row.boundingBox();
  assert.ok(point, `the Chats row for ${name} has no box`);
  await world.page.evaluate(({ row, front, page, entry, key }) => {
    const clock = Promise.withResolvers<number>();
    Object.assign(window, { switchClock: clock.promise });
    document.addEventListener("pointerdown", () => {
      const start = performance.now();
      const ready = (): boolean => {
        if (document.querySelector(row)?.getAttribute("aria-current") !== "page") return false;
        // THE PAGE IN FRONT AS THE ROOT, asked again on every frame: the
        // press brings another tab forward, so the lane in front changes
        // under this probe.
        const shown = document.querySelector(front)?.querySelector(page) ?? null;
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
    row: `${ROSTER} ${ROW}${attr("data-agent", key)}`,
    front: FRONT_LANE,
    page: `${selector(TESTID.chatPage)}${attr("data-item", key)}`,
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

/**
 * A BOUND IS JUDGED ON THE BUILD A PERSON RUNS. The shipped build (`.#olai`)
 * is held to it; the development build, where Solid's own checks run and cost
 * time, prints its times and judges nothing (`OLAI_E2E_SOLID`). A run that
 * does not say which build it is would judge nothing and pass, so it fails.
 */
const judging = (): boolean => {
  const build = expectedClient();
  if (build === undefined) {
    throw new Error("these times are judged by build: set OLAI_E2E_SOLID=production for .#olai, or OLAI_E2E_SOLID=development for .#olai-solid-dev");
  }
  return build === "production";
};

/** Presses on each named row, timed, printed as one case, and — given a
 *  bound, on the shipped build — each held to it. */
const timeEach = async (world: OlaiWorld, list: string, label: string, bound?: number): Promise<void> => {
  await world.showSidebar();
  const samples: number[] = [];
  for (const name of names(list)) samples.push(await timePress(world, name));
  console.log(`chat-switch-benchmark ${JSON.stringify({ case: label, build: expectedClient() ?? "unset", rows: 300, samples, ...(bound === undefined ? {} : { boundMs: bound, judged: judging() }) })}`);
  if (bound !== undefined && judging()) {
    const over = samples.filter((one) => one > bound);
    assert.deepEqual(over, [], `${label}: ${over.length} of ${samples.length} presses took over ${bound} ms (${samples.map((one) => one.toFixed(1)).join(", ")})`);
  }
};

/** ONE PRESS ON EACH, timed and reported: for a chat with no tab of its own
 *  yet, this is the press that opens it, and it is reported, not judged. */
When("I time one press on each of the Chats rows {string} as {string}", { timeout: 600_000 }, async function (this: OlaiWorld, list: string, label: string) {
  await timeEach(this, list, label);
});

When("I time one press on each of the Chats rows {string} as {string}, each at most {int} ms on the shipped build", { timeout: 600_000 }, async function (this: OlaiWorld, list: string, label: string, bound: number) {
  await timeEach(this, list, label, bound);
});

/**
 * TABS DRAWN AHEAD, READY: lanes behind the one in front that say on their own
 * element they are laid out (`olai-plugin-layout`'s `Panes.tsx`,
 * `data-laid-out`), each holding a chat page whose conversation has arrived —
 * its panel names its session, which comes with the conversation's rows. What
 * a reload waits on before its first press counts as a switch.
 */
Then("the tabs drawn ahead and laid out with their conversations number {int}", { timeout: 90_000 }, async function (this: OlaiWorld, count: number) {
  const lanes = this.wholeWindow().locator(`${selector(LAYOUT.lane)}${attr("data-lane-front", "false")}${attr("data-laid-out", "true")}`)
  const ready = lanes.filter({ has: this.wholeWindow().locator(`${selector(TESTID.chatPage)} ${CHAT_PANEL}[data-session-id]`) })
  await this.waitUntil(async () => await ready.count() === count, `${count} tabs to be drawn ahead and laid out with their conversations`, 60_000);
  // ...and one frame more, so what the browser laid out is behind it.
  await this.waitForFrame();
});

/**
 * ROUNDS OF PRESSES GOING ROUND THE CHATS, each timed. The fastest round is
 * the one judged, because a busy machine only ever adds time; every round is
 * printed. On the shipped build the judged round's 19th-fastest press of 20 is
 * held to the bound.
 */
Then(
  "I time {int} rounds of {int} presses going round the Chats rows {string} as {string}, the judged round at most {int} ms on the shipped build",
  { timeout: 600_000 },
  async function (this: OlaiWorld, rounds: number, presses: number, list: string, label: string, bound: number) {
    await this.showSidebar();
    const order = names(list);
    const all = [];
    /** Every press with the chat it went to, so a slow band can be named. */
    const byChat = new Map<string, number[]>();
    for (let round = 0; round < rounds; round++) {
      const samples: number[] = [];
      for (let press = 0; press < presses; press++) {
        const name = order[press % order.length]!;
        const took = await timePress(this, name);
        samples.push(took);
        byChat.set(name, [...(byChat.get(name) ?? []), Math.round(took)]);
      }
      all.push(summary(samples));
    }
    const judged = all.toSorted((a, b) => a.p95Ms - b.p95Ms)[0]!;
    console.log(`chat-switch-benchmark ${JSON.stringify({
      case: label, build: expectedClient() ?? "unset", rows: 300, chats: order.length,
      medianMs: judged.medianMs, p95Ms: judged.p95Ms, boundMs: bound, judgedOnThisBuild: judging(), judged: judged.samples,
      rounds: all.map((one) => ({ medianMs: one.medianMs, p95Ms: one.p95Ms })),
      byChat: Object.fromEntries(byChat),
    })}`);
    if (judging()) assert.ok(judged.p95Ms <= bound, `${label}: the fastest round's 19th-fastest press took ${judged.p95Ms.toFixed(1)} ms, over ${bound} ms`);
  },
);

// ── what a round trip leaves as it was, in the pane in front ───────────────
//
// Scoped to a pane of the lane in front, because the scene draws the same
// conversation in more than one place (an outline's fold, another tab's page).

When("I type {string} into the chat in pane {int}", async function (this: OlaiWorld, text: string, index: number) {
  const box = this.pane(index).locator(CHAT_INPUT);
  await box.waitFor({ state: "visible" });
  await box.fill(text);
});

Then("the chat in pane {int} still holds the words {string}", async function (this: OlaiWorld, index: number, text: string) {
  const box = this.pane(index).locator(CHAT_INPUT);
  await this.waitUntil(async () => (await box.inputValue()) === text, `the chat in pane ${index} to still hold "${text}"`);
});

/** The tool row a scenario opened, by its transcript key, so the round trip
 *  holds THAT one open rather than any. */
const openedTool = new WeakMap<OlaiWorld, string>();

When("I open the first tool detail in pane {int}", async function (this: OlaiWorld, index: number) {
  const fold = this.pane(index).locator(`${CHAT_TOOL_FOLD}${attr("aria-expanded", "false")}:not([disabled])`).first();
  await fold.waitFor({ state: "attached" });
  await fold.scrollIntoViewIfNeeded();
  const id = await fold.evaluate((element) => element.closest("[data-entry-id]")?.getAttribute("data-entry-id") ?? null);
  assert.ok(id, "the tool fold sits in no transcript row");
  openedTool.set(this, id);
  await fold.click();
  const opened = this.pane(index).locator(`${selector(TESTID.chatEntry)}${attr("data-entry-id", id)} ${CHAT_TOOL_FOLD}`);
  await this.waitUntil(async () => await opened.getAttribute("aria-expanded") === "true", `the tool detail of ${id} to open in pane ${index}`);
});

Then("the first tool detail in pane {int} is still open", async function (this: OlaiWorld, index: number) {
  const id = openedTool.get(this);
  assert.ok(id, "open a tool detail first");
  const opened = this.pane(index).locator(`${selector(TESTID.chatEntry)}${attr("data-entry-id", id)} ${CHAT_TOOL_FOLD}`);
  assert.equal(await opened.getAttribute("aria-expanded"), "true", `the tool detail of ${id} is not open in pane ${index}`);
});

Then("the Chats row {string} stands {string}", { timeout: 90_000 }, async function (this: OlaiWorld, name: string, standing: string) {
  await this.showSidebar();
  const row = this.wholeWindow().locator(`${ROSTER} ${ROW}${attr("data-agent", this.nodeId(name))}`);
  await this.waitUntil(async () => await row.getAttribute("data-standing") === standing,
    `the Chats row for ${name} to stand ${standing}`, 60_000);
});

/**
 * RELEASE {int} HELD TURNS, and stop asking once they have ended.
 *
 * The fake agent sees the release marker and removes it in two separate acts
 * (`support/scripted.ts`'s `released`), so two held turns polling together can
 * both end on ONE marker. Waiting for every marker to be taken then waits for
 * something that already happened, with nobody left to take the next one. So
 * what this counts is the turns: the Chats rows standing *working*. A marker is
 * written while fewer than `count` of them have ended and none is waiting to be
 * taken; the step is done when `count` have ended, and a marker nobody took —
 * because the last two turns shared one — is taken back, so it cannot release
 * a turn a later step holds.
 */
When("{int} held turns are released", { timeout: 90_000 }, async function (this: OlaiWorld, count: number) {
  await this.showSidebar();
  const marker = path.join(this.scratch(), MARKER.release);
  const working = this.wholeWindow().locator(`${ROSTER} ${ROW}${attr("data-standing", "working")}`);
  const before = await working.count();
  assert.ok(before >= count, `${count} held turns to release, and ${before} chats are working`);
  const ended = async () => before - await working.count() >= count;
  await this.waitUntil(async () => {
    if (await ended()) return true;
    // ONE ACT, not a look and then a write: `wx` creates the marker only when
    // none is waiting, and a marker already there is left to be taken.
    try { fs.writeFileSync(marker, "", { flag: "wx" }); } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    return false;
  }, `${count} held turns to end`, 60_000);
  fs.rmSync(marker, { force: true });
});
