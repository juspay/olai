/**
 * THE PINNED SHELF: the column's own short list, and the file underneath it.
 *
 * The steps come in two kinds and the split is the feature's whole point. Some
 * ask what the SIDEBAR draws — which doors, in what order, under what names —
 * and some write or read `_olai/Pins.olai` DIRECTLY, because a shelf stored in the
 * directory is one an agent can write and one whose order is a fact about a
 * file rather than about a browser.
 *
 * The addresses are the app's own spelling (`web/src/client/routes.ts`), and
 * they travel through these steps VERBATIM: what a scenario writes into
 * `_olai/Pins.olai` is what the shelf reads back, and a step that normalised one
 * would be a step that could pass over a shelf drawing something else.
 */
import { TESTID } from "@olai/tests/harness/testids.ts"
import assert from "node:assert/strict";

import { DataTable, Given, Then, When } from "@olai/tests/harness/runner.ts";

import { selector } from "@olai/web/testlib"

import { attr } from "@olai/tests/harness/selectors.ts";
import { keysSettled, pressed } from "@olai/tests/harness/settling.ts";
import { PALETTE, PALETTE_INPUT, PALETTE_ITEM, PALETTE_SAID, PANE, PIN_SHELF as SHELF, POLL_TIMEOUT, TITLE_EDITOR } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

const PIN = selector(TESTID.pin);
const PIN_LINK = selector(TESTID.pinLink);
const PIN_REMOVE = selector(TESTID.pinRemove);
const PIN_RENAME = selector(TESTID.pinRename);

Then("no pin drop line is shown", async function (this: OlaiWorld) {
  await this.wholeWindow().locator(selector(TESTID.pinDropLine)).waitFor({ state: "hidden", timeout: POLL_TIMEOUT });
});

/** The file the shelf IS. Named once here, in the fixture's outline format, so
 *  a scenario naming it and a step reading it cannot disagree. */
const PINS_FILE = "_olai/Pins.olai";

/** One row of the shelf, by the address it opens — which is the fact the row
 *  publishes (`data-at`) and the only one that identifies it, since two pins
 *  may draw the same words and none of them draws its own id. */
const pinAt = (world: OlaiWorld, address: string) =>
  // Through `attr` rather than built here: an address arrives as a Gherkin
  // argument, and the suite's one escaper is what keeps a value with a quote
  // in it from becoming a selector that means something else
  // (`selectors.test.ts` sweeps for the hand-built shape).
  world.wholeWindow().locator(`${PIN}${attr("data-at", address)}`);

/** Every address on the shelf, in the order it is drawn. */
const shelved = async (world: OlaiWorld): Promise<ReadonlyArray<string>> =>
  await world.wholeWindow().locator(PIN)
    .evaluateAll((rows) => rows.map((one) => one.getAttribute("data-at") ?? ""));

/** The shelf, made out of nothing but addresses — the write an AGENT makes,
 *  and the shape the ordering scenarios start from. `_olai/Pins.olai` is an ordinary
 *  outline, so this is `outlines_add` five times spelled as the file it produces. */
Given(
  "the directory has the pins:",
  async function (this: OlaiWorld, table: DataTable) {
    const titles = table.raw().map(([title]) => String(title));
    this.writeServed(
      PINS_FILE,
      titles
        .map((title, at) =>
          JSON.stringify({ id: `p${at}`, ord: `a${at}`, title })
        )
        .join("\n"),
    );
    await this.showSidebar();
  },
);

/** One more pin, appended as another writer would leave it — the scenario
 *  about a shelf that grows under a page nobody reloaded. */
