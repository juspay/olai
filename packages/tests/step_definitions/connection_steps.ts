/**
 * The connection itself: what the page says about it, and what happens to a
 * page whose server is replaced underneath it.
 *
 * The server steps here are the only ones in the suite that touch the process
 * a scenario is being served by. They belong to `@scratch:` scenarios alone —
 * the shared corpus servers are running for every other scenario in the run —
 * and `support/hooks.ts` enforces that rather than trusting the tag.
 *
 * TWO WAYS TO CUT A WIRE live here and they are not interchangeable. `the
 * server stops` kills the process, so the tab that comes back presents a
 * process id nobody minted and is RETIRED at the handshake — which is the only
 * way to reach that state, and the reason a page can never be watched coming
 * back live through it. `the browser goes offline` cuts the socket and leaves
 * the process alive, so the redial is accepted and the freeze lifts: the other
 * half of §5b's ruling, unreachable any other way.
 */

import * as assert from "node:assert";

import { Given, Then, When } from "@cucumber/cucumber";
import { findLogfmt } from "@olai/log/testlib";

import { startOwnServer, stopOwnServer } from "../support/hooks.ts";
import { pressed } from "../support/settling.ts";
import {
  CONNECTION,
  HEALTH,
  FILTER_INPUT,
  HYDRATION_TIMEOUT,
  OFFLINE,
  PALETTE,
  POLL_TIMEOUT,
  RELOAD,
  SETTLED_SELECTOR,
} from "../support/world.ts";
import type { OlaiWorld } from "../support/world.ts";

// ── what the page says ─────────────────────────────────────────────────

Then(
  "the connection is {string}",
  async function (this: OlaiWorld, state: string) {
    // The HYDRATION budget, not the interaction one: every state here is
    // reached by the wire itself — a dial, a backoff, a handshake — and none of
    // them are a render away.
    //
    // Wait on the overlay's `data-connection`, always. The dialog is mounted
    // for the page's life and publishes the readout even while closed (`live`),
    // so a phone (no pill) and a laptop (pill plus overlay) agree on one
    // element. A one-shot `isVisible()` used to pick the overlay or the pill;
    // a miss — or a throw, `.catch(() => false)` — waited on a pill a phone
    // never draws, and Playwright's page-side waitFor never finished under a
    // throttled renderer before cucumber's 40s envelope (`on_a_phone.feature:79`).
    // This wait is this process's clock (`waitUntil`), so a slow renderer can
    // delay the ATTRIBUTE but cannot swallow the deadline. `timeout: 0` is
    // Playwright's own default — "no timeout", wait for attach indefinitely —
    // not "return instantly"; waitUntil is the deadline owner, this option
    // starts no second clock.
    const read = () =>
      this.wholeWindow().locator(OFFLINE)
        .first()
        .getAttribute("data-connection", { timeout: 0 })
        .catch(() => null);
    try {
      await this.waitUntil(
        async () => (await read()) === state,
        `the freeze overlay to have data-connection="${state}"`,
        HYDRATION_TIMEOUT,
      );
    } catch {
      const actual = await read();
      throw new Error(
        `expected the freeze overlay to have data-connection="${state}", ` +
          `but it is ${actual === null ? "absent" : `"${actual}"`}`,
      );
    }
  },
);

// ── the freeze ─────────────────────────────────────────────────────────

/**
 * THE OVERLAY IS UP, and it says what the pill says.
 *
 * The wording is asserted against the PILL rather than against a sentence
 * written down here: `client/connection/status.ts` owns what each state is
 * called, the overlay and the dot are two readers of it, and a scenario that
 * quoted the words would be a third — free to pass while the two on screen
 * disagreed with each other.
 */
