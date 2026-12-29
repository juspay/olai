/**
 * TYPING IN A LONG TITLE (`long-outline-row-titles`): the title's editor wraps
 * as the title it replaces did, in the same box (`RowEditor.tsx`), so a click
 * lands on the word under the pointer on whatever line it is drawn, the row
 * keeps its height when the caret arrives, and the bare arrows walk the
 * title's own lines before they leave the row.
 */
import * as assert from "node:assert";
import { Then, When } from "@olai/tests/harness/runner.ts";

import { NEW_ROW, POLL_TIMEOUT, TITLE_EDITOR } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

/** What a title looked like the moment before a click opened it — its height
 *  and the line the clicked word stood on — so a step after can say the row
 *  did not move. Kept per scenario's world, and only by the click below. */
const before = new WeakMap<OlaiWorld, { readonly height: number; readonly line: number; readonly word: string }>();

When(
  "I click the word {string} in the title of {string}",
  async function (this: OlaiWorld, word: string, id: string) {
    const title = this.nodeTitle(id);
    await title.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    await this.intoReach(title);
    const at = await title.evaluate((el, wanted) => {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const box = el.getBoundingClientRect();
      const lineHeight = Number.parseFloat(getComputedStyle(el).lineHeight);
      for (let node = walk.nextNode(); node !== null; node = walk.nextNode()) {
        const found = (node.textContent ?? "").indexOf(wanted);
        if (found === -1) continue;
        const range = document.createRange();
        range.setStart(node, found);
        range.setEnd(node, found + 1);
        const first = range.getBoundingClientRect();
        // A pixel inside the word's first letter, on its left half: the caret
        // lands BEFORE the word.
        return {
          x: first.left + 1,
          y: first.top + first.height / 2,
          height: box.height,
          line: Math.floor((first.top - box.top) / lineHeight) + 1,
        };
      }
      return null;
    }, word);
    assert.ok(at !== null, `the title of "${id}" draws no "${word}"`);
    before.set(this, { height: at.height, line: at.line, word });
    await this.page.mouse.click(at.x, at.y);
    await this.frontLane().locator(`${TITLE_EDITOR}:visible`).first()
      .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  },
);

/** Where the caret is in the title being typed: its offset, its value, and
 *  the visual line it stands on — read against the sizer beside the field,
 *  which wraps the same words in the same box. */
const caretIn = (world: OlaiWorld) =>
  world.page.evaluate((editor) => {
    const field = document.activeElement;
    if (!(field instanceof HTMLTextAreaElement) || !field.matches(editor)) return null;
    const text = field.previousElementSibling?.firstChild;
    let line = 1;
    let lines = 1;
    if (text instanceof Text && text.length > 0) {
      const whole = document.createRange();
      whole.selectNodeContents(text);
      const half = Number.parseFloat(getComputedStyle(field).lineHeight) / 2;
      // A wrapped line can be more than one rect (the space it broke at hangs
      // past it): rects whose tops are within half a line are one line.
      const tops: Array<number> = [];
      for (const one of [...whole.getClientRects()].map((rect) => rect.top).sort((a, b) => a - b)) {
        if (tops.length === 0 || one - tops[tops.length - 1]! > half) tops.push(one);
      }
      // The character after the caret says its line: an offset where a line
      // wraps is also the end of the line before (`RowEditor.tsx`'s caretOf).
      const from = Math.min(field.selectionStart, text.length - 1);
      const glyph = document.createRange();
      glyph.setStart(text, from);
      glyph.setEnd(text, from + 1);
      const top = glyph.getBoundingClientRect().top;
      lines = tops.length;
      line = tops.filter((one) => one < top + half).length;
    }
    return { start: field.selectionStart, value: field.value, line, lines, height: field.getBoundingClientRect().height };
  }, TITLE_EDITOR);

Then("the caret is before the word it was clicked on, on the same line", async function (this: OlaiWorld) {
  const was = before.get(this);
  assert.ok(was !== undefined, "no word was clicked in this scenario");
  await this.waitUntil(async () => {
    const now = await caretIn(this);
    return now !== null && now.start === now.value.indexOf(was.word) && now.line === was.line;
  }, `the caret to stand before "${was.word}" on line ${was.line}`).catch(async () => {
    const now = await caretIn(this);
    assert.fail(`the caret is at ${now?.start} on line ${now?.line}; "${was.word}" starts at ${now?.value.indexOf(was.word)} on line ${was.line}`);
  });
});

Then("the word clicked was drawn on line {int} or below", async function (this: OlaiWorld, line: number) {
  const was = before.get(this);
  assert.ok(was !== undefined, "no word was clicked in this scenario");
  assert.ok(was.line >= line, `"${was.word}" was drawn on line ${was.line}`);
});

