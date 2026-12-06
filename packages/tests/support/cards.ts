/**
 * THE CONNECTION AND THE CARDS, WATCHED — what a page showed while something
 * happened, rather than what it shows once it is over.
 *
 * A plugin switch ends on a live wire with no card up (`OlaiWorld`'s
 * `connectionLive`), so a step that looked afterwards would see the same page
 * whether the switch dropped the connection, put up the outage card, or did
 * neither. So a step plants this BEFORE the gesture, and it records:
 *   - every value the outage card's `data-connection` took, starting with the
 *     one it had when the watch began — the connection's state as the page
 *     publishes it (`client/connection/Offline.tsx`);
 *   - every time either card went up — the outage card (`Offline.tsx`, a modal
 *     `<dialog>` whose `open` is the fact) or the plugin card
 *     (`PluginChange.tsx`, a popover whose `toggle` is) — with its words then;
 *   - whether any element was `:modal` while a card was up, sampled every
 *     frame for as long as one is.
 *
 * Watched at the DOCUMENT, not on the cards, so a card the layout draws again
 * is still seen. The selectors come in as arguments, built from the testid
 * table, as every read inside `evaluate` must (`steps_read_by_name.test.ts`).
 */

import { OFFLINE, PLUGIN_CHANGE, type OlaiWorld } from "./world.ts";

/** One card going up: which, and what it said. */
export interface CardUp {
  readonly card: "outage" | "plugins";
  readonly title: string;
  readonly line: string;
}

/** What the watch saw. */
export interface CardsSeen {
  readonly connection: ReadonlyArray<string>;
  readonly ups: ReadonlyArray<CardUp>;
  readonly modal: boolean;
  /** Every line the plugin card read while it was watched, each time it
   *  changed to it — so "said N times" is a count of changes, not a sample. */
  readonly lines: ReadonlyArray<string>;
}

const GLOBAL = "__olaiCardsSeen";

export const watchCards = async (world: OlaiWorld): Promise<void> => {
  await world.page.evaluate(
    ([outage, plugins, name]) => {
      const seen = { connection: [] as string[], ups: [] as Array<{ card: string; title: string; line: string }>, modal: false, lines: [] as string[] };
      (window as unknown as Record<string, unknown>)[name] = seen;
      const words = (card: Element) => ({
        title: card.querySelector("h2")?.textContent ?? "",
        line: card.querySelector("p")?.textContent ?? "",
      });
      const state = (): string | null => document.querySelector(outage)?.getAttribute("data-connection") ?? null;
      const first = state();
      if (first !== null) seen.connection.push(first);
      const anyUp = (): boolean =>
        document.querySelector(`${outage}[open]`) !== null || document.querySelector(`${plugins}:popover-open`) !== null;
      // EVERY FRAME WHILE A CARD IS UP: a modal opened and closed between two
      // events would otherwise go unseen.
      let sampling = false;
      const sample = (): void => {
        if (document.querySelector(":modal") !== null) seen.modal = true;
        if (anyUp()) requestAnimationFrame(sample);
        else sampling = false;
      };
      const wentUp = (card: "outage" | "plugins", element: Element): void => {
        seen.ups.push({ card, ...words(element) });
        if (document.querySelector(":modal") !== null) seen.modal = true;
        if (!sampling) {
          sampling = true;
          requestAnimationFrame(sample);
        }
      };
      let wasOpen = document.querySelector(`${outage}[open]`) !== null;
      new MutationObserver(() => {
        const now = state();
        if (now !== null && now !== seen.connection.at(-1)) seen.connection.push(now);
        const open = document.querySelector(`${outage}[open]`);
        if (open !== null && !wasOpen) wentUp("outage", open);
        wasOpen = open !== null;
      }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["open", "data-connection"] });
      // `beforetoggle`, not `toggle`: it is fired AS the card is shown, while
      // a `toggle` is queued, and a card shown and hidden before it ran is
      // folded into one `closed` → `closed` event that says nothing went up.
      // It does not bubble, so it is heard on its way down.
      document.addEventListener("beforetoggle", (event) => {
        const target = event.target;
        if (target instanceof Element && target.matches(plugins) && (event as ToggleEvent).newState === "open") wentUp("plugins", target);
      }, true);
      // THE PLUGIN CARD'S LINE, each time it changes: the card stays in the
      // document whether up or not, so its own text is watched.
      const card = document.querySelector(plugins);
      if (card !== null) {
        const line = (): string => card.querySelector("p")?.textContent ?? "";
        seen.lines.push(line());
        new MutationObserver(() => {
          const now = line();
          if (now !== seen.lines.at(-1)) seen.lines.push(now);
        }).observe(card, { subtree: true, childList: true, characterData: true });
      }
    },
    [OFFLINE, PLUGIN_CHANGE, GLOBAL] as const,
  );
};

/** What the watch has seen so far; fails when nothing planted one. */
export const cardsSeen = async (world: OlaiWorld): Promise<CardsSeen> => {
  const seen = await world.page.evaluate(
    (name) => (window as unknown as Record<string, CardsSeen | undefined>)[name] ?? null,
    GLOBAL,
  );
  if (seen === null) throw new Error("nothing is watching the connection and the cards: plant `I watch the connection and the cards` first");
  return seen;
};
