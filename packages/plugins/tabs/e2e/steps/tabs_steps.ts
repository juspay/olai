/**
 * THE TAB STRIP, driven and read.
 *
 * A tab is found by `data-tab` (its index in the strip) and asserted by
 * `data-tab-front` and `data-href` — facts, never a colour. `data-tab-dot` says
 * a tab wears SOMETHING, and which mark it is is read off the NAME it answers
 * to (its accessible name), because one dot element is all either mark is: a
 * locator that only asked for a dot would pass on the other one. A menu entry is
 * found by its role and its words, which are what a reader picks it by.
 */

import assert from "node:assert/strict";

import { Then, When } from "@olai/tests/harness/runner.ts";
import { attr } from "@olai/tests/harness/selectors.ts";
import { pressed } from "@olai/tests/harness/settling.ts";
import { HYDRATION_TIMEOUT, openDetails, POLL_TIMEOUT, ZOOM } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import type { Locator } from "@olai/tests/harness/playwright.ts";

import { TABS_KEY } from "../../src/persist.ts";
import { CLOSE, DOT, MENU, NEW, SHORTCUT, STRIP, TAB, TITLE } from "../selectors.ts";

const tabAt = (world: OlaiWorld, index: number) => world.wholeWindow().locator(`${TAB}${attr("data-tab", String(index))}`);

// Playwright's automatic scrollIntoView moves window scroll for a pinned strip.
// A real pointer presses it where it is. Reveal clipped tabs horizontally only.
const tabsFailure = async (world: OlaiWorld, error: unknown): Promise<never> => {
  let state: string;
  try {
    await world.showPlugins();
    const row = await world.showPluginRow("tabs");
    state = `${await row.innerText()}\n${await row.evaluate(element => element.outerHTML)}`;
  } catch (inspection) { state = `Could not inspect tabs: ${String(inspection)}`; }
  throw new Error(`${String(error)}\nTabs activation at failure:\n${state}`);
};

const pressPinned = async (world: OlaiWorld, target: ReturnType<OlaiWorld["pane"]>) => {
  // Use the strip-count assertion's first-paint budget and report activation
  // state if the target is missing. A wait cannot repair a mutated fixture.
  try { await target.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT }); }
  catch (error) { await tabsFailure(world, error); }
  await target.evaluate(element => {
    const row = element.closest<HTMLElement>('[role="tablist"]');
    if (!row) return;
    const box = element.getBoundingClientRect(), within = row.getBoundingClientRect();
    if (box.left < within.left) row.scrollLeft -= within.left - box.left;
    else if (box.right > within.right) row.scrollLeft += box.right - within.right;
  });
  const point = await target.evaluate(element => {
    const box = element.getBoundingClientRect();
    const x = box.x + Math.min(12, box.width / 2), y = box.y + Math.min(12, box.height / 2);
    if (!element.contains(document.elementFromPoint(x, y))) throw new Error("pinned tab control is covered");
    return { x, y };
  });
  await world.page.mouse.click(point.x, point.y);
};

const tabsNow = async (world: OlaiWorld) =>
  world.wholeWindow().locator(TAB).evaluateAll((faces, title) => faces.map((face) => ({
    href: face.getAttribute("data-href"),
    front: face.getAttribute("data-tab-front") === "true",
    // What the tab DRAWS, and what it is CALLED — two facts now: the words in
    // the strip, and the name that carries the address behind them. The
    // address used to be a `title` attribute, which the browser drew itself
    // and only a pointer could ask for; it is this app's own tip plus the
    // tab's own accessible name now, so `native` is asserted to be gone.
    title: face.querySelector(title)?.textContent?.trim() ?? null,
    said: face.getAttribute("aria-label"),
    native: face.getAttribute("title"),
  })), TITLE);

/** Wait for the strip to say something, and say what it held when it would not. */
const untilTabs = async (
  world: OlaiWorld,
  holds: (tabs: Awaited<ReturnType<typeof tabsNow>>) => boolean,
  what: string,
): Promise<void> => {
  try {
    await world.waitUntil(async () => holds(await tabsNow(world)), what);
  } catch {
    throw new Error(`${what}, and the strip holds ${JSON.stringify(await tabsNow(world))}`);
  }
};

const settled = async (world: OlaiWorld): Promise<void> => {
  await world.waitForFrame();
};

// ── what the strip draws ───────────────────────────────────────────────

