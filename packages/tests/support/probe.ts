/**
 * WHAT SURVIVED A NAVIGATION — the DOM-identity probe, as a step file can ask
 * it.
 *
 * A page that re-renders correctly and a page that is torn down and built again
 * draw the SAME markup: every assertion this suite has could pass over either,
 * because they all read the DOM after it settled. What tells them apart is
 * IDENTITY — whether the element the reader was looking at is the element that
 * is on screen now — and the only way to ask that is to mark the elements
 * before the gesture and count the marks after it.
 *
 * So this is two things planted together and read once:
 *
 *   - a SERIAL on every element under a region, and the count of how many of
 *     them are gone afterwards. Zero is "nothing remounted"; a number is a
 *     subtree that was rebuilt, whatever it looks like now;
 *   - a `MutationObserver` over that region and over the pane, keeping every
 *     attribute change and every row added, each stamped with the BATCH it
 *     arrived in. A batch is one delivery of the observer's queue, which is one
 *     of the browser's own microtask drains — so "these two changes are the
 *     same frame" is a question this can answer, and it is the difference
 *     between a mark that MOVED from one entry to another and a mark that went
 *     out and came back a round trip later.
 *
 * It is `https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/reactivity-after-the-flip.md` §6's own script,
 * moved here the first time a PR of that campaign needed it (PR 1), so the ones
 * after it assert on the same reading rather than each writing their own.
 *
 * EVERYTHING IS PLANTED IN THE PAGE, in one `evaluate` per region: the marks
 * have to be on the elements before the gesture, and the observer has to be
 * watching while it happens. Nothing here polls, and nothing here waits — the
 * scenario's own steps do that, exactly as they always have.
 *
 * ## Two plants, because there are two questions
 *
 * {@link markScreen} is the NAVIGATION probe, and it is fixed: the sidebar and
 * the pane, because "what did clicking a link do to the chrome beside the page"
 * is one question with two halves and a step that had to remember to ask for
 * both is a step that will one day ask for one.
 *
 * {@link markRegion} is the same reading asked of ANY region, for the lists
 * that are rebuilt by something other than a navigation (PR 2 of the same
 * campaign: every list drawn over a wire array, on every frame of its page or
 * every answer it draws). It watches for one more thing: whether a LIVE REGION
 * under the region moved — a `role="alert"` or a `role="status"` rebuilt with
 * the same words in it is a sentence read out loud a second time, and that is a
 * fact about mutations rather than about what is on screen at the end.
 *
 * The MARKS ARE ONE PLANT, though, and `markScreen` lays them by calling
 * `markRegion` over the sidebar: "did these elements survive" is one question
 * however the gesture that raised it is spelled, and two spellings of it would
 * be two definitions of what an element is to compare. So there is one slot and
 * one serial, and a second plant REPLACES the first — a scenario marks the
 * screen or marks a region, and then says as many things about that one plant
 * as it means to.
 */

import * as assert from "node:assert";

import { attr, CALENDAR, FILE_DIR, PANE, POLL_TIMEOUT, SIDEBAR } from "./world.ts";
import type { OlaiWorld } from "./world.ts";

/** One attribute change under a watched region. */
interface Moved {
  /** Which delivery of the observer's queue carried it — see the header. */
  readonly batch: number;
  readonly attribute: string;
  /** What the element it happened to says it is: its `data-testid`, and the
   *  `data-path` / `href` that says WHICH one. */
  readonly testid: string | null;
  readonly which: string | null;
  readonly was: string | null;
  readonly now: string | null;
}

/** What the probe saw of what MOVED — the survivors are {@link regionHeld}'s,
 *  over the marks the same plant laid. */
