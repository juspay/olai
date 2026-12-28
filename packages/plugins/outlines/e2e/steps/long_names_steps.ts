/**
 * A NAME OF ANOTHER ROW IS ONE LINE (`long-outline-row-titles`): a crumb in
 * the trail, a `see` link, a referenced-by link and the move picker's heading
 * each draw a long title on one line cut with an ellipsis, and the link is the
 * door to the whole of it. Measured as line boxes (`@olai/tests`' `lines.ts`),
 * because that is what a reader sees.
 */
import * as assert from "node:assert";
import { Then } from "@olai/tests/harness/runner.ts";

import { attr, BREADCRUMBS, CRUMB, NODE_REF, POLL_TIMEOUT, SEE_REFS } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import { linesDrawn } from "@olai/tests/harness/lines.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";

import { BACKLINKS, MOVE_PICKER } from "../selectors.ts";

/** One line, and cut: a long name that fitted would prove nothing. */
const oneLineCut = async (world: OlaiWorld, name: Locator, what: string) => {
  await name.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await world.waitUntil(async () => {
    const drawn = await linesDrawn(name);
    return drawn.lines === 1 && drawn.cut;
  }, `${what} to be one line, cut with an ellipsis`).catch(async () => {
    const drawn = await linesDrawn(name);
    assert.fail(`${what} is drawn on ${drawn.lines} line(s)${drawn.cut ? ", cut" : ", whole"}`);
  });
};

Then("the crumb for {string} is one line, cut short", async function (this: OlaiWorld, id: string) {
  const crumb = this.frontLane().locator(`${BREADCRUMBS} ${CRUMB}[href$="#${id}"]`).first();
  await oneLineCut(this, crumb, `the crumb for "${id}"`);
});

Then("every crumb stands on a line with its separator", async function (this: OlaiWorld) {
  // The separator travels with the crumb it leads: no `›` is the last thing
  // on a line or the first.
  const trail = this.frontLane().locator(BREADCRUMBS).first();
  await trail.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const alone = await trail.evaluate((nav) => {
    const marks = [...nav.querySelectorAll('[aria-hidden="true"]')].filter((one) => one.textContent === "›");
    return marks.flatMap((mark) => {
      const at = mark.getBoundingClientRect();
      const middle = at.top + at.height / 2;
      const crumb = mark.parentElement?.querySelector("a")?.getBoundingClientRect();
      return crumb !== undefined && middle >= crumb.top && middle <= crumb.bottom
        ? []
        : [`› at ${Math.round(middle)}, its crumb ${crumb === undefined ? "missing" : `${Math.round(crumb.top)}–${Math.round(crumb.bottom)}`}`];
    });
  });
  assert.deepStrictEqual(alone, [], "a separator stands on a line without the crumb it leads");
});

Then("the see-link to {string} is one line, cut short", async function (this: OlaiWorld, id: string) {
  const link = this.frontLane().locator(`${SEE_REFS} ${NODE_REF}:has(${attr("data-ref", id)})`).first();
  await oneLineCut(this, link, `the see-link to "${id}"`);
});

Then("the referenced-by link to {string} is one line, cut short", async function (this: OlaiWorld, id: string) {
  const link = this.frontLane().locator(`${BACKLINKS} ${NODE_REF}:has(${attr("data-ref", id)})`).first();
  await oneLineCut(this, link, `the referenced-by link to "${id}"`);
});

Then("the move picker's heading is one line, the row's title cut short", async function (this: OlaiWorld) {
  const heading = this.frontLane().locator(`${MOVE_PICKER} > p`).first();
  await oneLineCut(this, heading, "the move picker's heading");
  assert.match(await heading.innerText(), /^Move\b[\s\S]*under…$/, "the heading lost its \"Move\" or its \"under…\"");
});