Then("the app is frozen under the offline overlay", async function (this: OlaiWorld) {
  const overlay = this.wholeWindow().locator(OFFLINE);
  // The HYDRATION budget: getting here is a socket dying and a readout folding
  // behind it, which is a wire's clock rather than a render's.
  await overlay.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const shown = (await overlay.innerText()).replace(/\s+/g, " ");
  // On a desktop the connection's words ride the health dot: its STORY carries
  // each piece of news as `label — sentence`, the connection's among them, in
  // `client/connection/status.ts`'s own words. The overlay is the other reader
  // of that table: its card says what HAPPENED (`Connection lost`, `The server
  // restarted`) and what is being done about it (`Reconnecting…`), so the
  // connection's LABEL on the dot has to be one of the card's lines — the two
  // cannot name the state differently.
  //
  // Read off the inner `role="img"`'s NAME rather than off a `title`, which is
  // where the story used to be. A `title` is drawn only under a pointer, so
  // the one reader who cannot hover is the one it told nothing; the dot says
  // the same sentence as a name now, and this step reads what a person is
  // actually given.
  const dot = this.wholeWindow().locator(HEALTH);
  if ((await dot.count()) > 0) {
    const story = (await dot.locator('[role="img"]').first().getAttribute("aria-label")) ?? "";
    const labels = story.split("\n").slice(1).map((one) => one.split(" — ")[0]!.trim());
    const card = (await overlay.locator("h2, p").allInnerTexts()).map((one) => one.trim());
    assert.ok(
      labels.some((label) => card.includes(label)),
      `the health dot's story ${JSON.stringify(story)} names no state the overlay's card ` +
        `${JSON.stringify(card)} says — the dot and the freeze are two readers of one wire`,
    );
    return;
  }
  const pill = this.wholeWindow().locator(CONNECTION);
  if ((await pill.count()) > 0) {
    // The pill's own words, read off the pill. They used to be a `title` and
    // are the drawn label plus the detail now — on a desktop the detail is a
    // hidden copy beside the label, on a phone the banner draws both — so this
    // reads what the element SAYS rather than an attribute only a pointer
    // could reach.
    const said = (await pill.innerText()).replace(/\s+/g, " ").trim();
    assert.ok(
      said.length > 0,
      "the connection pill says nothing, so there is no wording for the overlay to share",
    );
    const words = said.split(" — ").map((one) => one.trim()).filter((one) => one.length > 0);
    assert.ok(
      words.some((one) => shown.includes(one)),
      `the overlay reads ${JSON.stringify(shown)}, which shares nothing with the pill's own sentence ` +
        `${JSON.stringify(said)} — two wordings of one wire are two claims free to disagree`,
    );
    return;
  }
  // A phone has no pill. The overlay IS the connection news, and it still
  // has to name the state — an empty card would be a freeze with no reason.
  const label = (await overlay.locator("h2").innerText()).trim();
  assert.ok(
    label.length > 0,
    "the overlay names no connection state",
  );
});

/**
 * ...and the app under it is FROZEN — the whole of §5b's ruling, probed the
 * three ways a page can be touched.
 *
 * It earns the browser and nothing else can show it: what is on top at a point
 * (`elementFromPoint`, over the box that took keystrokes a moment ago), whether
 * a real press at that point reaches what is under it, and whether a chord
 * heard on the WINDOW still fires while the document is inert. The last is the
 * one a reviewer should look at hardest: the top layer makes the page inert,
 * which stops a press but not a listener that was never on an element.
 */
Then("the page under it takes neither a press nor a chord", async function (this: OlaiWorld) {
  const box = this.frontLane().locator(FILTER_INPUT);
  const where = await box.boundingBox();
  assert.ok(where !== null, "the filter box is not on screen, so there is nothing to press");
  const at = { x: where.x + where.width / 2, y: where.y + where.height / 2 };

  // WHAT A PRESS WOULD LAND ON. The dim is the overlay's own backdrop, so the
  // topmost box at a point over the page belongs to the dialog — never to the
  // control drawn there.
  const topmost = await this.page.evaluate(
    (point) => {
      const found = document.elementFromPoint(point.x, point.y);
      return found === null ? null : found.closest("dialog") !== null;
    },
    at,
  );
  assert.strictEqual(
    topmost,
    true,
    "the filter box, not the overlay, is what a press at its own centre would land on",
  );

  // ...and the press itself, because "covered" and "cannot be used" are two
  // claims and only the second one is the ruling. The box must not even take
  // the caret.
  await this.page.mouse.click(at.x, at.y);
  const focused = await this.page.evaluate(() =>
    document.activeElement?.getAttribute("data-testid") ?? null,
  );
  assert.notStrictEqual(
    focused,
    "filter-input",
    "the frozen page gave the caret to the filter box",
  );

  // The chord, which no amount of inertness silences on its own: ⌘K is heard on
  // the window (`client/palette/Palette.tsx`), and a palette opening over a
  // frozen page would be a door offering to search a directory nothing can ask
  // about.
  // The counter rather than a slept quarter-second: the client says when it
  // has finished with a key (`../support/settling.ts`), so "the palette did
  // not open" is asked of a page that is demonstrably done with ⌘K rather than
  // of one that merely has not got round to it yet.
  await pressed(this, "ControlOrMeta+k");
  assert.strictEqual(
    await this.wholeWindow().locator(PALETTE).count(),
    0,
    "⌘K opened the command palette while the app was frozen",
  );
});

/** The overlay lifting is the whole of the recovery: nothing else dismisses it,
 *  so its absence is the wire's own answer. */
Then("the overlay is gone", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(OFFLINE)
    .waitFor({ state: "hidden", timeout: HYDRATION_TIMEOUT });
});