When(
  "the directory grows a pin to {string}",
  async function (this: OlaiWorld, address: string) {
    await this.showSidebar();
    if (this.servedNodesSoFar(PINS_FILE).length === 0) {
      this.writeServed(PINS_FILE, JSON.stringify({ id: "p0", ord: "a0", title: address }));
      return;
    }
    this.appendServed(PINS_FILE, { id: "pn", ord: "z0", title: address });
  },
);
/** A record RETITLED where it lives — an agent's `outlines_title`, spelled as the
 *  file it produces. The shelf is not touched, and that is the claim: it holds
 *  no copy of the name to update. */
When(
  "the file {string} renames {string} to {string}",
  async function (this: OlaiWorld, file: string, id: string, title: string) {
    this.writeServed(
      file,
      this.servedNodes(file)
        .map((node) => JSON.stringify(node["id"] === id ? { ...node, title } : node))
        .join("\n"),
    );
  },
);

/** The palette command toggles the focused page. */
const choosePin = async (world: OlaiWorld, kind: "page" | "layout") => {
  if (!await world.wholeWindow().locator(PALETTE_INPUT).isVisible()) await pressed(world, "ControlOrMeta+k");
  await world.wholeWindow().locator(PALETTE_INPUT).fill("pin");
  await world.wholeWindow().locator(PALETTE_ITEM).filter({ hasText: new RegExp(`(?:Pin|Unpin) this ${kind}`) }).first().click();
  // A pointer command is complete when the panel answers, not merely when
  // keyboard work is quiet. Navigating sooner can withdraw its pending write.
  await world.waitUntil(async () =>
    await world.wholeWindow().locator(PALETTE).count() === 0
    || await world.wholeWindow().locator(PALETTE_SAID).count() > 0
    || await world.wholeWindow().locator(PALETTE_INPUT).inputValue().catch(() => null) !== "pin",
    "the pin command to write or ask for a name");
  await keysSettled(world);
};

When("I pin the page", async function (this: OlaiWorld) {
  await choosePin(this, "page");
});

When("I pin the layout", async function (this: OlaiWorld) {
  await choosePin(this, "layout");
});

When("I follow the pin {string}", async function (this: OlaiWorld, address: string) {
  await this.showSidebar();
  await pinAt(this, address).locator(PIN_LINK).click();
});

/** The `×` on the row — the shelf's own way off it. It is revealed on hover,
 *  so `force` for the same reason the `•••` needs it: opacity is not something
 *  Playwright's actionability check sees through. */
When("I unpin {string}", async function (this: OlaiWorld, address: string) {
  await this.showSidebar();
  await pinAt(this, address).hover();
  await pinAt(this, address).locator(PIN_REMOVE).click({ force: true });
  await this.waitForFrame();
});

/** The `✎` beside it — the shelf's door onto the palette's naming question
 *  (`client/pins/naming.ts`). Revealed on hover like the `×`, and `force` for
 *  the same reason. */
When("I rename the pin {string}", async function (this: OlaiWorld, address: string) {
  await this.showSidebar();
  await pinAt(this, address).hover();
  await pinAt(this, address).locator(PIN_RENAME).click({ force: true });
  await this.wholeWindow().locator(PALETTE_INPUT).waitFor({
    state: "visible",
    timeout: POLL_TIMEOUT,
  });
});

/**
 * THE SAME TWO CONTROLS, WITH A THUMB — and the reason this is a second pair
 * of steps rather than a `hasTouch` branch inside the two above.
 *
 * The hovering steps `force` their click because a pointer's shelf keeps the
 * strip at `opacity: 0` until a hand is on the row, and opacity is not
 * something Playwright's actionability check sees through. A touch screen has
 * no hand to put on a row, so the strip is drawn
 * (`@olai/ui-primitives`'s `SHOWN_WITHOUT_HOVER`) — which means the press here
 * must be unforced and must not hover first. Those two absences ARE the claim:
 * forcing one would pass just as well over a control nobody can see.
 */
