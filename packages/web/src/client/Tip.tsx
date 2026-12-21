/**
 * A hover tip, drawn by this app rather than by the platform.
 *
 * The `title` attribute was doing this job and doing two things wrong: it is
 * placed by the browser, which ran a long one off the right edge of the
 * window, and it is hover-only, so what it said was unavailable to anyone
 * reading with a keyboard or a screen reader. The second half is not solved
 * here — an `aria-label` on the control says the same sentence, which is what
 * makes this tip a convenience rather than the only copy.
 *
 * It shows on hover AND on focus, because a control you can tab to is one you
 * can ask about; it hides on leave, blur, Escape, a scroll, and — the one that
 * matters most — the moment any OTHER tip opens (./tip.ts holds that, because
 * "only one is on screen" is a fact about the page rather than about any tip
 * in it). It also hides when whatever it belongs to is disposed, since a tip
 * outliving its control is a sentence about nothing.
 *
 * `position: fixed` AND in a portal at the end of the document, which are two
 * different escapes and it needs both. Fixed places it against the WINDOW
 * rather than against whatever the row is inside — a tree row is inside a
 * scrolling pane inside a flex column. The portal takes it out of the row's
 * SUBTREE, and the reason is on a screenshot: a blocked row is dimmed
 * (`./blocked.ts`), opacity applies to a whole subtree including anything
 * fixed inside it, and a tip at 60% let the note underneath show straight
 * through its own words — two overlapping sentences, unreadable, which is what
 * a reader would call a doubled tooltip. Nothing about a tip belongs to the
 * row's box; it only belongs to the row's meaning.
 *
 * Where it lands is `./tip.ts`, measured after it draws because a tip's width
 * is a fact about the text and the window rather than one we can be told.
 */
import { TESTID } from "@olai/ui-primitives/testids.ts"
import { createContext, useContext, createEffect, createSignal, onSettled, Show } from "solid-js"
import { Portal, type JSX } from "@solidjs/web"

import { LAYER } from "./layer.ts"

import { clampedLeft, clampedTop, createTips, liftedTop } from "./tip.ts"

/**
 * Where the tip ASKS to be — never where it landed: `place` writes the
 * RESOLVED position onto the drawn tip's style alone and never back into
 * this, so a re-place on new words re-derives from the anchor's truth
 * instead of drifting off its own last answer.
 */
interface At {
  readonly left: number
  readonly top: number
  /** The bar's bottom edge, or 0 when there is none — the lift
   *  (`./tip.ts`'s `liftedTop`) adds its own gap on top, so it is carried
   *  with the ask: a RE-ask on new words must answer with the same floor. */
  readonly floor: number
}

const Tips = createContext<ReturnType<typeof createTips>>()
export function TipScope(props: { readonly children: JSX.Element }) {
  return <Tips value={createTips()}>{props.children}</Tips>
}

export const TipFloor = createContext<() => number>(() => 0)

