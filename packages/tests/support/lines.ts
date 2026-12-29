/**
 * HOW MANY LINES A NAME IS DRAWN ON, and whether its words were cut — read off
 * the page the way a person reads it.
 *
 * A title is a row's NAME (`long-outline-row-titles`): a name of ANOTHER row is
 * one line cut with an ellipsis, a closed row folds at two, a page's own name
 * at three. A claim about that is a claim about LINE BOXES, not about a class,
 * so this counts the lines the words' own client rects stand on inside the box
 * that clips them — the box's height alone would count a 44px phone target as
 * two lines of text.
 *
 * The clipping box is the first element, from the one handed in downwards,
 * whose overflow is not visible and which holds ALL of the words: a crumb's
 * link holds a `truncate` span, a trash row's title clamps itself. A pill
 * that clips its own few letters is not it. A box that clips nothing is its
 * own.
 */
import * as assert from "node:assert";
import type { Locator } from "playwright";

import type { OlaiWorld } from "./world.ts";

export interface Drawn {
  /** Line boxes a reader sees. */
  readonly lines: number;
  /** Whether any of the words fall outside the box that draws them. */
  readonly cut: boolean;
}

export const linesDrawn = (locator: Locator): Promise<Drawn> =>
  locator.evaluate((node) => {
    const clips = (el: Element) => {
      const style = getComputedStyle(el);
      return style.overflowX !== "visible" || style.overflowY !== "visible";
    };
    const words = node.textContent ?? "";
    const clip = [node, ...node.querySelectorAll("*")].find((el) => clips(el) && el.textContent === words) ?? node;
    const box = clip.getBoundingClientRect();
    const line = Number.parseFloat(getComputedStyle(clip).lineHeight) || box.height;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0);
    const seen = rects.filter((rect) => rect.top < box.bottom - 1 && rect.bottom > box.top + 1);
    // A pill or a mark sits a pixel or two off the text's own top: rects whose
    // tops are within half a line of each other are one line.
    const tops: Array<number> = [];
    for (const rect of seen.sort((a, b) => a.top - b.top)) {
      if (tops.length === 0 || rect.top - tops[tops.length - 1]! > line / 2) tops.push(rect.top);
    }
    return {
      lines: tops.length,
      cut: rects.some((rect) => rect.right > box.right + 1 || rect.bottom > box.bottom + 1),
    };
  });

/** The claim every page makes of a long name: drawn on exactly `lines` lines,
 *  with words cut off — a long name that fitted would prove nothing. Waited
 *  for, and failed with what IS drawn; `what` names the name in both. The
 *  caller has already waited for `name` to be on the page. */
export const expectCutAt = async (world: OlaiWorld, name: Locator, what: string, lines: number): Promise<void> => {
  await world.waitUntil(async () => {
    const drawn = await linesDrawn(name);
    return drawn.lines === lines && drawn.cut;
  }, `${what} to be ${lines} line(s), cut short`).catch(async () => {
    const drawn = await linesDrawn(name);
    assert.fail(`${what} is drawn on ${drawn.lines} line(s)${drawn.cut ? ", cut" : ", whole"}`);
  });
};
