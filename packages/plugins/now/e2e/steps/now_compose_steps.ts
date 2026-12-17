/**
 * THE STEPS OF AN UPDATED NOW PAGE — the widgets the agent's recorded answer
 * left, read as `data-` facts (`data-widget`, `data-width`, `data-line-id`)
 * and as the labels a person reads, never as the classes that paint them; the
 * frame around them; how many updates the stand-in was asked for; and the
 * `every` and `soon` settings.
 */
import * as assert from "node:assert";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { MARKER } from "@olai/tests/harness/scripted.ts";
import { selector } from "@olai/web/testlib";
import { attr, oneLine, POLL_TIMEOUT, PREFS_ROW } from "@olai/tests/harness/world.ts";
import { showPreferences } from "@olai/tests/harness/preferences.ts";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_AGENT_LINE, NOW_ALSO, NOW_EVERY, NOW_LINE, NOW_LINE_DETAIL, NOW_NEED, NOW_NEEDS, NOW_PAGE } from "../selectors.ts";

const WIDGET = `${NOW_PAGE} [data-widget]:not([data-widget="focus"]):not([data-widget="list"])`;

/** One of the plugin's settings on its row of `_olai/Settings.olai`. */
const setting = (world: OlaiWorld, key: "every" | "soon", value: string): void => {
  const file = "_olai/Settings.olai";
  const nodes = existsSync(join(world.scratch(), file)) ? [...world.servedNodes(file)] : [];
  const row = nodes.find((node) => node.title === "now");
  if (row) row.custom = { ...(row.custom as object), [key]: value };
  else nodes.push({ id: "now-settings", ord: "a8", title: "now", custom: { on: "yes", [key]: value } });
  world.writeServed(file, nodes.map((node) => JSON.stringify(node)).join("\n"));
};
Given("Now updates every {string}", function (this: OlaiWorld, value: string) {
  setting(this, "every", value);
});
Given("Now updates for new lines {string} after an update began", function (this: OlaiWorld, value: string) {
  setting(this, "soon", value);
});

/** A file whose whole policy is one row under a title a person may have typed
 *  before this plugin was called `now`. */
Given("the settings file holds a row {string} switched off", function (this: OlaiWorld, title: string) {
  this.writeServed("_olai/Settings.olai", JSON.stringify({ id: `${title}-settings`, ord: "a8", title, custom: { on: "no" } }));
});

/** THE FILE AFTER A PRESS still holds that one row, under the old title, and
 *  no row for the current one: the panel's switch writes through the node the
 *  reader answered, not by minting a row titled `now`. */
Then("the settings file still holds one row titled {string} switched on", function (this: OlaiWorld, title: string) {
  const nodes = this.servedNodes("_olai/Settings.olai") as ReadonlyArray<{ readonly title?: string; readonly custom?: Readonly<Record<string, string>> }>;
  assert.strictEqual(nodes.length, 1, `the settings file holds ${nodes.length} rows, not one`);
  assert.strictEqual(nodes[0]?.title, title);
  assert.strictEqual(nodes[0]?.custom?.["on"], "yes");
  assert.ok(!nodes.some((one) => one.title === "now"), "a row titled `now` was added beside the old one");
});

/** The stand-in's next update stops once asked, until `the agent is released`. */
When("the agent holds its next update of Now", function (this: OlaiWorld) {
  writeFileSync(join(this.scratch(), MARKER.holdNow), "");
});

/** WHAT THE PAGE DRAWS, in the agent's order: each widget cell as
 *  `kind width` with its `data-at`, and the Needs-you rows of a focus or list
 *  widget by the widget they first belong to (`data-at`). */
