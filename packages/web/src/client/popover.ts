/**
 * A panel that hangs off a control in the chrome: whether it is open, where it
 * goes, and the ways it shuts.
 *
 * There are two of them — the Commit panel and the preferences — and they had
 * the same forty lines each, which is how the two drifted: one grew Escape and
 * a returned focus (the theme popover's, inherited by `settings/`) and the
 * other never had them, and one of the two got its click-away WRONG in a way
 * nothing could see. That is this file's argument for existing; the pure half
 * of the geometry was already shared (`./anchor.ts`), and this is the stateful
 * half catching up.
 *
 * WHICH GESTURES SHUT IT is `./dismiss.ts` — the pointer outside and Escape, in
 * the one spelling the panels this client draws itself now share (the `•••`
 * menu is a Kobalte primitive and shuts by that library's own layer). Both
 * roots are handed to it (see its `trigger`), which is the bug worth naming: a
 * panel here is PORTALLED out of whatever the trigger sits in, so a click-away
 * that knew only the panel shut on every press of the trigger — and since the
 * trigger's own click then reopened it, pressing it a second time did nothing
 * at all. What is left in this file is what shutting MEANS here: the caret goes
 * back to the trigger when a keyboard asked, and stays where the pointer put it
 * otherwise.
 *
 * FOCUS goes back to the trigger when the dismissal came from a key, and is
 * left where the pointer put it otherwise. Somebody who opened a panel, tabbed
 * into it and pressed Escape would land on `<body>`, which is nowhere.
 *
 * ## And focus has to get IN, which a portal does not do by itself
 *
 * That is the price of the portal, and it was a regression rather than a
 * shortcoming: the theme popover this replaced was laid out INSIDE its trigger's
 * own box, so the chips were the next thing in document order and Tab reached
 * them. A panel appended to `<body>` is the last thing on the page, so a
 * keyboard leaving the trigger walked the sidebar, the tree and everything else
 * first — which is not "the control is keyboard reachable", it is the control
 * being at the end of a queue nobody finishes.
 *
 * Two halves put it back, and they are one rule: **the trigger and its panel are
 * one tab cycle**.
 *
 *   - Opening MOVES focus into the panel (its own box, which takes a
 *     `tabindex="-1"` for the purpose), so a person who opened it with the
 *     keyboard is standing in it rather than beside it. `queueMicrotask` for the
 *     same reason the command palette uses one: the element is not attached at
 *     the instant the signal flips.
 *   - While it is open, Tab and Shift+Tab WRAP inside that cycle — the trigger,
 *     then the panel's controls in order, then the trigger again. So Tab from
 *     the trigger is the first control, Shift+Tab from the first control is the
 *     trigger, and nothing reaches the page underneath while a panel is over it.
 *
 * The Tab handler lives here rather than in `./keys.ts` for the reason the
 * command palette's does (`palette/Palette.tsx`): the registry is the app's
 * global CHORDS and the row editor's bare keys, and a bare Tab that means one
 * thing only while a particular surface is on screen belongs to that surface.
 *
 * What this does NOT own is the panel's markup or its width — only whether it
 * is up, the box `./anchor.ts` says it goes in, and where the caret is while it
 * is there.
 */

import { type Accessor, createEffect, createMemo, createSignal } from "solid-js"

import { type Anchor, anchoredTo } from "./anchor.ts"
import { dismissOn } from "./dismiss.ts"

/**
 * WHETHER A PANEL IS UP, HELD SOMEWHERE ELSE — the one seam this file has, and
 * exactly one door uses it.
 *
 * ## Why a popover would ever not own its own open state
 *
 * Because one of these panels contains the control that DESTROYS it. The
 * plugins panel's switch moves the roster, a roster change is a redial, and the
 * whole tree is rebuilt under a keyed `<Show>` (`./main.tsx`) — so a press
 * inside the panel unmounts the component holding "this panel is open", and the
 * panel a person was using vanishes at the moment they used it. That is not a
 * cost of the rebuild being wrong; the rebuild is what makes a plugin's arrival
 * and departure real in the tab. It is the open state being in the wrong place:
 * *which door is open* is a fact about the PAGE, and it was being kept in
 * something the page throws away.
 *
 * ## And why the other two doors do NOT take it
 *
 * Preferences and Commit hold no control that can cause a redial, so their
 * panels are only ever unmounted by somebody shutting them or by a reload —
 * both of which SHOULD forget. Hoisting their state would be turning a thing
 * that has never been wrong into shared page state for no reason, and would
 * make a reload leave a panel hanging open over a fresh boot.
 *
 * So this is an OPTION with a per-caller default rather than a change to what a
 * popover is: absent, {@link createPopover} makes its own signal and behaves
 * exactly as it always has.
 */
