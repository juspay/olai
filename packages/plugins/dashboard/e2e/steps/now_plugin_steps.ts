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
 */
import * as assert from "node:assert";
import * as fs from "node:fs";
import * as path from "node:path";

import { Then, When } from "@olai/tests/harness/runner.ts";
import { oneLine, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_REST, NOW_SOURCE } from "../selectors.ts";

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

/** A LIST BY ITS HEADING, which is how a plugin with two lists is told
 *  apart: its last line, and where that line goes. */
Then(
  "the list headed {string} on Now ends with {string} linking to {string}",
  async function (this: OlaiWorld, said: string, last: string, href: string) {
    const section = this.wholeWindow().locator(NOW_SOURCE).filter({ has: this.wholeWindow().locator(`h2:text-is(${JSON.stringify(said)})`) });
    const rest = section.locator(NOW_REST);
    await rest.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.strictEqual(oneLine(await rest.innerText()), last);
    assert.strictEqual(await rest.getAttribute("href"), href);
  },
);
