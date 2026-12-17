/**
 * The ⌘K palette: opening it, what it lists, what it writes, what it asks and
 * what it said.
 *
 * Its own file because the palette is no longer a shell — the same move
 * `./menu_steps.ts` made away from `./outline_tree_steps.ts`, for the same
 * reason. It has op rows that write the directory, a question before the one
 * verb with a blast radius, a capture line that keeps the modal up on purpose,
 * and two moods to say things in.
 *
 * TONE is the thing these steps are careful about, exactly as the menu's are:
 * a refusal in the ops layer's own words and a remark from a write that landed
 * are drawn in one slot, and a scenario that could not tell them apart would
 * pass against a client that alarmed about a nudge. So `data-tone` is asserted
 * rather than a colour.
 *
 * The other care is that CHOOSING an op row must not assume the palette
 * closes: a write with something to say leaves it up, which is the whole of
 * the silent-errors promise here. `I pick the palette item` (which waits for
 * the modal to go) is kept for the rows that navigate; the writes use
 * `I choose … from the palette`.
 */

import * as assert from "node:assert";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";

import { retypedAndPressed, retypedAndTaken } from "@olai/tests/harness/atonce.ts";
import { countsNothing, foundCount } from "@olai/tests/harness/counted.ts";
import { WAITING, waitsIllegibly } from "@olai/tests/harness/paints.ts";
import { saysThat } from "@olai/tests/harness/said.ts";
import { keysSettled, pressed } from "@olai/tests/harness/settling.ts";
import { answered } from "@olai/tests/harness/shortlist.ts";
import {
  attr,
  HIT,
  HYDRATION_TIMEOUT,
  oneLine,
  PALETTE,
  PALETTE_CAPTURE,
  PALETTE_CONFIRM,
  PALETTE_INPUT,
  PALETTE_ITEM,
  PALETTE_SAID,
  SEARCH_COUNT,
  POLL_TIMEOUT,
  SHORTCUTS,
} from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import { selector } from "@olai/web/testlib";

import { TESTID } from "../../src/testids.ts";

/** One `key value` pair on a palette result row. */
const PALETTE_ITEM_PROP = selector(TESTID.paletteItemProp);

// ── opening it, and typing into it ─────────────────────────────────────

When("I press the palette shortcut", async function (this: OlaiWorld) {
  // `ControlOrMeta` is Playwright's own name for the platform modifier — Meta
  // on Darwin, where Ctrl+K is kill-line, Control elsewhere — which is exactly
  // the test `web/src/client/keys.ts` makes. The suite already presses chords
  // that way (`I press "ControlOrMeta+z"`).
  await pressed(this, "ControlOrMeta+k");
});

Then("the command palette is open", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(PALETTE)
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

Then("the command palette is closed", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(PALETTE)
    .waitFor({ state: "hidden", timeout: POLL_TIMEOUT });
});

/** The keyboard-shortcuts dialog, which the palette opens and which had no
 *  way out but its scrim until the one-stack work (`palette/Shortcuts.tsx`). */
Then("the shortcuts are showing", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(SHORTCUTS)
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the shortcuts are put away", async function (this: OlaiWorld) {
  await this.waitUntil(
    async () => (await this.wholeWindow().locator(SHORTCUTS).count()) === 0,
    "the shortcuts dialog to be gone",
  );
});

/** The palette's own way out for a pointer: a press OUTSIDE the sheet, which
 *  with a modal `<dialog>` lands on the browser's `::backdrop` and reaches
 *  nothing on the page at all — which is what `dismiss_stack.feature` asks it
 *  about. The step keeps its old name because the gesture is the same one;
 *  what changed is who paints the dim. */
When("I press the palette scrim", async function (this: OlaiWorld) {
  // ABOVE THE SHEET, measured rather than guessed: the backdrop fills the
  // viewport and the sheet is somewhere in the middle of it, so a press is
  // taken halfway between the top of the window and the top of the panel. A
  // fixed corner would be a guess that the phone's sheet does not reach.
  const box = await this.wholeWindow().locator(PALETTE).boundingBox();
  assert.ok(box !== null, "the palette is not on screen, so there is no outside to press");
  await this.page.mouse.click(box.x + box.width / 2, Math.max(1, box.y / 2));
  await this.waitForFrame();
});