Then(
  "the pin {string} shows its controls without a hover",
  async function (this: OlaiWorld, address: string) {
    await this.showSidebar();
    // The OUTERMOST span holding the remove button, not every span that does:
    // the button wears the app's own tip now, and the tip's wrapper is a
    // `display: contents` span inside the strip — a second match, with no box
    // and no opacity of its own. `.first()` is the strip, which is the element
    // the reveal rule is on.
    const strip = pinAt(this, address).locator(`span:has(${PIN_REMOVE})`).first();
    await strip.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    // The opacity is the contract, and it is on the STRIP: the buttons inside
    // it are opaque in their own right and would answer "1" to this question
    // on a shelf nobody could see.
    assert.equal(
      await strip.evaluate((el) => getComputedStyle(el).opacity),
      "1",
      `the controls of "${address}" are drawn transparent on a screen with no hover`,
    );
    for (const control of [PIN_RENAME, PIN_REMOVE]) {
      await pinAt(this, address).locator(control)
        .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    }
  },
);

When("I tap the unpin of {string}", async function (this: OlaiWorld, address: string) {
  await this.showSidebar();
  await this.press(pinAt(this, address).locator(PIN_REMOVE), "tap");
});

/**
 * The NAME, typed into the palette's own box and sent.
 *
 * The box is the palette's rather than a field of the question's own, which is
 * the design being asserted here as much as anywhere: the caret is already in
 * it, and Enter sends exactly what a reader can read. An EMPTY string is a
 * step, not a no-op — "Enter with nothing" is the bare pin, and it is the
 * keystroke that keeps the chord one press away from what it always did.
 */
When("I name the pin {string}", async function (this: OlaiWorld, name: string) {
  const box = this.wholeWindow().locator(PALETTE_INPUT);
  await box.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await box.fill(name);
  await box.press("Enter");
  await keysSettled(this);
});

/**
 * A pin picked up and dropped ABOVE another — the reorder, as a pointer makes
 * it.
 *
 * The travel is what makes it a drag rather than a click (`client/pointer.ts`'s
 * `TRAVEL_PX`), and the landing is the TOP HALF of the target row, which is
 * the gap above it (`client/pins/reorder.ts`). Moved in steps so the
 * intermediate `pointermove`s the gesture is built on actually arrive.
 */
When(
  "I drag the pin {string} above {string} with the secondary mouse button",
  async function (this: OlaiWorld, address: string, target: string) {
    await this.showSidebar();
    const from = await pinAt(this, address).boundingBox();
    const onto = await pinAt(this, target).boundingBox();
    assert.ok(from !== null && onto !== null, "both pins must be laid out");
    await this.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await this.page.mouse.down({ button: "right" });
    await this.page.mouse.move(onto.x + onto.width / 2, onto.y + 2, { steps: 10 });
    await this.page.mouse.up({ button: "right" });
    await this.waitForFrame();
  },
);

When(
  "I hold the pin {string} above {string}",
  async function (this: OlaiWorld, address: string, target: string) {
    await this.showSidebar();
    const from = await pinAt(this, address).boundingBox();
    const onto = await pinAt(this, target).boundingBox();
    assert.ok(from !== null && onto !== null, "both pins must be laid out");
    await this.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await this.page.mouse.down();
    await this.page.mouse.move(onto.x + onto.width / 2, onto.y + 2, { steps: 10 });
    await this.waitForFrame();
  },
);

When(
  "I drag the pin {string} above {string}",
  async function (this: OlaiWorld, address: string, target: string) {
    await this.showSidebar();
    const from = await pinAt(this, address).boundingBox();
    const onto = await pinAt(this, target).boundingBox();
    assert.ok(from !== null && onto !== null, "both pins have to be laid out to drag one");
    await this.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await this.page.mouse.down();
    await this.page.mouse.move(onto.x + onto.width / 2, onto.y + 2, { steps: 10 });
    await this.page.mouse.up();
    await this.waitForFrame();
  },
);

