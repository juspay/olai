/**
 * THE STEPS OF A STANDING INSTRUCTION — its chip, the rows its runs leave in
 * the file, and the scripted agent's side of a run.
 *
 * The stand-in agent plays a run from files in the served directory
 * (`packages/tests/agent/scripted-acp.ts`'s standing branch): the report it
 * gives, calls it also tries, a hold, and a line per run so a step can count
 * them. A time is made due the way a person would: by writing the
 * instruction's `standing-ran` back to an earlier midnight in the file, under
 * `every day at 00:00`.
 */
import * as assert from "node:assert";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { stampOf } from "@olai/format";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { MARKER } from "@olai/tests/harness/scripted.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import { attr, HYDRATION_TIMEOUT, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import { selector } from "@olai/web/testlib";

import { STANDING_CHIP } from "../selectors.ts";

type Row = Record<string, unknown> & { readonly id: string; readonly custom?: Record<string, string> };
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const rowsOf = (world: OlaiWorld, file: string): ReadonlyArray<Row> => world.servedNodes(file) as ReadonlyArray<Row>;

/** One row of an outline rewritten on disk, as a person editing the file. */
const rewrite = (world: OlaiWorld, file: string, id: string, change: (row: Row) => Row): void => {
  const rows = rowsOf(world, file);
  assert.ok(rows.some((row) => row.id === id), `${file} holds no row ${id}`);
  world.writeServed(file, rows.map((row) => JSON.stringify(row.id === id ? change(row) : row)).join("\n"));
};
const withProps = (row: Row, props: Record<string, string | null>): Row => {
  const custom: Record<string, string> = { ...(row.custom ?? {}) };
  for (const [key, value] of Object.entries(props)) {
    if (value === null) delete custom[key];
    else custom[key] = value;
  }
  return { ...row, custom };
};

/** Midnight on this computer, `days` days ago. */
const midnightAgo = (days: number): Date => {
  const at = new Date();
  at.setHours(0, 0, 0, 0);
  at.setDate(at.getDate() - days);
  return at;
};
const today = (): string => stampOf(new Date()).slice(0, 10);

/** The rows a run left under an instruction, newest first: its children that
 *  carry `standing-run`, in sibling order. */
const runsUnder = (world: OlaiWorld, file: string, id: string): ReadonlyArray<Row> =>
  rowsOf(world, file)
    .filter((row) => row["parent"] === id && typeof row.custom?.["standing-run"] === "string")
    .sort((one, two) => String(one["ord"]) < String(two["ord"]) ? -1 : 1);

/** HOW MANY RUNS THE STAND-IN WAS ASKED FOR, one line each. */
const runsAsked = (world: OlaiWorld): number => {
  const file = join(world.scratch(), ".olai-standing-runs");
  return existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).length : 0;
};

// ── the file ──────────────────────────────────────────────────────────

Given("{string} in {string} is a standing instruction {string}", function (this: OlaiWorld, id: string, file: string, rule: string) {
  rewrite(this, file, id, (row) => withProps(row, { "standing-when": rule }));
});

Given("{string} in {string} is switched on for the computer {string}", function (this: OlaiWorld, id: string, file: string, machine: string) {
  rewrite(this, file, id, (row) => withProps(row, { "standing-on": machine }));
});

/** THE TIME MADE DUE: the cursor written back to a midnight before today, so
 *  `every day at 00:00` has today's midnight to run, late. */
When("I write in {string} that {string} last ran {int} day(s) ago", function (this: OlaiWorld, file: string, id: string, days: number) {
  rewrite(this, file, id, (row) => withProps(row, { "standing-ran": stampOf(midnightAgo(days)) }));
});

When("I retitle {string} in {string} to {string} on disk", function (this: OlaiWorld, id: string, file: string, title: string) {
  rewrite(this, file, id, (row) => ({ ...row, title }));
});

