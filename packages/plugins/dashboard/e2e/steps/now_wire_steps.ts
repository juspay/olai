/**
 * A PICK WHOSE CONNECTION IS REPLACED UNDER IT — the tab's socket routed
 * through the scenario, so the request a press of **Sort this page** sends can
 * be kept from the server and the socket then closed under it, the way a
 * plugin restart's redial closes it. The tab dials again by itself; what the
 * steps after this hold is what the page made of the call that was cut.
 *
 * The route is registered before the page dials, because `routeWebSocket`
 * wraps a connection as it is made. Only the pick's own request is kept, and
 * only while the step is pressing: every other frame passes both ways.
 */
import * as assert from "node:assert";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { HYDRATION_TIMEOUT, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_AGENT_PICK, NOW_PAGE, NOW_REFUSED, NOW_SORT } from "../selectors.ts";

interface Held {
  holding: boolean;
  kept: number;
  readonly links: Array<{ readonly client: { close(): Promise<void> }; readonly server: { close(): Promise<void> } }>;
}
const helds = new WeakMap<OlaiWorld, Held>();

/** Whether one frame the tab sends is a call of Now's pick. */
const isPick = (line: string): boolean => {
  const frame = JSON.parse(line) as { readonly _tag?: unknown; readonly tag?: unknown };
  return frame._tag === "Request" && typeof frame.tag === "string" && frame.tag.endsWith("agent/pick");
};

Given("the tab's pick of Now's agent can be held on its connection", async function (this: OlaiWorld) {
  const state: Held = { holding: false, kept: 0, links: [] };
  helds.set(this, state);
  await this.page.routeWebSocket((url) => url.pathname === "/rpc/ws", (client) => {
    const server = client.connectToServer();
    client.onMessage((message) => {
      const lines = String(message).split("\n").filter(Boolean);
      const passed = state.holding ? lines.filter((line) => !isPick(line)) : lines;
      state.kept += lines.length - passed.length;
      if (passed.length > 0) server.send(passed.length === lines.length ? message : `${passed.join("\n")}\n`);
    });
    server.onMessage((message) => client.send(message));
    state.links.push({ client, server });
  });
});

When("I pick {string} to sort Now and its connection is replaced before the server hears it", async function (this: OlaiWorld, agent: string) {
  const state = helds.get(this);
  assert.ok(state, "arm the connection with `the tab's pick of Now's agent can be held on its connection` first");
  state.holding = true;
  const window = this.wholeWindow();
  await window.locator(`${NOW_PAGE} ${NOW_AGENT_PICK}`).selectOption({ label: agent }, { timeout: POLL_TIMEOUT });
  await window.locator(`${NOW_PAGE} ${NOW_SORT}`).click({ timeout: POLL_TIMEOUT });
  await this.waitUntil(async () => state.kept === 1, "the pick's request to be kept from the server");
  state.holding = false;
  const live = state.links.at(-1);
  assert.ok(live, "the tab made no connection to replace");
  await live.client.close();
  await live.server.close();
  await this.connectionLive("the tab's connection to come back", HYDRATION_TIMEOUT);
});

Then("Now shows no refusal", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.strictEqual(await this.wholeWindow().locator(`${NOW_PAGE} ${NOW_REFUSED}`).count(), 0, "Now's line shows a refusal");
});