export const pageWidgets = async (world: OlaiWorld): Promise<{
  readonly cells: ReadonlyArray<{ readonly at: number; readonly kind: string; readonly width: string }>;
  readonly needs: ReadonlyArray<{ readonly at: number; readonly id: string }>;
}> => {
  const cells = await world.wholeWindow().locator(`${NOW_PAGE} [data-widget]:not([data-widget="focus"]):not([data-widget="list"]), ${NOW_PAGE} [data-declared-widget]`).evaluateAll((all) =>
    all.map((one) => ({ at: Number(one.getAttribute("data-at")), kind: one.getAttribute("data-widget") ?? one.getAttribute("data-declared-widget") ?? "", width: one.getAttribute("data-width") ?? "" })));
  const needs = await world.wholeWindow().locator(`${NOW_PAGE} ${NOW_NEEDS} ${NOW_NEED}`).evaluateAll((all) =>
    all.map((one) => ({ at: Number(one.getAttribute("data-at")), id: one.getAttribute("data-line-id") ?? "" })));
  return { cells, needs };
};

/** The widgets, in the agent's order, each as `kind width`. */
Then("Now's widgets are {string}", async function (this: OlaiWorld, wanted: string) {
  const want = wanted.split(",").map((one) => one.trim());
  let seen: Array<string> = [];
  await this.waitUntil(async () => {
    const { cells, needs } = await pageWidgets(this);
    const ats = new Set([...cells.map((one) => one.at), ...needs.map((one) => one.at)]);
    if (ats.size !== want.length) return false;
    const seenCells = new Map(cells.map((one) => [one.at, one] as const));
    seen = [];
    for (let at = 0; at < want.length; at += 1) {
      const [kind = "", width = ""] = want[at]!.split(" ");
      const cell = seenCells.get(at);
      if (cell === undefined || cell.kind !== kind || cell.width !== width) return false;
      seen.push(`${cell.kind} ${cell.width}`);
    }
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `Now's widgets to be ${wanted}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; they are ${JSON.stringify(seen)}`);
  });
});

/** The kinds in one place of the board (top, main or side), in the agent's order. */
Then("Now's {word} holds {string}", async function (this: OlaiWorld, seat: string, wanted: string) {
  const want = wanted.split(",").map((one) => one.trim());
  const cells = this.wholeWindow().locator(`${NOW_PAGE} [data-widget]:not([data-widget="focus"]):not([data-widget="list"])${attr("data-seat", seat)}`);
  let seen: ReadonlyArray<string> = [];
  await this.waitUntil(async () => {
    seen = (await cells.evaluateAll((all) => all.map((one) => ({
      at: Number(one.getAttribute("data-at")),
      kind: one.getAttribute("data-widget") ?? "",
    })))).sort((one, two) => one.at - two.at).map((one) => one.kind);
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `Now's ${seat} to hold ${wanted}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it holds ${JSON.stringify(seen)}`);
  });
});

Then("Now shows no widget", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await this.wholeWindow().locator(WIDGET).count()) === 0, "Now to show no widget");
});

/** The labels of the lines widget `n` (from 1) holds, in order. A focus or
 *  list widget has no cell now: its lines are read under **Needs you**. */
Then("widget {int} on Now holds {string}", async function (this: OlaiWorld, n: number, labels: string) {
  const want = labels.split(",").map((one) => one.trim());
  const widget = this.wholeWindow().locator(`${WIDGET}${attr("data-at", String(n - 1))}`);
  const needs = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_NEEDS} ${NOW_NEED}${attr("data-at", String(n - 1))} .now-need-label`);
  await this.waitUntil(async () => {
    if ((await widget.count()) > 0) {
      return JSON.stringify((await widget.locator(".wk-label").allInnerTexts()).map(oneLine)) === JSON.stringify(want);
    }
    return JSON.stringify((await needs.allInnerTexts()).map(oneLine)) === JSON.stringify(want);
  }, `widget ${n} on Now to hold ${labels}`);
});

/** ...and the words in it (a headline, a reason, a caption, a count). */
Then("widget {int} on Now says {string}", async function (this: OlaiWorld, n: number, said: string) {
  const widget = this.wholeWindow().locator(`${WIDGET}${attr("data-at", String(n - 1))}`);
  const needs = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_NEEDS} ${NOW_NEED}${attr("data-at", String(n - 1))}`);
  // The words as read, whatever case a stylesheet draws them in.
  await this.waitUntil(async () => {
    const where = (await widget.count()) > 0 ? widget : needs;
    return oneLine(await where.innerText()).toLowerCase().includes(said.toLowerCase());
  }, `widget ${n} on Now to say ${said}`);
});

