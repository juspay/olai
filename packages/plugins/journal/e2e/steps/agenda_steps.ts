/**
 * The agenda: what is owed, read forward off the same dates a day page reads
 * backward — and drawn as ONE SPINE OF TIME (`agenda-spine`, 2026-08-18).
 *
 * Two things these steps are careful about, and both are the journal's own
 * rules one page over. WHERE a day sits is asked by `data-when` — `late`,
 * `today`, `ahead` — rather than by the words its heading is titled with: which
 * side of now a day is on is a promise, and "Yesterday · Mon, Aug 17" is not.
 * And a day with nothing on it is absent rather than empty, so "what the line
 * runs through" is a list of facts and not a count of headings. TODAY is the
 * one exception, and it is the ruling rather than a leak: now is a place on the
 * line whether or not anything is due on it.
 *
 * And TODAY is asked of the clock with the same function the client uses
 * (`client/clock.ts`), imported rather than re-spelled, for the reason
 * `journal_steps.ts` gives: a suite that computed the day its own way would
 * disagree with the browser at exactly midnight, in one time zone, on somebody
 * else's machine. EVERY OTHER DAY these scenarios name is that one stepped
 * ({@link daysFromToday}) with `@olai/format`'s own `shiftDay` — integers over
 * `{year, month, day}`, never milliseconds added to an instant, because the day
 * a clock goes forward is not twenty-four hours later. One spelling of "the day
 * after this one", so tomorrow and a fortnight out cannot come from two
 * different calendars.
 */

import * as assert from "node:assert";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { linesDrawn } from "@olai/tests/harness/lines.ts";

import { shiftDay } from "@olai/format";
import { isoDayOf } from "@olai/web/testlib";

import {
  attr,
  DATE,
  DAY_GROUP,
  drawn,
  expectAbsent,
  expectDrawn,
  HYDRATION_TIMEOUT,
  NODE,
  NODE_MENU,
  nodeSelector,
  POLL_TIMEOUT,
  readable,
  SIDEBAR_BODY,
} from "@olai/tests/harness/world.ts";
import {
  AGENDA_COUNT,
  AGENDA_DAY,
  AGENDA_EMPTY,
  AGENDA_LABEL,
  AGENDA_LINK,
  AGENDA_OWED,
  AGENDA_PAGE,
  AGENDA_PART,
  AGENDA_PART_FOLD,
  AGENDA_PART_LINE,
  AGENDA_PILL,
  AGENDA_QUIET,
  AGENDA_SPINE,
  AGENDA_TRAIL,
  AGENDA_WORD,
  NOW_DAY,
  RAIL_AGENDA,
  THUMB_NOW,
} from "../selectors.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

/** A day counted from today, in the reader's own zone: the browser's own day
 *  (`isoDayOf`), stepped by the format's own calendar (`shiftDay`). */
const daysFromToday = (days: number): string =>
  shiftDay(isoDayOf(new Date()), days);

/** The day after this one — the one every scenario about "coming up" names. */
const tomorrow = (): string => daysFromToday(1);

/** The days on one stretch of the line, by which side of now they are on.
 *  Exported for the reason `outline_tree_steps.ts`'s `revealGutter` is: a
 *  second file asserts about a day's standing (`repeat_steps.ts`, for the
 *  occurrence a completion made), and a second spelling of it would be two
 *  answers to one question. */
export const standingSelector = (when: string): string =>
  `${AGENDA_DAY}${attr("data-when", when)}`;

// ── opening it ─────────────────────────────────────────────────────────

