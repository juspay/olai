/**
 * The pilcrow: a node has a note, and here is the door to it.
 *
 * A row is its title (`../settings/density.ts`), so the one thing a folded row
 * still has to say is that there is more — otherwise the whole outline is a
 * claim that nothing was ever written under any of it. This is that one thing,
 * and it is deliberately the smallest mark that could carry it: the typesetter's
 * own sign for "there is a paragraph here", dim beside the title, no box, no
 * count, no chevron.
 *
 * IT IS A `<button>`, and that is the keyboard half rather than a detail: a
 * button takes the caret with Tab and answers Space and Enter without this file
 * spelling either, which is the only focus a row has in this app — the editor's
 * caret is the other, and it belongs to the title's own input (`../keys.ts` says
 * why a bare key is never claimed on the window). So "space with the row
 * focused" is the platform's, and stays true the day this app grows a row-level
 * focus ring.
 *
 * The press STOPS, because the cell it sits in is the title's click-to-edit
 * target (`../NodeLine.tsx`): without that, opening a note would also drop a
 * caret in the line above it.
 *
 * It is ACCENTED while the row is open — the first of the open state's three
 * layers is the title line saying so (the tags brighten with it, `../styles.css`)
 * — and dim the rest of the time.
 */
import { TESTID } from "olai-plugin-outlines/testids"
import { Tip } from "@olai/web/client/Tip.tsx"

export function NoteMark(props: {
  readonly open: boolean
  readonly onToggle: () => void
  /** Handed to `./expand.ts`'s `setTrigger`: this button is the one control
   *  that opens the row and is NOT inside the box the click-away calls inside,
   *  so the dismissal has to be told about it by name. */
  readonly ref?: (el: HTMLButtonElement) => void
  /** What the ¶ opens. A row with a body opens its NOTE — and its whole
   *  title with it, which is one open state. A row with no body but a title
   *  taller than its fold opens only the TITLE, and says so: "Open note" on a
   *  row with no note would be a door that lies about the room. */
  readonly door?: "note" | "title"
  /** Its size, as a type token from the caller — `@olai/ui-primitives`'
   *  `ROW_MARK` beside a row's title, `@olai/web`'s `PAGE_MARK` beside a
   *  page's name — the way the titles take theirs. */
  readonly type: string
}) {
  const said = (): string =>
    props.door === "title"
      ? props.open ? "Fold title" : "Show whole title"
      : props.open ? "Close note" : "Open note"
  return (
    // The sentence is the button's NAME below, so the tip is the convenience
    // it is meant to be and adds no ARIA of its own: a description identical
    // to the name is the name read twice.
    <Tip text={said()}>
      <button
        ref={props.ref}
        type="button"
        // `shrink-0` so the mark never gives up width to a long title —
        // it is the one thing on a folded row that must not be the part that
        // disappears. `leading-none` and the fixed width keep the baseline of the
        // line where it was whether or not a node carries a note.
        //
        // THE FOCUS RING IS NOT A COLOUR, which was the correction a review
        // made: this mark is already accent-INK while the row is open, so a
        // focus state that only accented the glyph was invisible on exactly the
        // rows a keyboard reader is most likely to be standing on. What that
        // review reached for was a `focus-visible:ring-2` and an
        // `outline-none` — and neither did what it looked like it did. The
        // `outline-none` never stood the app's ring down (
        // `@olai/appearance/chrome.css` is unlayered and outranks every
        // utility), so this mark wore two rings; and the one it spelled for
        // itself was a `box-shadow`, which is the first thing Windows High
        // Contrast removes. The app's outline is the ring now, it is the only
        // one, and it survives a forced palette. The `rounded-control` went
        // with the ring it was shaping — the sheet gives the ring its own
        // radius.
        class={[
          "inline-flex shrink-0 cursor-pointer select-none justify-center border-0 bg-transparent p-0 align-baseline leading-none transition-colors duration-100 hover:text-accent",
          props.type,
          { "text-accent": props.open, "text-muted/60": !props.open },
        ]}
        data-testid={TESTID.noteMark}
        // The FACT, never the ink it is drawn in — the treatment every other
        // machine-read thing on a row gets.
        data-open={props.open ? "true" : "false"}
        data-door={props.door ?? "note"}
        aria-expanded={props.open ? "true" : "false"}
        aria-label={said()}
        onClick={(event) => {
          event.stopPropagation()
          props.onToggle()
        }}
      >
        ¶
      </button>
    </Tip>
  )
}