Then("the row {string} in {string} carries {string} as {string}", async function (this: OlaiWorld, id: string, file: string, key: string, value: string) {
  let seen: string | undefined;
  await this.waitUntil(async () => {
    seen = rowsOf(this, file).find((row) => row.id === id)?.custom?.[key];
    return seen === value;
  }, `${id} in ${file} to carry ${key}: ${value}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it carries ${JSON.stringify(seen)}`);
  });
});

Then("the row {string} in {string} carries no {string}", async function (this: OlaiWorld, id: string, file: string, key: string) {
  await this.waitUntil(async () => rowsOf(this, file).find((row) => row.id === id)?.custom?.[key] === undefined, `${id} in ${file} to carry no ${key}`);
});

/** The runs under an instruction, newest first, as their `standing-run`. */
Then("the runs under {string} in {string} are {string}", async function (this: OlaiWorld, id: string, file: string, wanted: string) {
  let seen = "";
  await this.waitUntil(async () => {
    seen = runsUnder(this, file, id).map((row) => row.custom?.["standing-run"]).join(", ");
    return seen === wanted;
  }, `the runs under ${id} to be ${wanted}`, HYDRATION_TIMEOUT).catch((error: unknown) => {
    throw new Error(`${String(error)}; they are "${seen}"`);
  });
});

Then("the newest run under {string} in {string} is titled {string}", async function (this: OlaiWorld, id: string, file: string, title: string) {
  let seen: unknown;
  await this.waitUntil(async () => {
    seen = runsUnder(this, file, id)[0]?.["title"];
    return seen === title;
  }, `the newest run under ${id} to be titled ${title}`, HYDRATION_TIMEOUT).catch((error: unknown) => {
    throw new Error(`${String(error)}; it is titled ${JSON.stringify(seen)}`);
  });
});

/** A title whose end is a clock time the scenario cannot know in advance. */
Then("the newest run under {string} in {string} is titled beginning {string}", async function (this: OlaiWorld, id: string, file: string, start: string) {
  let seen: unknown;
  await this.waitUntil(async () => {
    seen = runsUnder(this, file, id)[0]?.["title"];
    return typeof seen === "string" && seen.startsWith(start);
  }, `the newest run under ${id} to be titled ${start}…`, HYDRATION_TIMEOUT).catch((error: unknown) => {
    throw new Error(`${String(error)}; it is titled ${JSON.stringify(seen)}`);
  });
});

Then("the newest run under {string} in {string} has a note saying {string}", function (this: OlaiWorld, id: string, file: string, words: string) {
  const note = String(runsUnder(this, file, id)[0]?.["desc"] ?? "");
  assert.ok(note.includes(words), `the newest run's note does not say "${words}": ${JSON.stringify(note)}`);
});

Then("the newest run under {string} in {string} is a to-do dated today", function (this: OlaiWorld, id: string, file: string) {
  const row = runsUnder(this, file, id)[0];
  assert.strictEqual(row?.["todo"], true, `the newest run is not a to-do: ${JSON.stringify(row)}`);
  assert.strictEqual(String(row?.["date"] ?? "").slice(0, 10), today());
});

Then("the newest run under {string} in {string} is dated today", function (this: OlaiWorld, id: string, file: string) {
  const row = runsUnder(this, file, id)[0];
  assert.strictEqual(String(row?.["date"] ?? "").slice(0, 10), today(), `the newest run is dated ${JSON.stringify(row?.["date"])}`);
});

/** A served file exactly as the fixture holds it. */
Then("the served file {string} is as the fixture has it", function (this: OlaiWorld, file: string) {
  const fixture = readFileSync(join(import.meta.dirname, "../../../../tests/fixtures/standing", file), "utf8");
  assert.strictEqual(readFileSync(join(this.scratch(), file), "utf8"), fixture);
});

/** The rows of an outline, apart from the runs any instruction left. */
Then("{string} holds only the rows {string} besides its runs", function (this: OlaiWorld, file: string, ids: string) {
  const held = rowsOf(this, file).filter((row) => row.custom?.["standing-run"] === undefined).map((row) => row.id);
  assert.deepStrictEqual(held, ids.split(",").map((one) => one.trim()));
});

// ── the chip ──────────────────────────────────────────────────────────

