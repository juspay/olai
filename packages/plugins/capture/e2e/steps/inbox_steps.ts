/**
 * The sidebar's INBOX entry: the door onto the outline a `⌘K` `+` captures
 * into, beside Agenda at the top of the directory column.
 *
 * It is a file page and not a page of its own — unlike the Trash — so these
 * steps assert on the ADDRESS it lands at rather than on a view: whichever
 * outline the directory's inbox is, the door has to open that one, and a
 * vault keeping its own `notes/inbox.olai` is exactly where a composed path
 * would be wrong.
 */

import * as assert from "node:assert";
import { Then, When } from "@olai/tests/harness/runner.ts";

import { attr } from "@olai/tests/harness/selectors.ts";
import { selector } from "@olai/web/testlib";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import {
  HYDRATION_TIMEOUT,
  OUTLINE_TREE,
  PANE,
  POLL_TIMEOUT,
  SIDEBAR,
  SIDEBAR_BODY,
  TRASH_LINK,
} from "@olai/tests/harness/world.ts";
import {
  INBOX_COUNT,
  INBOX_HELD,
  INBOX_LINK,
} from "../selectors.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

Then("the sidebar offers the Inbox", async function (this: OlaiWorld) {
  await this.showFiles();
  await this.wholeWindow().locator(INBOX_LINK)
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

/** No entry at all — a directory that has never captured has no inbox, and
 *  minting one is the capture's job. The COLUMN is waited for first: asking a
 *  locator for a count before the sidebar is painted answers zero for an entry
 *  that is about to be drawn. */
Then("the sidebar offers no Inbox", async function (this: OlaiWorld) {
  await this.showFiles();
  await this.wholeWindow().locator(SIDEBAR_BODY)
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.strictEqual(
    await this.wholeWindow().locator(INBOX_LINK).count(),
    0,
    "the sidebar draws an Inbox entry for a directory that has no inbox",
  );
});

/** The ⚠ ON THE DOOR, and deliberately not on a tree row.
 *
 *  With the hiding rule in force this entry is the ONLY way in to
 *  `_olai/Inbox.olai` — the tree does not draw it — so the mark every
 *  unreadable outline gets has to be here. A step that read
 *  `OUTLINE_LINK[data-broken="true"]` (`live_steps.ts`) would be asking about
 *  a row this scenario has no reason to expect, and would stay green with the
 *  door's own mark dropped. The literal attribute is spelled the way that
 *  step spells it: nothing is interpolated, so there is no value to escape.
 */
Then("the Inbox door is marked unreadable", async function (this: OlaiWorld) {
  await this.showFiles();
  await this.wholeWindow().locator(`${INBOX_LINK}[data-broken="true"]`)
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/**
 * THE POSITION, asked as the order of the named doors in the column — Inbox
 * before Trash — rather than as a pixel or a class. Calendar day-links sit
 * between them and are not these two, so a query that names only the doors
 * cannot pass with Inbox still parked next to Trash.
 */
Then("Inbox stands above Trash", async function (this: OlaiWorld) {
  await this.showFiles();
  await this.wholeWindow().locator(INBOX_LINK)
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  // The column's order, read from the DOM itself: Today, then Inbox, then the
  // files. Trash is pinned in the foot, so comparing only Inbox against Trash
  // could never fail.
  const order = await this.page.evaluate(([today, inbox, files]) => {
    const found = [today, inbox, files].map((one) => document.querySelector(one));
    if (found.some((one) => one === null)) return { missing: found.map((one) => one === null) };
    const follows = (one: Element, two: Element): boolean =>
      (one.compareDocumentPosition(two) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    return { ok: follows(found[0]!, found[1]!) && follows(found[1]!, found[2]!) };
  }, [selector(PLUGIN_TESTID.calendarToday), selector(PLUGIN_TESTID.inboxLink), selector(PLUGIN_TESTID.sidebarFiles)] as const);
  assert.ok(order.ok === true, `the Inbox is not below Today and above the files: ${JSON.stringify(order)}`);
});

/**
 * The number ON the door, asked as TEXT — "1" being on screen is the half a
 * `data-` attribute cannot promise. Waited, because a capture's frame has to
 * land before the chip does.
 */
Then(
  "the Inbox wears a count of {int}",
  async function (this: OlaiWorld, count: number) {
    await this.showFiles();
    await this.wholeWindow().locator(INBOX_LINK)
      .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    const shown = String(count);
    const chip = this.wholeWindow().locator(INBOX_COUNT).first();
    await this.waitUntil(
      async () => (await chip.innerText().catch(() => "")).trim() === shown,
      `the Inbox to show "${shown}"`,
    );
    await this.expectChromeAttribute(INBOX_HELD, "data-count", shown, "the Inbox");
  },
);

/**
 * No chip at all — an empty inbox wears no mark, not a zero. The door is
 * waited for first: an absence checked against a column that has not drawn
 * its answer yet is an absence of everything.
 */
Then("the Inbox wears no count", async function (this: OlaiWorld) {
  await this.showFiles();
  await this.wholeWindow().locator(INBOX_LINK)
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(
    async () => (await this.wholeWindow().locator(INBOX_COUNT).count()) === 0,
    "the Inbox to wear no count",
  );
  await this.expectChromeAttribute(INBOX_HELD, "data-count", "0", "the Inbox");
});

When("I open the Inbox from the sidebar", async function (this: OlaiWorld) {
  await this.showFiles();
  const link = this.wholeWindow().locator(INBOX_LINK);
  await link.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await link.click();
  // The tree is the app's answer to the click, exactly as it is for a click in
  // the file list: waiting for it here means the address step after this one
  // reads a page that has arrived.
  await this.frontLane()
    .locator(`${PANE}${attr("data-pane-focused", "true")}`)
    .locator(OUTLINE_TREE)
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitForFrame();
});