Then("there {word} {int} tab(s)", async function (this: OlaiWorld, _are: string, count: number) {
  await this.wholeWindow().locator(STRIP).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await this.waitUntil(async () => (await this.wholeWindow().locator(TAB).count()) === count, `the strip to hold ${count} tabs`);
});

Then("tab {int} is in front", async function (this: OlaiWorld, index: number) {
  await untilTabs(this, (tabs) => tabs.filter((tab) => tab.front).length === 1 && tabs[index]?.front === true,
    `tab ${index} to be the one in front`);
});

Then("tab {int} holds {string}", async function (this: OlaiWorld, index: number, href: string) {
  await untilTabs(this, (tabs) => tabs[index]?.href === href, `tab ${index} to hold ${href}`);
});

Then("tab {int} holds the address in the bar", async function (this: OlaiWorld, index: number) {
  await untilTabs(this, (tabs) => tabs[index]?.href === this.address(), `tab ${index} to hold the address ${this.address()}`);
});

Then("tab {int} is titled {string}", async function (this: OlaiWorld, index: number, title: string) {
  await untilTabs(this, (tabs) => tabs[index]?.title === title, `tab ${index} to be titled ${title}`);
});

Then("the tabs hold {string}", async function (this: OlaiWorld, hrefs: string) {
  const wanted = hrefs.split(" ");
  await untilTabs(this, (tabs) => JSON.stringify(tabs.map((tab) => tab.href)) === JSON.stringify(wanted),
    `the tabs to hold ${hrefs}`);
});

/**
 * THE ADDRESS A TAB HOLDS, and who can learn it — there is no readout beside
 * the strip, so this is the only place it is said.
 *
 * It used to be the tab's `title`: the platform's tooltip, placed by the
 * browser and answered to a pointer and nothing else. It is this app's own
 * tip now (`@olai/web`'s `client/Tip.tsx`) — which is drawn
 * `role="presentation"` and reaches nobody who does not hover — so the
 * address is ALSO at the end of the tab's own accessible name, after the
 * words it draws. The absence of `title` is asserted beside it: a tab wearing
 * both would draw two tooltips over one control.
 */
Then("tab {int} carries the address {string}", async function (this: OlaiWorld, index: number, address: string) {
  await untilTabs(
    this,
    (tabs) => (tabs[index]?.said ?? "").endsWith(address) && tabs[index]?.native === null,
    `tab ${index} to be named for the address ${address}, with no native tooltip`,
  );
});

Then("the tab strip spells no address", async function (this: OlaiWorld) {
  const strip = this.wholeWindow().locator(STRIP);
  await strip.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const text = await strip.innerText();
  assert.ok(!text.includes("/"), `the strip reads ${JSON.stringify(text)}, which spells an address`);
});

When("I let the page use the clipboard", async function (this: OlaiWorld) {
  await this.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(this.page.url()).origin });
});

Then("the clipboard holds the link to {string}", async function (this: OlaiWorld, href: string) {
  const wanted = new URL(href, this.page.url()).href;
  let held = "";
  try {
    await this.waitUntil(async () => (held = await this.page.evaluate(() => navigator.clipboard.readText())) === wanted,
      `the clipboard to hold ${wanted}`);
  } catch {
    throw new Error(`the clipboard to hold ${wanted}, and it holds ${JSON.stringify(held)}`);
  }
});

Then("there is no tab strip", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await this.wholeWindow().locator(STRIP).count()) === 0, "no tab strip in the document");
});

/**
 * THE MARK, by the word it answers to — NOT by the dot element, which is one
 * element whatever it means: a tab wearing the unread dot would have satisfied
 * a locator that only asked for a dot, which is half of what these two are for.
 */
Then("tab {int} wears the needs-you dot", async function (this: OlaiWorld, index: number) {
  await tabAt(this, index).getByRole("img", { name: "Needs you", exact: true })
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

Then("tab {int} wears no dot", async function (this: OlaiWorld, index: number) {
  await this.waitUntil(async () => (await tabAt(this, index).locator(DOT).count()) === 0, `tab ${index} to wear no dot`);
});

/** ...and the other one, on the same terms. */
Then("tab {int} wears the unread dot", async function (this: OlaiWorld, index: number) {
  await tabAt(this, index).getByRole("img", { name: "Unread", exact: true })
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT });
});

/**
 * A NODE'S OWN PAGE IN A TAB OF ITS OWN — the bullet in front of a row is the
 * link to it (`outlines`' zoom control), so this is that link's menu, which is
 * where *open in new tab* lives. The new tab goes BEHIND, exactly as the link
 * menu's own scenario pins: pressing it is the next step.
 */