/** Escape rather than the chord: a scenario that has just captured is holding
 *  a palette whose box has the caret, and ⌘K there would toggle it shut and
 *  make the step below it read as a race. This is also the gesture a person
 *  makes when they are done capturing. */
When("I close the palette", async function (this: OlaiWorld) {
  await pressed(this, "Escape");
});

/** The palette's box, waited for — the one spelling of "how long a scenario
 *  gives the modal to appear", shared by every step that reaches into it. */
const paletteBox = async (world: OlaiWorld) => {
  const input = world.wholeWindow().locator(PALETTE_INPUT);
  await input.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  return input;
};

/** Type into the palette box, waiting for it first — the one spelling every
 *  step that puts words in it is written in terms of. */
const fillPalette = async (world: OlaiWorld, text: string) => {
  const input = await paletteBox(world);
  await input.fill(text);
  return input;
};

/** Fill without Enter — search runs as you type; Enter would pick a row. */
When(
  "I type {string} into the palette",
  async function (this: OlaiWorld, text: string) {
    await fillPalette(this, text);
  },
);

/** The window `../support/atonce.ts` opens, at this door. */
When(
  "I retype the palette as {string} and press Enter at once",
  async function (this: OlaiWorld, text: string) {
    await retypedAndTaken(this, await paletteBox(this), text);
  },
);

/** ...and the POINTER half of the same window, which is never gated: the row
 *  is pressed while the list is still the last query's, and what it takes is
 *  the row a hand could see. */
When(
  "I retype the palette as {string} and press the node row {string} at once",
  async function (this: OlaiWorld, text: string, id: string) {
    await retypedAndPressed(
      this,
      await paletteBox(this),
      text,
      `${PALETTE_ITEM}${attr("data-id", `hit-#${id}`)}`,
    );
  },
);

When(
  "I ask the palette {string}",
  async function (this: OlaiWorld, text: string) {
    const input = await fillPalette(this, text);
    await input.press("Enter");
    await keysSettled(this);
  },
);

Then(
  "the palette box holds {string}",
  async function (this: OlaiWorld, text: string) {
    // WAITED FOR, not read once. What empties this box after a capture is the
    // write landing, which is a round trip — and the step before this one waits
    // a frame, which on a loaded runner is not the same thing. Reading once
    // asserted on whichever frame the poll happened to catch.
    const box = this.wholeWindow().locator(PALETTE_INPUT);
    await this.waitUntil(
      async () => (await box.inputValue()) === text,
      `the palette box to hold ${JSON.stringify(text)}`,
    ).catch(() => undefined);
    assert.strictEqual(await box.inputValue(), text, "the palette box");
  },
);

// ── the rows ───────────────────────────────────────────────────────────

/** Every row's label, in the order they are drawn. The confirm's two buttons
 *  carry the same testid, so while a question is up these are its two ways
 *  out — which is what lets `I choose … from the palette` answer one. */
const rowsOf = async (world: OlaiWorld): Promise<ReadonlyArray<string>> => {
  await world.wholeWindow().locator(PALETTE)
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  return (await world.wholeWindow().locator(PALETTE_ITEM).allInnerTexts()).map(oneLine);
};

Then(
  "the palette offers {string}",
  async function (this: OlaiWorld, label: string) {
    await this.waitUntil(
      async () => (await rowsOf(this)).some((row) => row.includes(label)),
      `the palette to offer ${JSON.stringify(label)}`,
    );
  },
);

Then(
  "the palette does not offer {string}",
  async function (this: OlaiWorld, label: string) {
    // Read after a frame rather than polled: the absence has to be true NOW,
    // and waiting for it would pass on a palette that dropped the row later.
    await this.waitForFrame();
    const rows = await rowsOf(this);
    assert.ok(
      !rows.some((row) => row.includes(label)),
      `the palette offers ${JSON.stringify(label)}: ${rows.join(" | ")}`,
    );
  },
);