export interface HeldOpen {
  readonly open: Accessor<boolean>
  readonly setOpen: (up: boolean) => void
}

export interface Popover {
  readonly open: Accessor<boolean>
  /** Where the panel goes, in viewport pixels — `null` until the trigger has
   *  been measured, which is to say until it has been opened once. */
  readonly at: Accessor<Anchor | null>
  readonly toggle: () => void
  /** Put it away and only that — for a LINK INSIDE THE PANEL that is about
   *  to navigate (the feed's wrench): the caret is the new page's then,
   *  so the dismissal path's return-to-trigger is exactly wrong for it. */
  readonly close: () => void
  /** `ref` on the control that opens it. */
  readonly setTrigger: (el: HTMLElement | undefined) => void
  /** `ref` on the panel itself — see the two roots above. It must carry a
   *  `tabindex="-1"`, because this is also what takes the focus when the panel
   *  opens. */
  readonly setPanel: (el: HTMLElement | undefined) => void
}

/**
 * What a Tab may land on inside a panel, in the order it lands.
 *
 * The ordinary list, and deliberately not a general one: these panels hold
 * buttons, boxes to type in and ticks, and a `[tabindex]` that is not `-1` is
 * how anything else would ask to be included. `:disabled` is excluded because
 * the Commit button spends most of its life that way and a cycle that stopped
 * on it would be a cycle with a dead end in it.
 */
const TABBABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), ' +
  'textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])'

/** THE ORDINARY ARM: this popover's own open state, shut, disposed with the
 *  component that made it. Written as a function rather than inline so the two
 *  arms of the choice read as one line at the call. */
const ownOpen = (): HeldOpen => {
  const [open, setOpen] = createSignal(false)
  return { open, setOpen }
}

/** Whether two placements would draw the same box. */
const sameBox = (a: Anchor | null, b: Anchor | null): boolean =>
  a === b ||
  (a !== null && b !== null && a.left === b.left && a.width === b.width &&
    a.maxHeight === b.maxHeight && a.side === b.side && a.offset === b.offset)

