/**
 * THE ROWS A CHAT PAGE DID NOT DRAW, and the door they are behind.
 *
 * A page draws the newest rows of the conversation it is handed and puts the
 * rest behind **Earlier messages** (`../../src/browser/chat/Transcript.tsx`).
 * These steps read the chat page in the tab in front, and the conversation the
 * fake agent's `benchmark-transcript` writes: 150 numbered sections, each an
 * agent row followed by an edit of its own numbered file — so "every row once,
 * in order" is two lists of numbers to compare with 0 to 149.
 */
import assert from "node:assert/strict";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { selector } from "@olai/web/testlib";
import { attr } from "@olai/tests/harness/selectors.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import { TESTID } from "../../src/testids.ts";
import { TESTID as LAYOUT } from "olai-plugin-layout/testids";

const SECTIONS = 150;

const page = (world: OlaiWorld) =>
  world.page.locator(`${selector(LAYOUT.lane)}${attr("data-lane-front", "true")} ${selector(TESTID.chatPage)}`);
const rows = (world: OlaiWorld) => page(world).locator(selector(TESTID.chatEntry));
const door = (world: OlaiWorld) => page(world).locator(selector(TESTID.chatEarlier));

Then("the chat page draws {int} rows, and Earlier messages offers the rest", async function (this: OlaiWorld, drawn: number) {
  await this.waitUntil(async () => await rows(this).count() === drawn, `the chat page to draw ${drawn} rows`);
  const offered = Number(await door(this).getAttribute("data-earlier"));
  assert.ok(offered > 0, `Earlier messages offers ${offered} rows`);
});

When("I open every earlier message on the chat page", { timeout: 120_000 }, async function (this: OlaiWorld) {
  while (await door(this).count() > 0) {
    const before = Number(await door(this).getAttribute("data-earlier"));
    await door(this).click();
    await this.waitUntil(async () => {
      if (await door(this).count() === 0) return true;
      const now = await door(this).getAttribute("data-earlier").catch(() => null);
      return now === null || Number(now) < before;
    }, "the earlier rows to be drawn");
  }
});

Then("the chat page holds every benchmark section once, in order", async function (this: OlaiWorld) {
  const drawn = await rows(this).evaluateAll((entries) => entries.map((entry) => ({
    id: entry.getAttribute("data-entry-id") ?? "",
    text: entry.textContent ?? "",
  })));
  const ids = drawn.map((row) => row.id);
  assert.equal(new Set(ids).size, ids.length, "a row is drawn twice");
  const numbered = (pattern: RegExp) => drawn.flatMap((row) => {
    const found = pattern.exec(row.text);
    return found === null ? [] : [Number(found[1])];
  });
  const every = Array.from({ length: SECTIONS }, (_, at) => at);
  assert.deepEqual(numbered(/^\s*Section (\d+)\b/), every, "the sections the agent said, in the order drawn");
  assert.deepEqual(numbered(/benchmark-(\d+)\.md/), every, "the edits the agent made, in the order drawn");
});
