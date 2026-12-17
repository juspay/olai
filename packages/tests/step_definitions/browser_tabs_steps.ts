import * as assert from "node:assert";
import { Given, Then, When } from "@cucumber/cucumber";
import type { Page } from "playwright";
import type { OlaiWorld } from "../support/world.ts";
import { PANE, NOTHING, HYDRATION_TIMEOUT, POLL_TIMEOUT } from "../support/world.ts";
import {
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  DEFAULT_HEARTBEAT_TIMEOUT_MS,
  type Mark,
  routeWireHold,
  type WireHold,
  wireHoldOf,
} from "../support/wire_hold.ts";

interface Tabs {
  original: Page;
  other?: Page;
}
const tabs = new WeakMap<OlaiWorld, Tabs>();

const heldWire = (world: OlaiWorld): WireHold => {
  const hold = wireHoldOf(world);
  assert.ok(hold, "this tab's socket was never routed through a hold");
  return hold;
};

Given("incoming updates to this browser tab can be held", async function (this: OlaiWorld) {
  tabs.set(this, { original: this.page });
  await routeWireHold(this, this.page);
});

// LATE UPDATES, not a dead link: the keep-alive and the connection check go
// through, so a hold of any length is a slow tab and never a reconnect
// (`support/wire_hold.ts`).
When("I hold incoming updates to the original browser tab", function (this: OlaiWorld) {
  heldWire(this).hold("updates");
});

When("I release incoming updates to the original browser tab", function (this: OlaiWorld) {
  heldWire(this).release();
});

// A SILENT SOCKET: everything on the sockets open now waits, the keep-alive
// included. A socket the tab opens afterwards answers, which is the half-open
// link the tab's second-connection test exists for.
When("this tab's socket stops answering", function (this: OlaiWorld) {
  heldWire(this).hold("everything");
});

When("this tab's socket answers again", function (this: OlaiWorld) {
  heldWire(this).release();
});

// The page's timers run on Playwright's clock from here on: still at real
// speed, and able to be run ahead. Installed before the first navigation, so
// every timer the page sets is one the clock owns.
Given("this browser tab's clock can be run ahead", async function (this: OlaiWorld) {
  await this.page.clock.install();
});

/** Where the last connection check came due, so a later step can wait for
 *  what happened after it. */
const dueFrom = new WeakMap<OlaiWorld, Mark>();

When("the tab's connection check comes due", async function (this: OlaiWorld) {
  const hold = heldWire(this);
  const page = tabs.get(this)?.original ?? this.page;
  const since = hold.mark();
  dueFrom.set(this, since);
  // A whole interval guarantees one check fires, wherever the last one was.
  await page.clock.fastForward(DEFAULT_HEARTBEAT_INTERVAL_MS);
  // The check has to have gone out, and its answer reached the route — held
  // or passed on, whichever this hold does — before its deadline is run past:
  // otherwise "no answer" would be the clock outrunning the server.
  await hold.until(
    () => hold.checkAnsweredSince(since),
    "the tab sent its next connection check and the answer reached the route",
    POLL_TIMEOUT,
  );
  await page.clock.fastForward(DEFAULT_HEARTBEAT_TIMEOUT_MS);
});

/** ...and the claim a hold of UPDATES makes: the check was answered, so the
 *  socket the tab had is the socket it still has. */
Then("the tab has opened no new socket since the connection check came due", function (this: OlaiWorld) {
  const since = dueFrom.get(this);
  assert.ok(since, "no connection check has come due in this scenario");
  assert.ok(!heldWire(this).openedSince(since), "the tab dialled again after the connection check came due");
});

/** A row's step named a question whose answers are held
 *  (`WireHold.holdAnswersTo`), and the tab has asked it. */
When("the tab has asked the question whose answers are held", async function (this: OlaiWorld) {
  const hold = heldWire(this);
  await hold.until(() => hold.asked, "the tab asked the question whose answers are held", POLL_TIMEOUT);
});

/** The request a row's step named for keeping (`WireHold.keepNext`) has been
 *  sent, and kept: the server never heard it. */
When("the tab has sent the request kept from the server", async function (this: OlaiWorld) {
  const hold = heldWire(this);
  await hold.until(() => !hold.keeping, "the tab sent the request kept from the server", POLL_TIMEOUT);
});

When("the tab replaces its silent socket", async function (this: OlaiWorld) {
  const hold = heldWire(this);
  const since = dueFrom.get(this);
  assert.ok(since, "no connection check has come due in this scenario");
  await hold.until(() => hold.replacedSince(since), "the tab replaced its socket", POLL_TIMEOUT);
});

When("I open another browser tab", async function (this: OlaiWorld) {
  const state: Tabs = tabs.get(this) ?? { original: this.page };
  tabs.set(this, state);
  state.other = await this.context.newPage();
  this.page = state.other;
  await this.open("/house.olai");
  // The header can paint before the requested outline. A following fold
  // action must not mistake that loading gap for an absent node.
  // Some fixtures omit house.olai and deliberately navigate from its missing page.
  await this.frontLane().locator(`${PANE}[data-drawn-file="house.olai"], ${NOTHING}`).first()
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
});

When("I use the {word} browser tab", function (this: OlaiWorld, which: string) {
  const state = tabs.get(this);
  assert.ok(state);
  const page = which === "original" ? state.original : which === "other" ? state.other : undefined;
  assert.ok(page, `no ${which} browser tab`);
  this.page = page;
});

