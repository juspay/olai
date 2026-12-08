/**
 * A DOOR IN THE BAR: a chip that opens a portalled panel, and the same door as
 * a row at the foot of the phone drawer.
 *
 * ## Why this exists as one component
 *
 * Because there are two of them and they were written twice. `Preferences` was
 * the canonical one for the life of the feature; `Plugins` arrived on this
 * branch as a copy with four strings changed — the same `where` prop, the same
 * popover, the same class ternary character for character, the same
 * `aria-expanded`/`aria-haspopup`, the same `sr-only sm:not-sr-only` label
 * span, the same portalled `Show`. Mounted in the same two places, in the same
 * order, in both files.
 *
 * That the two panels answer different questions is exactly the argument for
 * two DOORS, and no argument at all for two implementations of a door. What is
 * per-door is the glyph, the word — which is the name AND the tip, because a
 * door that hovered differently from what it is called would be two doors —
 * the testid, and what the panel IS. Everything else is what a door in this
 * bar is, and this is that.
 *
 * ## What it owns, and each of these fails silently on its own
 *
 *   - THE TWO SHAPES. Header: the bar's icon-button (`./readout.ts`), which the
 *     agent toggle beside it wears too. Closet: a directory row, because on a
 *     phone it is a row of that column rather than a chip that escaped the bar.
 *   - THE OPEN BORDER, which is the only state this button draws — and it is
 *     the trigger's own news rather than the icon-button shape's, which is why
 *     `ICON_BUTTON` deliberately carries no border colour.
 *   - THE PORTAL. The bar is `sticky` with a z-index, so it is a stacking
 *     context and a 3rem-tall box: a panel drawn inside it is clipped and mis-
 *     layered. Every panel in this app is portalled out and positioned against
 *     the VIEWPORT (`./anchor.ts`), and a door that forgot would look right on
 *     the reviewer's screen and wrong on a short one.
 *   - THE FOCUS CYCLE. Dismissal is a pointer outside, Escape, or the trigger
 *     again, and the two a keyboard can reach put focus BACK on the trigger —
 *     otherwise somebody who opened this, tabbed in and pressed Escape lands on
 *     `<body>`. That is `./popover.ts`, shared with the Commit panel, and this
 *     is the third consumer of it rather than a third implementation.
 *   - WHERE THE OPEN STATE LIVES, which is a per-door answer and is the one
 *     thing a caller may override ({@link BarDoor.held}). One door in this app
 *     holds a control that rebuilds the tree it is drawn in, so its own state
 *     has to sit above that rebuild; the rest keep theirs here and forget it on
 *     a reload, which is right for them. `./plugins/opened.ts` carries the
 *     argument.
 *
 * ## What it does NOT own
 *
 * WHY EACH DOOR EXISTS, and where it sits in the cluster. Both callers keep
 * their own headers, because the argument for spending a seat in a bar this app
 * does not hand out lightly is genuinely per-door — and `AppHeader.tsx` places
 * them, because a door does not choose its seat.
 *
 * ## The health seat
 *
 * A `health` door is MOUNTED beside the bar's health dot, not inside the
 * popover the dot opens: only its ROW goes into that popover's foot, portalled
 * there while the popover is drawn ({@link HealthSeat}, which `../Health.tsx`
 * provides). So its panel needs nothing of the popover — picking the row shuts
 * the popover and opens the panel, anchored to the dot, and a panel whose open
 * state is {@link BarDoor.held} is drawn again by the door that is always
 * standing when the shell is rebuilt.
 */

import { createContext, onCleanup, Show, useContext } from "solid-js"
import { Portal, type JSX } from "@solidjs/web"

import { LAYER } from "@olai/web/client/layer.ts"
import { Tip } from "@olai/web/client/Tip.tsx"

import type { Anchor } from "@olai/web/client/anchor.ts"
import type { ToolWhere } from "olai-plugin-layout/contract"
import { ENTRY_INK, ENTRY_SHAPE, ROW_GAP } from "olai-plugin-layout/entry"
import { createPopover, type HeldOpen } from "@olai/web/client/popover.ts"
import { ICON_BUTTON, STATUS_ROW } from "@olai/web/client/readout.ts"

/** What the health dot lends a door in its seat: the dot (the panel's anchor,
 *  and where the caret goes back to), the popover's foot while it is drawn,
 *  the gesture that shuts the popover, and the door's place among the foot's
 *  rows. Layout's own wiring between two of its files — the dot provides it, a
 *  door in that seat reads it.
 *
 *  `order` IS WHAT KEEPS THE FOOT IN THE DECLARED ORDER: each door draws its
 *  row in on its own, so rows would land in the order their doors were first
 *  mounted, which is the order the plugins happened to start in, not the one
 *  `headerOrder` names. Each row's box is put before the first row with a
 *  higher `order` ({@link placeInFoot}), in the DOM and not only on screen, so
 *  the keyboard walks the rows in the order they are drawn. */
// OPTIONAL: a door drawn in the bar itself has no seat in the health popover.
export const HealthSeat = createContext<{
  readonly dot: () => HTMLElement | undefined
  readonly foot: () => HTMLElement | undefined
  readonly shut: () => void
  readonly order?: number
} | null>(null)

/** Put a row's box in its place among the foot's rows, by `order`. The box is
 *  the row's own element and the row's portal mounts inside it: a portal adds
 *  no element of its own, and moving the nodes it inserted would break its
 *  removal, so the box is what is placed. */