export const createPopover = (options: {
  /** Where "is it up" lives, when it must outlive this component — see
   *  {@link HeldOpen}. Absent on every door but one, and the absent arm is a
   *  fresh signal owned by the caller, which is what a popover has always
   *  been. */
  readonly held?: HeldOpen
  /** WHAT THE PANEL HANGS OFF when it is not this door's own trigger: the
   *  health dot, which stands whether the popover lending the seat is drawn or
   *  not (`olai-plugin-layout`'s `BarDoor.tsx`). An ACCESSOR, read in the
   *  reading below — a door that handed its element over in its body wrote it
   *  where nothing could notice, and on a shell rebuilt around an ALREADY OPEN
   *  door the box was measured once, before any ref had run, and never again. */
  readonly anchor?: () => HTMLElement | undefined
} = {}): Popover => {
  const { open, setOpen } = options.held ?? ownOpen()
  // THE WINDOW OR A COLUMN MOVED UNDER AN OPEN PANEL — an event, so the tick
  // is written where the event is. Equal values still notify: two scrolls are
  // two moves, and what they move is outside the graph.
  const [moved, move] = createSignal(0, { equals: false, name: "popover.moved" })

  /** THE CONTROL THIS DOOR IS, as the page hands it over — a signal, because
   *  the element ARRIVES: a ref runs after the scope that reads it was built,
   *  and the reading below has to run again when it does. A plain variable
   *  worked only for a door that was shut when it was drawn, where the press
   *  that opened it was the second run; a panel held open across a shell
   *  rebuild (the plugins panel) was measured before its trigger existed and
   *  stayed unmeasured, so it never came back. */
  const [own, setOwn] = createSignal<HTMLElement | undefined>(undefined, { name: "popover.trigger" })
  const trigger = (): HTMLElement | undefined => options.anchor?.() ?? own()
  let panel: HTMLElement | undefined

  /**
   * WHERE IT GOES — a reading of whether it is UP, not a value written after
   * one. Measuring is a read of the page, so it belongs in the same flush as
   * the open it is about: written from an effect instead, the box landed a
   * flush behind the open state and the door's own `<Show when={open() &&
   * at() !== null}>` ran twice for one press — once with the panel up and no
   * box (Solid says so: EFFECT_RELAY_TEAR). It is a derivation for the door
   * nobody's trigger opens too (the plugins panel, put up by a verb of its
   * own): there is no press to measure in.
   *
   * Compared by VALUE, because a fresh box is minted on every scroll event in
   * the document: by identity, a scroll that moved the trigger nowhere would
   * still rebuild the panel's five style strings for Solid to diff and
   * discard. While the door is shut this reads `open` and the element and
   * nothing else.
   */
  const at = createMemo(() => {
    const control = trigger()
    if (!open() || control === undefined) return null
    moved()
    return anchoredTo(control.getBoundingClientRect(), {
      width: window.innerWidth,
      height: window.innerHeight,
    })
  }, { equals: sameBox, name: "popover.at" })

  /** Put it away. Only that — where the caret goes is the two callers', and
   *  they are the only two there can be: a dismissal (`./dismiss.ts` hands it
   *  back for the key and leaves it alone for the press) and the trigger
   *  pressing itself, below. */
  const close = (): void => {
    setOpen(false)
  }

  /** The one tab cycle the trigger and its panel make between them, in the
   *  order a Tab walks it. */
  const ring = (): ReadonlyArray<HTMLElement> => {
    const control = trigger()
    return [
      ...(control === undefined ? [] : [control]),
      ...(panel === undefined
        ? []
        // Closed sections contain controls in the DOM, but not in the tab
        // cycle. Their headings and definition source disclosures remain reachable.
        : [...panel.querySelectorAll<HTMLElement>(TABBABLE)].filter(el => el.getClientRects().length > 0)),
    ]
  }



  // A pointer outside it and Escape, in this client's one spelling of them.
  // The caret's way back to the trigger is that call's too, since `trigger` is
  // what it needs to know either way (`./dismiss.ts`) — what is left here is
  // the press of the trigger itself, which no dismissal can see.
  dismissOn({ open, root: () => panel, trigger, dismiss: close })

  // Scoped to the open state, so a shut panel is not three document listeners
  // for nothing; disposed with the effect when it closes or the owner unmounts.
  createEffect(
    () => open(),
    (up) => {
      if (!up) return
      // The listeners live for as long as the door is up, and each of them is
      // an event: what they write is the tick `at` re-measures on.
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== "Tab") return
        // The cycle, in tab order: the control that opened it, then what is
        // inside it. Read fresh on every press, because a panel's controls come
        // and go — the Commit panel grows a message box and a button the moment
        // there is anything to record.
        const cycle = ring()
        if (cycle.length === 0) return
        const active = document.activeElement
        // The panel's own box is where opening leaves the caret, and it stands
        // between the trigger and the first control: Tab goes on in, Shift+Tab
        // goes back out to the control that opened it.
        if (active === panel) {
          event.preventDefault()
          ;(event.shiftKey ? cycle[0] : cycle[1] ?? cycle[0])?.focus()
          return
        }
        const at = cycle.indexOf(active as HTMLElement)
        // Focus somewhere else entirely is left alone: the pointer can put it
        // there, and taking it back would be this panel deciding where somebody
        // else's click landed.
        if (at === -1) return
        event.preventDefault()
        const step = event.shiftKey ? -1 : 1
        cycle[(at + step + cycle.length) % cycle.length]?.focus()
      }
      document.addEventListener("keydown", onKey)
      const moving = () => { move(value => value + 1) }
      window.addEventListener("resize", moving)
      // Capture for `scroll`: what moves under a panel may be a column rather
      // than the document, and a scroll event does not bubble.
      document.addEventListener("scroll", moving, true)
      return () => {
        document.removeEventListener("keydown", onKey)
        window.removeEventListener("resize", moving)
        document.removeEventListener("scroll", moving, true)
      }
    },
  )

  return {
    open,
    at,
    close,
    // A press of the trigger while it is up is a keyboard-reachable dismissal
    // like Escape, so the focus goes back the same way.
    toggle: () => {
      if (!open()) return setOpen(true)
      close()
      // ...and the caret goes back, spelled out here because no dismissal can
      // see this press: it lands on the trigger, which is INSIDE as far as
      // `./dismiss.ts` is concerned.
      trigger()?.focus()
    },
    setTrigger: (el) => {
      setOwn(el)
    },
    setPanel: (el) => {
      panel = el
      // As it ATTACHES, which is the moment it exists — a portal is appended to
      // the body, so nothing about opening carries a keyboard into it and the
      // signal flipping is one tick too early to ask. `queueMicrotask` for the
      // same reason the command palette uses one.
      if (el !== undefined) queueMicrotask(() => el.focus())
    },
  }
}
