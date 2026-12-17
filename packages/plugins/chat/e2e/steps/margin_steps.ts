/**
 * THE PAGE'S RIGHT MARGIN — the conversation about the row in front and what
 * links to it, and where they go when the page is not wide.
 */
import * as assert from "node:assert";
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { selector } from "@olai/web/testlib";
import {
  attr,
  CHAT_INPUT,
  CHAT_PANEL,
  CHAT_TRANSCRIPT,
  HYDRATION_TIMEOUT,
  POLL_TIMEOUT,
} from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

const PAGE_MARGIN = selector(PLUGIN_TESTID.pageMargin);
const ANY_MARGIN = `${PAGE_MARGIN}, aside[aria-label="Margin"]`;
const CHAT_MARGIN_LINE = selector(PLUGIN_TESTID.chatMarginLine);
const CHAT_BESIDE_LINE = selector(PLUGIN_TESTID.chatBesideLine);
const BACKLINKS = selector(PLUGIN_TESTID.backlinks);
const REFERRERS = selector(PLUGIN_TESTID.documentReferrers);
const PAGE_FOOT = selector(PLUGIN_TESTID.agentPageFoot);

const margin = (world: OlaiWorld) =>
  world.frontLane().locator(`${PAGE_MARGIN}:visible, aside[aria-label="Margin"]:visible`).first();

When("I make the window wide enough for a split margin", async function (this: OlaiWorld) {
  await this.sizeWindow(2600, 1000);
  await this.waitForFrame();
});

Then("the page has a margin", async function (this: OlaiWorld) {
  await margin(this).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the page has no margin", async function (this: OlaiWorld) {
  await this.waitUntil(
    async () => (await this.frontLane().locator(ANY_MARGIN).count()) === 0,
    "the page to have no margin",
  );
});

Then("the margin holds the conversation", async function (this: OlaiWorld) {
  await margin(this).locator(`${CHAT_PANEL}:visible`).first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the margin has no conversation", async function (this: OlaiWorld) {
  await this.waitUntil(
    async () => (await margin(this).locator(`${CHAT_PANEL}:visible`).count()) === 0,
    "the margin to hold no conversation",
  );
});

Then("the margin has one transcript and one box", async function (this: OlaiWorld) {
  await this.waitUntil(async () => {
    const live = this.frontLane();
    const inMargin = margin(this);
    const panels = await live.locator(`${CHAT_PANEL}:visible`).count();
    const transcripts = await live.locator(`${CHAT_TRANSCRIPT}:visible`).count();
    const boxes = await live.locator(`${CHAT_INPUT}:visible`).count();
    const inMarginTranscripts = await inMargin.locator(`${CHAT_TRANSCRIPT}:visible`).count();
    return panels === 1 && transcripts === 1 && boxes === 1 && inMarginTranscripts === 1;
  }, "exactly one transcript and one box, both in the margin");
});

const marginLine = (world: OlaiWorld, id: string) =>
  world.node(world.nodeId(id)).locator(CHAT_MARGIN_LINE).first();

Then("the fold on {string} says it is shown in the margin", async function (this: OlaiWorld, id: string) {
  const line = marginLine(this, id);
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(
    async () => (await line.innerText()).includes("Shown in the margin"),
    `the fold on "${id}" to say it is shown in the margin`,
  );
});

Then("the fold on {string} holds the conversation", async function (this: OlaiWorld, id: string) {
  await this.node(id).locator(`${CHAT_PANEL}:visible`).first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the margin shows the heading {string}", async function (this: OlaiWorld, heading: string) {
  const shown = margin(this).getByRole("heading", { name: heading, exact: true });
  await shown.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the margin holds the backlinks", async function (this: OlaiWorld) {
  await margin(this).locator(BACKLINKS).first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("the margin holds the referrers", async function (this: OlaiWorld) {
  await margin(this).locator(REFERRERS).first()
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then(
  "the page's foot draws no conversation and no backlinks",
  async function (this: OlaiWorld) {
    const live = this.frontLane();
    await this.waitUntil(async () => {
      const outside = await live.locator(BACKLINKS).evaluateAll(
        (found, inside) => found.filter((element) => element.closest(inside) === null).length,
        PAGE_MARGIN,
      );
      const foot = await live.locator(`${PAGE_FOOT}:visible`).count();
      return foot === 0 && outside === 0;
    }, "the page's foot to draw neither the conversation nor the backlinks");
  },
);

Then("the document's foot draws no referrers", async function (this: OlaiWorld) {
  const live = this.frontLane();
  await this.waitUntil(async () => {
    const shown = await live.locator(REFERRERS).count();
    if (shown === 0) return true;
    const outside = await live.locator(REFERRERS).evaluateAll(
      (found, inside) => found.filter((element) => element.closest(inside) === null).length,
      ANY_MARGIN,
    );
    return outside === 0;
  }, "the document's foot to draw no referrers");
});

Then("the page's foot holds the backlinks", async function (this: OlaiWorld) {
  await this.frontLane().locator(BACKLINKS).first()
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

Then("the margin holds the beside line for {string}", async function (this: OlaiWorld, id: string) {
  const line = margin(this).locator(`${CHAT_BESIDE_LINE}${attr("data-agent", this.nodeId(id))}`).first();
  await line.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await this.waitUntil(
    async () => (await line.innerText()).includes("Shown beside"),
    `the margin to name the chat beside for "${id}"`,
  );
});
