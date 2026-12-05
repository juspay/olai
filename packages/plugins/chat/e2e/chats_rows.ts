/**
 * THE ROW OF A CHAT IN **CHATS**, IN THE THREE MEANINGS THE STEPS HAVE FOR IT.
 *
 * Five step files each built this locator from their own `ROSTER` and `ROW`,
 * and only some opened the **Asleep** line first — so "the row for this chat"
 * meant three different things depending on which file a step was written in.
 * The three are named here instead, and every step says which one it means:
 *
 *   - {@link chatRow}, the row wherever the list draws it, asked for as it
 *     stands — for a step whose own wait is the claim;
 *   - {@link revealChat}, the row of a chat ADDRESSED BY ITS CHAT: the
 *     **Asleep** fold is opened when the row is not drawn without it, because
 *     a chat that handed its seat back mid-scenario crossed into that fold and
 *     is still the chat the step is about;
 *   - {@link seatedChat}, the row of a chat that HOLDS A SEAT, which is a
 *     different claim: a row found only under the fold is the one answer such
 *     a step must not accept, so the fold is never opened for it.
 *
 * Each shows the sidebar itself, which is what the twenty-odd `showSidebar()`
 * calls in front of the old copies were for, and each hands back the row's
 * locator so a step does not spell it a second time.
 *
 * The ids come from this package's own table (`../src/testids.ts`) and the
 * attribute selectors from the harness's `attr`, as every selector of this
 * row's does.
 */

import { selector } from "@olai/web/testlib";
import { attr } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";

import { TESTID } from "../src/testids.ts";

export const CHATS_ROSTER = selector(TESTID.agentRoster);
export const CHATS_ROW = selector(TESTID.agentRow);
/** The line the chats holding no seat are folded under. */
export const CHATS_ASLEEP_FOLD = selector(TESTID.agentAsleepFold);

const rowFor = (world: OlaiWorld, key: string): Locator =>
  world.wholeWindow().locator(`${CHATS_ROSTER} ${CHATS_ROW}${attr("data-agent", key)}`);

/** The row as the list draws it now, with the sidebar open — the plain
 *  reading, for a step that does its own waiting on what the row says. */
export const chatRow = async (world: OlaiWorld, key: string): Promise<Locator> => {
  await world.showSidebar();
  return rowFor(world, key);
};

/**
 * THE ROW FOR ONE CHAT, WHEREVER THE LIST KEEPS IT.
 *
 * **Chats** draws a row for every chat holding a seat; a chat that holds none
 * is drawn under the folded **Asleep** line, which is shut until somebody
 * opens it. A step that addresses a chat BY ITS CHAT — how it stands, what
 * its row reads, the `•••` on it — is asking about the conversation and not
 * about the fold, so this waits for the row to be drawn, opening the fold
 * whenever it is not: a chat that hands its seat back mid-scenario crosses
 * from the list into that fold, and the fold itself only appears with the
 * first chat under it.
 *
 * It FAILS when the row never comes, fold or no fold: a chat whose row the
 * list never drew is not a chat this step may speak about, and a quiet
 * return let every claim below it pass on an empty locator.
 *
 * The fold's own contract — shut at rest, its count, its memory across a
 * reload — belongs to the list's feature, where it is pressed by hand.
 */
export const revealChat = async (world: OlaiWorld, key: string): Promise<Locator> => {
  await world.showSidebar();
  const one = rowFor(world, key);
  await world.waitUntil(async () => {
    if (await one.count() > 0) return true;
    await openAsleep(world);
    return await one.count() > 0;
  }, `the Chats list to draw a row for ${key}`);
  return one;
};

/**
 * ...AND THE ROW OF A CHAT THAT HOLDS A SEAT, which is a different claim.
 *
 * A step saying how a chat STANDS — its standing words, its waiting count,
 * that its row is the current page — is a step about a chat the list draws
 * among the seated ones. Opening the **Asleep** fold to find that row would
 * answer the step with a chat that is asleep and folded away, which is the
 * one answer it must not accept. So this waits for the row where the list
 * keeps the seated ones and fails where the fold is the only place it is.
 */
export const seatedChat = async (world: OlaiWorld, key: string): Promise<Locator> => {
  await world.showSidebar();
  const one = rowFor(world, key);
  await world.waitUntil(async () => await one.count() > 0,
    `the Chats list to draw a seated row for ${key} — a row under the shut Asleep fold is not one`);
  return one;
};

/** ...and the same for a claim about the WHOLE list — how many chats it
 *  holds, or that it holds none for this item: a row hidden under a shut
 *  fold would answer both of those with a number that is not the list's.
 *
 *  THE FOLD CAN LEAVE UNDER THE PRESS: it is drawn only while a chat is
 *  asleep, and a chat that takes a seat meanwhile takes it away. Then nothing
 *  is folded, which is what opening it was for, so that ends this too. Each
 *  press and read is bounded for that reason: a click on a fold that has gone
 *  would otherwise wait out its whole action timeout. */
export const openAsleep = async (world: OlaiWorld): Promise<void> => {
  await world.showSidebar();
  const fold = world.wholeWindow().locator(CHATS_ASLEEP_FOLD);
  const open = async (): Promise<boolean> =>
    await fold.count() !== 1
      || await fold.getAttribute("aria-expanded", { timeout: 1_000 }).catch(() => null) === "true";
  if (await open()) return;
  await fold.click({ timeout: 2_000 }).catch(() => {});
  await world.waitUntil(open, "the Asleep fold to open, or to leave with nothing asleep");
};