/** How many items the day pins on its strip of hours. */
Then("Now's day has {int} pin(s)", async function (this: OlaiWorld, count: number) {
  const pins = this.wholeWindow().locator(`${WIDGET}[data-widget="day"] .wk-pin`);
  await this.waitUntil(async () => (await pins.count()) === count, `Now's day to have ${count} pins`);
});

/** Every word of every widget is inside its widget's box, and the page does not scroll sideways. */
Then("nothing on Now runs past its box", async function (this: OlaiWorld) {
  const past = await this.wholeWindow().locator(WIDGET).evaluateAll((cells) => {
    const out: string[] = [];
    for (const cell of cells) {
      const box = cell.getBoundingClientRect();
      for (const one of cell.querySelectorAll("*")) {
        const worded = [...one.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "");
        const own = one.getBoundingClientRect();
        if (worded && own.width > 0 && (own.right > box.right + 1 || own.left < box.left - 1)) out.push(`${cell.getAttribute("data-widget")}: ${(one.textContent ?? "").trim()}`);
      }
    }
    if (document.documentElement.scrollWidth > window.innerWidth) out.push(`the page is ${document.documentElement.scrollWidth} wide in a window of ${window.innerWidth}`);
    return out;
  });
  assert.deepStrictEqual(past, []);
});

/** No pin's tag covers another's, and none covers now's clock. */
Then("no pin on Now's day covers another", async function (this: OlaiWorld) {
  const covered = await this.wholeWindow().locator(`${WIDGET}[data-widget="day"]`).evaluateAll((days) => days.flatMap((day) => {
    const boxes = [...day.querySelectorAll(".wk-pin-tag, .wk-day-now > span")].map((one) => ({ said: (one.textContent ?? "").trim(), box: one.getBoundingClientRect() }));
    return boxes.flatMap((one, index) => boxes.slice(index + 1)
      .filter((two) => one.box.left < two.box.right - 1 && two.box.left < one.box.right - 1 && one.box.top < two.box.bottom - 1 && two.box.top < one.box.bottom - 1)
      .map((two) => `${one.said} / ${two.said}`));
  }));
  assert.deepStrictEqual(covered, []);
});

/** A number tile, by its caption, and the tone it wears. */
Then("Now's tile {string} is marked {string}", async function (this: OlaiWorld, caption: string, tone: string) {
  const tile = this.wholeWindow().locator(`${WIDGET}[data-widget="tally"] .wk-tile`)
    .filter({ has: this.wholeWindow().locator(`.wk-caption:text-is(${JSON.stringify(caption)})`) });
  await this.waitUntil(async () => (await tile.getAttribute("data-tone")) === tone, `the tile ${caption} to be marked ${tone}`);
});

/** Two widgets side by side, or one above the other, read off where they are. */
const boxes = async (world: OlaiWorld, a: number, b: number) => {
  const one = await world.wholeWindow().locator(`${WIDGET}${attr("data-at", String(a - 1))}`).boundingBox();
  const two = await world.wholeWindow().locator(`${WIDGET}${attr("data-at", String(b - 1))}`).boundingBox();
  assert.ok(one && two, "both widgets to be drawn");
  return { one, two };
};
Then("widgets {int} and {int} on Now share a row", async function (this: OlaiWorld, a: number, b: number) {
  const { one, two } = await boxes(this, a, b);
  assert.strictEqual(Math.round(one.y), Math.round(two.y), "the two widgets to start on one line");
  assert.ok(two.x > one.x + one.width - 1, "the second to stand right of the first");
});
Then("widget {int} on Now is above widget {int}", async function (this: OlaiWorld, a: number, b: number) {
  const { one, two } = await boxes(this, a, b);
  assert.ok(two.y >= one.y + one.height - 1, "the second widget to start under the first");
  assert.strictEqual(Math.round(one.x), Math.round(two.x), "the two widgets to share a left edge");
});

