/**
 * READING NOW FROM A TERMINAL — `olai surface dashboard read`, run as a real
 * process against the very server this scenario's browser is reading.
 *
 * The verb's own shape is pinned in `packages/server/src/surfaceCliNow.test.ts`
 * with nothing serving. What only a scenario can show is the VALUE: that the
 * lines a program is handed are the lines on the page, in the order a person
 * reads them, over an update the scripted agent really composed.
 */

import * as assert from "node:assert";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { oneLine, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_PAGE } from "../selectors.ts";

const run = promisify(execFile);

/** The fields these steps read of the verb's answer. */
interface Reading {
  readonly headline: string | null;
  readonly asOf: string | null;
  readonly needsYou: ReadonlyArray<{ readonly source: string; readonly label: string }>;
  readonly widgets: ReadonlyArray<unknown>;
  readonly waiting: ReadonlyArray<{ readonly source: string }>;
}

/** What the last read answered, per scenario, parsed and as printed. A
 *  WeakMap rather than a field on the world: this answer is this file's
 *  business. */
const lastReading = new WeakMap<OlaiWorld, { readonly said: Reading; readonly printed: string }>();

/** The binary under test, which is the one the harness spawned the server
 *  with, so the command and the server are one build. */
const binary = (): string => {
  const bin = process.env.OLAI_BIN;
  assert.ok(
    bin !== undefined && bin !== "",
    "these steps run the real `olai` binary; set OLAI_BIN (the harness does)",
  );
  return bin;
};

When("I read Now from a terminal", async function (this: OlaiWorld) {
  const { stdout } = await run(
    binary(),
    ["surface", "dashboard", "read", "--url", this.baseUrl],
    { env: { ...process.env }, maxBuffer: 32 * 1024 * 1024 },
  );
  lastReading.set(this, { said: JSON.parse(stdout) as Reading, printed: stdout });
});

const printedIn = (world: OlaiWorld): { readonly said: Reading; readonly printed: string } => {
  const read = lastReading.get(world);
  assert.ok(read !== undefined, "nothing was read from a terminal in this scenario");
  return read;
};
const readingIn = (world: OlaiWorld): Reading => printedIn(world).said;

/** A LINE'S WORDS ARE IN WHAT A PROGRAM READS, AND ITS BODY IS NOT, anywhere
 *  in what the command printed. */
Then(
  "the terminal was given the line {string} and not the words {string}",
  function (this: OlaiWorld, label: string, body: string) {
    const { said, printed } = printedIn(this);
    assert.ok(said.needsYou.some((line) => line.label === label), `the reading holds no line ${JSON.stringify(label)}: ${printed}`);
    assert.ok(!printed.includes(body), `the reading holds ${JSON.stringify(body)}: ${printed}`);
  },
);

/** The page's own lines, in the order it draws them: widget by widget, each
 *  line once. The frame around them holds counts, never a line. */
const drawn = async (world: OlaiWorld): Promise<ReadonlyArray<string>> => {
  const labels = await world.wholeWindow().locator(`${NOW_PAGE} [data-widget] .wk-label`).allInnerTexts();
  return [...new Set(labels.map(oneLine))];
};

Then(
  "the terminal was given the page's lines, in the page's order",
  async function (this: OlaiWorld) {
    const want = readingIn(this).needsYou.map((line) => line.label);
    assert.ok(want.length > 0, "the reading to hold a line at all");
    let seen: ReadonlyArray<string> = [];
    await this.waitUntil(async () => {
      seen = await drawn(this);
      return JSON.stringify(seen) === JSON.stringify(want);
    }, `the page to draw ${JSON.stringify(want)}`).catch((error: unknown) => {
      throw new Error(`${String(error)}; it draws ${JSON.stringify(seen)}`);
    });
  },
);

/** No line and no count of the reading belongs to a list of this name. */
Then("the terminal was given no list named {string}", function (this: OlaiWorld, source: string) {
  const { said, printed } = printedIn(this);
  assert.ok(
    !said.waiting.some((one) => one.source === source) && !said.needsYou.some((line) => line.source === source),
    `the reading holds the list ${source}: ${printed}`,
  );
});

/** WITH NO AGENT PICKED NOW HOLDS NO LIST: no line, no widget, no count, and
 *  no time it was read at. */
Then("the terminal was given no line and no count", function (this: OlaiWorld) {
  const { said, printed } = printedIn(this);
  assert.deepStrictEqual([said.needsYou, said.widgets, said.waiting, said.asOf], [[], [], [], null], `the reading holds a line or a count: ${printed}`);
});

/** HOW MANY LINES OF ONE LIST WAIT, as a program reads it, read again until
 *  it is `count`: a list with none is not in `waiting` at all. Reading from
 *  a terminal opens no page, so it starts no look of its own. */
Then("a terminal reads {int} waiting under {string}", async function (this: OlaiWorld, count: number, source: string) {
  let printed = "";
  await this.waitUntil(async () => {
    const { stdout } = await run(binary(), ["surface", "dashboard", "read", "--url", this.baseUrl], { env: { ...process.env }, maxBuffer: 32 * 1024 * 1024 });
    printed = stdout;
    const said = JSON.parse(stdout) as { readonly waiting: ReadonlyArray<{ readonly source: string; readonly count: number }> };
    return (said.waiting.find((one) => one.source === source)?.count ?? 0) === count;
  }, `a terminal to read ${count} waiting under ${source}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it read ${printed}`);
  });
});

Then("the terminal was given the page's headline", async function (this: OlaiWorld) {
  const said = readingIn(this).headline;
  assert.ok(said !== null, "the reading to carry the page's sentence");
  const headline = this.wholeWindow().locator(`${NOW_PAGE} [data-widget="headline"]`);
  await this.waitUntil(
    async () => oneLine(await headline.innerText({ timeout: POLL_TIMEOUT })) === said,
    `the page's headline to read ${JSON.stringify(said)}`,
  );
});
