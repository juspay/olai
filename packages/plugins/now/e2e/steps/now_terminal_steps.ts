/**
 * READING NOW FROM A TERMINAL — `olai surface now read`, run as a real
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
import { attr, oneLine, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_ALSO, NOW_LINE, NOW_LINE_DETAIL, NOW_PAGE, NOW_PART } from "../selectors.ts";
import { AGENDA_PART_LINE } from "../../../journal/e2e/selectors.ts";

const run = promisify(execFile);

/** The fields these steps read of the verb's answer. */
interface ReadingWidget {
  readonly kind: string;
  readonly width: string;
  readonly seat: string;
  readonly row?: number;
  readonly placed: ReadonlyArray<{ readonly id: string; readonly why?: string }>;
  readonly view: Readonly<Record<string, unknown>>;
}
/** A widget's view, as the read's own JSON: these steps are about that value. */
const viewOf = <T>(widget: { readonly view: Readonly<Record<string, unknown>> }): T => widget.view as T;
interface DayView {
  readonly title: string;
  readonly hours: ReadonlyArray<{ readonly label: string }>;
  readonly chips: ReadonlyArray<{ readonly item: { readonly label: string }; readonly late?: string }>;
  readonly pins: ReadonlyArray<{ readonly item: { readonly label: string }; readonly time: string; readonly at: number; readonly lane: number; readonly flip: boolean }>;
}
interface TimelineView {
  readonly line: { readonly rungs: ReadonlyArray<{
    readonly date: string;
    readonly felt: { readonly standing: string; readonly calendar: string };
    readonly quiet: { readonly label?: string };
    readonly band?: string;
    readonly rows: ReadonlyArray<
      | { readonly kind: "now"; readonly when: string }
      | { readonly kind: "item"; readonly item: { readonly label: string; readonly trail?: string }; readonly when: string; readonly pill?: string }
    >;
  }> };
}
interface Reading {
  readonly state: string;
  readonly headline: string | null;
  readonly asOf: string | null;
  readonly needsYou: ReadonlyArray<{ readonly source: string; readonly label: string }>;
  readonly widgets: ReadonlyArray<ReadingWidget>;
  readonly waiting: ReadonlyArray<{ readonly key: string; readonly source: string; readonly href?: string; readonly waiting: number; readonly new: number; readonly said: string }>;
  readonly parts: ReadonlyArray<{ readonly key: string; readonly source: string; readonly href?: string; readonly view: Readonly<Record<string, unknown>> }>;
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

/**
 * ONE READ of the binary, through the same environment every spawn gets: the
 * dead address unless the step names this scenario's own server. A step that
 * names no address must not fall through to the olai installed on this machine.
 */
const terminal = async (
  world: OlaiWorld,
  argv: ReadonlyArray<string>,
  env: Readonly<Record<string, string | undefined>> = {},
): Promise<string> => {
  const { stdout } = await run(binary(), argv, {
    env: { ...process.env, OLAI_SURFACE_URL: "http://127.0.0.1:1", ...env },
    maxBuffer: 32 * 1024 * 1024,
  });
  return stdout;
};

const readNow = async (world: OlaiWorld, argv: ReadonlyArray<string>, env?: Readonly<Record<string, string | undefined>>): Promise<void> => {
  const stdout = await terminal(world, argv, env);
  lastReading.set(world, { said: JSON.parse(stdout) as Reading, printed: stdout });
};

When("I read Now from a terminal", async function (this: OlaiWorld) {
  await readNow(this, ["surface", "now", "read", "--url", this.baseUrl]);
});

When("I read Now from a terminal with the address before the plugin's name", async function (this: OlaiWorld) {
  await readNow(this, ["surface", "--url", this.baseUrl, "now", "read"]);
});

When("I read Now from a terminal with the address from the variable", async function (this: OlaiWorld) {
  await readNow(this, ["surface", "now", "read"], { OLAI_SURFACE_URL: this.baseUrl });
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
    const stdout = await terminal(this, ["surface", "now", "read", "--url", this.baseUrl]);
    printed = stdout;
    const said = JSON.parse(stdout) as { readonly waiting: ReadonlyArray<{ readonly source: string; readonly waiting: number; readonly new: number }> };
    const one = said.waiting.find((entry) => entry.source === source);
    return (one === undefined ? 0 : one.waiting + one.new) === count;
  }, `a terminal to read ${count} waiting under ${source}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it read ${printed}`);
  });
});