const FRAME: Record<string, string> = {
  "Also waiting": NOW_ALSO,
  "Quiet counts": NOW_ALSO,
};
/** A section of the frame and its count lines, in order, each as
 *  `<list>: <count>` and separated by `;`, such as
 *  `Mail: 17 waiting, 3 new; Calendar: 1 waiting`. */
Then("Now's frame counts {string} under {string}", async function (this: OlaiWorld, counts: string, said: string) {
  const want = counts.split(";").map((one) => one.trim());
  const section = this.wholeWindow().locator(`${NOW_PAGE} ${FRAME[said]}`);
  let seen: ReadonlyArray<string> = [];
  await this.waitUntil(async () => {
    const names = await section.locator(`${NOW_LINE} > span:nth-child(2)`).allInnerTexts();
    const numbers = await section.locator(`${NOW_LINE} ${NOW_LINE_DETAIL}`).allInnerTexts();
    seen = names.map((name, index) => `${oneLine(name)}: ${oneLine(numbers[index] ?? "")}`);
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `Now's frame to count ${counts} under ${said}`).catch(async (error: unknown) => {
    const page = this.wholeWindow().locator(NOW_PAGE);
    throw new Error(`${String(error)}; it counts ${JSON.stringify(seen)}, and the page reads: ${oneLine((await page.count()) === 0 ? "(no Now page)" : await page.first().innerText())}`);
  });
});
Then("Now's frame has no {string}", async function (this: OlaiWorld, said: string) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await this.wholeWindow().locator(`${NOW_PAGE} ${FRAME[said]}`).count()) === 0, `Now's frame to have no ${said}`);
});
/** No line under **Also waiting** for the list headed `said`, whether or not
 *  there is such a section. */
Then("Now counts nothing under {string}", async function (this: OlaiWorld, said: string) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const names = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_ALSO} ${NOW_LINE} > span:nth-child(2)`);
  await this.waitUntil(async () => !(await names.allInnerTexts()).map(oneLine).includes(said), `Now to count nothing under ${said}`);
});

/** THE LINES UNDER **NEEDS YOU**, in the order they are drawn. */
Then("the Needs-you lines are {string}", async function (this: OlaiWorld, wanted: string) {
  const want = wanted.split(",").map((one) => one.trim());
  const labels = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_NEEDS} ${NOW_NEED} .now-need-label`);
  let seen: ReadonlyArray<string> = [];
  await this.waitUntil(async () => {
    seen = (await labels.allInnerTexts()).map(oneLine);
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `the Needs-you lines to be ${wanted}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; they are ${JSON.stringify(seen)}`);
  });
});

const needRow = (world: OlaiWorld, label: string) =>
  world.wholeWindow().locator(`${NOW_PAGE} ${NOW_NEEDS} ${NOW_NEED}`)
    .filter({ has: world.wholeWindow().locator(`.now-need-label:text-is(${JSON.stringify(label)})`) }).first();

Then("the Needs-you line {string} says {string}", async function (this: OlaiWorld, label: string, said: string) {
  const row = needRow(this, label);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => oneLine(await row.innerText()).includes(said), `the Needs-you line ${JSON.stringify(label)} to say ${JSON.stringify(said)}`);
});

Then("the Needs-you line {string} comes from {string}", async function (this: OlaiWorld, label: string, source: string) {
  const row = needRow(this, label);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => oneLine(await row.locator(".now-need-source").innerText()) === source,
    `the Needs-you line ${JSON.stringify(label)} to come from ${JSON.stringify(source)}`);
});