/** A palette NODE hit, gripped by address — not by visible label. CODE's
 *  rendered text contains the bold title, so hasText would assert both
 *  steps on the same row. */
const paletteNode = (world: OlaiWorld, id: string) =>
  world.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", `hit-#${id}`)}`);

Then("the palette lists no node with id {string}", async function (this: OlaiWorld, id: string) {
  await this.waitUntil(async () => (await paletteNode(this, id).count()) === 0,
    `the palette to remove node ${JSON.stringify(id)}`);
});

Then(
  "the palette item for node {string} lights {string}",
  async function (this: OlaiWorld, id: string, said: string) {
    const row = paletteNode(this, id);
    const read = async () =>
      (await row.locator(HIT).allInnerTexts()).join(" ");
    await this.waitUntil(
      async () => (await read()) === said,
      `palette item for node \`${id}\` lights ${JSON.stringify(said)}`,
    ).catch(() => undefined);
    assert.strictEqual(
      await read(),
      said,
      `palette item for node \`${id}\` does not light ${JSON.stringify(said)}`,
    );
  },
);

/** A hit whose title is still the source it was written in wears the same
 *  waiting face a tree row and a document body do — one rule, so a palette
 *  cannot flash marks a page does not (`support/paints.ts`). */
Then(
  "the palette item for node {string} is waiting illegibly",
  async function (this: OlaiWorld, id: string) {
    await waitsIllegibly(
      this,
      paletteNode(this, id).locator(WAITING),
      `the palette item for node "${id}"`,
    );
  },
);

Then(
  "the palette item for node {string} is a button with no nested link",
  async function (this: OlaiWorld, id: string) {
    const row = paletteNode(this, id);
    await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    const tag = await row.evaluate((el) => el.tagName);
    assert.strictEqual(tag, "A", `palette item for node \`${id}\` is a ${tag}`);
    assert.strictEqual(
      await row.locator("a").count(),
      0,
      `palette item for node \`${id}\` nests a link`,
    );
  },
);

Then(
  "the palette lists the node {string}",
  async function (this: OlaiWorld, title: string) {
    // A debounce and one server round trip sit between the keystroke and the
    // row, so this waits rather than reads. Wait for THIS query's answer
    // (`data-asked`) before gripping a row — a wait for any hit is a wait the
    // previous search satisfies for the next.
    await answered(this.wholeWindow(), PALETTE, await (await paletteBox(this)).inputValue());
    // A row's id is its ADDRESS, and a node's address is a bare fragment — so
    // `hit-#` tells a node hit from a document row and from a shell item that
    // happens to share a word.
    await this.wholeWindow().locator(`${PALETTE_ITEM}[data-id^="hit-#"]`)
      .filter({ hasText: title })
      .first()
      .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  },
);

Then(
  "the palette lists the document {string}",
  async function (this: OlaiWorld, file: string) {
    // Gripped by its `data-id` rather than by the text: the row's label is the
    // document's TITLE, and the id is its address, which is the thing a
    // scenario means. Wait for THIS query first, for `lists the node`'s
    // reason — a leftover row from the query before is the same id.
    await answered(this.wholeWindow(), PALETTE, await (await paletteBox(this)).inputValue());
    await this.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", `hit-${file}`)}`)
      .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  },
);

Then(
  "the palette lists no document {string}",
  async function (this: OlaiWorld, file: string) {
    // Wait for THIS query to have been answered, then HOLD the absence. One
    // frame after the keystroke is still the previous search's rows, under
    // load — the leftover is what "a date filter still lists a document"
    // named. Asked of the row's own id rather than of the list's text, because
    // a node hit may well NAME the file this step is claiming has no row of
    // its own — a top-level node's place line is the outline it lives in.
    await answered(this.wholeWindow(), PALETTE, await (await paletteBox(this)).inputValue());
    const rows = await this.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", `hit-${file}`)}`)
      .count();
    assert.strictEqual(rows, 0, `the palette lists ${JSON.stringify(file)}`);
  },
);