/** Each widget's own reasons, in the page's order: what its `[data-why]`
 *  elements say is what the read gives for that widget's placed lines. */
Then("the terminal was given each widget's own reasons", async function (this: OlaiWorld) {
  const want = readingIn(this).widgets.map((widget) => widget.placed.flatMap((one) => one.why === undefined ? [] : [one.why]));
  let seen: ReadonlyArray<ReadonlyArray<string>> = [];
  await this.waitUntil(async () => {
    seen = await this.wholeWindow().locator(`${NOW_PAGE} [data-widget]`).evaluateAll((all) =>
      all
        .slice()
        .sort((one, two) => Number(one.getAttribute("data-at")) - Number(two.getAttribute("data-at")))
        .map((one) => [...one.querySelectorAll("[data-why]")].map((why) => (why.textContent ?? "").trim())));
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `the page to draw the reasons ${JSON.stringify(want)}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it draws ${JSON.stringify(seen)}`);
  });
});

/** One number tile in the read, by its caption, and the tone it wears. */
Then("the terminal's tile {string} is marked {string}", function (this: OlaiWorld, caption: string, tone: string) {
  const widget = readingIn(this).widgets.find((one) => one.kind === "tally");
  assert.ok(widget !== undefined, "the reading to hold a tally");
  // The read is the server's own JSON, which these steps read as the page's value.
  const tiles = widget.view["tiles"] as ReadonlyArray<{ readonly caption: string; readonly tone?: string }> | undefined;
  assert.ok(tiles !== undefined, `the tally to hold tiles: ${JSON.stringify(widget.view)}`);
  const tile = tiles.find((one) => one.caption === caption);
  assert.ok(tile !== undefined, `the tally to hold the tile ${JSON.stringify(caption)}: ${JSON.stringify(tiles)}`);
  assert.strictEqual(tile.tone ?? "", tone);
});

/** The line under the heading, as a program reads it. */
Then("the terminal was given the state {string}", function (this: OlaiWorld, said: string) {
  assert.strictEqual(readingIn(this).state, said);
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

/** THE BOARD: every cell where the page puts it, and each row of the main
 *  column holding exactly the widgets the read gives that row. */
Then("the terminal's widgets stand where the page's do", async function (this: OlaiWorld) {
  const want = readingIn(this).widgets.map((widget) => ({ kind: widget.kind, width: widget.width, seat: widget.seat }));
  let seen: ReadonlyArray<{ readonly kind: string | null; readonly width: string | null; readonly seat: string | null }> = [];
  await this.waitUntil(async () => {
    seen = await this.wholeWindow().locator(`${NOW_PAGE} [data-widget]`).evaluateAll((all) =>
      all
        .slice()
        .sort((one, two) => Number(one.getAttribute("data-at")) - Number(two.getAttribute("data-at")))
        .map((one) => ({ kind: one.getAttribute("data-widget"), width: one.getAttribute("data-width"), seat: one.getAttribute("data-seat") })));
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `the page's cells to stand where the read says: ${JSON.stringify(want)}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it draws ${JSON.stringify(seen)}`);
  });
  const drawnRows = await this.wholeWindow().locator(`${NOW_PAGE} .wk-row`).evaluateAll((all) =>
    all.map((row) => [...row.querySelectorAll("[data-widget]")].map((one) => one.getAttribute("data-at"))));
  const rows = new Map<number, string[]>();
  for (const [at, widget] of readingIn(this).widgets.entries()) {
    if (widget.seat !== "main") continue;
    const row = widget.row ?? 0;
    const held = rows.get(row);
    if (held === undefined) rows.set(row, [String(at)]);
    else held.push(String(at));
  }
  assert.deepStrictEqual(drawnRows, [...rows.values()]);
});

/** THE DAY: its heading, its chips, its hour labels and each pin's clock,
 *  words, place, height and side. */
Then("the terminal's day is the page's day", async function (this: OlaiWorld) {
  const widget = readingIn(this).widgets.find((one) => one.kind === "day");
  assert.ok(widget !== undefined, "the reading to hold a day");
  const view = viewOf<DayView>(widget);
  const want = {
    title: view.title,
    chips: view.chips.map((chip) => ({ label: chip.item.label, late: chip.late ?? null })),
    hours: view.hours.map((hour) => hour.label),
    pins: view.pins.map((pin) => ({
      time: pin.time, label: pin.item.label,
      at: `${Math.round(pin.at * 10000) / 100}%`, lane: String(pin.lane), flip: pin.flip,
    })),
  };
  let seen: typeof want | undefined;
  await this.waitUntil(async () => {
    seen = await this.wholeWindow().locator(`${NOW_PAGE} [data-widget="day"]`).evaluateAll((days) => {
      const day = days[0];
      if (day === undefined) return undefined;
      return {
        title: (day.querySelector(".wk-title")?.textContent ?? "").trim(),
        chips: [...day.querySelectorAll(".wk-chip")].map((chip) => ({
          label: (chip.querySelector(".wk-label")?.textContent ?? "").trim(),
          late: chip.querySelector(".wk-chip-late")?.textContent?.trim() ?? null,
        })),
        hours: [...day.querySelectorAll(".wk-day-hour")].map((hour) => (hour.textContent ?? "").trim()),
        pins: [...day.querySelectorAll(".wk-pin")].map((pin) => {
          // A pin is the kit's own element, so its inline colours are readable.
          const element = pin as HTMLElement;
          return {
            time: (pin.querySelector(".wk-pin-time")?.textContent ?? "").trim(),
            label: (pin.querySelector(".wk-label")?.textContent ?? "").trim(),
            at: element.style.getPropertyValue("--wk-at").trim(),
            lane: element.style.getPropertyValue("--wk-lane").trim(),
            flip: pin.hasAttribute("data-flip"),
          };
        }),
      };
    });
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `the page's day to be the read's day: ${JSON.stringify(want)}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it draws ${JSON.stringify(seen)}`);
  });
});