const chipOf = (world: OlaiWorld, id: string) => world.node(id).first().locator(STANDING_CHIP).first();

const chipSays = async (world: OlaiWorld, id: string, words: string): Promise<void> => {
  const chip = chipOf(world, id);
  let seen = "";
  await world.waitUntil(async () => {
    seen = await chip.isVisible() ? (await chip.innerText()).trim() : "(no chip)";
    return seen === words;
  }, `the standing chip of ${id} to say ${words}`, HYDRATION_TIMEOUT).catch((error: unknown) => {
    throw new Error(`${String(error)}; it says "${seen}"`);
  });
};
Then("the standing chip of {string} says {string}", async function (this: OlaiWorld, id: string, words: string) {
  await chipSays(this, id, words);
});

/** ON, AND NEXT AT TOMORROW'S MIDNIGHT: what `every day at 00:00` says once
 *  switched on, on this computer's wall clock — and, after a failure, that
 *  its last run failed. */
const atMidnight = (): string => `On · next ${WEEKDAY[midnightAgo(-1).getDay()]} 00:00`;
Then("the standing chip of {string} says it runs next at midnight", async function (this: OlaiWorld, id: string) {
  await chipSays(this, id, atMidnight());
});
Then("the standing chip of {string} says it runs next at midnight and its last run failed", async function (this: OlaiWorld, id: string) {
  await chipSays(this, id, `${atMidnight()} · last run failed`);
});

Then("the row {string} has no standing chip", async function (this: OlaiWorld, id: string) {
  await this.node(id).first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await this.node(id).first().locator(STANDING_CHIP).count()) === 0, `${id} to have no standing chip`);
});

/** THE CHAT'S FIRST MESSAGE IS STANDING'S: a row the plugin rang, in the
 *  row's own chat. */
Then("the chat of {string} opens with standing's message", async function (this: OlaiWorld, id: string) {
  const rang = this.wholeWindow().locator(`${selector(PLUGIN_TESTID.chatRang)}${attr("data-rang-by", "standing")}`);
  await this.waitUntil(async () => (await rang.count()) > 0, `a message standing rang in the chat of ${id}`, HYDRATION_TIMEOUT);
});

// ── the stand-in agent's side of a run ────────────────────────────────

When("the standing agent reports {string} because {string}", function (this: OlaiWorld, did: string, why: string) {
  this.writeServed(".olai-standing-answer.json", JSON.stringify({ did, why }));
});

When("the standing agent reports {string} because {string}, saying {string}", function (this: OlaiWorld, did: string, why: string, report: string) {
  this.writeServed(".olai-standing-answer.json", JSON.stringify({ did, why, report }));
});

When("the standing agent ends its runs without a report", function (this: OlaiWorld) {
  this.writeServed(".olai-standing-answer.json", JSON.stringify("none"));
});

When("the standing agent also tries {string}", function (this: OlaiWorld, calls: string) {
  this.writeServed(".olai-standing-extra.json", calls);
});

When("the standing agent holds its next run", function (this: OlaiWorld) {
  writeFileSync(join(this.scratch(), MARKER.holdStanding), "");
});

Then("the standing agent was asked {int} time(s)", async function (this: OlaiWorld, count: number) {
  await this.waitUntil(async () => runsAsked(this) === count, `the standing agent to have been asked ${count} time(s)`, HYDRATION_TIMEOUT)
    .catch((error: unknown) => {
      throw new Error(`${String(error)}; it was asked ${runsAsked(this)} time(s)`);
    });
});

/** WHAT THE NEWEST RUN TRIED AND WAS REFUSED, as the stand-in wrote it down. */
Then("the standing agent's newest run was refused {string}", async function (this: OlaiWorld, tools: string) {
  const file = join(this.scratch(), ".olai-standing-refused.json");
  let seen = "";
  await this.waitUntil(async () => {
    seen = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as { readonly refused: ReadonlyArray<string> }).refused.join(", ") : "";
    return seen === tools;
  }, `the newest run to have been refused ${tools}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it was refused "${seen}"`);
  });
});