export interface Churn {
  readonly moved: ReadonlyArray<Moved>;
  /** Every node id that was ADDED to the pane while the probe was watching —
   *  what the page drew, as against what it is drawing now. */
  readonly drew: ReadonlyArray<string>;
  /** ...and every id it TOOK AWAY, which is the same question from the other
   *  side: a row that was on screen, went, and came back was a row the page
   *  pruned for a beat by an answer that was not about the query it had been
   *  asked. Two lists rather than one signed one, because a scenario says which
   *  of the two it means and a reader of the failure should not have to work it
   *  out from a sign. */
  readonly took: ReadonlyArray<string>;
  /** Whether the pane was ever left holding NO rows at all while the probe was
   *  watching — read after each delivery of the observer's queue, so a swap that
   *  removes and adds inside one of them is not a moment anybody saw. What it
   *  catches is a page pruned by an answer about a DIFFERENT page: ids that name
   *  nothing on screen take everything off it. */
  readonly emptied: boolean;
}

/** Where the probe keeps its own state. A name nothing else on `window` could
 *  be, for `NO_RELOAD_MARK`'s reason: a page load wipes it, which is honest —
 *  a probe that survived a reload would be measuring two documents. */
const PROBE = "__olaiProbe";

/**
 * Mark the sidebar and start watching — the whole of the plant.
 *
 * The MARKS are {@link markRegion}'s, over the sidebar: "did these elements
 * survive" is one question however the gesture that raised it is spelled, and
 * two spellings of it would be two answers to compare. What is here is what
 * only a NAVIGATION asks — which attributes moved and in which batch, and what
 * the pane drew on the way past.
 *
 * The PANE is watched by the same call, because the two questions a navigation
 * raises are one gesture's: what happened to the chrome beside the page, and
 * what the page itself drew on the way in. A step that had to remember to ask
 * for both is a step that will one day ask for one.
 */
export const markScreen = async (world: OlaiWorld): Promise<void> => {
  if ((await world.wholeWindow().locator(SIDEBAR).count()) > 0) await markRegion(world, SIDEBAR, "sidebar");
  await world.page.evaluate(
    ([sidebar, pane, probe]) => {
      const side = document.querySelector(sidebar);
      const main = document.querySelector(pane);
      if (main === null) {
        throw new Error("the probe was planted before the app drew a pane");
      }
      const moved: Moved[] = [];
      const drew: string[] = [];
      const took: string[] = [];
      let emptied = false;
      let batch = 0;
      if (side !== null) new MutationObserver((records) => {
        batch++;
        for (const record of records) {
          if (record.type !== "attributes" || record.attributeName === null) continue;
          const target = record.target as Element;
          moved.push({
            batch,
            attribute: record.attributeName,
            testid: target.getAttribute("data-testid"),
            which: target.getAttribute("data-path") ?? target.getAttribute("href"),
            was: record.oldValue,
            now: target.getAttribute(record.attributeName),
          });
        }
      }).observe(side, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeOldValue: true,
      });
      new MutationObserver((records) => {
        for (const record of records) {
          for (const added of record.addedNodes) {
            if (!(added instanceof Element)) continue;
            for (const row of [added, ...added.querySelectorAll("[data-node-id]")]) {
              const id = row.getAttribute("data-node-id");
              if (id !== null) drew.push(id);
            }
          }
          for (const gone of record.removedNodes) {
            if (!(gone instanceof Element)) continue;
            for (const row of [gone, ...gone.querySelectorAll("[data-node-id]")]) {
              const id = row.getAttribute("data-node-id");
              if (id !== null) took.push(id);
            }
          }
        }
        // ...and whether the pane was left holding NOTHING once this whole
        // delivery had been applied. Read after the records rather than per
        // record, because a swap arrives as a removal and an addition and the
        // moment between them is not a frame anybody saw.
        if (main.querySelector("[data-node-id]") === null) emptied = true;
      }).observe(main, { subtree: true, childList: true });
      (window as unknown as Record<string, unknown>)[probe] = { moved, drew, took, emptied: () => emptied };
    },
    [SIDEBAR, PANE, PROBE] as const,
  );
};

/** What MOVED — asked once, so a scenario making three claims about one
 *  gesture is making them about one reading of it. */