/** THE LINE OF TIME: every day with its band, its silence and its date, and
 *  every row of it with the words, the far gutter and the pill. */
Then("the terminal's timeline is the page's timeline", async function (this: OlaiWorld) {
  const widget = readingIn(this).widgets.find((one) => one.kind === "timeline");
  assert.ok(widget !== undefined, "the reading to hold a timeline");
  const view = viewOf<TimelineView>(widget);
  const want = view.line.rungs.map((rung) => ({
    date: rung.date,
    when: rung.felt.standing,
    band: rung.band ?? null,
    quiet: rung.quiet.label ?? null,
    calendar: rung.felt.calendar,
    rows: rung.rows.map((row) => row.kind === "now"
      ? { kind: row.kind, when: row.when }
      : { kind: row.kind, label: row.item.label, when: row.when, pill: row.pill ?? null }),
  }));
  let seen: unknown;
  await this.waitUntil(async () => {
    seen = await this.wholeWindow().locator(`${NOW_PAGE} [data-widget="timeline"]`).evaluateAll((widgets) => {
      const timeline = widgets[0];
      if (timeline === undefined) return undefined;
      return [...timeline.querySelectorAll(".wk-rung")].map((rung) => ({
        date: rung.getAttribute("data-date"),
        when: rung.getAttribute("data-when"),
        band: rung.querySelector(".wk-band")?.textContent?.trim() ?? null,
        quiet: rung.querySelector(".wk-quiet")?.textContent?.trim() ?? null,
        calendar: rung.querySelector(".wk-date")?.textContent?.trim() ?? null,
        rows: [...rung.querySelectorAll(".wk-now, .wk-item")].map((row) => row.classList.contains("wk-now")
          ? { kind: "now", when: (row.querySelector(".wk-far")?.textContent ?? "").trim() }
          : {
            kind: "item",
            label: (row.querySelector(".wk-label")?.textContent ?? "").trim(),
            when: (row.querySelector(".wk-far")?.textContent ?? "").trim(),
            pill: row.querySelector(".wk-pill")?.textContent?.trim() ?? null,
          }),
      }));
    });
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `the page's timeline to be the read's timeline: ${JSON.stringify(want)}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it draws ${JSON.stringify(seen)}`);
  });
});

