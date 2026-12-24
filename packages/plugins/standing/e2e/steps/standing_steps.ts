/**
 * THE STEPS OF A STANDING INSTRUCTION — its chip, the rows its runs leave in
 * the file, and the scripted agent's side of a run.
 *
 * The stand-in agent plays a run from files in the served directory
 * (`packages/tests/agent/scripted-acp.ts`'s standing branch): the report it
 * gives, calls it also tries, a hold, and a line per run so a step can count
 * them.
 *
 * NO STEP DEPENDS ON THE HOUR IT RUNS AT. A scenario writes its rule from the
 * clock, half a day from now, so the latest time is always hours past and the
 * next always hours ahead; a time is made due the way a person would, by
 * writing the instruction's `standing-ran` back by whole days from the latest
 * time; and a row's date is checked to lie inside the scenario's own span.
 */
import * as assert from "node:assert";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { stampOf } from "@olai/format";
import { Before, Given, Then, When } from "@olai/tests/harness/runner.ts";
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

/** THE SCENARIO'S OWN CLOCK: when it started, and the instant its rule next
 *  runs, half a day after the rule was written. */
const clocks = new WeakMap<OlaiWorld, { readonly start: number; next?: Date }>();
/** THE SERVED FILES AS THE SCENARIO FOUND THEM: the top level of its scratch
 *  copy of the fixture, read before any step, so a step can say a file was
 *  left alone without reaching past the harness for the tracked original. */
const found = new WeakMap<OlaiWorld, ReadonlyMap<string, string>>();
Before({ tags: "@scratch:standing" }, function (this: OlaiWorld) {
  clocks.set(this, { start: Date.now() });
  const scratch = this.scratch();
  found.set(this, new Map(readdirSync(scratch, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => [entry.name, readFileSync(join(scratch, entry.name), "utf8")])));
});
const clockOf = (world: OlaiWorld) => {
  const held = clocks.get(world);
  assert.ok(held !== undefined, "this scenario is not tagged @scratch:standing");
  return held;
};
const nextOf = (world: OlaiWorld): Date => {
  const next = clockOf(world).next;
  assert.ok(next !== undefined, "no rule was written half a day from now in this scenario");
  return next;
};
const pad = (value: number): string => String(value).padStart(2, "0");
const daysBefore = (at: Date, days: number): Date => {
  const moved = new Date(at);
  moved.setDate(moved.getDate() - days);
  return moved;
};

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

/** THE RULE, FROM THE CLOCK: `every day at` the wall time half a day from
 *  now, so its latest time is about twelve hours past and its next about
 *  twelve hours ahead, whatever the hour the scenario runs at. */
Given("{string} in {string} runs every day half a day from now", function (this: OlaiWorld, id: string, file: string) {
  const next = new Date(Date.now() + 12 * 3_600_000);
  next.setSeconds(0, 0);
  clockOf(this).next = next;
  rewrite(this, file, id, (row) => withProps(row, { "standing-when": `every day at ${pad(next.getHours())}:${pad(next.getMinutes())}` }));
});

/** THE TIME MADE DUE: the cursor written back by whole days from the latest
 *  time, so that time runs, late, and the days between were missed. */
When("I write in {string} that {string} last ran {int} day(s) before its latest time", function (this: OlaiWorld, file: string, id: string, days: number) {
  const latest = daysBefore(nextOf(this), 1);
  rewrite(this, file, id, (row) => withProps(row, { "standing-ran": stampOf(daysBefore(latest, days)) }));
});

When("I remove {string} from {string} in {string} on disk", function (this: OlaiWorld, key: string, id: string, file: string) {
  rewrite(this, file, id, (row) => withProps(row, { [key]: null }));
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

/** A DATE INSIDE THE SCENARIO: between its start and this check. A stamp
 *  keeps whole seconds, so the start is read down to its second. */
const datedWithin = (world: OlaiWorld, row: Row | undefined): void => {
  const at = Date.parse(String(row?.["date"] ?? ""));
  const start = Math.floor(clockOf(world).start / 1000) * 1000;
  assert.ok(at >= start && at <= Date.now(), `the newest run is dated ${JSON.stringify(row?.["date"])}, outside this scenario`);
};

Then("the newest run under {string} in {string} is a to-do dated within this scenario", function (this: OlaiWorld, id: string, file: string) {
  const row = runsUnder(this, file, id)[0];
  assert.strictEqual(row?.["todo"], true, `the newest run is not a to-do: ${JSON.stringify(row)}`);
  datedWithin(this, row);
});

Then("the newest run under {string} in {string} is dated within this scenario", function (this: OlaiWorld, id: string, file: string) {
  datedWithin(this, runsUnder(this, file, id)[0]);
});

/** The row's chat is on this agent (`chat-agent-session`'s engine). */
Then("the row {string} in {string} has its chat on {string}", async function (this: OlaiWorld, id: string, file: string, engine: string) {
  let seen: string | undefined;
  await this.waitUntil(async () => {
    seen = rowsOf(this, file).find((row) => row.id === id)?.custom?.["chat-agent-session"];
    return seen?.split(":")[0] === engine;
  }, `${id}'s chat to be on ${engine}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; its chat is ${JSON.stringify(seen)}`);
  });
});

/** WHAT THE PAGE IN FRONT SAYS, read as a person reads it: the broken-file
 *  page names the rule a value broke. */
