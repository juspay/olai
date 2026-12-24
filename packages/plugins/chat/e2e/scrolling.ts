/**
 * WHAT A CONVERSATION SCROLLS IN, found one way for every step that asks: the
 * element itself and each ancestor whose overflow scrolls, nearest first, and
 * the document's own scroller last. A fold's conversation scrolls in its own
 * pane; a chat's page scrolls the document; a step that moved one may have
 * moved the other.
 */
import type { Locator } from "@olai/tests/harness/playwright.ts";

/** Where one scroller stands. */
export type Place = { readonly top: number; readonly client: number; readonly height: number };

/** What a step does to the scrollers while it reads them: put each back at
 *  the tops read earlier, or move the one that has somewhere to go. */
type How = { readonly restore?: ReadonlyArray<number>; readonly move?: number | "top" };

/** EVERY SCROLLER ABOVE `target`, nearest first and the document last, read
 *  after doing `how` — the one walk this suite makes for it. */
export const scrollers = (target: Locator, how: How = {}): Promise<ReadonlyArray<Place>> =>
  target.evaluate((element, how) => {
    const chain: Element[] = [];
    for (let at: Element | null = element; at !== null; at = at.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(at).overflowY)) chain.push(at);
    }
    const page = document.scrollingElement ?? document.documentElement;
    if (!chain.includes(page)) chain.push(page);
    const { restore, move } = how;
    if (restore !== undefined) chain.forEach((one, index) => { one.scrollTop = restore[index] ?? one.scrollTop; });
    if (move !== undefined) {
      const going = chain.find((one) => one.scrollHeight > one.clientHeight) ?? page;
      if (move === "top") going.scrollTo({ top: 0, behavior: "instant" });
      else going.scrollBy({ top: move, behavior: "instant" });
    }
    return chain.map((one) => ({ top: one.scrollTop, client: one.clientHeight, height: one.scrollHeight }));
  }, how);

/** The one of them that has somewhere to go — the nearest that scrolls — or
 *  the document, which is last. */
export const going = (places: ReadonlyArray<Place>): Place =>
  places.find((place) => place.height > place.client) ?? places[places.length - 1]!;

/** How far its bottom is above the end of what it scrolls. */
export const shortOf = (place: Place): number => place.height - place.top - place.client;