When("I open node {string} in another tab", async function (this: OlaiWorld, id: string) {
  const bullet = this.within(id, ZOOM);
  await bullet.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await bullet.click({ button: "right" });
  await chooseFromMenu(this, "Open in new tab");
});

// ── pressing it ────────────────────────────────────────────────────────

export const pressTab = async (world: OlaiWorld, index: number): Promise<void> => {
  const tab = tabAt(world, index);
  await tab.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await pressPinned(world, tab);
  await settled(world);
};

When("I press tab {int}", async function (this: OlaiWorld, index: number) {
  await pressTab(this, index);
});

When("I middle-click tab {int}", async function (this: OlaiWorld, index: number) {
  const tab = tabAt(this, index);
  await tab.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await tab.click({ button: "middle", position: { x: 12, y: 12 } });
  await settled(this);
});

When("I close tab {int} with its button", async function (this: OlaiWorld, index: number) {
  const tab = tabAt(this, index);
  await tab.hover();
  await tab.locator(CLOSE).click();
  await settled(this);
});

/**
 * A BACKGROUND TAB'S `×`, SEEN AND PRESSED BY A FINGER.
 *
 * The step above hovers and clicks, which is the pointer's gesture and the
 * only one it has. These two are the other device: no hover beforehand, and no
 * `force` on the press, because on a screen with no hover the button is simply
 * drawn (`@olai/ui-primitives`'s `SHOWN_WITHOUT_HOVER`). The strip is a
 * WIDTH decision and the reveal is a POINTER one, which is why a scenario can
 * ask this at all: a tablet in landscape is past the breakpoint that draws the
 * strip and has nothing to hover it with.
 */
Then("tab {int} shows its close control without a hover", async function (this: OlaiWorld, index: number) {
  const close = tabAt(this, index).locator(CLOSE);
  await close.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  assert.equal(
    await close.evaluate((el) => getComputedStyle(el).opacity),
    "1",
    `tab ${index}'s close button is drawn transparent on a screen with no hover`,
  );
});

When("I tap the close control of tab {int}", async function (this: OlaiWorld, index: number) {
  await this.press(tabAt(this, index).locator(CLOSE), "tap");
  await settled(this);
});

/**
 * WHERE THE CLOSE BUTTON SITS, and what it is called. At the tab's right edge,
 * after the name — the last thing in the tab, the place a hand reaches for —
 * with the tooltip `Close tab` and an accessible name that says WHICH tab.
 * Measured on the tab in front, whose button is always drawn; a background
 * tab's shows on hover.
 */
Then(
  "tab {int}'s close button sits at its right edge, called {string}",
  async function (this: OlaiWorld, index: number, name: string) {
    const tab = tabAt(this, index);
    await tab.hover();
    const close = tab.locator(CLOSE);
    await close.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    assert.equal(await close.getAttribute("aria-label"), name);
    // No `title` on the close button: "Close tab" is this app's own tip, and
    // the button's NAME is the tab it closes, asserted on the line above.
    assert.equal(await close.getAttribute("title"), null);
    const [face, button, title] = await Promise.all([tab.boundingBox(), close.boundingBox(), tab.locator(TITLE).boundingBox()]);
    assert.ok(face !== null && button !== null && title !== null, "the tab, its name or its button has no box");
    // Right-aligned: nothing but the tab's own padding after the button.
    const gap = face.x + face.width - (button.x + button.width);
    assert.ok(gap >= 0 && gap <= 8, `the close button ends ${gap}px short of the tab's right edge`);
    // ...and after the name, not before it.
    assert.ok(button.x >= title.x + title.width - 1, "the close button sits before the tab's name");
    // The last element in the tab: nothing is drawn to its right.
    assert.equal(
      await close.evaluate((el) => el.nextElementSibling === null),
      true,
      "something is drawn after the close button",
    );
  },
);

When("I press the new tab button", async function (this: OlaiWorld) {
  await pressPinned(this, this.wholeWindow().locator(NEW));
  await settled(this);
});

When("I choose {string} from the menu of tab {int}", async function (this: OlaiWorld, entry: string, index: number) {
  const tab = tabAt(this, index);
  await tab.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await tab.click({ button: "right", position: { x: 12, y: 12 } });
  await chooseFromMenu(this, entry);
});