When("I walk down the title being typed a line at a time", async function (this: OlaiWorld) {
  // ↓ from each line but the last moves the caret ONE line down and keeps it
  // in this title; the walk ends on the last line, where ↓ would leave.
  for (let guard = 0; guard < 20; guard += 1) {
    const now = await caretIn(this);
    assert.ok(now !== null, "the caret left the title before its last line");
    if (now.line === now.lines) return;
    await this.page.keyboard.press("ArrowDown");
    await this.waitUntil(async () => (await caretIn(this))?.line === now.line + 1,
      `↓ on line ${now.line} of ${now.lines} to move the caret to line ${now.line + 1} of the same title`);
  }
  assert.fail("the title being typed never reached its last line");
});

Then("the title being typed keeps the lines and the height it was drawn with", async function (this: OlaiWorld) {
  const was = before.get(this);
  assert.ok(was !== undefined, "no word was clicked in this scenario");
  const now = await caretIn(this);
  assert.ok(now !== null, "no title is being typed");
  assert.ok(now.lines > 1, `the title being typed is ${now.lines} line(s)`);
  assert.ok(
    Math.abs(now.height - was.height) <= 1,
    `the title was ${was.height}px tall as read and is ${now.height}px tall being typed`,
  );
});

Then("the caret is on line {int} of the title being typed", async function (this: OlaiWorld, line: number) {
  await this.waitUntil(async () => (await caretIn(this))?.line === line, `the caret to be on line ${line}`).catch(async () => {
    const now = await caretIn(this);
    assert.fail(`the caret is on line ${now?.line} of ${now?.lines}`);
  });
});

Then("the caret is past the first line of the title being typed", async function (this: OlaiWorld) {
  await this.waitUntil(async () => ((await caretIn(this))?.line ?? 0) > 1, "the caret to stand past the title's first line")
    .catch(async () => {
      const now = await caretIn(this);
      assert.fail(`the caret is on line ${now?.line} of ${now?.lines}`);
    });
});

Then("the caret is after {string} in the title being typed", async function (this: OlaiWorld, words: string) {
  await this.waitUntil(async () => {
    const now = await caretIn(this);
    return now !== null && now.value.includes(words) && now.start === now.value.indexOf(words) + words.length;
  }, `the caret to stand just after "${words}"`).catch(async () => {
    const now = await caretIn(this);
    assert.fail(`the caret is at ${now?.start} of ${JSON.stringify(now?.value)}`);
  });
});

Then("the title being typed still wraps, with no line break in it", async function (this: OlaiWorld) {
  const now = await caretIn(this);
  assert.ok(now !== null, "no title is being typed");
  assert.ok(!/[\r\n]/.test(now.value), `the title being typed holds a line break: ${JSON.stringify(now.value)}`);
  assert.ok(now.lines > 1, `the title being typed is drawn on ${now.lines} line(s)`);
});

/**
 * A DROP, the browser's own: words dragged in from outside the page — another
 * app, which is where a person's multi-line text comes from — and let go on
 * the left of the word's first letter in the title being typed, so the
 * platform inserts them there, at the point under the pointer. Chromium's own
 * drag input (`Input.dispatchDragEvent`), so the events are the browser's and
 * the insertion is its default action; a `\n` in the step is a line break.
 */
When(
  "I drop the words {string} before the word {string} in the title being typed",
  async function (this: OlaiWorld, words: string, word: string) {
    const text = words.replaceAll("\\n", "\n");
    const at = await this.page.evaluate(([editor, wanted]) => {
      const field = document.activeElement;
      if (!(field instanceof HTMLTextAreaElement) || !field.matches(editor)) return null;
      const source = field.previousElementSibling?.firstChild;
      const found = field.value.indexOf(wanted);
      if (!(source instanceof Text) || found === -1) return null;
      const glyph = document.createRange();
      glyph.setStart(source, found);
      glyph.setEnd(source, found + 1);
      const rect = glyph.getBoundingClientRect();
      return { x: rect.left + rect.width / 4, y: rect.top + rect.height / 2 };
    }, [TITLE_EDITOR, word] as const);
    assert.ok(at !== null, `the title being typed holds no "${word}"`);
    const input = await this.page.context().newCDPSession(this.page);
    try {
      const data = { items: [{ mimeType: "text/plain", data: text }], dragOperationsMask: 1 };
      for (const type of ["dragEnter", "dragOver", "drop"] as const) {
        await input.send("Input.dispatchDragEvent", { type, x: at.x, y: at.y, data });
      }
    } finally {
      await input.detach();
    }
  },
);

Then("the line being typed wraps onto more than one line", async function (this: OlaiWorld) {
  const field = this.frontLane().locator(`${NEW_ROW} ${TITLE_EDITOR}`).first();
  await field.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => {
    const lines = await field.evaluate((el) =>
      Math.round(el.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(el).lineHeight))
    );
    return lines > 1;
  }, "the line being typed to wrap onto a second line");
});