/** The hand-back is made in the same effect that closes the overlay, so once
 *  it is gone the caret is wherever the hand-back left it. A press on a row
 *  takes focus off whatever had it; the reconnect must not give it back. */
Then("nothing holds the keyboard", async function (this: OlaiWorld) {
  await this.waitForFrame();
  const holder = await this.page.evaluate(() =>
    document.activeElement === document.body ? null : document.activeElement?.outerHTML.slice(0, 120) ?? null);
  assert.strictEqual(holder, null, "the reconnect handed the keyboard to an element the reader had left");
});

/** The retired wire's own half: the one state that has something to offer
 *  besides waiting keeps offering it, on the overlay rather than on a screen of
 *  its own (`client/connection/Offline.tsx`). */
Then("the overlay offers a reload", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(OFFLINE)
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.wholeWindow().locator(`${OFFLINE} ${RELOAD}`)
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/**
 * WHAT THE FREEZE CARD SAYS, in the words a person reads: its heading, and
 * under it the line about what is being done (`Connection lost` over
 * `Reconnecting…`), or `—` for a card with no second line. Quoted here on
 * purpose: this is the copy, and a card that went back to the wire's raw state
 * names would pass every step that only compares the card with the dot.
 */
Then(
  "the offline overlay reads {string} over {string}",
  async function (this: OlaiWorld, title: string, line: string) {
    const overlay = this.wholeWindow().locator(OFFLINE);
    await overlay.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    await this.waitUntil(
      async () => (await overlay.locator("h2").innerText()).trim() === title,
      `the freeze card's heading to read ${JSON.stringify(title)}`,
    );
    const lines = (await overlay.locator("p").allInnerTexts()).map((one) => one.trim());
    if (line === "—") assert.deepStrictEqual(lines, [], "the card draws a second line it should not");
    else assert.ok(lines.includes(line), `the freeze card says ${JSON.stringify(lines)}, not ${JSON.stringify(line)}`);
  },
);

/** The reload is a button a person can name, not only a test id. */
Then("the overlay's reload is called {string}", async function (this: OlaiWorld, name: string) {
  await this.wholeWindow().locator(OFFLINE)
    .getByRole("button", { name, exact: true })
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

// ── the wire under the page ────────────────────────────────────────────

/**
 * THE NETWORK ITSELF, cut and restored under an open tab — the browser's, not
 * the server's.
 *
 * The difference from `the server stops` is the whole reason this exists: a
 * server that dies and comes back retires the tab at the handshake (the `?pid`
 * echo), so a restart can never show a page coming back LIVE. Taking the
 * browser offline kills the socket while leaving the process that minted the id
 * alive, so the redial is accepted and the page resumes — which is the half of
 * §5b's ruling ("the overlay lifts and the page resumes live") that nothing
 * else in this suite can reach.
 */
When("the browser goes offline", async function (this: OlaiWorld) {
  // TOLD TO THE LEDGER FIRST: Chromium is about to report the network this
  // suite is taking away, and `there should be no page errors` has to read that
  // as the suite's doing rather than the page's (`OlaiWorld.offlineFrom`).
  this.noteOutage();
  await this.page.context().setOffline(true);
});

When("the browser comes back online", async function (this: OlaiWorld) {
  await this.page.context().setOffline(false);
});

When("I reload from the overlay", async function (this: OlaiWorld) {
  // Wait for the overlay on the HYDRATION budget before clicking: getting there
  // is a wire re-dialling through its backoff and being refused, so a bare
  // click would time out on Playwright's own clock and report a missing button
  // rather than a retirement that never happened.
  await this.wholeWindow().locator(OFFLINE)
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.wholeWindow().locator(RELOAD).click();
  // The click navigates, so wait for the app to commit to a shape again —
  // otherwise the next step reads a document that is being replaced.
  await this.wholeWindow().locator(SETTLED_SELECTOR)
    .first()
    .waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitForFrame();
});

// ── the server under the page ──────────────────────────────────────────

When("the server stops", async function (this: OlaiWorld) {
  // Told to the ledger, as `the browser goes offline` is: the refused redials
  // that follow are this suite's doing, not the page's.
  this.noteOutage();
  await stopOwnServer(this);
});

When("the server starts again on the same port", async function (this: OlaiWorld) {
  await startOwnServer(this);
});

Then("the server rejected the stale tab", async function (this: OlaiWorld) {
  // The server's own record of the handshake it refused. Asserted because the
  // browser cannot see it: without this, "the page says restarted" would also
  // be satisfied by a reconnect that was ACCEPTED and merely landed on a new
  // process id — a different mechanism, and not the one this feature is about.
  //
  // HYDRATION, not POLL: getting here is the tab's reconnect backoff plus the
  // handshake, which is a wire's clock. The log is this process's stdout, so
  // the wait itself is not in the renderer — a throttled page can delay the
  // redial, not the deadline that notices it never came.
  await this.waitUntil(
    async () =>
      findLogfmt(this.serverLog.text, "stale tab rejected")?.claimed !== undefined,
    "the restarted server reports having closed the stale tab at the handshake",
    HYDRATION_TIMEOUT,
  );
});

// ── a blink, which is not an outage ────────────────────────────────────

/**
 * The connections this tab's wire has made, so a scenario can DROP the one in
 * flight — the way a Wi-Fi roam or a forced reconnect does — rather than take
 * the whole browser offline (`the browser goes offline`), which is a different
 * outage: offline is a network that is gone, and this is a socket that closes
 * and is immediately redialled.
 *
 * The route is registered BEFORE the page dials, because `routeWebSocket` wraps
 * a connection as it is made: a handler added afterwards would not see the
 * socket under test. What it holds is both ends, so a drop is the socket's own
 * close rather than one side pretending.
 */
interface Blink {
  readonly links: Array<{ client: { close(): Promise<void> }; server: { close(): Promise<void> } }>
  readonly seen: { overlay: boolean }
}
const blinks = new WeakMap<OlaiWorld, Blink>()

Given("the wire can blink", async function (this: OlaiWorld) {
  const state: Blink = { links: [], seen: { overlay: false } }
  blinks.set(this, state);
  await this.page.routeWebSocket(url => url.pathname === "/rpc/ws", (client) => {
    const server = client.connectToServer()
    client.onMessage((message) => server.send(message))
    server.onMessage((message) => client.send(message))
    state.links.push({ client, server })
  })
})

/**
 * DROP THE SOCKET AND LET IT REDIAL — under a recorder that says whether the
 * offline overlay ever opened.
 *
 * The recorder is installed HERE, after the connection is already live, so the
 * overlay the FIRST dial drew does not count as this blink's. It watches the
 * `open` attribute the modal dialog wears, which is the exact fact the freeze
 * publishes (`connection/Offline.tsx`) rather than a class or a colour.
 */
When("the wire blinks", async function (this: OlaiWorld) {
  const state = blinks.get(this)
  assert.ok(state, "arm the wire with `the wire can blink` first")
  await this.page.evaluate(() => {
    const seen = { overlay: false }
    ;(window as unknown as { __blinkSeen: typeof seen }).__blinkSeen = seen
    const observer = new MutationObserver(() => {
      if (document.querySelector("dialog[open]") !== null) seen.overlay = true
    })
    observer.observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    })
  })
  const live = state.links.at(-1)
  assert.ok(live, "the wire has made no connection to drop")
  await live.client.close()
  await live.server.close()
  // The redial is the app's own; this waits for the page to say it landed,
  // because the two assertions that follow are about what happened meanwhile.
  await this.waitUntil(
    async () =>
      (await this.wholeWindow().locator(OFFLINE).first().getAttribute("data-connection", { timeout: 0 }).catch(() => null)) === "live",
    "the wire to come back live after the blink",
    HYDRATION_TIMEOUT,
  )
})

Then("the offline overlay never appeared", async function (this: OlaiWorld) {
  const seen = await this.page.evaluate(() =>
    (window as unknown as { __blinkSeen?: { overlay: boolean } }).__blinkSeen?.overlay ?? null)
  assert.strictEqual(
    seen,
    false,
    "the offline overlay opened for a blink — a sub-second drop is not an outage",
  )
});

/**
 * THE CONNECTION DID NOT FLAP — a sample over a window LONGER than the
 * transport's fatal silence (5s ping, fatal on the next tick: 10s). `the
 * connection is "live"` is read once, and a wire that opens and then dies
 * behind a frame still says `live` at that instant; the defect is the death ten
 * seconds later, so it has to be watched rather than sampled once.
 *
 * The window here is 15s: enough for one keepalive cycle to notice a starved
 * pong, short enough to sit inside the interaction deadline.
 */
Then("the connection stays {string}", async function (this: OlaiWorld, state: string) {
  const deadline = Date.now() + 15_000
  for (;;) {
    const seen = await this.wholeWindow().locator(OFFLINE)
      .first()
      .getAttribute("data-connection", { timeout: 0 })
      .catch(() => null)
    assert.strictEqual(
      seen,
      state,
      `the connection left ${JSON.stringify(state)} (it is ${seen === null ? "absent" : `"${seen}"`})`,
    )
    if (Date.now() > deadline) return
    await new Promise((done) => setTimeout(done, 250))
  }
});