/**
 * A write's REPLY held back while everything else on the socket passes — so
 * the revision that redraws the shelf arrives and the answer that carries the
 * drop's inverse does not, which is the gap a fast ⌘Z can land in. Installed
 * before the page opens its socket, held only once asked.
 */
const replies = new WeakMap<OlaiWorld, { held: boolean; pending: Array<() => void> }>();

Given("pin write replies can be held", async function (this: OlaiWorld) {
  const state = { held: false, pending: [] as Array<() => void> };
  replies.set(this, state);
  await this.page.routeWebSocket((url) => url.pathname === "/rpc/ws", (client) => {
    const server = client.connectToServer();
    const writes = new Set<string>();
    client.onMessage((message) => {
      for (const line of String(message).split("\n").filter(Boolean)) {
        const frame = JSON.parse(line);
        if (frame._tag === "Request" && /\/edit\/apply$/.test(frame.tag)) writes.add(String(frame.id));
      }
      server.send(message);
    });
    server.onMessage((message) => {
      for (const line of String(message).split("\n").filter(Boolean)) {
        const frame = JSON.parse(line);
        const send = () => client.send(`${line}\n`);
        if (state.held && frame._tag === "Exit" && writes.has(String(frame.requestId))) state.pending.push(send);
        else send();
      }
    });
  });
});

When("I hold the next pin write reply", function (this: OlaiWorld) {
  replies.get(this)!.held = true;
});

When("I release the held pin write reply", async function (this: OlaiWorld) {
  const state = replies.get(this)!;
  await this.waitUntil(async () => state.pending.length > 0, "the drop's write reply to be held");
  state.held = false;
  for (const send of state.pending.splice(0)) send();
});

/**
 * The same drag, with the DOCUMENT SCROLLING under it mid-gesture — which is
 * the one shape that tells the two coordinate spaces apart.
 *
 * The shelf sits in a sticky column, so its rows do not move when the page
 * does. A gesture answered in document coordinates freezes its midpoints at
 * the scroll position of the LIFT and then reads a pointer against a newer
 * one, so the gap it writes is off by however far the page went — which in the
 * app is what the window-edge autoscroll does for you, and here is done
 * outright so the scenario is deterministic (review, 2026-08-18).
 *
 * The pointer is put back at the SAME VIEWPORT POSITION after the scroll,
 * because that is where the row it is aiming at still is.
 */
When(
  "I drag the pin {string} above {string} while the page scrolls",
  async function (this: OlaiWorld, address: string, target: string) {
    await this.showSidebar();
    const from = await pinAt(this, address).boundingBox();
    assert.ok(from !== null, "the carried pin has to be laid out to drag it");
    await this.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await this.page.mouse.down();
    // Past the travel threshold, so the gesture lifts and MEASURES.
    await this.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 + 12, {
      steps: 4,
    });
    const was = await this.page.evaluate(() => window.scrollY);
    await this.page.evaluate(() => window.scrollBy(0, 400));
    await this.waitUntil(
      async () => (await this.page.evaluate(() => window.scrollY)) > was,
      "the page to have scrolled UNDER the drag — the whole subject of this step",
    );
    const onto = await pinAt(this, target).boundingBox();
    assert.ok(onto !== null, "the target pin has to be laid out to aim at it");
    await this.page.mouse.move(onto.x + onto.width / 2, onto.y + 2, { steps: 10 });
    await this.page.mouse.up();
    await this.waitForFrame();
  },
);

/**
 * What an outline ROW draws for its title — the maintainer's own gesture
 * (2026-08-18): pin something, then open `_olai/Pins.olai` as the ordinary outline
 * it is. The shelf resolved its rows and the file's page drew the raw address,
 * which is one title with two answers.
 *
 * Read as TEXT rather than as the resolved face's testid, deliberately: the
 * claim is what a reader SEES on that row, and a step that asked for the face
 * would pass over a row drawing both.
 */
