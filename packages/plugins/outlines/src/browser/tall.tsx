/**
 * IS THIS TITLE TALLER THAN ITS FOLD — the one piece that answers it, for a
 * tree row, a day's row and a page's own name.
 *
 * A title is a row's NAME (human ruling, `long-outline-row-titles`): a closed
 * row shows at most {@link ROW_FOLD} lines of it and a page's name at most
 * {@link PAGE_FOLD}, and the row's ¶ is the door to the rest. Whether there IS
 * a rest is a fact about layout — the same words are two lines in a wide pane
 * and five on a phone — so it is measured, never guessed from a length.
 *
 * ## Who owns what
 *
 * ONE `ResizeObserver` per page reading, and {@link TallTitles} owns it: it is
 * made when the provider is drawn and disconnected when the provider goes,
 * which outlives every row under it. The provider stands in the outlines
 * page's own frame (`./PageView.tsx`), so an outline, a node's page and a day
 * share it; `./Tree.tsx` draws one too, which is the same observer wherever a
 * page already has one ({@link TallTitles} lends the enclosing one rather than
 * making a second) and the tree's own anywhere else.
 *
 * A ROW REGISTERS ITS TITLE in its own owner ({@link createTall}) and takes it
 * back on cleanup, so a row that leaves the page leaves the observer with it.
 * There is no module-level observer and none per row. A title drawn outside
 * any provider is never folded: nothing is watching it, and a fold nobody can
 * measure is words lost for nothing.
 *
 * ## What it reads
 *
 * The title's FULL content height (`scrollHeight`, which a clamped box still
 * reports whole) against N of its own line heights — so the answer holds in
 * both states, folded and open, and opening a row does not change whether it
 * has a fold to open. It is read again when the box resizes (the observer)
 * and on the frame after the title's words change (the text the row hands
 * over): a clamped box that stays two lines tall while its words grow from
 * three lines to four, or shrink from three to two, does not resize. Nothing
 * is read on a published frame that left the row's title alone.
 */
import { type Accessor, createContext, createEffect, createSignal, onCleanup, useContext } from "solid-js"
import type { JSX } from "@solidjs/web"

/** How many lines a closed row's title shows — a section's too. */
export const ROW_FOLD = 2

/** How many lines a page's own name shows: its letters are about three times a
 *  row's, so three of its lines are what two of a row's are. */
export const PAGE_FOLD = 3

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
  /** Read `el` again whenever its box resizes; answers how to stop. */
  readonly watch: (el: Element, read: () => void) => () => void
}

/** `null` outside any provider — an answer, not a gap: nothing is watching. */
const WatchContext = createContext<Watching | null>(null)

/** The page's one observer of title boxes — see the header. */
export function TallTitles(props: { readonly children: JSX.Element }) {
  // An enclosing page already watches: lend its observer rather than make a
  // second one for the same reading.
  if (useContext(WatchContext) !== null) return props.children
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
  }
  return <WatchContext value={watching}>{props.children}</WatchContext>
}

export interface Tall {
  /** Whether the title is taller than its fold, as last measured. */
  readonly tall: Accessor<boolean>
  /** The ref for the element that holds the title's words. */
  readonly measure: (el: HTMLElement) => void
}

/**
 * One title's answer, owned by the row that draws it: registered with the
 * page's observer when its element arrives and taken back when the row goes.
 * `text` is the title's own words, read so a change to them is a reason to
 * measure again.
 */
export const createTall = (lines: number, text: Accessor<string>): Tall => {
  const watching = useContext(WatchContext)
  const [tall, setTall] = createSignal(false)
  let element: HTMLElement | undefined
  let unwatch: (() => void) | undefined
  const read = () => {
    if (element === undefined || !element.isConnected) return
    setTall(tallerThan(element.scrollHeight, Number.parseFloat(getComputedStyle(element).lineHeight), lines))
  }
  // A CHANGE OF WORDS IS READ ON THE NEXT FRAME, never inside the effect that
  // heard it: the answer is a fact about layout, so it is read once the new
  // words are laid out, and an effect that wrote what the row's own render
  // reads would run that render twice for one change (Solid says so:
  // EFFECT_RELAY_TEAR). The frame is the row's, and cancelled with it.
  createEffect(text, () => {
    const frame = requestAnimationFrame(read)
    return () => cancelAnimationFrame(frame)
  })
  onCleanup(() => unwatch?.())
  return {
    tall,
    measure: (el) => {
      if (watching === null || el === element) return
      unwatch?.()
      element = el
      unwatch = watching.watch(el, read)
    },
  }
}
