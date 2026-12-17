/**
 * The caret row's own actions, and the outline page's heading.
 *
 * The actions are the row's, under its line, only while the caret is in it:
 * plain buttons a person can press without losing the editor, and the same
 * menu door the gutter's `•••` uses. The heading is the file's name without
 * its claimed suffix, under the file crumb, in the reading serif.
 */
import { TESTID as HARNESS_TESTID } from "@olai/tests/harness/testids.ts";
import * as assert from "node:assert";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { selector } from "@olai/web/testlib";

import {
  attr,
  NODE_TITLE,
  oneLine,
  POLL_TIMEOUT,
} from "@olai/tests/harness/world.ts";
import {
  DATE_PICKER,
  OUTLINE_PAGE_TITLE,
  ROW_ACTIONS,
} from "../selectors.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

const toolbarOf = (world: OlaiWorld, id: string) =>
  world.visibleNode(id).locator(`${ROW_ACTIONS}:visible`).first();

Then("the row {string} carries its actions", async function (this: OlaiWorld, id: string) {
  const toolbar = toolbarOf(this, id);
  await toolbar.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => {
    const role = await toolbar.getAttribute("role");
    const label = await toolbar.getAttribute("aria-label");
    return role === "toolbar" && label === "Row actions";
  }, `the row "${id}" to carry a toolbar named Row actions`);
});

Then("the row {string} does not carry actions", async function (this: OlaiWorld, id: string) {
  await this.waitUntil(
    async () => (await this.visibleNode(id).locator(`${ROW_ACTIONS}:visible`).count()) === 0,
    `the row "${id}" to carry no actions`,
  );
});

Then("no other row carries actions", async function (this: OlaiWorld) {
  await this.waitUntil(
    async () => (await this.frontLane().locator(`${ROW_ACTIONS}:visible`).count()) === 1,
    "exactly one row to carry actions",
  );
});

Then("no row carries actions", async function (this: OlaiWorld) {
  await this.waitUntil(
    async () => (await this.frontLane().locator(`${ROW_ACTIONS}:visible`).count()) === 0,
    "no row to carry actions",
  );
});

Then(
  "the row {string} offers the actions {string}",
  async function (this: OlaiWorld, id: string, offered: string) {
    const expected = offered.split("|");
    const toolbar = toolbarOf(this, id);
    await toolbar.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    await this.waitUntil(
      async () => JSON.stringify((await toolbar.getByRole("button").allInnerTexts()).map(oneLine)) === JSON.stringify(expected),
      `the row "${id}" to offer the actions ${JSON.stringify(expected)}`,
    );
  },
);

Then("the actions of {string} sit under its line", async function (this: OlaiWorld, id: string) {
  const title = this.nodeTitle(id);
  await title.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const line = await title.boundingBox();
  const actions = await toolbarOf(this, id).boundingBox();
  assert.ok(line !== null, `the title of "${id}" has no box`);
  assert.ok(actions !== null, `the actions of "${id}" have no box`);
  assert.ok(
    actions.y >= line.y + line.height - 1,
    `the actions of "${id}" start at y=${actions.y}, above the line's bottom at ${line.y + line.height}`,
  );
});

When(
  "I press the action {string} on {string}",
  async function (this: OlaiWorld, label: string, id: string) {
    const button = toolbarOf(this, id).getByRole("button", { name: label, exact: true });
    await button.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    await this.press(button);
    await this.waitForFrame();
  },
);

Then("the date picker is under {string}", async function (this: OlaiWorld, id: string) {
  await this.visibleNode(id).locator(`${DATE_PICKER}:visible`).first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the row actions of {string} are 44px tall", async function (this: OlaiWorld, id: string) {
  const toolbar = toolbarOf(this, id);
  await toolbar.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const heights = await toolbar.getByRole("button").evaluateAll((buttons) =>
    buttons.map((button) => button.getBoundingClientRect().height));
  assert.ok(heights.length > 0, `the row "${id}" offers no action to measure`);
  for (const [at, height] of heights.entries()) {
    assert.ok(height >= 43.5, `action ${at + 1} on "${id}" is ${height}px tall; expected 44px on a phone`);
  }
});

// ── a plugin's offer on the caret row ─────────────────────────────────

const offerOn = (world: OlaiWorld, id: string) =>
  world.frontLane().locator(`${selector(HARNESS_TESTID.agentStart)}${attr("data-agent", world.nodeId(id))}`);

const offerShown = async (world: OlaiWorld, id: string): Promise<boolean> => {
  const offer = offerOn(world, id);
  if ((await offer.count()) === 0) return false;
  return await offer.evaluate((element) => {
    const style = getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden" && Number.parseFloat(style.opacity) > 0.5;
  });
};

Then("the agent offer on {string} is shown", async function (this: OlaiWorld, id: string) {
  await offerOn(this, id).waitFor({ state: "attached", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => await offerShown(this, id), `the agent offer on "${id}" to be shown`);
});

Then("the agent offer on {string} is not shown", async function (this: OlaiWorld, id: string) {
  await offerOn(this, id).waitFor({ state: "attached", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => !(await offerShown(this, id)), `the agent offer on "${id}" not to be shown`);
});

// ── an outline page's heading ─────────────────────────────────────────

Then("the outline page draws its file crumb {string}", async function (this: OlaiWorld, file: string) {
  const crumb = this.crumbs().first();
  await crumb.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(
    async () => oneLine(await crumb.innerText()) === oneLine(file),
    `the outline page's file crumb to read ${JSON.stringify(file)}`,
  );
});

Then("the outline page heading reads {string}", async function (this: OlaiWorld, heading: string) {
  const title = this.frontLane().locator(OUTLINE_PAGE_TITLE);
  await title.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(
    async () => oneLine(await title.innerText()) === oneLine(heading),
    `the outline page's heading to read ${JSON.stringify(heading)}`,
  );
});

Then("the outline page heading sits under its file crumb", async function (this: OlaiWorld) {
  const crumb = await this.crumbs().first().boundingBox();
  const heading = await this.frontLane().locator(OUTLINE_PAGE_TITLE).boundingBox();
  assert.ok(crumb !== null, "the file crumb has no box");
  assert.ok(heading !== null, "the outline page heading has no box");
  assert.ok(
    heading.y >= crumb.y + crumb.height - 1,
    `the heading starts at y=${heading.y}, above the crumb's bottom at ${crumb.y + crumb.height}`,
  );
});

Then("the outline page heading is set in the serif", async function (this: OlaiWorld) {
  const title = this.frontLane().locator(OUTLINE_PAGE_TITLE);
  await title.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const seen = await title.evaluate((element) => {
    const family = getComputedStyle(element).fontFamily;
    const serif = getComputedStyle(document.documentElement).getPropertyValue("--font-serif").trim();
    return { family, serif };
  });
  const first = (family: string): string => family.split(",")[0]!.trim().replace(/^["']|["']$/g, "");
  assert.ok(seen.serif.length > 0, "the document declares no --font-serif to compare against");
  assert.strictEqual(
    first(seen.family),
    first(seen.serif),
    `the outline page heading is set in ${JSON.stringify(seen.family)}, not the serif ${JSON.stringify(seen.serif)}`,
  );
});
