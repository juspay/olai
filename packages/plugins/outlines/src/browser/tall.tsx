/**
 * A TITLE'S FOLD — the one piece that decides it, for a tree row, a day's row
 * and a page's own name: whether the title is taller than its fold, whether
 * it is drawn folded now, whether its ¶ has anything to open and what that ¶
 * opens, and the clamp it is drawn with.
 *
 * A title is a row's NAME (human ruling, `long-outline-row-titles`): a closed
 * row shows at most {@link ROW_FOLD} lines of it and a page's name at most
 * {@link PAGE_FOLD}, and the ¶ is the door to the rest. Whether there IS a rest
 * is a fact about layout — the same words are two lines in a wide pane and
 * five on a phone — so it is measured, never guessed from a length.
 *
 * ## The rule, once
 *
 * A title is WHOLE while its row is open (a pressed ¶, or the density
 * preference's `Open`), while it is being typed, while the focus is inside it
 * (a link on a hidden line that Tab reached would otherwise scroll the clamped
 * box and slide the first line away), and on a narrowed page when the query
 * lit words in it (a match past the second line would be a hit nobody can
 * see). It is FOLDED when it is taller than its fold and not whole. The ¶ has
 * something to open when the node has a body or the title is taller than its
 * fold, and what it opens is the note when there is a body — the whole title
 * comes with it, one open state — and only the title when there is not.
 * {@link createTitleFold} is the only place that is spelled; the rows read it.
 *
 * ## Who owns what
 *
 * ONE `ResizeObserver` per page reading, and {@link TallTitles} owns it: it is
 * made when the provider is drawn and disconnected when the provider goes,
 * which outlives every row under it. The provider stands in the outlines
 * page's own frame (`./PageView.tsx`, beside the page's narrowing), and every
 * surface that draws a fold is drawn inside that frame:
 *
 *   - an outline's tree and a node page's tree (`./Tree.tsx`, in
 *     `./OutlinePage.tsx` and `./NodePage.tsx`), and the node page's own name;
 *   - the day page's rows (`./DatedRow.tsx`, contributed at
 *     `outlines.dated-row` and drawn by `olai-plugin-journal`'s day page,
 *     whose face is drawn by the same frame). That is the one page that draws
 *     a `DatedRow`. The agenda's rows are not: they are the Now page's line of
 *     time (`olai-plugin-journal`'s `agenda/Part.tsx`), which draws the title
 *     through `outlines.title` in a label the widget kit already cuts to one
 *     line. A `DatedRow` drawn outside the frame would never fold — nothing
 *     would be watching it.
 *
 * A ROW REGISTERS ITS TITLE in its own owner ({@link createTitleFold}) and takes
 * it back on cleanup, so a row that leaves the page leaves the observer with
 * it. There is no module-level observer and none per row.
 *
 * ## What it reads, and when
 *
 * The title's FULL content height (`scrollHeight`, which a clamped box still
 * reports whole) against N of its own line heights — so the answer holds in
 * both states, folded and open, and opening a row does not change whether it
 * has a fold to open. It is read when the observer delivers: when the box is
 * first watched, when it resizes, and when what a FOLDED title draws changes.
 * That last one is the case a box does not report: a clamped box stays two
 * lines tall while its drawing goes from three lines to two — the raw source
 * on a first paint, then the markdown (`./NodeTitle.tsx`). The title says when
 * its drawing changed (`NodeTitle`'s `onDrawn`), and a row whose title is
 * folded hands that to the observer as a fresh delivery for this one element
 * ({@link TitleFold.drawn}), so the reading is still the observer's, after
 * layout. A title that is NOT clamped is as tall as its words: a drawing that
 * changes its height resizes its box, and the observer reports that unasked —
 * so it asks nothing, and nothing is read on a frame that left the row's
 * height alone.
 */
import { litBy } from "@olai/format"
import { type Accessor, createContext, createSignal, onCleanup, untrack, useContext } from "solid-js"
import type { JSX } from "@solidjs/web"

/** A fold: how many lines it shows, and the clamp that draws exactly that. One
 *  value, so the number and the class cannot disagree — the class is spelled
 *  whole because Tailwind finds its classes by reading this file as text.
 *  `olai-fold` makes the clamp CLIP rather than hide (`../all.css`), so a
 *  folded box is no scroll container: Tab reaching a link on a hidden line
 *  cannot scroll its first line away, before the fold opens or after it
 *  closes. */
export interface Fold {
  readonly lines: number
  readonly clamp: string
}

/** A closed row's title — a section's too. */
export const ROW_FOLD: Fold = { lines: 2, clamp: "olai-fold line-clamp-2" }

/** A page's own name: its letters are about three times a row's, so three of
 *  its lines are what two of a row's are. */
export const PAGE_FOLD: Fold = { lines: 3, clamp: "olai-fold line-clamp-3" }

/**
 * Does content this tall run past `lines` lines of `line` pixels?
 *
 * Half a line of slack, because the box is measured rather than counted: a
 * line box can be a fraction of a pixel off its line height, and a pill or a
 * mark inside a line can stand a pixel proud of it. A real further line is a
 * whole line taller. A line height that is not a number (`normal`, or a box not
 * drawn yet) answers no, which leaves the title whole.
 */
