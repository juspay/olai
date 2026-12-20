/**
 * OPENING THE PREFERENCES PANEL, and reading one row of it — the three actions
 * that more than one plugin's steps stand on.
 *
 * They were exported out of `preferences_steps.ts`, and the export was the
 * smell: the theme steps opened the panel to reach the chips, the reminder
 * steps opened it to set the alert switches, and the font steps opened it to
 * pick a face — three plugins reaching into a fourth plugin's step file for a
 * gesture none of them owns. Now that each plugin keeps its own steps under its
 * own `e2e/`, that import would be a package reaching past another package's
 * doors for a private module, which is the one shape this tree does not allow.
 *
 * The rule it follows is the harness's own, and it is the same one the shared
 * selectors follow: WHAT MORE THAN ONE PLUGIN'S STEPS STAND ON IS THE
 * HARNESS'S. `preferences_steps.ts` still owns every CLAIM about the panel —
 * what a row says, what a pick means, what is stored and what is never sent;
 * what is here is only the way in.
 */

import { TESTID } from "@olai/bundle/testids";
import { selector } from "@olai/web/testlib";
import type { Page } from "playwright";

import {
  attr,
  HEALTH,
  HEALTH_PANEL,
  HYDRATION_TIMEOUT,
  POLL_TIMEOUT,
  PREFS_CHOICE,
  PREFS_HINT,
  PREFS_PANEL,
  PREFS_ROW,
  PREFS_SWITCH,
  PREFS_TRIGGER,
  SIDEBAR_BODY,
  SIDEBAR_TOGGLE,
} from "./world.ts";
import type { OlaiWorld } from "./world.ts";

/** Open the panel unless it is already open, the way a person gets to it: on
 *  a desktop the door is the `Preferences` line at the foot of the health
 *  dot's list, so the dot is pressed first; on a phone it is a row of the
 *  directory drawer; on a phone page with no drawer it stands in the bar.
 *  Idempotent, because a scenario that opened it to pick a theme should not
 *  have to know whether the step after it needs opening again. */
export const showPreferences = async (page: Page): Promise<void> => {
  const panel = page.locator(PREFS_PANEL);
  if (await panel.isVisible().catch(() => false)) return;
  const trigger = page.locator(PREFS_TRIGGER).locator("visible=true");
  if (!(await trigger.isVisible().catch(() => false))) {
    const dot = page.locator(HEALTH);
    const burger = page.locator(SIDEBAR_TOGGLE);
    // The one of the two that is DRAWN: on a desktop the burger is in the DOM
    // and hidden, and it comes first, so a bare `.first()` would wait on it.
    await dot.or(burger).filter({ visible: true }).first().waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    if (await dot.isVisible()) {
      if (!(await page.locator(HEALTH_PANEL).isVisible())) await dot.click();
      await page.locator(HEALTH_PANEL).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    } else {
      await burger.click();
      await page.locator(SIDEBAR_BODY).waitFor({ state: "visible", timeout: POLL_TIMEOUT });
    }
  }
  await trigger.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  await trigger.click();
  await panel.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
};

/** One row of it, by the preference it sets rather than by its position: rows
 *  are a list somebody will reorder. The panel opens over the page, at the
 *  body, so it is read off the whole window. */
export const prefRow = (world: OlaiWorld, pref: string) =>
  world.wholeWindow().locator(`${PREFS_ROW}${attr("data-pref", pref)}`);

/** A PROMOTED YES/NO PREFERENCE PRESSED ONCE: its switch, the plugins panel's
 *  own knob drawn in the row. The preferences' own step and a plugin's step
 *  that must wait out what the flip starts both press it this way. */
export const flipPreference = async (world: OlaiWorld, pref: string): Promise<void> => {
  await showPreferences(world.page);
  const flip = prefRow(world, pref).locator(selector(TESTID.pluginKnob)).getByRole("switch");
  await flip.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await world.press(flip);
};

/** What that row says the choice in force MEANS. Read by the theme steps too,
 *  for the promise the retired header pill used to keep. */
export const hintOf = async (
  world: OlaiWorld,
  pref: string,
): Promise<string> => {
  await showPreferences(world.page);
  const hint = prefRow(world, pref).locator(PREFS_HINT);
  await hint.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  return await hint.innerText();
};

/**
 * Press one segment of one row, and wait for the panel to say it took.
 *
 * ONE spelling for every segmented row there is — Row density, Size, and the
 * repository rows — because they are one control (`ui-primitives/Segmented.tsx`) and the wait
 * is the subtle half: pressing and carrying on races the render, and each row
 * having its own copy of that wait is how the third one gets it slightly wrong.
 */
export const pickChoice = async (
  page: Page,
  pref: string,
  value: string,
): Promise<void> => {
  await showPreferences(page);
  const choice = page.locator(
    `${PREFS_ROW}${attr("data-pref", pref)} ${PREFS_CHOICE}${attr("data-value", value)}`,
  );
  await choice.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  await choice.click();
  await choice
    .and(page.locator('[aria-pressed="true"]'))
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT })
    .catch(() => {
      throw new Error(`the ${pref} row never took "${value}"`);
    });
};

/**
 * Set one yes-or-no row — Show finished, Alerts, Sound — to `on`, and wait for
 * the switch to say it took.
 *
 * Every binary preference is a switch now (`ui-primitives/Switch.tsx`, test id
 * `prefs-switch`), not an `Off | On` pair of segments: its state is
 * `aria-checked`, and a press flips it. So this presses only when the switch
 * is not already where it is asked to be — a press on a switch that is already
 * on would turn it off.
 */
export const setSwitch = async (
  page: Page,
  pref: string,
  on: boolean,
): Promise<void> => {
  await showPreferences(page);
  const toggle = page.locator(`${PREFS_ROW}${attr("data-pref", pref)} ${PREFS_SWITCH}`);
  await toggle.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  if ((await toggle.getAttribute("aria-checked")) !== String(on)) await toggle.click();
  await toggle
    .and(page.locator(attr("aria-checked", String(on))))
    .waitFor({ state: "visible", timeout: POLL_TIMEOUT })
    .catch(() => {
      throw new Error(`the ${pref} switch never went ${on ? "on" : "off"}`);
    });
};