Then(
  "the node {string} reads {string}",
  async function (this: OlaiWorld, id: string, expected: string) {
    const title = this.nodeTitle(id);
    await this.waitUntil(
      // Whitespace COLLAPSED: a resolved title is a row of parts — the mark,
      // the name, the query chip — and `innerText` puts a newline between
      // them. What a reader sees is the words in order, which is what a
      // scenario should be able to say.
      async () => (await title.innerText()).replace(/\s+/g, " ").trim() === expected,
      `the row ${JSON.stringify(id)} to read ${JSON.stringify(expected)}`,
    );
  },
);

/**
 * What the ROW EDITOR holds — the other half of the resolved face.
 *
 * A title is drawn as the page it names and EDITED as what it is, which is the
 * trade every markdown title in this app already makes. A face nobody could
 * edit back into an address would be a row this file's own docs promise you
 * can change by hand.
 */
Then(
  "the editor holds {string}",
  async function (this: OlaiWorld, text: string) {
    const editor = this.frontLane().locator(TITLE_EDITOR).first();
    await editor.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.strictEqual(await editor.inputValue(), text);
  },
);

/** The query a pinned page carries, drawn beside its name — the half of a
 *  named pin that is about the DESTINATION rather than about the name. */
Then(
  "the pin {string} carries the query {string}",
  async function (this: OlaiWorld, address: string, query: string) {
    await this.showSidebar();
    const chip = pinAt(this, address).locator(selector(TESTID.addressFilter));
    await chip.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.strictEqual((await chip.innerText()).trim(), query);
  },
);

/** The NAME of a resolved title, pressed — which for a title written as a link
 *  is the link somebody wrote, and is the press the ruling is about. */
When(
  "I press the name of {string}",
  async function (this: OlaiWorld, id: string) {
    await this.within(id, selector(TESTID.addressName)).first().click();
  },
);

/** …and no part of it became a tag. */
Then("the node {string} draws no tag", async function (this: OlaiWorld, id: string) {
  assert.strictEqual(await this.within(id, selector(TESTID.tag)).count(), 0);
});

Then("the pinned shelf is not drawn", async function (this: OlaiWorld) {
  await this.showSidebar();
  await this.wholeWindow().locator(SHELF).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
});

Then(
  "the pinned shelf holds {string}",
  async function (this: OlaiWorld, address: string) {
    await this.showSidebar();
    await pinAt(this, address).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  },
);

/** The whole shelf, in order — which is the half presence cannot answer, and
 *  the half a reorder is entirely about. */
Then(
  "the pinned shelf reads {string}",
  async function (this: OlaiWorld, expected: string) {
    await this.showSidebar();
    const want = expected.split(" ").filter((one) => one !== "");
    await this.waitUntil(
      async () => (await shelved(this)).join(" ") === want.join(" "),
      `the shelf to read ${JSON.stringify(want.join(" "))}, and it reads ${
        JSON.stringify((await shelved(this)).join(" "))
      }`,
    );
  },
);

/** What a door is CALLED — read off the set on the frame it is drawn, which is
 *  why this waits rather than reads once: the claim is usually that a name
 *  CHANGED. */
Then(
  "the pin {string} is named {string}",
  async function (this: OlaiWorld, address: string, name: string) {
    await this.showSidebar();
    // The NAME element rather than the whole row: a pin that carries a query
    // draws a chip beside its name, and reading the row would ask this step to
    // know about that too.
    const row = pinAt(this, address).locator(selector(TESTID.addressName));
    await this.waitUntil(
      async () => (await row.innerText()).trim() === name,
      `the pin at ${JSON.stringify(address)} to be named ${JSON.stringify(name)}`,
    );
  },
);


Then("the pin {string} has a split mark", async function (this: OlaiWorld, address: string) {
  assert.strictEqual(await pinAt(this, address).getAttribute("data-kind"), "layout");
  await pinAt(this, address).locator("svg[data-layout-mark]").waitFor({ state: "visible" });
});

