/**
 * THE SHORTCUTS DIALOG'S ROWS, read as the table a person sees: each row's
 * words and the keys it stands for.
 */
import * as assert from "node:assert";
import { Then } from "@cucumber/cucumber";
import { POLL_TIMEOUT, SHORTCUTS } from "../support/world.ts";
import type { OlaiWorld } from "../support/world.ts";

Then("the shortcuts list {string} as {string}", async function (this: OlaiWorld, said: string, keys: string) {
  await this.wholeWindow().locator(SHORTCUTS).first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const rows = await this.wholeWindow().locator(`${SHORTCUTS} li`).evaluateAll((items) =>
    items.map((item) => [item.querySelector("span")?.textContent?.trim(), item.querySelector("kbd")?.textContent?.trim()]));
  assert.ok(rows.some(([what, spelled]) => what === said && spelled === keys),
    `the shortcuts list does not say "${said}" as "${keys}"; it lists ${JSON.stringify(rows)}`);
});