When("I drag tab {int} onto tab {int}", async function (this: OlaiWorld, from: number, to: number) {
  const source = await tabAt(this, from).boundingBox();
  const target = await tabAt(this, to).boundingBox();
  assert.ok(source !== null && target !== null, "a tab to drag has no box");
  await this.page.mouse.move(source.x + 12, source.y + source.height / 2);
  await this.page.mouse.down();
  await this.page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 10 });
  await this.page.mouse.up();
  await settled(this);
});

// ── the link menu ──────────────────────────────────────────────────────

const chooseFromMenu = async (world: OlaiWorld, entry: string): Promise<void> => {
  const menu = world.wholeWindow().locator(MENU);
  try { await menu.waitFor({ state: "visible", timeout: POLL_TIMEOUT }); }
  catch (error) { await tabsFailure(world, error); }
  await menu.getByRole("menuitem", { name: entry, exact: true }).click();
  await world.wholeWindow().locator(MENU).waitFor({ state: "hidden", timeout: POLL_TIMEOUT });
  await settled(world);
};

/** The keyboard's own way into a menu at a point: focus the thing and press
 *  the context-menu key, which Chromium turns into the same `contextmenu` the
 *  mouse's right button sends — with `button` −1 rather than 2, which is the
 *  fact the menu reads to put the caret on its first entry. */
const openAtKeyboard = async (world: OlaiWorld, target: Locator): Promise<void> => {
  await target.focus();
  await pressed(world, "ContextMenu");
  await world.wholeWindow().locator(MENU).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
};

const waitForMenu = async (world: OlaiWorld): Promise<void> => {
  await world.wholeWindow().locator(MENU).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
};

const caretOnMenuEntry = async (world: OlaiWorld, entry: string, where: string): Promise<void> => {
  const item = world.wholeWindow().locator(MENU).getByRole("menuitem", { name: entry, exact: true });
  await world.waitUntil(
    async () => item.evaluate((el) => el === document.activeElement),
    `${where} to have the caret on ${JSON.stringify(entry)}`,
  );
};

/** A POINTER open leaves the caret on the panel, where the press put it. The
 *  panel's focus lands after Kobalte's deferred list focus (`menu-focus.ts`),
 *  so this waits for the panel to hold it before saying no entry does. */
const noEntryHoldsCaret = async (world: OlaiWorld, where: string): Promise<void> => {
  const menu = world.wholeWindow().locator(MENU);
  await world.waitUntil(async () => menu.evaluate((el) => el === document.activeElement), `the ${where}'s panel to hold the caret`);
  const onEntry = await menu.getByRole("menuitem").evaluateAll((items) => items.some((one) => one === document.activeElement));
  assert.equal(onEntry, false, `a pointer open of the ${where} leaves the caret on the panel, not on an entry`);
};

When("I open the menu of tab {int} with the keyboard", async function (this: OlaiWorld, index: number) {
  const tab = tabAt(this, index);
  await tab.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await openAtKeyboard(this, tab);
});

When("I open the menu of tab {int}", async function (this: OlaiWorld, index: number) {
  const tab = tabAt(this, index);
  await tab.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await tab.click({ button: "right", position: { x: 12, y: 12 } });
  await waitForMenu(this);
});

When("I open the menu of the outline link {string} with the keyboard", async function (this: OlaiWorld, file: string) {
  await this.showSidebar();
  const link = this.outlineLink(file);
  await link.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await openAtKeyboard(this, link);
});

When("I open the menu of the outline link {string}", async function (this: OlaiWorld, file: string) {
  await this.showSidebar();
  const link = this.outlineLink(file);
  await link.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await link.click({ button: "right" });
  await waitForMenu(this);
});

Then("the tab menu's {string} has the caret", async function (this: OlaiWorld, entry: string) {
  await caretOnMenuEntry(this, entry, "the tab menu");
});

Then("the link menu's {string} has the caret", async function (this: OlaiWorld, entry: string) {
  await caretOnMenuEntry(this, entry, "the link menu");
});

Then("no entry of the tab menu has the caret", async function (this: OlaiWorld) {
  await noEntryHoldsCaret(this, "tab menu");
});

Then("no entry of the link menu has the caret", async function (this: OlaiWorld) {
  await noEntryHoldsCaret(this, "link menu");
});

const menuGone = async (world: OlaiWorld): Promise<void> => {
  await world.wholeWindow().locator(MENU).waitFor({ state: "detached", timeout: POLL_TIMEOUT });
};

