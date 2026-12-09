/**
 * A PICK WHOSE CONNECTION IS REPLACED UNDER IT — the tab's socket routed
 * through the scenario, so a press of **Update this page** can be cut in either
 * half of its call and the socket then closed under it, the way a plugin
 * restart's redial closes it: the request kept from the server, or the
 * server's answer kept from the tab. The tab dials again by itself; what the
 * steps after this hold is what the page made of the call that was cut.
 *
 * The route is registered before the page dials, because `routeWebSocket`
 * wraps a connection as it is made. Only the pick's own request, or its own
 * answer, is kept, and only while the step is pressing: every other frame
 * passes both ways.
 */
import * as assert from "node:assert";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { HYDRATION_TIMEOUT, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { NOW_AGENT_PICK, NOW_PAGE, NOW_REFUSED, NOW_UPDATE } from "../selectors.ts";

interface Held {
  /** Which half of the pick's call is kept: its request, its answer, or neither. */
  holding: "request" | "answer" | null;
  /** The id of the pick's request, once the tab sent it while its answer is held. */
  pick: string | null;
  kept: number;
  readonly links: Array<{ readonly client: { close(): Promise<void> }; readonly server: { close(): Promise<void> } }>;
}
const helds = new WeakMap<OlaiWorld, Held>();

interface Frame {
  readonly _tag?: unknown;
  readonly tag?: unknown;
  readonly id?: unknown;
  readonly requestId?: unknown;
}

/** The pick's request id, when one frame the tab sends is a call of Now's pick. */
const pickOf = (frame: Frame): string | null =>
  frame._tag === "Request" && typeof frame.tag === "string" && frame.tag.endsWith("agent/pick") ? String(frame.id) : null;

/** One socket message's frames, one JSON line each. */
const frames = (message: string | Buffer): ReadonlyArray<string> => String(message).split("\n").filter(Boolean);

/** Send `message` on without the frames `keep` holds back; answers how many were held. */
const passOn = (message: string | Buffer, keep: (frame: Frame) => boolean, send: (message: string | Buffer) => void): number => {
  const lines = frames(message);
  const passed = lines.filter((line) => !keep(JSON.parse(line) as Frame));
  if (passed.length > 0) send(passed.length === lines.length ? message : `${passed.join("\n")}\n`);
  return lines.length - passed.length;
};

Given("the tab's pick of Now's agent can be held on its connection", async function (this: OlaiWorld) {
  const state: Held = { holding: null, pick: null, kept: 0, links: [] };
  helds.set(this, state);
  await this.page.routeWebSocket((url) => url.pathname === "/rpc/ws", (client) => {
    const server = client.connectToServer();
    client.onMessage((message) => {
      state.kept += passOn(message, (frame) => {
        const pick = pickOf(frame);
        if (pick === null) return false;
        if (state.holding === "answer") state.pick = pick;
        return state.holding === "request";
      }, (kept) => server.send(kept));
    });
    server.onMessage((message) => {
      state.kept += passOn(message, (frame) =>
        state.holding === "answer" && state.pick !== null && frame._tag === "Exit" && String(frame.requestId) === state.pick,
      (kept) => client.send(kept));
    });
    state.links.push({ client, server });
  });
});

/** Press for `agent` with `half` of the pick's call held, then replace the connection. */
const cutPick = async (world: OlaiWorld, agent: string, half: "request" | "answer"): Promise<void> => {
  const state = helds.get(world);
  assert.ok(state, "arm the connection with `the tab's pick of Now's agent can be held on its connection` first");
  state.holding = half;
  const window = world.wholeWindow();
  await window.locator(`${NOW_PAGE} ${NOW_AGENT_PICK}`).selectOption({ label: agent }, { timeout: POLL_TIMEOUT });
  await window.locator(`${NOW_PAGE} ${NOW_UPDATE}`).click({ timeout: POLL_TIMEOUT });
  await world.waitUntil(async () => state.kept === 1, half === "request" ? "the pick's request to be kept from the server" : "the server's answer to the pick to be kept from the tab");
  state.holding = null;
  const live = state.links.at(-1);
  assert.ok(live, "the tab made no connection to replace");
  await live.client.close();
  await live.server.close();
  await world.connectionLive("the tab's connection to come back", HYDRATION_TIMEOUT);
};

When("I pick {string} to update Now and its connection is replaced before the server hears it", async function (this: OlaiWorld, agent: string) {
  await cutPick(this, agent, "request");
});

When("I pick {string} to update Now and its connection is replaced before the tab hears the answer", async function (this: OlaiWorld, agent: string) {
  await cutPick(this, agent, "answer");
});

Then("Now shows no refusal", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(NOW_PAGE).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  assert.strictEqual(await this.wholeWindow().locator(`${NOW_PAGE} ${NOW_REFUSED}`).count(), 0, "Now's line shows a refusal");
});