Then("Needs you draws no card", async function (this: OlaiWorld) {
  const section = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_NEEDS}`);
  await section.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const card = await section.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      borders: [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth],
      shadow: style.boxShadow,
    };
  });
  assert.deepStrictEqual(card.borders, ["0px", "0px", "0px", "0px"], "Needs you to draw no border");
  assert.strictEqual(card.shadow, "none", "Needs you to draw no shadow");
});

/** A NEEDS-YOU ACT: the Done button an outline row offers, or its absence. */
Then("the Needs-you line {string} has the Done button named {string}", async function (this: OlaiWorld, label: string, name: string) {
  const row = needRow(this, label);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => {
    const buttons = row.getByRole("button");
    return await buttons.count() === 1
      && oneLine(await buttons.first().innerText()) === "Done"
      && await buttons.first().getAttribute("aria-label") === name;
  }, `the Needs-you line ${JSON.stringify(label)} to have one Done button named ${JSON.stringify(name)}`);
});

Then("the Needs-you line {string} has no button", async function (this: OlaiWorld, label: string) {
  const row = needRow(this, label);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => await row.getByRole("button").count() === 0, `the Needs-you line ${JSON.stringify(label)} to have no button`);
});

When("I press Done on the Needs-you line {string}", async function (this: OlaiWorld, label: string) {
  const row = needRow(this, label);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await row.getByRole("button", { name: `Mark ${label} done`, exact: true }).click({ timeout: POLL_TIMEOUT });
});

Then("the row {string} in {string} is marked done", async function (this: OlaiWorld, id: string, file: string) {
  let node: Record<string, unknown> | undefined;
  await this.waitUntil(async () => {
    node = this.servedNodes(file).find((one) => one["id"] === id);
    return node !== undefined && node["done"] !== undefined && node["done"] !== false;
  }, `the row ${JSON.stringify(id)} in ${JSON.stringify(file)} to be marked done`).catch(() => {
    throw new Error(`the row ${JSON.stringify(id)} is ${JSON.stringify(node)}`);
  });
});

Then("the row {string} in {string} is not marked done", async function (this: OlaiWorld, id: string, file: string) {
  let node: Record<string, unknown> | undefined;
  await this.waitUntil(async () => {
    node = this.servedNodes(file).find((one) => one["id"] === id);
    return node !== undefined && (node["done"] === undefined || node["done"] === false);
  }, `the row ${JSON.stringify(id)} in ${JSON.stringify(file)} not to be marked done`).catch(() => {
    throw new Error(`the row ${JSON.stringify(id)} is ${JSON.stringify(node)}`);
  });
});

Then("Needs you is not drawn", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await this.wholeWindow().locator(`${NOW_PAGE} ${NOW_NEEDS}`).count()) === 0, "Needs you not to be drawn");
});

/** HOW MANY UPDATES THE STAND-IN WAS ASKED FOR, one line each in the vault. */
const updates = (world: OlaiWorld): number => {
  const file = join(world.scratch(), ".olai-now-runs");
  return existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).length : 0;
};
Then("the agent was asked to update Now {int} time(s)", async function (this: OlaiWorld, count: number) {
  await this.waitUntil(async () => updates(this) === count, `the agent to have been asked ${count} time(s)`);
});

/** WHAT THE AGENT WAS HANDED: the newest update's message whole, as the
 *  stand-in wrote it down (`.olai-now-said` in the vault), and its item lines'
 *  labels under one heading, in order. */
const said = (world: OlaiWorld): ReadonlyArray<string> => {
  const file = join(world.scratch(), ".olai-now-said");
  return existsSync(file) ? readFileSync(file, "utf8").split("\n") : [];
};
const listedUnder = (lines: ReadonlyArray<string>, heading: string): ReadonlyArray<string> =>
  lines.flatMap((line) => {
    const item = /^- \[(.*?)\] id=\S+ \| label: (.*?)(?: \| |$)/.exec(line);
    return item !== null && item[1] === heading ? [item[2]!] : [];
  });
Then("the agent's newest update lists {string} under {string}", async function (this: OlaiWorld, labels: string, heading: string) {
  const want = labels.split(",").map((one) => one.trim());
  let seen: ReadonlyArray<string> = [];
  await this.waitUntil(async () => {
    seen = listedUnder(said(this), heading);
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `the agent's newest update to list ${labels} under ${heading}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it lists ${JSON.stringify(seen)}`);
  });
});
Then("the agent's newest update lists nothing under {string}", async function (this: OlaiWorld, heading: string) {
  await this.waitUntil(async () => said(this).length > 0 && listedUnder(said(this), heading).length === 0,
    `the agent's newest update to list nothing under ${heading}`);
});
/** Some line of it holds `words`, such as `body: The quote is attached.`. */
Then("the agent's newest update holds {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => said(this).some((line) => line.includes(words)), `the agent's newest update to hold ${words}`)
    .catch((error: unknown) => { throw new Error(`${String(error)}; its items read ${JSON.stringify(said(this).filter((line) => line.startsWith("- [")))}`) });
});
Then("the agent's newest update does not hold {string}", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => said(this).length > 0 && !said(this).some((line) => line.includes(words)),
    `the agent's newest update not to hold ${words}`)
    .catch((error: unknown) => { throw new Error(`${String(error)}; its items read ${JSON.stringify(said(this).filter((line) => line.startsWith("- [")))}`) });
});

