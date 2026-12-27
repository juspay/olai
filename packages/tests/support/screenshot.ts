/**
 * SAVING A PICTURE FOR A PERSON TO LOOK AT. The picture asserts nothing, but
 * taking it can fail: it waits for the page to stop fading (below), and a
 * page still fading after `POLL_TIMEOUT` fails the step that asked for it.
 *
 * Where it lands is the e2e recipe's to say: `$OLAI_E2E_EVIDENCE/
 * $OLAI_E2E_ATTEMPT/screenshots/<name>`, or `$OLAI_SHOTS` when a driver asks
 * for its own directory. A run that names neither saves nothing and waits for
 * nothing, so a scenario that takes pictures still runs, and still asserts,
 * everywhere.
 *
 * Here rather than in `step_definitions/app_steps.ts` because more than one
 * package's steps take pictures: the generic `I save a screenshot as` step,
 * and the theme row's walk through every palette.
 */

import { mkdirSync } from "node:fs";
import { join } from "node:path";

import type { Locator } from "playwright";

import { POLL_TIMEOUT } from "./world.ts";
import type { OlaiWorld } from "./world.ts";

/** Save the whole page as `name` — or just `element`, when the picture is of
 *  one control rather than of the page it sits on.
 *
 *  NOT WHILE ANYTHING IS FADING. A pick, a hover, an opened panel each start
 *  CSS transitions (colours fade over 100–150ms), and a picture taken inside
 *  one is of a page between two states. So after two frames, which is when a
 *  style change has started its transitions, this waits until the document
 *  has none in flight. Only transitions: an infinite animation (a pulsing
 *  mark) never ends, and is what the page looks like at rest. */
export const saveScreenshot = async (world: OlaiWorld, name: string, element?: Locator): Promise<void> => {
  await capture(world, name, element === undefined ? { page: true } : { element });
};

/** ... or THE WINDOW AS A PERSON SEES IT, scrolled wherever it stands. A
 *  full-page stitch puts what stays at the bottom of the window (the box a
 *  chat is typed in) in the middle of the image, over whatever lies under it,
 *  and scrolling to the top first moves a reader off the place they were. */
export const saveWindowScreenshot = async (world: OlaiWorld, name: string): Promise<void> => {
  await capture(world, name, { window: true });
};

const capture = async (
  world: OlaiWorld,
  name: string,
  what: { readonly page: true } | { readonly element: Locator } | { readonly window: true },
): Promise<void> => {
  const evidence = process.env.OLAI_E2E_EVIDENCE;
  const attempt = process.env.OLAI_E2E_ATTEMPT;
  const dir = process.env.OLAI_SHOTS ?? (evidence && attempt ? join(evidence, attempt, "screenshots") : undefined);
  if (dir === undefined || dir === "") return;
  mkdirSync(dir, { recursive: true });
  // Full-page capture must start at the top, or Chromium places fixed chrome
  // at the old viewport offset in the stitched image.
  if ("page" in what) await world.page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await world.waitForFrame();
  await world.page.waitForFunction(
    () => !document.getAnimations().some((animation) => "transitionProperty" in animation),
    undefined,
    { polling: "raf", timeout: POLL_TIMEOUT },
  );
  if ("element" in what) await what.element.screenshot({ path: join(dir, name) });
  else await world.page.screenshot({ path: join(dir, name), fullPage: "page" in what });
};