/**
 * ...and the NODE that is not there — the half a span assertion is made of.
 * A search that lists two nodes proves what it found; what a range has to
 * prove is what it left out. Asserted AFTER this query's answer has arrived,
 * because a row absent from a list that has not answered yet is absent for the
 * wrong reason.
 */
Then(
  "the palette does not list the node {string}",
  async function (this: OlaiWorld, title: string) {
    await answered(this.wholeWindow(), PALETTE, await (await paletteBox(this)).inputValue());
    assert.strictEqual(
      await this.wholeWindow().locator(`${PALETTE_ITEM}[data-id^="hit-#"]`).filter({ hasText: title }).count(),
      0,
      `the palette lists ${JSON.stringify(title)}, and this step says it does not`,
    );
  },
);

/** One DOCUMENT row by path: the label is the file's title, the id its path. */
const paletteDocument = (world: OlaiWorld, file: string) =>
  world.wholeWindow().locator(`${PALETTE_ITEM}${attr("data-id", `hit-${file}`)}`);

/** One `key value` pair on a result row's third line, scoped to the row. */
const paletteRowProp = (world: OlaiWorld, title: string, key: string) =>
  world.wholeWindow().locator(PALETTE_ITEM).filter({ hasText: title }).first()
    .locator(`${PALETTE_ITEM_PROP}${attr("data-key", key)}`);

/** WHAT A DOCUMENT ROW CALLS IT — the row's first line, asked by PATH so the
 *  assertion cannot be satisfied by the thing it is about. */
Then(
  "the palette result for the document {string} is called {string}",
  async function (this: OlaiWorld, file: string, title: string) {
    const row = paletteDocument(this, file);
    await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    await this.waitUntil(
      async () => (await row.innerText()).split("\n")[0]?.trim() === title,
      `the palette row for ${JSON.stringify(file)} to be called ${JSON.stringify(title)}`,
    );
  },
);

Then(
  "the palette result {string} shows the property {string} holding {string}",
  async function (this: OlaiWorld, title: string, key: string, value: string) {
    const prop = paletteRowProp(this, title, key);
    await prop.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.equal(oneLine(await prop.innerText()), `${key} ${value}`);
  },
);

/** The property a query matched on is drawn as the reason, and it LEADS the
 *  row's third line, because a line that has to be ellipsized shows its front. */
Then(
  "the palette result {string} marks {string} as why it matched",
  async function (this: OlaiWorld, title: string, key: string) {
    const prop = paletteRowProp(this, title, key);
    await prop.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.equal(
      await prop.getAttribute("data-matched"),
      "true",
      `"${key}" is drawn on the row for "${title}" but not as the reason it is there`,
    );
    const first = this.wholeWindow().locator(PALETTE_ITEM).filter({ hasText: title }).first()
      .locator(PALETTE_ITEM_PROP).first();
    assert.equal(await first.getAttribute("data-key"), key);
  },
);

// ── how much of the answer it drew ─────────────────────────────────────
//
// The ritual is `support/counted.ts`': one line, one function in the client,
// one question here. What is the palette's own is the door it is read INSIDE —
// the modal.

Then(
  "the palette found {string}",
  async function (this: OlaiWorld, said: string) {
    await foundCount(this, this.wholeWindow().locator(`${PALETTE} ${SEARCH_COUNT}`), said, "palette count");
  },
);

Then(
  "the palette says nothing about a total",
  async function (this: OlaiWorld) {
    await countsNothing(this, this.wholeWindow().locator(`${PALETTE} ${SEARCH_COUNT}`), "palette");
  },
);

/** A row that NAVIGATES: it closes the palette, and waiting for that is what
 *  keeps the next step from racing the frame. */
When(
  "I pick the palette item {string}",
  async function (this: OlaiWorld, label: string) {
    const item = this.wholeWindow().locator(`${PALETTE_ITEM}:not([data-id^="prefix-"])`).filter({ hasText: label });
    await item.click();
    await this.wholeWindow().locator(PALETTE)
      .waitFor({ state: "hidden", timeout: POLL_TIMEOUT });
  },
);