/** THE MODEL, from Now's own line: chat's seat, pressed, then chat's list. */
When("I change Now's model to {string}", async function (this: OlaiWorld, model: string) {
  const line = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_AGENT_LINE}`);
  await line.locator(selector(PLUGIN_TESTID.chatNowModel)).click({ timeout: POLL_TIMEOUT });
  await line.getByRole("button", { name: "Change model", exact: true }).click({ timeout: POLL_TIMEOUT });
  await line.getByRole("list", { name: "Models", exact: true }).getByRole("button", { name: model, exact: true }).click({ timeout: POLL_TIMEOUT });
});
Then("Now's model is {string}", async function (this: OlaiWorld, model: string) {
  const line = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_AGENT_LINE}`);
  const press = line.locator(selector(PLUGIN_TESTID.chatNowModel));
  await this.waitUntil(async () => (await press.count()) === 1 || (await line.getByRole("button", { name: "Change model", exact: true }).count()) === 1, "chat's seat on Now's line");
  if (await press.count() === 1) await press.click();
  const picker = line.getByRole("button", { name: "Change model", exact: true });
  await this.waitUntil(async () => (await picker.count()) === 1 && oneLine(await picker.innerText()).includes(model), `Now's model to be ${model}`);
});

/** THE NEWEST UPDATE IN THE NOW CHAT, read line by line. An update is the KEEPING
 *  PLUGIN's message: a machine's row, folded to its first line. Updates between
 *  the person's messages are one range line, so a range is opened first — and
 *  then the newest update row in it, whose body holds what the agent was handed. */
const lastUpdate = async (world: OlaiWorld): Promise<ReadonlyArray<string>> => {
  const ranges = world.chat(selector(PLUGIN_TESTID.chatRange));
  if (await ranges.count() > 0) {
    const range = ranges.last();
    if (await range.getAttribute("data-open") !== "true") await world.press(range.locator("button"));
  }
  const row = world.chat(selector(PLUGIN_TESTID.chatRang)).filter({ hasText: "Update the Now page:" }).last();
  const fold = row.locator(selector(PLUGIN_TESTID.chatRangFold));
  if ((await fold.count()) === 1 && (await row.locator(selector(PLUGIN_TESTID.chatRangBody)).count()) === 0) await world.press(fold);
  return (await row.innerText({ timeout: POLL_TIMEOUT })).split("\n").map((line) => line.trim());
};
Then("the Now chat's newest update holds the line {string}", async function (this: OlaiWorld, said: string) {
  let lines: ReadonlyArray<string> = [];
  await this.waitUntil(async () => {
    lines = await lastUpdate(this);
    return lines.filter((line) => line === said).length === 1;
  }, `the Now chat's newest update to hold the line ${said} once`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it reads ${JSON.stringify(lines)}`);
  });
});
/** Some line of it holds `said`, such as `label: worktop quote`. */
Then("the Now chat's newest update holds {string}", async function (this: OlaiWorld, said: string) {
  let lines: ReadonlyArray<string> = [];
  await this.waitUntil(async () => {
    lines = await lastUpdate(this);
    return lines.some((line) => line.includes(said));
  }, `the Now chat's newest update to hold ${said}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it reads ${JSON.stringify(lines)}`);
  });
});
/** No line of it holds `said`. The update before it held it, so this waits for
 *  the newest update to be drawn, and fails while the newest still holds it. */