When("I open the agenda", async function (this: OlaiWorld) {
  await this.openAgenda();
  await this.frontLane().locator(AGENDA_PART).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

/** The OLDER address, which the journal still claims and answers by going to
 *  the part — the link somebody bookmarked before the page was retired. */
When("I open the old agenda address", async function (this: OlaiWorld) {
  await this.openOldAgenda();
});

When(
  "I open the old agenda address narrowed by {string}",
  async function (this: OlaiWorld, filter: string) {
    await this.openOldAgenda(filter);
  },
);

/**
 * WHAT `/agenda` DRAWS WITH NOTHING TO HAND ITS READER TO — the claim's own
 * face, which is the journal's and stands only while the Now row is away
 * (`src/browser.tsx`'s `AgendaFace`). A page rather than a redirect, because
 * the address is still claimed: letting it fall through would answer somebody
 * else's page for it.
 */
Then("the agenda page says the Now row is off", async function (this: OlaiWorld) {
  const face = this.frontLane().locator(AGENDA_PAGE);
  await face.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(
    async () => readable(await face.innerText()).includes("row is off"),
    "the /agenda face to say which row is off",
  );
});

/** ...and the column with no Now row at all, which is what the count, the
 *  chevron and the owed rows hang on. */
Then("the column has no Now row", async function (this: OlaiWorld) {
  await this.showSidebar();
  await expectAbsent(this, SIDEBAR_BODY, AGENDA_OWED, "the column still draws a Now row");
});

/** The way in from the directory column — the **Now** row, which carries what
 *  is owed since the Agenda entry was retired. */
When("I follow the agenda link", async function (this: OlaiWorld) {
  // On a phone the column is behind the burger; on a laptop this does nothing.
  await this.showSidebar();
  await this.press(this.wholeWindow().locator(AGENDA_LINK));
});

/** ...and the same door on the folded strip of icons, landed in the tab in
 *  front: the rail's **Now** icon, which goes where the row it folds down
 *  goes. */
When("I open Now from the rail", async function (this: OlaiWorld) {
  await this.press(this.wholeWindow().locator(RAIL_AGENDA));
  await this.frontLane().locator(AGENDA_PART).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/** The part, unfolded or folded — the one fact the fold is, read off the part
 *  rather than off whether a line of time happens to be on screen. */
const expectFolded = async (world: OlaiWorld, folded: boolean): Promise<void> => {
  await world.expectAttribute(AGENDA_PART, "data-folded", String(folded), "the agenda part", HYDRATION_TIMEOUT);
};

Then("the agenda part is unfolded", async function (this: OlaiWorld) {
  await expectFolded(this, false);
});

Then("the agenda part is folded away", async function (this: OlaiWorld) {
  await expectFolded(this, true);
  await expectAbsent(this, AGENDA_PART, AGENDA_SPINE, "the folded agenda part draws its line of time");
});

When("I fold the agenda part", async function (this: OlaiWorld) {
  await this.press(this.frontLane().locator(AGENDA_PART_FOLD));
  await expectFolded(this, true);
});

When("I unfold the agenda part", async function (this: OlaiWorld) {
  await this.press(this.frontLane().locator(AGENDA_PART_FOLD));
  await expectFolded(this, false);
});

/** What the ONE LINE says when the part is folded: what is owed and what is
 *  coming, in the words the row in the column says the first half in. */
Then(
  "the agenda part says {string}",
  async function (this: OlaiWorld, said: string) {
    const line = this.frontLane().locator(AGENDA_PART_LINE).first();
    await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    await this.waitUntil(
      async () => (await line.innerText().catch(() => "")).includes(said),
      `the agenda part to say "${said}"`,
    );
  },
);

/** `/now/agenda` names no date, so the part has to be answering for the day the
 *  reader is standing on — the same promise `/today` keeps. The day is the Now
 *  page's own, drawn beside its heading. */
Then("the agenda says it is today", async function (this: OlaiWorld) {
  await this.expectAttribute(
    NOW_DAY,
    "data-date",
    isoDayOf(new Date()),
    "the Now page",
    HYDRATION_TIMEOUT,
  );
});

// ── what is on it ──────────────────────────────────────────────────────

/**
 * The line, day by day: which side of now each one is on, in the order it is
 * drawn.
 *
 * The whole shape of the page in one list — what has gone, above now, above
 * what is coming — and it is read as FACTS rather than as headings, so a
 * scenario says nothing about the words a day is titled with.
 *
 * Each standing is WAITED FOR before the whole list is compared, and that is
 * what makes the step usable under a live page: a node written into today's
 * date arrives on the next revision the store publishes, and a list read the
 * instant the file lands would be the previous frame's answer — which, with the
 * late days already drawn, is a perfectly plausible wrong one.
 */
Then(
  "the agenda spine runs {string}",
  async function (this: OlaiWorld, expected: string) {
    for (const when of new Set(expected.split(",").map((one) => one.trim()))) {
      await this.frontLane()
        .locator(standingSelector(when))
        .first()
        .waitFor({ state: "attached", timeout: POLL_TIMEOUT });
    }
    await expectDrawn(this, this.frontLane().locator(AGENDA_DAY), "data-when", expected);
  },
);

/** No line at all — the page's own claim that there is nothing to draw one
 *  for. A lone today dot over an empty page is a diagram of nothing, so the
 *  line is drawn exactly when something is owed. */
Then("the agenda draws no spine", async function (this: OlaiWorld) {
  await expectAbsent(
    this,
    AGENDA_PART,
    AGENDA_SPINE,
    "the agenda draws a line of time with nothing on it",
  );
});

/** The chrome that went: no file heading over any day. Which outline a row
 *  lives in is the muted ancestry under it and the `data-file` on it — a
 *  heading per file per day was the repetition this page was redrawn to lose. */
Then("the agenda draws no file headings", async function (this: OlaiWorld) {
  await this.frontLane()
    .locator(AGENDA_SPINE)
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.strictEqual(
    await this.wholeWindow().locator(`${AGENDA_PART} ${DAY_GROUP}`).count(),
    0,
    "the agenda heads a day with the outline its rows came from",
  );
});

/** Every row of one stretch of the line, in DOM order — across its days,
 *  because the order within a day and the order of the days are one reading. */
Then(
  "the spine's {string} rows are {string}",
  async function (this: OlaiWorld, when: string, expected: string) {
    await expectDrawn(
      this,
      this.frontLane().locator(`${standingSelector(when)} ${NODE}`),
      "data-node-id",
      expected,
    );
  },
);

/**
 * WHAT A ROW IS ABOUT — its trail of ancestors, drawn as the quiet second
 * line under it.
 *
 * A day page says the same thing as a crumb per ancestor (`the ancestors of
 * …`), and this says it as the one string the kit holds per line
 * (`@olai/widgets`' `Item.trail`). The CLAIM is the one the old page made and
 * the table keeps — a task torn out of its outline still says what it is
 * about — read as the words the reader gets rather than as the markup two
 * different drawings happen to use.
 */
Then(
  "the agenda row {string} is about {string}",
  async function (this: OlaiWorld, id: string, said: string) {
    const trail = this.node(id).locator(AGENDA_TRAIL);
    await trail.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    await this.waitUntil(
      async () => readable(await trail.innerText()) === readable(said),
      `the row "${id}" to say it is about ${JSON.stringify(said)}`,
    );
  },
);

/** ...and the WORDS OF THE ROW ITSELF on the line of time, which are the
 *  node's own title drawn by the kit's line (`.wk-label`) rather than by the
 *  tree's row — the same claim a tree page makes with `the node … has the
 *  title …`, read where this drawing says it. */
Then(
  "the agenda row {string} is titled {string}",
  async function (this: OlaiWorld, id: string, title: string) {
    const label = this.node(id).locator(AGENDA_LABEL);
    await label.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    await this.waitUntil(
      async () => readable(await label.innerText()) === readable(title),
      `the row "${id}" to be titled ${JSON.stringify(title)}`,
    );
  },
);

/** A LONG TITLE ON THE LINE OF TIME is the kit's label, one line cut with an
 *  ellipsis (`long-outline-row-titles`) — measured as line boxes
 *  (`@olai/tests`' `lines.ts`). */
Then(
  "the agenda row {string} names it on one line, cut short",
  async function (this: OlaiWorld, id: string) {
    const label = this.node(id).locator(AGENDA_LABEL);
    await label.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    await this.waitUntil(async () => {
      const drawn = await linesDrawn(label);
      return drawn.lines === 1 && drawn.cut;
    }, `the agenda row "${id}" to name it on one line, cut short`).catch(async () => {
      const drawn = await linesDrawn(label);
      assert.fail(`the agenda row "${id}" is drawn on ${drawn.lines} line(s)${drawn.cut ? ", cut" : ", whole"}`);
    });
  },
);

/** The days one stretch of the line runs through, oldest first. What a scenario
 *  asks when the DAYS are the answer — three late tasks on three days is three
 *  dots, where the same three in two outlines used to be two groups. */
Then(
  "the spine's {string} days are {string}",
  async function (this: OlaiWorld, when: string, expected: string) {
    await expectDrawn(
      this,
      this.frontLane().locator(standingSelector(when)),
      "data-date",
      expected,
    );
  },
);

/**
 * What a day CALLS itself: felt distance and a weekday, never an ISO date.
 *
 * Asked of the day's own heading, which is also the link to its page — and
 * asked as words the heading CONTAINS rather than the whole of it, because a
 * scenario about "Tomorrow" has no business also pinning which Tuesday
 * tomorrow happens to be.
 */
const expectSays = async (
  world: OlaiWorld,
  date: string,
  said: string,
): Promise<void> => {
  await world.frontLane()
    .locator(`${AGENDA_DAY}${attr("data-date", date)} h2, ${AGENDA_DAY}${attr("data-date", date)} .wk-away`)
    .filter({ hasText: said })
    .first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
};

Then(
  "the day {string} says {string}",
  async function (this: OlaiWorld, date: string, said: string) {
    await expectSays(this, date, said);
  },
);

/** The same, for the two days a tracked fixture cannot name — the suite works
 *  out the date the way the client would and asks about the words. */
Then(
  "the day for tomorrow says {string}",
  async function (this: OlaiWorld, said: string) {
    await expectSays(this, tomorrow(), said);
  },
);

Then(
  "the day {int} days from today says {string}",
  async function (this: OlaiWorld, days: number, said: string) {
    await expectSays(this, daysFromToday(days), said);
  },
);

/** A silence the page NAMES, in the words it names it with. */
Then(
  "the agenda notes {string}",
  async function (this: OlaiWorld, said: string) {
    await this.wholeWindow().locator(AGENDA_QUIET)
      .filter({ hasText: said })
      .first()
      .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  },
);
/**
 * Not on the page at all — which is most of what this feature is about: an
 * occurrence whose day has gone, finished work, a task nobody scheduled.
 *
 * The list is waited for before it is counted, so an absence is read off a page
 * that has actually drawn its answer rather than off one that has not drawn
 * anything yet.
 */
Then(
  "the agenda does not list {string}",
  async function (this: OlaiWorld, id: string) {
    // The PART first, then its rows: an absence read off a part that has not
    // drawn its answer yet is an absence of everything.
    await this.frontLane()
      .locator(AGENDA_PART)
      .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    await drawn(this.frontLane().locator(`${AGENDA_PART} ${NODE}`));
    // A menu write returns before its server revision reaches this page.
    // Wait for the promised absence, not just for the previous frame to draw.
    await this.waitUntil(
      async () => (await this.wholeWindow().locator(`${AGENDA_PART} ${nodeSelector(id)}`).count()) === 0,
      `the node "${id}" to leave the agenda`,
    );
  },
);

Then("the agenda is empty", async function (this: OlaiWorld) {
  await this.frontLane()
    .locator(AGENDA_EMPTY)
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/** The other side of it, for a page a FILTER emptied. "Nothing due" is a
 *  claim about the AGENDA; a query that selected none of it is a claim about
 *  the query, and the bar is where that one is made. A page saying both would
 *  be telling the reader nothing is late while three things are. */
Then("the agenda does not say it is empty", async function (this: OlaiWorld) {
  await expectAbsent(
    this,
    AGENDA_PART,
    AGENDA_EMPTY,
    "the agenda says nothing is due over a part a filter narrowed to nothing",
  );
});

// ── the days ahead ─────────────────────────────────────────────────────

Then("the days ahead are tomorrow", async function (this: OlaiWorld) {
  await expectDrawn(
    this,
    this.frontLane().locator(standingSelector("ahead")),
    "data-date",
    tomorrow(),
  );
});

/** The heading is the way THROUGH: a day page is the fuller answer, and the
 *  agenda deliberately shows neither the note somebody wrote on it nor the
 *  work already finished. */
Then(
  "the day ahead for tomorrow links to that day",
  async function (this: OlaiWorld) {
    const date = tomorrow();
    const link = this.frontLane().locator(`${AGENDA_DAY}${attr("data-date", date)} a`).first();
    await link.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.strictEqual(await link.getAttribute("href"), `/d/${date}`);
  },
);

// ── the tone the pill takes ────────────────────────────────────────────

/** Late, as a `data-` fact on the badge rather than as the colour it is
 *  painted: the tone is a styling decision a refactor may change, and "is this
 *  row late" is the promise. Asked in BOTH directions, because an occurrence
 *  never turning amber is as much of the rule as an overdue task doing so. */
const expectOverdue = async (
  world: OlaiWorld,
  id: string,
  overdue: boolean,
): Promise<void> => {
  // ON A DAY PAGE AND IN A TREE the badge is the row's own date pill, which
  // says so in `data-overdue`. ON THE AGENDA the row is a line on the widget
  // kit's line of time, and lateness is the row's TONE and the pill's — the
  // same fact, read where the row is drawn. Whichever is on screen is asked,
  // and asked IN THE LANE IN FRONT, which is the page this claim is about:
  // the same row is drawn in every tab left open behind it, and the assertion
  // below reads the front one.
  const badge = world.frontLane().locator(`${nodeSelector(id)} ${DATE}`);
  if (await badge.count() > 0) {
    await world.expectAttribute(`${nodeSelector(id)} ${DATE}`, "data-overdue", String(overdue), `the date badge on "${id}"`);
    return;
  }
  await world.expectAttribute(nodeSelector(id), "data-tone", overdue ? "alarm" : "quiet", `the row "${id}"`);
};

Then("the date on {string} is overdue", async function (this: OlaiWorld, id: string) {
  await expectOverdue(this, id, true);
});

/** WHAT the pill says, where the words are the point: on the spine a date pill
 *  is kept only where it adds a fact the day's own heading has not already
 *  given — how late the work is, or the time on a datetime. */
Then(
  "the pill on {string} says {string}",
  async function (this: OlaiWorld, id: string, said: string) {
    const pill = this.frontLane().locator(`${nodeSelector(id)} ${AGENDA_PILL}, ${nodeSelector(id)} ${DATE}`).first();
    await pill.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    await this.waitUntil(
      async () => (await pill.innerText().catch(() => "")).trim() === said,
      `the pill on "${id}" to say "${said}"`,
    );
  },
);

/** And the other half of that rule: no pill at all where the day above the row
 *  has already said the date. */
Then(
  "{string} wears no date pill",
  async function (this: OlaiWorld, id: string) {
    await expectAbsent(
      this,
      nodeSelector(id),
      `${nodeSelector(id)} ${AGENDA_PILL}, ${nodeSelector(id)} ${DATE}`,
      `the row "${id}" repeats a date its day heading already gave`,
    );
  },
);

Then(
  "the date on {string} is not overdue",
  async function (this: OlaiWorld, id: string) {
    await expectOverdue(this, id, false);
  },
);

// ── what the DIRECTORY says about it ───────────────────────────────────

/**
 * The mark on the agenda entry, asked as the FACT it carries rather than as the
 * colour it was painted — the rule every readout in this suite follows, and the
 * reason the entry spells `data-owed` at all.
 *
 * VISIBLE first, and that is load-bearing rather than belt-and-braces: on a
 * phone the whole directory is a sheet that is rendered and hidden, so an
 * attribute read off the DOM alone would pass for a reader who cannot see the
 * entry at all. The count is read as TEXT, because "3" being on screen is the
 * half of this that a `data-` attribute cannot promise.
 */
const expectMark = async (
  world: OlaiWorld,
  face: string,
  shown: number,
): Promise<void> => {
  await world.wholeWindow().locator(AGENDA_OWED)
    .first()
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await world.expectChromeAttribute(AGENDA_OWED, "data-owed", face, "the agenda entry");
  const chip = world.wholeWindow().locator(AGENDA_COUNT).first();
  await world.waitUntil(
    async () => (await chip.innerText().catch(() => "")).trim() === String(shown),
    `the agenda entry to show "${shown}"`,
  );
};

/** One of the two counts the entry carries, drawn or not — the half of this
 *  that says the mark is the agenda's own arithmetic. */
const expectCount = async (
  world: OlaiWorld,
  which: "overdue" | "today",
  count: number,
): Promise<void> => {
  await world.expectChromeAttribute(
    AGENDA_OWED,
    `data-${which}`,
    String(count),
    "the agenda entry",
  );
};

/** Something has slipped: the app's alarm, and the number on it is the LATE
 *  one — whatever else the same reading holds. */
Then(
  "the agenda entry is on fire with {int} late",
  async function (this: OlaiWorld, late: number) {
    await expectMark(this, "overdue", late);
    await expectCount(this, "overdue", late);
  },
);

/** Work on today and nothing late: the quiet face a date badge wears when it is
 *  not overdue. A nudge is not an alarm. */
Then(
  "the agenda entry nudges with {int} on today",
  async function (this: OlaiWorld, count: number) {
    await expectMark(this, "today", count);
    await expectCount(this, "today", count);
  },
);

/** The other half of the loud state: the today count is still COUNTED when the
 *  alarm is what is drawn, so the quieter fact is spoken rather than lost. */
Then(
  "the agenda entry also carries {int} on today",
  async function (this: OlaiWorld, count: number) {
    await expectCount(this, "today", count);
  },
);

Then("the agenda entry is quiet", async function (this: OlaiWorld) {
  await this.expectChromeAttribute(AGENDA_OWED, "data-owed", "quiet", "the agenda entry");
});

/**
 * No chip at all — an agenda with nothing on it wears no mark, not a zero.
 *
 * Read AFTER the face above has been waited for, which is what makes it a real
 * assertion: an absence checked against a page that has not drawn its answer
 * yet is an absence of everything.
 */
Then("the agenda entry wears no count", async function (this: OlaiWorld) {
  await this.expectChromeAttribute(AGENDA_OWED, "data-owed", "quiet", "the agenda entry");
  assert.strictEqual(
    await this.wholeWindow().locator(AGENDA_COUNT).count(),
    0,
    "the agenda entry wears a count with nothing owed behind it",
  );
});

/**
 * ...AND THE ROW WITH NOBODY IN ITS SEAT, which is a different claim: a quiet
 * entry is the journal saying nothing is owed, and this is the journal not
 * being there to say anything at all. The **Now** row is the Now plugin's and
 * stays; the face, the two counts and the chip leave whole with the row that
 * hung them there.
 */
Then("the Now row carries nothing of the agenda", async function (this: OlaiWorld) {
  await this.showSidebar();
  const row = this.wholeWindow().locator(AGENDA_OWED);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(
    async () => (await row.getAttribute("data-owed")) === null,
    "the Now row to report nothing about what is owed",
  );
  assert.strictEqual(
    await this.wholeWindow().locator(AGENDA_COUNT).count(),
    0,
    "the Now row wears a count with no journal behind it",
  );
});

/** What it says OUT LOUD, which is where both numbers always are — a colour is
 *  silence to a screen reader, and the loud face prints only one of them. */
Then(
  "the agenda entry says {string}",
  async function (this: OlaiWorld, said: string) {
    await this.expectChromeAttribute(AGENDA_LINK, "aria-label", said, "the Now row");
  },
);

/**
 * THE ALARM, as the reader's eye gets it — the COMPUTED colour of the word
 * **Now**, not the class that asked for it.
 *
 * Asked this way because the class was there and the colour was not: the row's
 * base ink came later in the stylesheet and won, so a scenario reading the
 * class would have passed over a row nobody could see was red. What is
 * compared is the word against a row that is NOT on fire, which is a
 * comparison a palette change cannot break.
 */
const inkOfWord = async (world: OlaiWorld): Promise<string> => {
  const word = world.wholeWindow().locator(AGENDA_WORD).first();
  await word.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  return await word.evaluate((el) => getComputedStyle(el).color);
};

Then("the word Now is drawn in the alarm colour", async function (this: OlaiWorld) {
  const alarm = await this.wholeWindow().locator("body").evaluate((el) => {
    const probe = el.ownerDocument.createElement("span");
    probe.className = "text-alarm";
    el.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  });
  await this.waitUntil(
    async () => (await inkOfWord(this)) === alarm,
    `the word Now to be drawn in the alarm colour (${alarm})`,
  );
});

Then("the word Now is not drawn in the alarm colour", async function (this: OlaiWorld) {
  const alarm = await this.wholeWindow().locator("body").evaluate((el) => {
    const probe = el.ownerDocument.createElement("span");
    probe.className = "text-alarm";
    el.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  });
  assert.notStrictEqual(await inkOfWord(this), alarm, "the word Now is on fire with nothing late");
});

/** The phone's **Now** button, and the number on it — the same reading as the
 *  row's chip, drawn where a thumb can reach it. */
Then(
  "the Now button carries {int}",
  async function (this: OlaiWorld, count: number) {
    const thumb = this.wholeWindow().locator(THUMB_NOW).first();
    await thumb.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    await this.waitUntil(
      async () => (await thumb.innerText().catch(() => "")).includes(String(count)),
      `the Now button to carry "${count}"`,
    );
  },
);

Then("the Now button carries no count", async function (this: OlaiWorld) {
  const thumb = this.wholeWindow().locator(THUMB_NOW).first();
  await thumb.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.expectChromeAttribute(THUMB_NOW, "data-owed", "quiet", "the Now button");
});

/** The collapsed column: the same reading, as a dot — three rem has no room for
 *  a number, and news that went out when the sidebar was put away would be news
 *  nobody could act on. */
Then("the rail's agenda icon is on fire", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(RAIL_AGENDA)
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.expectChromeAttribute(RAIL_AGENDA, "data-owed", "overdue", "the rail's agenda icon");
});

// ── writing into the days the fixtures cannot name ─────────────────────

/**
 * Work due TODAY, and work due TOMORROW, written while the page is open.
 *
 * The fixtures are dated in 2019 so that Overdue is the same on every day this
 * suite runs; the two forward sections can only be exercised by a day nobody
 * knows in advance, which is a day a tracked fixture cannot hold. Appended
 * rather than rewritten, the way another writer would leave it, so what the
 * scenario is watching is a page meeting a set that moved underneath it.
 */
When(
  "something is scheduled for today in {string}",
  function (this: OlaiWorld, file: string) {
    this.appendServed(file, {
      id: "due-today",
      ord: "z0",
      title: "call the surveyor",
      todo: true,
      date: isoDayOf(new Date()),
    });
  },
);

When(
  "something is scheduled for tomorrow in {string}",
  function (this: OlaiWorld, file: string) {
    this.appendServed(file, {
      id: "due-soon",
      ord: "z1",
      title: "collect the keys",
      todo: true,
      date: tomorrow(),
    });
  },
);

/** Work that slipped ONE day, which is the smallest lateness there is and the
 *  one the pill spells in the singular. */
When(
  "something is scheduled for yesterday in {string}",
  function (this: OlaiWorld, file: string) {
    this.appendServed(file, {
      id: "due-yesterday",
      ord: "z8",
      title: "sign the rental agreement",
      todo: true,
      date: daysFromToday(-1),
    });
  },
);

/** And work at a TIME, which is the one fact a day heading cannot give and so
 *  the one a future row still keeps a pill for. */
When(
  "something is scheduled for two o'clock tomorrow in {string}",
  function (this: OlaiWorld, file: string) {
    this.appendServed(file, {
      id: "due-at-two",
      ord: "z9",
      title: "the rheumatology appointment",
      todo: true,
      date: `${tomorrow()}T14:00`,
    });
  },
);

/** A day further out than the two above can name — what the SPINE needs and
 *  they cannot give: a silence between two listed days is a fact about the
 *  distance between them, and two consecutive days have none. Counted with the
 *  client's own step (`clock.ts`'s `shiftDay`, through `@olai/format`), for the
 *  reason `tomorrow` is: a suite doing its own calendar arithmetic would
 *  disagree with the browser twice a year. */
When(
  "something is scheduled {int} days from today in {string}",
  function (this: OlaiWorld, days: number, file: string) {
    this.appendServed(file, {
      id: `due-in-${days}`,
      ord: `z${days}`,
      title: `the ${days}-day thing`,
      todo: true,
      date: daysFromToday(days),
    });
  },
);

/**
 * Where a dated row's `•••` is LAID OUT — beside the bullet, outside the row —
 * and that the bullet is still on the row's own left edge.
 *
 * Geometry rather than a class, because the promise is about what moved: a
 * `•••` given a cell of its own would push the glyph, the ancestry line and the
 * note off the column the day's heading lines up with, and every other step on
 * this page would still pass. Asked while the `•••` is transparent, which is
 * still a laid-out box.
 */
/**
 * Where a row's `•••` is LAID OUT on the line of time — at the END of the row,
 * past its title — and that the title still starts where every other row's
 * does.
 *
 * Geometry rather than a class, because the promise is about what MOVED: a
 * control given a cell before the title would push the titles off the column
 * the day's heading lines up with, and every other step on this part would
 * still pass. Asked while the `•••` is transparent, which is still a laid-out
 * box.
 *
 * It is the other end of the row from the day page's, and deliberately: there
 * the `•••` hangs left of the bullet, because there is a bullet and a gutter
 * to hang it off. On the line of time the kit owns the gutter, and a host's
 * control sits in the one seat the kit offers.
 */
Then(
  "the ••• of {string} hangs at the end of its row",
  async function (this: OlaiWorld, id: string) {
    const dots = await this.box(this.within(id, NODE_MENU), `the ••• of "${id}"`);
    const row = await this.box(this.wholeWindow().locator(nodeSelector(id)).first(), `the row "${id}"`);
    const label = await this.box(
      this.wholeWindow().locator(`${nodeSelector(id)} .wk-label`).first(),
      `the title of "${id}"`,
    );
    assert.ok(
      dots.x >= label.x + label.width - 0.5,
      `the ••• of "${id}" (left edge ${dots.x}) sits inside its title (ending at ${label.x + label.width})`,
    );
    assert.ok(
      dots.x + dots.width <= row.x + row.width + 0.5,
      `the ••• of "${id}" runs past the end of its row`,
    );
  },
);

/** Everything in one outline unscheduled — the honest way to an agenda with
 *  nothing on it, since rescheduling is a `date` and nothing else. */
When(
  "every date is taken off {string}",
  function (this: OlaiWorld, file: string) {
    const records = this.servedNodes(file).map((node) => {
      const { date: _dropped, ...rest } = node;
      return rest;
    });
    this.writeServed(file, records.map((node) => JSON.stringify(node)).join("\n"));
  },
);