/**
 * A row that WRITES, and the click's own RECEIPT.
 *
 * A frame is not an answer — `support/settling.ts`'s whole argument, one key
 * layer down — so this waits for the thing the palette DOES about the row
 * rather than for a repaint. There are exactly four, and every row this step
 * is pointed at produces one of them:
 *
 *   - the palette GOES — a write that landed with nothing to add;
 *   - it SAYS something — a refusal in the ops layer's own words, or a nudge;
 *   - it ASKS, or stops asking — the one verb with a question, and `Cancel`;
 *   - the BOX changes — the capture row, whose whole answer is the primed
 *     prefix and a caret after it.
 *
 * Without this the step after it is the first thing that waits, and the one
 * that reads rather than polls — `the palette does not offer …` — would be
 * asking before the click had landed.
 */
/**
 * What the palette's box holds RIGHT NOW, or `null` when there is no box.
 *
 * The four conditions the wait below is made of are read one after another, so
 * the page moves underneath them: the palette can be gone by the time the
 * fourth is asked, and `inputValue` on a locator that matches nothing BLOCKS
 * for the default timeout instead of answering. That is a 30-second stall
 * inside a poll, reported as if the step itself had timed out — which is what
 * it did twice on a loaded runner before this, in two different scenarios,
 * while the thing it was waiting for had already happened.
 */
const boxHolds = async (world: OlaiWorld): Promise<string | null> => {
  const box = world.wholeWindow().locator(PALETTE_INPUT);
  if ((await box.count()) === 0) return null;
  return await box.inputValue().catch(() => null);
};

When(
  "I choose {string} from the palette",
  async function (this: OlaiWorld, label: string) {
    const before = {
      asking: await this.wholeWindow().locator(PALETTE_CONFIRM).count(),
      box: await boxHolds(this),
    };
    await this.wholeWindow().locator(PALETTE_ITEM)
      .filter({ hasText: label })
      .first()
      .click();
    await this.waitUntil(
      async () =>
        (await this.wholeWindow().locator(PALETTE).count()) === 0 ||
        (await this.wholeWindow().locator(PALETTE_SAID).count()) > 0 ||
        (await this.wholeWindow().locator(PALETTE_CONFIRM).count()) !== before.asking ||
        (await boxHolds(this)) !== before.box,
      `the palette to answer ${JSON.stringify(label)}`,
    );
  },
);

// ── the question, and what it said ─────────────────────────────────────

Then(
  "the palette asks {string}",
  async function (this: OlaiWorld, question: string) {
    const asking = this.wholeWindow().locator(PALETTE_CONFIRM);
    await asking.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.strictEqual(oneLine(await asking.innerText()), question);
  },
);

/**
 * WHERE THE KEYBOARD IS — asked of `document.activeElement`'s own `data-id`,
 * which is the fact the markup publishes about a row or a way out.
 *
 * A question nobody's keyboard can reach is a question only a mouse may
 * answer, and the palette's Tab trap made that literal until the confirm
 * learned to take the caret (review, 2026-08-14). So the caret is asserted
 * rather than assumed — a screen reader's reading of this panel is the focus
 * moving into it.
 */
Then(
  "the palette's caret is on {string}",
  async function (this: OlaiWorld, id: string) {
    const where = async () => await this.page.evaluate(() => {
      const at = document.activeElement
      return at === null ? "nothing" : `${at.tagName.toLowerCase()}${at.getAttribute("data-id") === null ? "" : `[${at.getAttribute("data-id")}]`}${at.getAttribute("data-testid") === null ? "" : `(${at.getAttribute("data-testid")})`}`
    })
    await this.waitUntil(
      async () =>
        (await this.page.evaluate(() =>
          document.activeElement?.getAttribute("data-id") ?? null
        )) === id,
      `the palette's caret to be on ${JSON.stringify(id)}`,
    ).catch(async () => {
      // WHERE IT ACTUALLY IS, because "not on the verb" and "on the box this
      // panel opened with" are different bugs and the message decided which
      // one somebody went looking for.
      assert.fail(`the palette's caret is on ${await where()}, not ${JSON.stringify(id)}`)
    });
  },
);