Then("the Now chat's newest update does not hold {string}", async function (this: OlaiWorld, said: string) {
  let lines: ReadonlyArray<string> = [];
  await this.waitUntil(async () => {
    lines = await lastUpdate(this);
    return lines.length > 0 && !lines.some((line) => line.includes(said));
  }, `the Now chat's newest update not to hold ${said}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it reads ${JSON.stringify(lines.filter((line) => line.includes(said)))}`);
  });
});
/** The labels of the lines it marks `(new)`, in order. */
Then("the Now chat's newest update marks {string} new, and no other line", async function (this: OlaiWorld, labels: string) {
  const want = labels.split(",").map((one) => one.trim());
  let lines: ReadonlyArray<string> = [];
  let seen: ReadonlyArray<string> = [];
  await this.waitUntil(async () => {
    lines = await lastUpdate(this);
    seen = lines.filter((line) => line.includes(" | (new)")).map((line) => /label: (.*?) \|/.exec(line)?.[1] ?? line);
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `the Now chat's newest update to mark ${labels} new`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it marks ${JSON.stringify(seen)} in the lines ${JSON.stringify(lines.filter((line) => line.includes("label:")))}`);
  });
});
/** One line of it, by its label, carries a mark such as `(notice)`. */
Then("the Now chat's newest update marks the line {string} {string}", async function (this: OlaiWorld, label: string, mark: string) {
  let line: string | undefined;
  await this.waitUntil(async () => {
    line = (await lastUpdate(this)).find((one) => one.split(" | ").includes(`label: ${label}`));
    return line !== undefined && line.split(" | ").includes(mark);
  }, `the Now chat's newest update to mark the line ${label} ${mark}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; the line reads ${JSON.stringify(line ?? "(no such line)")}`);
  });
});

When("I press Now's every", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(`${NOW_PAGE} ${NOW_EVERY}`).click({ timeout: POLL_TIMEOUT });
});
Then("Now's line says {string}", async function (this: OlaiWorld, said: string) {
  const line = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_AGENT_LINE}`);
  await this.waitUntil(async () => oneLine(await line.innerText()).includes(said), `Now's line to say ${said}`);
});

/** The note removed by another program, as a person deleting it in a file
 *  manager would. */
When("the note {string} is deleted outside olai", function (this: OlaiWorld, note: string) {
  rmSync(join(this.scratch(), note));
});

/** THE `every` SETTING AS A PERSON CHANGES IT: in **Preferences**, where the
 *  plugin's promoted row is (`plugin-now-every`). */
When("I set Now's every to {string} in the preferences", async function (this: OlaiWorld, value: string) {
  await showPreferences(this.page);
  const input = this.wholeWindow().locator(`${PREFS_ROW}${attr("data-pref", "plugin-now-every")} ${selector(PLUGIN_TESTID.pluginKnob)} input`);
  await input.fill(value, { timeout: POLL_TIMEOUT });
  await input.press("Enter");
});

/** A row's title rewritten on disk, as another writer would leave it. */
Given("the row {string} is titled {string} in {string}", function (this: OlaiWorld, id: string, title: string, file: string) {
  const lines = this.servedNodes(file).map((node) => JSON.stringify(node.id === id ? { ...node, title } : node));
  this.writeServed(file, lines.join("\n"));
});
