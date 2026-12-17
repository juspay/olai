/**
 * READING OLAI FROM ANOTHER MACHINE — the page that is not a secure context.
 *
 * `../support/lan.ts` says why the suite needs a second name for its own
 * server; these are the steps that read through it, and the one fact about
 * such a page a scenario has to see for itself — that it really IS held to
 * less, so a scenario passing on it proves something.
 */

import * as assert from "node:assert";
import { Given, Then } from "@cucumber/cucumber";
import { onLan } from "../support/lan.ts";
import type { OlaiWorld } from "../support/world.ts";

Given("I read olai from another machine over plain http", function (this: OlaiWorld) {
  // Before the first navigation: every later `open` resolves against this.
  this.baseUrl = onLan(this.baseUrl);
});

Then("this page is not a secure context", async function (this: OlaiWorld) {
  const held = await this.page.evaluate(() => ({
    secure: window.isSecureContext,
    randomUUID: typeof (crypto as { randomUUID?: unknown }).randomUUID,
    clipboard: typeof (navigator as { clipboard?: unknown }).clipboard,
  }));
  assert.deepStrictEqual(held, { secure: false, randomUUID: "undefined", clipboard: "undefined" });
});