/**
 * TAB GOES ROUND AND COMES BACK, which is the claim — not how many stops
 * there are on the way. The cycle is the PLATFORM's now (a modal `<dialog>`
 * contains the keyboard; the hand-written trap that allowed exactly two
 * buttons is gone), so the number of stops is the panel's markup rather than
 * this app's rule, and a scenario that counted them would fail the day a row
 * gained a control. What must hold is both halves of containment: the caret
 * never leaves the modal, and every press eventually brings it back.
 */
Then(
  "Tab walks the palette and comes back to {string}",
  async function (this: OlaiWorld, id: string) {
    const stops: string[] = []
    for (let press = 0; press < 8; press++) {
      await this.page.keyboard.press("Tab")
      const at = await this.page.evaluate(() => {
        const active = document.activeElement
        const dialog = document.querySelector("dialog[open]")
        return {
          // The document ROOT is a stop the browser wraps through at the end
          // of a modal's cycle — `document.body` holds the caret for one
          // press and the next one is back inside. It is not the page: a
          // control under the modal would be a named element, which is what
          // this is really asking about.
          inside: active === null || active === document.body || active === document.documentElement
            || (dialog !== null && dialog.contains(active)),
          at: active?.getAttribute("data-id") ?? null,
          id: `${active?.tagName.toLowerCase() ?? "nothing"}:${active?.getAttribute("data-id") ?? active?.getAttribute("data-testid") ?? "-"}`,
          modal: dialog !== null && dialog.matches(":modal"),
          dialogs: document.querySelectorAll("dialog[open]").length,
        }
      })
      stops.push(at.id)
      assert.ok(at.inside, `Tab left the palette and landed on ${at.id} (modal: ${String(at.modal)}, open dialogs: ${String(at.dialogs)}, stops: ${stops.join(" → ")})`)
      if (at.at === id) return
    }
    assert.fail(`Tab never came back to ${JSON.stringify(id)} (stops: ${stops.join(" → ")})`)
  },
);

/** Back into the box on purpose — the only way to be typing while a question
 *  is up, and the setup for what Enter means there. */
When("I click the palette box", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(PALETTE_INPUT).click();
});

Then("the palette is not asking anything", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(PALETTE_CONFIRM)
    .waitFor({ state: "hidden", timeout: POLL_TIMEOUT });
});

/** What it SAID, in the mood it said it — through `../support/said.ts`, which
 *  is where "wait for the line, read it, check `data-tone`" is spelled for
 *  every surface in this app that says something about a write. Two steps
 *  rather than one with a word, because a refusal and a remark are read by
 *  different scenarios for different reasons. */
Then(
  "the palette says {string}",
  async function (this: OlaiWorld, text: string) {
    await saysThat(this, PALETTE_SAID, text, "palette line", "alarm", this.page);
  },
);

Then(
  "the palette remarks {string}",
  async function (this: OlaiWorld, text: string) {
    await saysThat(this, PALETTE_SAID, text, "palette line", "aside", this.page);
  },
);

// ── the box's height, with something said over the list ───────────────

/** A ROW'S TITLE, rewritten on disk as another writer would leave it, so a
 *  refusal quoting it is as long as the scenario needs. */
Given(
  "the node {string} in {string} is titled {string} on disk",
  function (this: OlaiWorld, id: string, file: string, title: string) {
    const rows = this.servedNodes(file);
    assert.ok(rows.some((row) => row.id === id), `${file} holds no node ${id}`);
    this.writeServed(file, rows.map((row) => JSON.stringify(row.id === id ? { ...row, title } : row)).join("\n"));
  },
);