Then("the tab menu is shut", async function (this: OlaiWorld) {
  await menuGone(this);
});

Then("the link menu is shut", async function (this: OlaiWorld) {
  await menuGone(this);
});

When("I choose {string} from the menu of the outline link {string}", async function (this: OlaiWorld, entry: string, file: string) {
  await this.showSidebar();
  const link = this.outlineLink(file);
  await link.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await link.click({ button: "right" });
  await chooseFromMenu(this, entry);
});

When("I choose {string} from the menu of the document link {string}", async function (this: OlaiWorld, entry: string, file: string) {
  await this.showSidebar();
  const link = this.documentLink(file);
  await link.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await link.click({ button: "right" });
  await chooseFromMenu(this, entry);
});

// A link to a heading inside its own document, and a line of its contents:
// page-local fragments, found by what a reader sees rather than a row's
// selector — the contents is the page's `Contents` navigation.
When("I choose {string} from the menu of the in-page link {string}", async function (this: OlaiWorld, entry: string, label: string) {
  const link = this.documentBody().getByRole("link", { name: label, exact: true }).first();
  await link.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await link.click({ button: "right" });
  await chooseFromMenu(this, entry);
});

When("I choose {string} from the menu of the contents line {string}", async function (this: OlaiWorld, entry: string, text: string) {
  const contents = this.wholeWindow().getByRole("navigation", { name: "Contents" });
  // Contents arrives shut; a reader opens it before a line is there to press.
  await openDetails(contents.locator("details"));
  const link = contents.getByRole("link", { name: text, exact: true }).first();
  await link.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await link.click({ button: "right" });
  await chooseFromMenu(this, entry);
});

Then("right-clicking the bullet of {string} opens the link menu", async function (this: OlaiWorld, id: string) {
  const bullet = this.within(id, ZOOM);
  await bullet.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await bullet.click({ button: "right" });
  await this.waitForFrame();
  await this.wholeWindow().getByRole("menuitem", { name: "Open in new tab", exact: true }).waitFor({ state: "visible" });
});

When("I widen the window to a desk", async function (this: OlaiWorld) {
  // The laptop the suite lays out at, back from a phone-width visit.
  await this.sizeWindow(1440, 900);
  await this.waitForFrame();
});

// ── keys ───────────────────────────────────────────────────────────────

const CHORDS: Readonly<Record<string, string>> = {
  "next tab": "ControlOrMeta+Shift+Period",
  "previous tab": "ControlOrMeta+Shift+Comma",
  "new tab": "ControlOrMeta+Shift+o",
  "close tab": "ControlOrMeta+Shift+x",
};

When("I press the {string} chord", async function (this: OlaiWorld, name: string) {
  const chord = CHORDS[name];
  assert.ok(chord !== undefined, `no chord is called "${name}"`);
  await pressed(this, chord);
  await settled(this);
});

Then("the shortcuts list {string} as {string}", async function (this: OlaiWorld, what: string, keys: string) {
  await this.wholeWindow().locator(SHORTCUT).first().waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const rows = await this.wholeWindow().locator(SHORTCUT).evaluateAll((items) =>
    items.map((item) => [item.querySelector("span")?.textContent?.trim(), item.querySelector("kbd")?.textContent?.trim()]));
  assert.ok(
    rows.some(([said, spelled]) => said === what && spelled === keys),
    `the shortcuts sheet does not list "${what}" as "${keys}"; it lists ${JSON.stringify(rows)}`,
  );
});

// ── what is kept ───────────────────────────────────────────────────────

/** The stored set, in strip order: a background tab by its address, and the
 *  tab in front as `(front)` — it is kept without one, since the address bar
 *  supplies it when the set is read back. */
Then("the stored tabs hold {string}", async function (this: OlaiWorld, hrefs: string) {
  const wanted = hrefs.split(" ");
  const read = async () => {
    const stored = await this.page.evaluate((key) => localStorage.getItem(key), TABS_KEY);
    return stored === null ? [] : (JSON.parse(stored) as { tabs: Array<{ href?: string }> }).tabs.map((tab) => tab.href ?? "(front)");
  };
  try {
    await this.waitUntil(async () => JSON.stringify(await read()) === JSON.stringify(wanted), `the stored tab set to hold ${hrefs}`);
  } catch {
    throw new Error(`the stored tab set to hold ${hrefs}, and it holds ${JSON.stringify(await read())}`);
  }
});