export const tallerThan = (content: number, line: number, lines: number): boolean =>
  line > 0 && content > line * (lines + 0.5)

interface Watching {
  /** Read `el` whenever the observer delivers it; answers how to stop. */
  readonly watch: (el: Element, read: () => void) => () => void
  /** Ask the observer to deliver `el` again — its drawing changed inside a box
   *  that may not have resized. Observing an element afresh is what makes a
   *  `ResizeObserver` deliver it once more, after layout. */
  readonly again: (el: Element) => void
}

/** `null` outside any provider — an answer, not a gap: nothing is watching. */
const WatchContext = createContext<Watching | null>(null)

/** The page's one observer of title boxes — see the header. */
export function TallTitles(props: { readonly children: JSX.Element }) {
  const reads = new Map<Element, () => void>()
  const seen = new ResizeObserver((entries) => {
    for (const entry of entries) reads.get(entry.target)?.()
  })
  onCleanup(() => {
    seen.disconnect()
    reads.clear()
  })
  const watching: Watching = {
    watch: (el, read) => {
      reads.set(el, read)
      seen.observe(el)
      return () => {
        reads.delete(el)
        seen.unobserve(el)
      }
    },
    again: (el) => {
      if (!reads.has(el)) return
      seen.unobserve(el)
      seen.observe(el)
    },
  }
  return <WatchContext value={watching}>{props.children}</WatchContext>
}

export interface TitleFold {
  /** Drawn folded now — the fact `data-title-folded` publishes. */
  readonly folded: Accessor<boolean>
  /** Whether the ¶ has anything to open: a body, or the rest of the title. */
  readonly openable: Accessor<boolean>
  /** What the ¶ opens: the note (and the whole title with it), or only the
   *  title when there is no body (`./note/Mark.tsx`). */
  readonly door: Accessor<"note" | "title">
  /** The clamp to draw the title with, or `undefined` when it is whole. */
  readonly clamp: Accessor<string | undefined>
  /** The ref for the element that holds the title's words. */
  readonly measure: (el: HTMLElement) => void
  /** What the title draws changed (`NodeTitle`'s `onDrawn`): read again if it
   *  is folded, the one state whose box may not resize with its words. */
  readonly drawn: () => void
}

/**
 * One title's fold, owned by the row that draws it — see the header for the
 * rule. Everything handed in is the row's own reading of itself; nothing here
 * is read at setup, so a row may hand over accessors it defines later.
 */
export const createTitleFold = (fold: Fold, row: {
  /** The title's source, which a filter's words are found in. */
  readonly title: Accessor<string>
  /** Whether the node has a body for its ¶ to open (`./body.ts`). */
  readonly bodied: Accessor<boolean>
  /** Whether the row is open. */
  readonly open: Accessor<boolean>
  /** Whether the title is being typed; absent where nothing is typed. */
  readonly typed?: Accessor<boolean>
  /** The words a filter lit in this row (`./filter/why.ts`'s `lighting`);
   *  absent where nothing is narrowed. */
  readonly needles?: Accessor<ReadonlyArray<string>>
}): TitleFold => {
  const watching = useContext(WatchContext)
  const [tall, setTall] = createSignal(false)
  const [focused, setFocused] = createSignal(false)
  let element: HTMLElement | undefined
  let release: (() => void) | undefined
  const read = () => {
    if (element === undefined || !element.isConnected) return
    setTall(tallerThan(element.scrollHeight, Number.parseFloat(getComputedStyle(element).lineHeight), fold.lines))
  }
  // The focus is the DOM's own fact, heard where it happens: a link on a
  // hidden line takes it, and the title is whole until it leaves.
  const focusIn = () => setFocused(true)
  const focusOut = (event: FocusEvent) => {
    if (!(event.relatedTarget instanceof Node && element?.contains(event.relatedTarget) === true)) setFocused(false)
  }
  onCleanup(() => release?.())

  const whole = (): boolean => {
    if (row.open() || row.typed?.() === true || focused()) return true
    const needles = row.needles?.() ?? []
    return needles.length > 0 && litBy(row.title(), needles).length > 0
  }
  const folded = () => tall() && !whole()
  return {
    folded,
    openable: () => row.bodied() || tall(),
    door: () => row.bodied() ? "note" : "title",
    clamp: () => folded() ? fold.clamp : undefined,
    measure: (el) => {
      if (el === element) return
      release?.()
      element = el
      el.addEventListener("focusin", focusIn)
      el.addEventListener("focusout", focusOut)
      const unwatch = watching?.watch(el, read)
      release = () => {
        el.removeEventListener("focusin", focusIn)
        el.removeEventListener("focusout", focusOut)
        unwatch?.()
      }
    },
    drawn: () => {
      // Whether it is folded NOW, at the change it is told of — a reading of
      // the moment, not a subscription: `drawn` is called from the title's own
      // effect, and the fold changing later is the observer's to report.
      if (element !== undefined && untrack(folded)) watching?.again(element)
    },
  }
}