Then("the page in front says {string}", async function (this: OlaiWorld, words: string) {
  let seen = "";
  await this.waitUntil(async () => {
    seen = await this.frontLane().innerText();
    return seen.includes(words);
  }, `the page in front to say ${words}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it says ${JSON.stringify(seen.slice(0, 400))}`);
  });
});

/** A served file exactly as the scenario found it. */
Then("the served file {string} is as the scenario found it", function (this: OlaiWorld, file: string) {
  const before = found.get(this)?.get(file);
  assert.ok(before !== undefined, `${file} was not among the served files when the scenario began`);
  assert.strictEqual(readFileSync(join(this.scratch(), file), "utf8"), before);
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

/** The chip's state (`data-state`), for a rule whose words the scenario did
 *  not write from the clock. */
Then("the standing chip of {string} is {word}", async function (this: OlaiWorld, id: string, state: string) {
  const chip = chipOf(this, id);
  let seen: string | null = null;
  await this.waitUntil(async () => {
    seen = await chip.isVisible() ? await chip.getAttribute("data-state") : null;
    return seen === state;
  }, `the standing chip of ${id} to be ${state}`, HYDRATION_TIMEOUT).catch((error: unknown) => {
    throw new Error(`${String(error)}; it is ${JSON.stringify(seen)}`);
  });
});

/** ON, AND NEXT HALF A DAY FROM WHEN THE RULE WAS WRITTEN, on this
 *  computer's wall clock — and, after a failure, that its last run failed. */
const atNext = (world: OlaiWorld): string => {
  const next = nextOf(world);
  return `On · next ${WEEKDAY[next.getDay()]} ${pad(next.getHours())}:${pad(next.getMinutes())}`;
};
Then("the standing chip of {string} says it runs next half a day from now", async function (this: OlaiWorld, id: string) {
  await chipSays(this, id, atNext(this));
});
Then("the standing chip of {string} says it runs next half a day from now and its last run failed", async function (this: OlaiWorld, id: string) {
  await chipSays(this, id, `${atNext(this)} · last run failed`);
});
Then("the standing chip of {string} says it waits for {string}", async function (this: OlaiWorld, id: string, title: string) {
  await chipSays(this, id, `Waiting for “${title}”`);
});

Then("the row {string} has no standing chip", async function (this: OlaiWorld, id: string) {
  await this.node(id).first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await this.node(id).first().locator(STANDING_CHIP).count()) === 0, `${id} to have no standing chip`);
});

/** THE FIRST TURN OF A CHAT STANDING KEEPS, folded to one line: a kept chat
 *  draws a plugin's message and the agent's answer to it behind one line whose
 *  face is the message's first line (chat's `ranges.ts`). */
const turnLine = (world: OlaiWorld) => world.chat(selector(PLUGIN_TESTID.chatRange)).first();

Then("the chat of {string} folds standing's message and the answer to a line saying {string}", async function (this: OlaiWorld, id: string, words: string) {
  const line = turnLine(this);
  let seen = "";
  await this.waitUntil(async () => {
    seen = (await line.count()) > 0 ? await line.innerText() : "";
    return seen.includes(words);
  }, `the chat of ${id} to fold its first turn to a line saying ${words}`, HYDRATION_TIMEOUT).catch((error: unknown) => {
    throw new Error(`${String(error)}; its line says ${JSON.stringify(seen)}`);
  });
  assert.strictEqual(await line.getAttribute("data-open"), "false", `the chat of ${id} drew its first turn open`);
});

Then("the folded line in the chat of {string} counts {int} earlier", async function (this: OlaiWorld, id: string, earlier: number) {
  const line = turnLine(this);
  await this.waitUntil(async () => (await line.getAttribute("data-earlier")) === String(earlier), `the folded line in the chat of ${id} to count ${earlier} earlier`);
  assert.strictEqual((await line.locator(selector(PLUGIN_TESTID.chatRangeEarlier)).innerText()).trim(), `and ${earlier} earlier`);
});

When("I open the folded line in the chat of {string}", async function (this: OlaiWorld, id: string) {
  const line = turnLine(this);
  await this.press(line.getByRole("button"));
  await this.waitUntil(async () => (await line.getAttribute("data-open")) === "true", `the folded line in the chat of ${id} to open`);
});

/** WHAT AN OPENED LINE DRAWS: the rows it stood for, under it in the chat —
 *  standing's message by its first words, and each step the agent took by the
 *  words on its line. */
Then("the open line in the chat of {string} shows standing's message {string}", async function (this: OlaiWorld, id: string, words: string) {
  const message = this.chat(`${selector(PLUGIN_TESTID.chatRang)}${attr("data-rang-by", "standing")}`).filter({ hasText: words });
  await this.waitUntil(async () => (await message.count()) > 0 && await message.first().isVisible(), `standing's message ${words} in the open chat of ${id}`);
});

Then("the open line in the chat of {string} shows the step {string} done", async function (this: OlaiWorld, id: string, called: string) {
  const step = this.chat(selector(PLUGIN_TESTID.chatTool)).filter({ hasText: called });
  await this.waitUntil(async () => (await step.count()) > 0 && await step.first().isVisible()
    && (await step.first().getAttribute("data-tool-status")) === "completed", `the step ${called} done in the open chat of ${id}`);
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

When("the standing agent asks a question before it reports", function (this: OlaiWorld) {
  this.writeServed(".olai-standing-ask", "");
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
