/** In motion and Quiet counts on Now, read by their visible words and the
 *  chats' own data facts. */
import * as assert from "node:assert";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { attr, oneLine, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_ALSO, NOW_LINE, NOW_PAGE } from "../selectors.ts";

const motion = (world: OlaiWorld) => world.wholeWindow().locator(`${NOW_PAGE} .now-motion`);
const motionHeading = (world: OlaiWorld) => motion(world).getByRole("heading", { name: "In motion", exact: true });
const motionRow = (world: OlaiWorld, id: string) => motion(world).locator(attr("data-agent", id));

Then("In motion is drawn", async function (this: OlaiWorld) {
  await motionHeading(this).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("In motion is not drawn", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await motionHeading(this).count()) === 0, "In motion not to be drawn");
});

Then("In motion's chats are {string}", async function (this: OlaiWorld, wanted: string) {
  const want = wanted.split(",").map((one) => one.trim());
  const rows = motion(this).locator("[data-agent]");
  let seen: ReadonlyArray<string> = [];
  await this.waitUntil(async () => {
    seen = await rows.evaluateAll((all) => all.map((one) => one.getAttribute("data-agent") ?? ""));
    return JSON.stringify(seen) === JSON.stringify(want);
  }, `In motion's chats to be ${wanted}`).catch(() => {
    throw new Error(`In motion lists ${JSON.stringify(seen)}`);
  });
});

Then("the In motion row {string} has the mark {string}", async function (this: OlaiWorld, id: string, mark: string) {
  const row = motionRow(this, id);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => await row.locator(attr("data-mark", mark)).count() > 0,
    `the In motion row ${JSON.stringify(id)} to wear the ${mark} mark`);
});

Then("the In motion row {string} says {string}", async function (this: OlaiWorld, id: string, said: string) {
  const row = motionRow(this, id);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => oneLine(await row.innerText()).includes(said),
    `the In motion row ${JSON.stringify(id)} to say ${JSON.stringify(said)}`);
});

Then("the In motion row {string} stands {string}", async function (this: OlaiWorld, id: string, standing: string) {
  const row = motionRow(this, id);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => oneLine(await row.innerText()).includes(standing),
    `the In motion row ${JSON.stringify(id)} to stand ${JSON.stringify(standing)}`);
});

const tagOf = async (world: OlaiWorld, id: string): Promise<{ readonly tag: string; readonly href: string | null }> => {
  const row = motionRow(world, id);
  await row.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  return await row.evaluate((element) => ({ tag: element.tagName, href: element.getAttribute("href") }));
};

Then("the In motion row {string} is a link to {string}", async function (this: OlaiWorld, id: string, href: string) {
  await this.waitUntil(async () => {
    const one = await tagOf(this, id);
    return one.tag === "A" && one.href === href;
  }, `the In motion row ${JSON.stringify(id)} to link to ${href}`);
});

Then("the In motion row {string} is not a link", async function (this: OlaiWorld, id: string) {
  await this.waitUntil(async () => (await tagOf(this, id)).tag !== "A", `the In motion row ${JSON.stringify(id)} not to be a link`);
});

When("I press the In motion row {string}", async function (this: OlaiWorld, id: string) {
  await motionRow(this, id).click({ timeout: POLL_TIMEOUT });
});

Then("Now takes no answer", async function (this: OlaiWorld) {
  const controls = await motion(this).locator("a button, button, input, textarea, select").count();
  assert.strictEqual(controls, 0, "In motion offers a control that takes an answer");
});

const quietLine = (world: OlaiWorld, id: string) =>
  world.wholeWindow().locator(`${NOW_PAGE} ${NOW_ALSO} ${NOW_LINE}${attr("data-line-id", id)}`);

Then("Quiet counts' line {string} reads {string}", async function (this: OlaiWorld, id: string, wanted: string) {
  const line = quietLine(this, id);
  let seen = "";
  await this.waitUntil(async () => {
    if (await line.count() === 0) return false;
    seen = oneLine(await line.innerText());
    return seen === wanted;
  }, `Quiet counts' line ${JSON.stringify(id)} to read ${JSON.stringify(wanted)}`).catch(() => {
    throw new Error(`Quiet counts' line ${JSON.stringify(id)} reads ${JSON.stringify(seen)}`);
  });
});

Then("Quiet counts' line {string} says {string}", async function (this: OlaiWorld, id: string, said: string) {
  const line = quietLine(this, id);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => oneLine(await line.innerText()).includes(said),
    `Quiet counts' line ${JSON.stringify(id)} to say ${JSON.stringify(said)}`);
});

Then("Quiet counts has no line {string}", async function (this: OlaiWorld, id: string) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => (await quietLine(this, id).count()) === 0, `Quiet counts to have no line ${JSON.stringify(id)}`);
});