/** How many lines the said line runs to, read off its own box. */
Then(
  "the palette's said line runs to at least {int} lines",
  async function (this: OlaiWorld, lines: number) {
    const drawn = await this.wholeWindow().locator(PALETTE_SAID).evaluate((said) => {
      const style = getComputedStyle(said);
      const inside = said.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      return Math.round(inside / parseFloat(style.lineHeight));
    });
    assert.ok(drawn >= lines, `the said line runs to ${drawn} line(s), not ${lines}`);
  },
);

/** NOTHING IN THE BOX ENDS BELOW IT. The box is capped and scrolls nothing
 *  itself, so what reaches past its bottom is cut off. What a scroller inside
 *  the box holds is that scroller's to bring into view, so it is not counted;
 *  the scroller itself is. */
Then("nothing in the palette's box ends below the box", async function (this: OlaiWorld) {
  const past = await this.wholeWindow().locator(PALETTE_INPUT).evaluate((input) => {
    const box = input.closest("dialog")!;
    const bottom = box.getBoundingClientRect().bottom - parseFloat(getComputedStyle(box).borderBottomWidth);
    const scrolls = (element: Element) => ["auto", "scroll"].includes(getComputedStyle(element).overflowY);
    const heldByScroller = (element: Element) => {
      for (let up = element.parentElement; up !== null && up !== box; up = up.parentElement) {
        if (scrolls(up)) return true;
      }
      return false;
    };
    return [...box.querySelectorAll("*")].flatMap((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.height === 0 || heldByScroller(element) || rect.bottom <= bottom + 1) return [];
      return [`${element.tagName.toLowerCase()} ${element.getAttribute("data-testid") ?? ""} ends ${Math.round(rect.bottom - bottom)}px below`];
    });
  });
  assert.deepEqual(past, [], `the palette's box cuts off: ${past.join("; ")}`);
});

/** THE LIST'S LAST ROW CAN BE SCROLLED INTO THE BOX: the list has room, and
 *  scrolled to its end its last row stands inside the box. */
Then("the palette list's last row can be scrolled into the box", async function (this: OlaiWorld) {
  const at = await this.wholeWindow().locator(selector(TESTID.paletteList)).evaluate((list) => {
    list.scrollTop = list.scrollHeight;
    const box = list.closest("dialog")!.getBoundingClientRect();
    const last = list.lastElementChild!.getBoundingClientRect();
    return { room: list.clientHeight, top: last.top - box.top, below: last.bottom - box.bottom };
  });
  assert.ok(at.room > 0, "the list has no room in the box");
  assert.ok(at.top >= 0 && at.below <= 1, `scrolled to its end, the list's last row stands ${Math.round(at.below)}px past the box's bottom`);
});

// ── quick capture ──────────────────────────────────────────────────────

When("I wait for the palette write to finish", async function (this: OlaiWorld) {
  await keysSettled(this);
});

Then("the palette has no write response", async function (this: OlaiWorld) {
  assert.strictEqual(await this.wholeWindow().locator(PALETTE_SAID).count(), 0);
});

/**
 * The whole gesture, as a person makes it: the `+` prefix, the line, Enter —
 * and then the palette's own answer, which is what makes a SECOND capture a
 * gesture rather than a race.
 *
 * The palette takes ONE WRITE AT A TIME (`palette/Palette.tsx`'s `sending`,
 * the date picker's rule), and a capture that arrives while the last one is
 * still out is dropped where it stands: no write, no sentence, nothing on
 * screen. The file having the first line does not close that window — the
 * server writes, publishes and only then answers, so a scenario that reads the
 * disk is reading a fact this TAB has not been told yet. Measured under load:
 * `A second capture goes into the inbox that now exists` was one of the
 * scenarios this suite dropped, on the second capture, as a fifteen-second
 * wait for a line nobody had written.
 *
 * The answer is the slot, either mood — the remark a landed capture makes
 * (`captured “…” to <file>`) or the ops layer's refusal — because both are set
 * in the `.then` of the round trip and neither is there while it is out. The
 * scenario next door already says this in words (`⌘Z takes back a capture`:
 * *the palette's own line rather than the disk … it is said in the answer that
 * files the inverse*); here it is the step's, so every caller gets it.
 */