export const screenChurn = async (world: OlaiWorld): Promise<Churn> =>
  await world.page.evaluate((probe) => {
    const held = (window as unknown as Record<string, unknown>)[probe] as
      | { moved: Moved[]; drew: string[]; took: string[]; emptied: () => boolean }
      | undefined;
    if (held === undefined) {
      throw new Error(
        "nothing marked the screen, so there is nothing to say about what " +
          "survived — a step has to mark it before the gesture it is a claim about",
      );
    }
    return { moved: held.moved, drew: held.drew, took: held.took, emptied: held.emptied() };
  }, PROBE);

/** The sidebar is the same sidebar: every element that was under it is still
 *  under it. The GENERAL claim over the region the plant above marks, so this
 *  step and `the "<region>" kept every element it had` cannot come to two
 *  answers about what an element is. */
export const sidebarHeld = async (world: OlaiWorld): Promise<void> => {
  if ((await world.wholeWindow().locator(SIDEBAR).count()) === 0) return;
  await regionHeld(world, SIDEBAR, "sidebar");
};

/** A folder of the tree never closed. The FOLD, not the elements: a folder that
 *  collapsed and re-opened may have kept its `<li>` and still put its contents
 *  away in front of somebody. */
export const folderHeld = async (world: OlaiWorld, path: string): Promise<void> => {
  const churn = await screenChurn(world);
  const shut = churn.moved.filter((one) =>
    one.attribute === "data-collapsed" && one.which === path && one.now === "true"
  );
  assert.deepStrictEqual(
    shut,
    [],
    `the folder "${path}" was folded while the page was opened, and a folder ` +
      "that closes and re-opens is the tree rebuilding itself",
  );
  await world.wholeWindow()
    .locator(`${FILE_DIR}${attr("data-path", path)}${attr("data-collapsed", "false")}`)
    .waitFor({ state: "attached", timeout: POLL_TIMEOUT });
};

/** The current mark went from one entry to the other WITHOUT a beat in between
 *  — one batch of the observer's queue holds both halves of the move. */
export const currentMoved = async (world: OlaiWorld): Promise<void> => {
  const churn = await screenChurn(world);
  const marks = churn.moved.filter((one) => one.attribute === "aria-current");
  assert.ok(
    marks.length >= 2,
    `the current mark did not move: ${JSON.stringify(marks)}`,
  );
  const left = marks.find((one) => one.now === null);
  const arrived = marks.find((one) => one.now === "page");
  assert.ok(
    left !== undefined && arrived !== undefined,
    `the current mark did not both leave one entry and reach another: ${
      JSON.stringify(marks)
    }`,
  );
  assert.strictEqual(
    left.batch,
    arrived.batch,
    "the current mark left one entry and reached the other in two different " +
      "frames, so the column had no page marked in between",
  );
};

/** The month on screen never changed — the grid a reader is standing in stays
 *  where they left it. */
export const monthHeld = async (world: OlaiWorld, month: string): Promise<void> => {
  const churn = await screenChurn(world);
  assert.deepStrictEqual(
    churn.moved.filter((one) => one.attribute === "data-month"),
    [],
    `the calendar changed month on the way past, and it is showing ${month}`,
  );
  await world.wholeWindow()
    .locator(`${CALENDAR}${attr("data-month", month)}`)
    .waitFor({ state: "attached", timeout: POLL_TIMEOUT });
};

/** A node the page never drew — not "is not drawn now", which a page that drew
 *  it and took it away again would also pass. */
export const neverDrew = async (world: OlaiWorld, id: string): Promise<void> => {
  const churn = await screenChurn(world);
  assert.ok(
    !churn.drew.includes(id),
    `the pane drew the node "${id}" and took it away again, so the page was ` +
      "on screen un-narrowed before the query it was asked for was answered",
  );
};

/** ...and the same claim from the other side: a row that was on screen never
 *  left it. What it catches is a page pruned for a beat by an answer that was
 *  not about the query it had been asked — the previous filter session's, kept
 *  through a clear and spent on the next query typed. */
export const neverTookAway = async (world: OlaiWorld, id: string): Promise<void> => {
  const churn = await screenChurn(world);
  assert.ok(
    !churn.took.includes(id),
    `the pane took the node "${id}" away and put it back, so the page was ` +
      "narrowed by an answer that was not about the query it had been asked",
  );
};