const placeInFoot = (foot: HTMLElement, box: HTMLElement, order: number): void => {
  box.dataset.order = String(order)
  const after = [...foot.children].find((row) => row !== box && Number((row as HTMLElement).dataset.order) > order)
  foot.insertBefore(box, after ?? null)
}

export function BarDoor(props: {
  /** `closet` is the phone drawer row, `health` a row at the foot of the
   *  desktop health popover. Default is the header chip, which is the GLYPH
   *  alone: the word rides the accessible name and the tip. */
  readonly where?: ToolWhere
  /** One character, drawn `aria-hidden` — the word is the name. */
  readonly glyph: string
  /** The door's word: drawn beside the glyph on a row (the phone drawer, the
   *  health popover), the accessible name of the glyph-only bar chip, and the
   *  words of its tip. The bar used to draw a short second word (`prefs`)
   *  beside the glyph; a calm bar draws the glyph and nothing else, so one
   *  word is enough.
   *
   *  ONE string for all three, which is what retired the separate hover
   *  sentence this component used to take: both doors passed it their own
   *  name, spelled twice, and a tip that repeats the control's accessible name
   *  is a sentence a screen reader would read out a second time for nothing. */
  readonly name: string
  readonly testid: string
  /** What opens. A FUNCTION rather than an element, because the panel must be
   *  created inside the `Show` — built eagerly it would exist (and subscribe)
   *  while the door is shut. `at` is a READER for a reason the panel's contents
   *  make plain: a panel that re-measures (its own height changed, the window
   *  moved) must be REPOSITIONED, not rebuilt — a rebuilt portal re-inserts the
   *  DOM, and re-inserting a subtree whose input has the caret blurs it. */
  readonly panel: (at: () => Anchor, inside: (el: HTMLElement | undefined) => void) => JSX.Element
  /** WHERE "IS IT UP" LIVES, for the one door whose own contents can rebuild
   *  the tree under it (`./plugins/opened.ts`). Absent on every other, and
   *  absent is a fresh signal disposed with this component — which is what a
   *  door in this bar has always been, and what makes a reload forget it. */
  readonly held?: HeldOpen
}) {
  // Whether it is up, where it goes, and the three ways it shuts —
  // `./popover.ts`, shared with the Commit panel along the bar.
  //
  // `held` READ ONCE rather than reactively: a door does not change which
  // state it is holding halfway through its life, and a popover rebuilt around
  // a new one would be the open state this prop exists to preserve, lost.
  //
  // ...AND THE SEAT'S DOT IS HANDED OVER AS AN ACCESSOR, not written here. In
  // the health seat the panel hangs off the DOT, which is always standing,
  // rather than off a row that is only drawn while the popover is — and the
  // dot is read where the box is measured, so a shell rebuilt around a door
  // that is ALREADY OPEN measures it once its own ref has run rather than
  // never (`popover.ts`'s `anchor`).
  const closet = () => props.where === "closet"
  const health = () => props.where === "health"
  const seat = health() ? useContext(HealthSeat) ?? undefined : undefined
  const popover = createPopover({
    ...(props.held === undefined ? {} : { held: props.held }),
    ...(seat === undefined ? {} : { anchor: seat.dot }),
  })
  const open = popover.open

  const trigger = (
    // OVER the bar, not under it: this chip sits IN the header, so its tip has
    // to cover the bar and whatever shares the page's layer — the
    // same claim the panel behind this button already makes. At the page's
    // layer the coral rule cut the first line of it.
    <Tip text={props.name} layer={LAYER.over}>
      <button
        type="button"
        ref={(el) => {
          if (seat === undefined) popover.setTrigger(el)
        }}
        class={[
          closet()
            ? `${ENTRY_SHAPE} ${ENTRY_INK} ${ROW_GAP} w-full`
            : health()
            ? STATUS_ROW
            : `${ICON_BUTTON} !px-0 md:!w-7`,
          { "bg-pill/60": !closet() && health() && open() },
        ]}
        data-testid={props.testid}
        aria-expanded={open() ? "true" : "false"}
        aria-haspopup="true"
        onClick={() => {
          seat?.shut()
          popover.toggle()
        }}
      >
        <span aria-hidden="true" class={{ "inline-block w-2 text-center text-muted": health() }}>{props.glyph}</span>
        <span class={{ "sr-only": !closet() && !health() }}>
          {props.name}
        </span>
      </button>
    </Tip>
  )

  return (
    <>
      {seat === undefined
        ? trigger
        // KEYED: each opening draws a fresh foot, and the row follows it there.
        : <Show when={seat.foot()} keyed>{(foot) => {
            const box = document.createElement("div")
            placeInFoot(foot, box, seat.order ?? 0)
            onCleanup(() => box.remove())
            return <Portal mount={box}>{trigger}</Portal>
          }}</Show>}
      {/* Out of the bar entirely — see this file's header.
          ONE PORTAL FOR THE WHOLE OPENING, keyed by whether it is up rather than
          by where it goes: the condition is a BOOLEAN, so a re-measure that
          moves the anchor re-runs nothing but the panel's own style. Keyed by
          the anchor instead, a panel whose height changed (a contribution
          arriving or leaving, mid-draft) would be torn out of the DOM and put
          back — and a focused input in a re-inserted subtree loses the caret. */}
      <Show when={open() && popover.at() !== null}>
        {/* `at()` is not null here and cannot return to null while the door is
            up (`measure` only ever sets a box), so the reader asserts it. */}
        <Portal>{props.panel(() => popover.at()!, popover.setPanel)}</Portal>
      </Show>
    </>
  )
}