When(
  "I capture {string} from the palette",
  async function (this: OlaiWorld, line: string) {
    const input = await fillPalette(this, `+ ${line}`);
    await input.press("Enter");
    // ONE WAIT, and it is the same one every key in this suite ends with. The
    // remark is set in the `.then` of the round trip, and the count is held
    // until that round trip has answered AND the frames after it are committed
    // — a continuation of the answer runs as a microtask, long before the
    // frames the release waits for. So this covers what the frame-then-poll
    // pair was reaching for, without a poll that could find the LAST capture's
    // remark and stop there.
    await keysSettled(this);
  },
);

Then(
  "the palette previews the capture {string}",
  async function (this: OlaiWorld, text: string) {
    const preview = this.wholeWindow().locator(PALETTE_CAPTURE);
    await preview.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.strictEqual(oneLine(await preview.innerText()), text);
  },
);

When("I move the palette cursor to {string}", async function(this: OlaiWorld, label: string) {
  const rows = this.wholeWindow().locator(PALETTE_ITEM);
  const target = rows.filter({ hasText: label }).first();
  await target.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const limit = await rows.count() + 1;
  for (let i = 0; i < limit; i++) {
    await pressed(this, "ArrowDown");
    if (await target.getAttribute("data-active") === "true") return;
  }
  assert.fail(`the palette cursor did not reach ${label}`);
});

// ── the box's own shape ────────────────────────────────────────────────
//
// The dialog and its footer, which belong to the palette whatever step is
// drawn in it: these were written in chat's `say_steps.ts`, where the quick
// send box first needed them, and read nothing of chat's.

/** THE BOX'S CAP on a wide window at the default text size: 490 px, the
 *  height it had before the scrolling fix. Written down here, not read off
 *  the page: the palette's dialog carries it as 27.25rem (`Palette.tsx`),
 *  which is 490.5 px at the default size's 18 px root, the one size these
 *  scenarios run at. */
const BOX_CAP = 490;
/** The palette's dialog, measured off the page. */
const boxHeight = (world: OlaiWorld) =>
  world.wholeWindow().locator(PALETTE).evaluate((palette) => palette.closest("dialog")!.getBoundingClientRect().height);

Then("the box is no taller than its cap", async function (this: OlaiWorld) {
  const height = await boxHeight(this);
  assert.ok(height <= BOX_CAP + 1, `the box is ${Math.round(height)}px tall, past its ${BOX_CAP}px cap`);
});

/** ...and with more than it can hold, it stands AT its cap: a box that had
 *  collapsed would pass the step above. */
Then("the box reaches its cap", async function (this: OlaiWorld) {
  const height = await boxHeight(this);
  assert.ok(height >= BOX_CAP - 1, `the box is ${Math.round(height)}px tall, short of its ${BOX_CAP}px cap`);
});

Then("the box is shorter than its cap", async function (this: OlaiWorld) {
  const height = await boxHeight(this);
  assert.ok(height < BOX_CAP - 1, `the box is ${Math.round(height)}px tall, at its ${BOX_CAP}px cap`);
});

const footerOf = (world: OlaiWorld) => world.wholeWindow().locator(selector(TESTID.paletteFooter));

Then("the palette's footer ends at the bottom of the box", async function (this: OlaiWorld) {
  const at = await footerOf(this).evaluate((footer) => {
    const dialog = footer.closest("dialog")!;
    return { footer: footer.getBoundingClientRect().bottom,
      box: dialog.getBoundingClientRect().bottom - parseFloat(getComputedStyle(dialog).borderBottomWidth) };
  });
  assert.ok(Math.abs(at.footer - at.box) <= 1, `the footer ends at ${at.footer}px and the box at ${at.box}px`);
});

Then("the palette's footer is inside the window", async function (this: OlaiWorld) {
  const at = await footerOf(this).evaluate((footer) => ({ bottom: footer.getBoundingClientRect().bottom, window: window.innerHeight }));
  assert.ok(at.bottom <= at.window, `the footer ends ${Math.round(at.bottom - at.window)}px below the window`);
});