// ── the marks themselves ───────────────────────────────────────────────

/** Where the marks are kept: a serial on each element, and the count of how
 *  many were laid beside how many alerting mutations have happened since. One
 *  slot, because one plant is what every claim here reads. */
const REGION = "__olaiRegion";
const SERIAL = "__olaiSerial";

/**
 * SERIAL EVERY ELEMENT of a region, and watch it for announcements — the plant
 * both questions above are answered from.
 *
 * Several roots are allowed and all of them are marked: what a scenario names
 * is a KIND of thing on screen (`redraw_steps.ts` holds the table), and a page
 * can be drawing two of them.
 *
 * The ANNOUNCEMENTS are watched here rather than beside the attribute observer
 * above because they are a fact about the same marks: a live region rebuilt
 * with the same words in it is a sentence read out loud a second time, which is
 * what a rebuilt element costs when the element happens to be one somebody is
 * told about. BOTH moods count — the assertive `role="alert"` a refusal wears
 * and the polite `role="status"` a remark does — because "was this read out
 * loud" is one question and a probe that only saw the alarming half would pass
 * a nudge announced three times.
 */
export const markRegion = async (
  world: OlaiWorld,
  selector: string,
  what: string,
): Promise<void> => {
  await world.page.evaluate(
    ([selector, what, region, key]) => {
      const roots = [...document.querySelectorAll(selector)];
      if (roots.length === 0) {
        throw new Error(`the ${what} is not on screen, so marking it proves nothing`);
      }
      let serial = 0;
      const serialise = (element: Element) => {
        (element as unknown as Record<string, unknown>)[key] = ++serial;
      };
      // A title drawn through `innerHTML` (tree rows, and now palette /
      // header node-hits) rebuilds its markdown and highlight children
      // whenever the query's needles change. Those children are a rendering
      // of one string, not the row. The row is the button; it must stand.
      const insideTitle = (element: Element): boolean => {
        const title = element.closest(".olai-md");
        return title !== null && title !== element;
      };
      // ...AND WHAT A PLUGIN HUNG IS THE PLUGIN'S. A face on a row leaves when
      // ITS plugin leaves — that is the plugin going, not the row being
      // rebuilt — and the scene this census is aimed at is exactly a plugin
      // switching off (`./Asides.tsx` puts the plugin's name on every face it
      // draws, which is the only way to tell the two apart from out here).
      const ofAPlugin = (element: Element): boolean => element.closest("[data-plugin]") !== null;
      for (const root of roots) {
        serialise(root);
        root.querySelectorAll("*").forEach((element) => {
          if (!insideTitle(element) && !ofAPlugin(element)) serialise(element);
        });
      }
      const slot = { serial, announced: 0 };
      // A LIVE REGION, however it is spelled — `role="alert"` is the
      // assertive one, `role="status"` the polite one, and a bare
      // `aria-live` is the third spelling several rows here use (the filter
      // bar's count, the composer's status, the connection readout). All
      // three are read out loud, and "was this read out loud" is one
      // question: a probe that only saw the alarming half would pass a nudge
      // announced three times, and one that only saw ROLES would be blind to
      // the live region a keystroke rebuilds beside them.
      const live = '[role="alert"], [role="status"], [aria-live]';
      // `closest` starts AT the element, so it answers for the node itself
      // as well as its ancestors; only the descendants need a second look.
      const speaking = (node: Node): boolean =>
        node instanceof Element &&
        (node.closest(live) !== null || node.querySelector(live) !== null);
      const watch = new MutationObserver((records) => {
        for (const record of records) {
          // What was ADDED and what CHANGED, never what was removed: a live
          // region's default `aria-relevant` is "additions text", so taking a
          // line away is silence and counting it would make a said-line that
          // clears itself look like a sentence read out loud twice.
          const touched = [record.target, ...record.addedNodes];
          if (touched.some(speaking)) slot.announced++;
        }
      });
      for (const root of roots) {
        watch.observe(root, { subtree: true, childList: true, characterData: true });
      }
      (window as unknown as Record<string, unknown>)[region] = slot;
    },
    [selector, what, REGION, SERIAL] as const,
  );
};