export function Tip(props: {
  /** What the tip says. The control it wraps says the same thing in its
   *  `aria-label`, so this is never the only copy. */
  readonly text: string
  readonly disabled?: boolean
  /**
   * SAY IT OUT LOUD as well as drawing it. A tip is a convenience for a
   * pointer and must never be the only copy of a fact, so the words go out
   * again in a visually hidden span — AFTER the control, which is the one
   * ordering this component can guarantee and the reason it is spelled here
   * rather than by every face that needs it. Left off where the control's own
   * accessible name already carries the sentence.
   */
  readonly say?: boolean
  /** The control being explained. It MUST be the wrapper's first element
   *  child: the tip's rectangle is read off exactly that (the wrapper is
   *  `display: contents` and has no box of its own). Companions that are
   *  not the control — an sr-only echo — come AFTER it, as the ⏱ chip's
   *  copy does. */
  readonly children: JSX.Element
  /**
   * Which of the page's stack this tip rides. Defaults to the page: a tip
   * about a row stays under the chrome, which is what leaves the bar
   * reachable (#101). A tip about a HEADER PILL has to cover the bar —
   * and the chat dock that shares the page layer — which is
   * {@link LAYER.over}, the same claim the panel behind that pill already
   * makes. Sitting at the page layer is how the coral rule cut the first
   * line of the sentence and how the dock's header pills painted
   * through the rest.
   */
  readonly layer?: typeof LAYER.page | typeof LAYER.over
}) {
  const { takeTip, showTip, hideTip, tipShowing } = useContext(Tips)
  const tipFloor = useContext(TipFloor)
  let anchor: HTMLSpanElement | undefined

  // Only tooltip state follows enabledness; the control keeps its DOM and focus.
  const Enabled = () => {
    const me = takeTip()
    const [at, setAt] = createSignal<At>()
    // THIS tip stops being the open one as it goes: a TEARDOWN write, and
    // Solid takes a teardown write to a plain signal only from a cleanup an
    // effect or `onSettled` returns.
    // A tip is shown only from a gesture on its control, which comes after
    // the control is on the page and so after this has settled.
    onSettled(() => () => hideTip(me))

    const show = (): void => {
      // The CONTROL's box, not this wrapper's. The wrapper is `display:
      // contents` so that it adds no box to the gutter's flex row — and an
      // element with no box has no rectangle either: `getBoundingClientRect`
      // answers all zeros, which put the first tip in the top-left corner of the
      // window, over the sidebar, nowhere near what it was about.
      const box = anchor?.firstElementChild?.getBoundingClientRect()
      if (box === undefined) return
      // Under the anchor and starting at it — but never under the header.
      // A header pill's box ends inside the bar; `./tip.ts` lifts the tip
      // to the bar's bottom edge so the coral rule cannot cut the sentence.
      // The effect below then pulls it back if that ran past the window's
      // right edge.
      const floor = tipFloor()
      setAt({ left: box.left, top: clampedTop(box.bottom, floor), floor })
      showTip(me)
    }

    const hide = (): void => {
      hideTip(me)
    }

    // WHERE IT GOES is handed in rather than read here: this runs from an
    // effect's apply and from `onSettled`, neither of which tracks, so a read
    // of the signal here is the spot from whenever the tip was created.
    const place = (tip: HTMLDivElement, want: At): void => {
      // Read the TRUE box by parking it at the window's edge for the read:
      // where the tip first draws — under a control that hugs the window's
      // right edge — the box's own room is only what was left of the window
      // past it, and the box wraps to THAT floor before the clamp ever
      // slides it (the wrap never un-winds). Parked at the edge, the read is
      // the wide box the words ask for, and it is THAT box the clamp may
      // have to move — never a width-starved one.
      tip.style.left = "0px"
      const box = tip.getBoundingClientRect()
      const left = clampedLeft(want.left, box.width, window.innerWidth)
      // The vertical half of the same settling, now that the drawn height is
      // a fact: `./tip.ts`'s table, clampedLeft's sibling — under the last
      // row of a page it is a LIFT, and it never crosses the bar's floor.
      const top = liftedTop(want.top, box.height, window.innerHeight, want.floor)
      tip.style.left = `${left}px`
      tip.style.top = `${top}px`
    }

    /** The tip itself, in a portal at the end of the document. Its own component
     *  so that the measurement belongs to IT — it has to happen once the tip is
     *  in the page, and the row that owns the hover settled long ago. */
    const Drawn = (drawn: { readonly at: At }) => {
      let tip: HTMLDivElement | undefined
      // `onSettled`, not the `ref` callback: a ref fires while the element is
      // still detached, where its rectangle is all zeros — which read as "this
      // tip starts at the left edge of the window" and pinned every one to the
      // margin.
      onSettled(() => {
        if (tip !== undefined) place(tip, drawn.at)
        // A fixed tip does not scroll with what it is about, so the pane moving
        // under it is the same news as the pointer leaving. Captured, because it
        // is the pane that scrolls rather than the window.
        window.addEventListener("scroll", hide, { capture: true, passive: true })
        return () => window.removeEventListener("scroll", hide, true)
      })
      // The clamp was measured for the text AS DRAWN. A tip that MOVES — the
      // ⏱ chip's story ticks — can widen past the edge it was measured
      // against, so a change in the words asks the clamp again; the run's own
      // effect wrote the new text ahead of this one (creation order), so the
      // rectangle read here is already the widened one.
      createEffect(
        () => { void props.text; return drawn.at },
        (want) => {
          if (tip !== undefined) place(tip, want)
        },
      )

      return (
        <div
          ref={tip}
          // `whitespace-pre-line` rather than plain wrapping: a story told in
          // LINES (the ⏱ chip's rounds, one per line) must not collapse into
          // one run — and a text without newlines is drawn exactly as before.
          class={[
            "pointer-events-none fixed",
            props.layer ?? LAYER.page,
            "max-w-[min(24rem,calc(100vw-1rem))] rounded-control border border-rule/60 bg-panel px-2 py-1 text-label whitespace-pre-line text-ink shadow-raised",
          ]}
          style={{ left: `${drawn.at.left}px`, top: `${drawn.at.top}px` }}
          data-testid={TESTID.tip}
          role="presentation"
        >
          {props.text}
        </div>
      )
    }

    onSettled(() => {
      const element = anchor
      if (!element) return
      const keydown = (event: KeyboardEvent) => {
        if (event.key === "Escape") hide()
      }
      element.addEventListener("mouseenter", show)
      element.addEventListener("mouseleave", hide)
      element.addEventListener("focusin", show)
      element.addEventListener("focusout", hide)
      element.addEventListener("keydown", keydown)
      return () => {
        element.removeEventListener("mouseenter", show)
        element.removeEventListener("mouseleave", hide)
        element.removeEventListener("focusin", show)
        element.removeEventListener("focusout", hide)
        element.removeEventListener("keydown", keydown)
      }
    })

    /**
     * WHERE THE PORTAL LANDS: the end of the document, which is where every
     * tip this app draws belongs today. `position: fixed` is what places it,
     * so no ancestor's scroll or `overflow` has a say.
     *
     * THE ONE PLACE THIS WOULD BE WRONG is a control inside a modal
     * `<dialog>`: `showModal()` paints over every stacking context on the page
     * at once, so a tip appended to `<body>` about a control up there would be
     * drawn UNDER the panel it belongs to, whatever layer it names. No modal
     * in this app raises a tip (`./layer.ts` holds that list), so the branch
     * that would mount into the dialog is not written: an untested arm is
     * worse than an absent one. The first face that puts a tip in a modal
     * adds `anchor?.closest("dialog")` here, with a scenario that sees the
     * sentence.
     */
    return (
      <Show when={tipShowing(me) ? at() : undefined}>
        {(spot) => (
          <Portal mount={document.body}>
            <Drawn at={spot()} />
          </Portal>
        )}
      </Show>
    )
  }

  return (
    <span ref={anchor} class="contents">
      {props.children}
      <Show when={props.say === true}><span class="sr-only">{props.text}</span></Show>
      <Show when={!props.disabled}><Enabled /></Show>
    </span>
  )
}