/** THE AGENDA PART, AS ITS OWNER DRAWS IT: the folded line's own words. */
Then("the terminal's Agenda says what the page's part says", async function (this: OlaiWorld) {
  const part = readingIn(this).parts.find((one) => one.key === "journal");
  assert.ok(part !== undefined, `the read to carry the journal's part: ${JSON.stringify(readingIn(this).parts)}`);
  const said = viewOf<{ readonly said: string }>(part).said;
  const line = this.wholeWindow().locator(`${AGENDA_PART_LINE} span`);
  let seen = "";
  await this.waitUntil(async () => {
    seen = oneLine(await line.innerText({ timeout: POLL_TIMEOUT }));
    return seen === said;
  }, `the page's part to say ${JSON.stringify(said)}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it says ${JSON.stringify(seen)}`);
  });
});

/** THE WHOLE AGENDA PART: the same days, bands, silences, rows, gutters and
 *  pills as the timeline step, and each row's quiet second line. */
Then("the terminal's Agenda is the page's Agenda", async function (this: OlaiWorld) {
  const part = readingIn(this).parts.find((one) => one.key === "journal");
  assert.ok(part !== undefined, `the read to carry the journal's part: ${JSON.stringify(readingIn(this).parts)}`);
  const view = viewOf<TimelineView>(part);
  const want = view.line.rungs.map((rung) => ({
    date: rung.date,
    when: rung.felt.standing,
    band: rung.band ?? null,
    quiet: rung.quiet.label ?? null,
    calendar: rung.felt.calendar,
    rows: rung.rows.map((row) => row.kind === "now"
      ? { kind: row.kind, when: row.when }
      : { kind: row.kind, label: row.item.label, when: row.when, pill: row.pill ?? null, trail: row.item.trail ?? null }),
  }));
  let seen: unknown;
  const partOnPage = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_PART}${attr("data-key", "journal")}`);
  await this.waitUntil(async () => {
    seen = await partOnPage.evaluateAll((parts) => {
      const root = parts[0];
      if (root === undefined) return undefined;
      return [...root.querySelectorAll(".wk-rung")].map((rung) => ({
        date: rung.getAttribute("data-date"),
        when: rung.getAttribute("data-when"),
        band: rung.querySelector(".wk-band")?.textContent?.trim() ?? null,
        quiet: rung.querySelector(".wk-quiet")?.textContent?.trim() ?? null,
        calendar: rung.querySelector(".wk-date")?.textContent?.trim() ?? null,
        rows: [...rung.querySelectorAll(".wk-now, .wk-item")].map((row) => row.classList.contains("wk-now")
          ? { kind: "now", when: (row.querySelector(".wk-far")?.textContent ?? "").trim() }
          : {
            kind: "item",
            label: (row.querySelector(".wk-label")?.textContent ?? "").trim(),
            when: (row.querySelector(".wk-far")?.textContent ?? "").trim(),
            pill: row.querySelector(".wk-pill")?.textContent?.trim() ?? null,
            trail: row.querySelector(".wk-trail")?.textContent?.trim() ?? null,
          }),
      }));
    });
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `the page's Agenda to be the read's Agenda: ${JSON.stringify(want)}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it draws ${JSON.stringify(seen)}`);
  });
});

/** No count in the read belongs to a list of this heading. */
Then("the terminal was given no count under {string}", function (this: OlaiWorld, source: string) {
  const { said, printed } = printedIn(this);
  assert.ok(!said.waiting.some((one) => one.source === source), `the reading counts ${source}: ${printed}`);
});

/** THE PAGE'S **Also waiting**, line by line, in order: the heading, the
 *  count words, and the address where the entry has one. No section is no
 *  entries. */
Then("the terminal was given the page's Also waiting", async function (this: OlaiWorld) {
  const want = readingIn(this).waiting.map((one) => ({ label: one.source, detail: one.said, href: one.href ?? null }));
  const section = this.wholeWindow().locator(`${NOW_PAGE} ${NOW_ALSO}`);
  let seen: Array<{ readonly label: string; readonly detail: string; readonly href: string | null }> = [];
  await this.waitUntil(async () => {
    const lines = section.locator(`${NOW_LINE}`);
    const count = await lines.count();
    seen = [];
    for (let index = 0; index < count; index++) {
      const line = lines.nth(index);
      seen.push({
        label: oneLine(await line.locator("span").nth(1).innerText()),
        detail: oneLine(await line.locator(`${NOW_LINE_DETAIL}`).innerText()),
        href: await line.getAttribute("href"),
      });
    }
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `the page's Also waiting to be the read's: ${JSON.stringify(want)}`).catch((error: unknown) => {
    throw new Error(`${String(error)}; it draws ${JSON.stringify(seen)}`);
  });
});