/** What the marks say now — read afresh per claim, like the churn above, and
 *  for its reason: a scenario says as many things about one plant as it means
 *  to, and both readings are of state that has already settled. */
const regionChurn = async (
  world: OlaiWorld,
  selector: string,
): Promise<{ marked: number; gone: number; announced: number }> =>
  await world.page.evaluate(
    ([selector, region, key]) => {
      const held = (window as unknown as Record<string, unknown>)[region] as
        | { serial: number; announced: number }
        | undefined;
      if (held === undefined) {
        throw new Error(
          "nothing was marked, so there is nothing to say about what survived " +
            "— a step has to mark it before the gesture it is a claim about",
        );
      }
      const still = new Set<number>();
      for (const root of document.querySelectorAll(selector)) {
        const own = (root as unknown as Record<string, unknown>)[key];
        if (typeof own === "number") still.add(own);
        root.querySelectorAll("*").forEach((element) => {
          const serial = (element as unknown as Record<string, unknown>)[key];
          if (typeof serial === "number") still.add(serial);
        });
      }
      let gone = 0;
      for (let i = 1; i <= held.serial; i++) if (!still.has(i)) gone++;
      return { marked: held.serial, gone, announced: held.announced };
    },
    [selector, REGION, SERIAL] as const,
  );

/** The region is the same region: every element that was under it is still
 *  under it. */
export const regionHeld = async (
  world: OlaiWorld,
  selector: string,
  what: string,
): Promise<void> => {
  const churn = await regionChurn(world, selector);
  assert.strictEqual(
    churn.gone,
    0,
    `${churn.gone} of the ${churn.marked} elements of the ${what} were torn ` +
      "down and drawn again for a frame that did not change what they say. A " +
      "list keyed by REFERENCE over an array the store rebuilds every frame " +
      "does that (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/reactivity-after-the-flip.md §2), and it " +
      "costs the reader the caret, the hover and the scroll position it was " +
      "holding.",
  );
};

/**
 * HOW MANY TIMES anything under the region was read out loud.
 *
 * ONE assertion with two diagnoses, because the two claims a scenario makes
 * here are the same reading. ZERO is the common one — nothing under this
 * region may be announced again for a frame that did not change it — and it
 * has {@link nothingAnnounced} as its own name below. A NUMBER is the other
 * half, for the one live region in this suite that MUST be read out loud: it
 * does not exist when the gesture starts, so the plant goes on whatever is
 * around it and the claim is a count rather than a zero.
 */
export const announcedTimes = async (
  world: OlaiWorld,
  selector: string,
  what: string,
  times: number,
): Promise<void> => {
  const churn = await regionChurn(world, selector);
  assert.strictEqual(
    churn.announced,
    times,
    times === 0
      ? `a live region in the ${what} moved ${churn.announced} time(s) without its ` +
        "words changing, so a screen reader read the same sentence out loud " +
        "again for a keystroke that did not change the reader's mind."
      : `a live region in the ${what} was read out loud ${churn.announced} time(s), ` +
        `and the scenario is about it being read ${times}. More than that is ` +
        "one sentence announced again for a frame that did not change it; " +
        "fewer is a line a screen reader was never told about.",
  );
};

/** ...and nothing under it was read out loud a second time — the zero above,
 *  under the name the step that makes that claim uses. */
export const nothingAnnounced = async (
  world: OlaiWorld,
  selector: string,
  what: string,
): Promise<void> => {
  await announcedTimes(world, selector, what, 0);
};

/** The pane never held NOTHING — the claim a page pruned by another page's
 *  answer fails, because ids that name nothing on screen take every row off it.
 *  A page that legitimately draws no rows is a page a scenario does not make
 *  this claim about. */
export const neverEmptied = async (world: OlaiWorld): Promise<void> => {
  const churn = await screenChurn(world);
  assert.ok(
    !churn.emptied,
    "the pane was left holding no rows at all, so a page was pruned by an " +
      "answer that was not about it",
  );
};
