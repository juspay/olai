/**
 * THE ONE GESTURE A PLUGIN IN THE SERVED DIRECTORY NEEDS THAT NOW DOES NOT
 * ALREADY HAVE — an edit to its source, made on disk the way the agent that
 * wrote it would make one.
 *
 * Everything else `a_plugin_in_the_served_directory.feature` does is already a
 * step somebody owns: the page and its lines are `./now_steps.ts`, and reading
 * a folder, approving it and switching it off are the plugin page's own
 * (`packages/plugins/vault-plugins/e2e/steps/plugin_page_steps.ts`). What is
 * here is the write, and it is a write rather than anything arranged: the
 * store's watcher sees the file change, the version moves, the plugin pauses
 * and its attention source goes with it, which is the whole of what the
 * scenario asserts.
 *
 * The edit is VISIBLE on the Now page, because it is the heading: a scenario
 * can tell the source that stopped from one that merely changed its words.
 * A list is also told apart by its heading in **Also waiting**, which is where
 * its address is: the steps below read that line.
 */
import * as assert from "node:assert";
import * as fs from "node:fs";
import * as path from "node:path";

import { Then, When } from "@olai/tests/harness/runner.ts";
import { oneLine, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_ALSO, NOW_LINE, NOW_PAGE } from "../selectors.ts";

When(
  "the heading of the plugin {string} is edited to {string}",
  function (this: OlaiWorld, word: string, said: string) {
    const file = `plugins/${word}/server.ts`;
    const was = fs.readFileSync(path.join(this.scratch(), file), "utf8");
    const now = was.replace(/said: "[^"]*"/, `said: ${JSON.stringify(said)}`);
    assert.notStrictEqual(now, was, `nothing in ${file} matched the heading this step edits`);
    this.writeServed(file, now);
  },
);

/** The line under **Also waiting** for the list headed `said`. */
const alsoLine = (world: OlaiWorld, said: string) =>
  world.wholeWindow().locator(`${NOW_PAGE} ${NOW_ALSO} ${NOW_LINE}`).filter({ has: world.wholeWindow().locator(`span:nth-child(2):text-is(${JSON.stringify(said)})`) }).first();

/** A LIST BY ITS HEADING, which is how a plugin with two lists is told
 *  apart: its line under **Also waiting**, and where that line goes. */
Then(
  "the Also waiting line {string} on Now links to {string}",
  async function (this: OlaiWorld, said: string, href: string) {
    const line = alsoLine(this, said);
    await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.strictEqual(oneLine(await line.locator("span:nth-child(2)").innerText()), said);
    assert.strictEqual(await line.getAttribute("href"), href);
  },
);

/** A LINE THAT OPENS ANOTHER SITE: pressed, it opens a new tab on its
 *  address and leaves the app's tab where it was. The browser's own route
 *  answers that site, so nothing leaves the machine. */
Then(
  "pressing the Also waiting line {string} on Now opens {string} in a new tab",
  async function (this: OlaiWorld, said: string, href: string) {
    const context = this.page.context();
    const site = new URL(href).origin;
    const elsewhere = (url: URL) => url.origin === site;
    await context.route(elsewhere, (route) => route.fulfill({ contentType: "text/html", body: "<title>elsewhere</title>" }));
    const before = this.page.url();
    // The tab is awaited across the press: a `waitForEvent` armed afterwards
    // races a window that has already opened.
    const opened = context.waitForEvent("page");
    await this.press(alsoLine(this, said));
    const tab = await opened;
    await tab.waitForURL(elsewhere, { timeout: POLL_TIMEOUT });
    assert.strictEqual(tab.url(), href);
    assert.strictEqual(this.page.url(), before);
    await tab.close();
    await context.unroute(elsewhere);
  },
);