Then("the pin {string} is current", async function (this: OlaiWorld, address: string) {
  await this.waitUntil(async () => await pinAt(this, address).locator(PIN_LINK).getAttribute("aria-current") === "page", "the pin to be current");
});

When("I {word}-click the layout pin {string}", async function (this: OlaiWorld, modifier: string, address: string) {
  await this.showSidebar();
  assert.ok(modifier === "Alt" || modifier === "Shift" || modifier === "plain");
  await pinAt(this, address).locator(PIN_LINK).click({ modifiers: modifier === "plain" ? [] : [modifier] });
});

Then("the layout panes have equal widths", async function (this: OlaiWorld) {
  await this.waitUntil(async () => {
    const panes = await this.frontLane().locator(PANE).all();
    const boxes = await Promise.all(panes.map(pane => pane.boundingBox()));
    const first = boxes[0];
    return boxes.length >= 2 && first != null
      && boxes.every(box => box !== null && Math.abs(box.width - first.width) <= 2);
  }, "equal pane widths");
});



/**
 * WHERE A LAYOUT PIN GOES, and who can learn it.
 *
 * The address used to be the row's `title`: the platform's tooltip, placed by
 * the browser and answered to a pointer and nothing else. It is this app's own
 * tip now (`@olai/web`'s `client/Tip.tsx`) — and because a tip is drawn
 * `role="presentation"`, it exposes nothing at all to a reader who never
 * hovers. So the address is ALSO in the row's own accessible name, after the
 * name somebody gave the pin, and these two steps are the two halves: what the
 * pointer gets, and what everybody else gets.
 */
Then("the pin {string} says its address {string}", async function (this: OlaiWorld, address: string, bare: string) {
  await this.showSidebar();
  const link = pinAt(this, address).locator(PIN_LINK);
  await this.waitUntil(
    async () => ((await link.getAttribute("aria-label")) ?? "").includes(bare),
    `the pin at ${JSON.stringify(address)} to carry its address ${JSON.stringify(bare)} in its own name`,
  );
  // Without this the assertion above passes over a row wearing both, which is
  // one sentence written twice and two tooltips on one control.
  const title = await link.getAttribute("title");
  assert.strictEqual(
    title,
    null,
    `the pin still wears title=${JSON.stringify(title)}, so the browser draws its own tooltip beside the app's`,
  );
});

When("I hover the pin {string}", async function (this: OlaiWorld, address: string) {
  await this.showSidebar();
  const link = pinAt(this, address).locator(PIN_LINK);
  await link.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await link.hover();
});


Then("the node {string} has a split mark", async function (this: OlaiWorld, id: string) {
  await this.nodeTitle(id).locator("svg[data-layout-mark]").waitFor({ state: "visible" });
});

When("I open the {word} layout link {string} in a new tab with {string}",
  async function (this: OlaiWorld, surface: string, target: string, gesture: string) {
    assert.ok(surface === "shelf" || surface === "outline");
    assert.ok(gesture === "ControlOrMeta" || gesture === "middle");
    if (surface === "shelf") await this.showSidebar();
    const link = surface === "shelf" ? pinAt(this, target).locator(PIN_LINK)
      : this.within(target, selector(TESTID.addressName)).first();
    const opened = this.page.context().waitForEvent("page");
    await link.click(gesture === "middle" ? { button: "middle" } : { modifiers: ["ControlOrMeta"] });
    const tab = await opened;
    try {
      await tab.waitForURL(url => url.pathname === "/s/house.olai/garden.olai");
      for (const [index, href] of ["/house.olai", "/garden.olai"].entries()) {
        const pane = tab.locator(`${PANE}${attr("data-pane", String(index))}`);
        await pane.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
        assert.strictEqual(await pane.getAttribute("data-href"), href);
      }
    } finally {
      await tab.close();
    }
  });
