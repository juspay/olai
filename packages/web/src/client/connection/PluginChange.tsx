/**
 * A PLUGIN CHANGE, SAID — the card this page draws while it changes which
 * plugins it runs (juspay/olai#769).
 *
 * A plugin switched on or off moves the page under the person using it: its
 * browser halves start and stop, and since kolu's `redial` keeps the standing
 * wire until the new one is open, the CONNECTION no longer drops for it. So
 * the outage card (`./Offline.tsx`) is the wrong card here — it said
 * `Connection lost` over a connection nobody lost. This one says what is
 * happening, and that keys and clicks wait until it is done.
 *
 * ## Up while the change is in flight, and a moment longer if it took a key
 *
 * Up exactly while `../wire.ts`'s `pluginsChanging` holds — a roster change
 * in flight on a page that has composed once (the first composition is the
 * page load, which is the outage card's). Input is stopped at the window for
 * as long as it is up: a key, a press or an edit sent to the page while its
 * plugins are moving would land on a control about to be replaced, or nowhere.
 * Nothing is held and nothing is replayed — the human's ruling. What the card
 * does instead is SAY it: the first input it stops changes its line to "That
 * was not taken", and keeps the card up for {@link DROPPED_HOLD_MS} after that
 * first one, however soon the change ends, so the person sees why.
 *
 * ## The top layer without a modal
 *
 * A `popover="manual"`, not a modal `<dialog>`: a modal makes the rest of the
 * document inert, and the browser recalculates every element's style on the
 * way in and again on the way out — hundreds of milliseconds on a long page,
 * twice per switch, measured. A popover enters the top layer for the cost of
 * itself. Nothing is made inert and focus is not moved into it; the window
 * listeners are what stop input, which is also why they are on the window
 * rather than the scrim: a modal opened underneath (the palette) makes this
 * popover inert, and an inert element takes no press.
 *
 * When it comes down the keyboard is handed back (`./focus.ts`), cancelled the
 * ways `./Offline.tsx` cancels its own: when the card goes up again, and when
 * this component leaves.
 */
import { TESTID } from "@olai/web/client/testids.ts"
import { createEffect, createMemo, createSignal, onCleanup, untrack, type Accessor } from "solid-js"
import type { LinkEvent } from "@olai/log/link"

import { handBackFocus, type FocusMemory } from "./focus.ts"

/** How long the card stays up after the first input it stopped — long enough
 *  for a person to read that the key or press was not taken, so it does not
 *  vanish under the hand that just pressed. */
const DROPPED_HOLD_MS = 1000

/** The presses and edits stopped outright while the card is up. */
const STOPPED = [
  "pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu",
  "touchstart", "touchend", "beforeinput", "paste", "cut", "drop",
] as const
/** The keys: always kept from the page, and kept from the browser too unless
 *  a Ctrl or Meta chord asks for the browser's own shortcut (reload among
 *  them). An edit such a chord would make is stopped at `beforeinput`. */
const KEYS = ["keydown", "keyup", "keypress"] as const

export function PluginChange(props: {
  /** Whether a plugin change is in flight (`../wire.ts`'s `pluginsChanging`).
   *  Passed in for `./Offline.tsx`'s reason: `../wire.ts` dials at module
   *  scope, and the frame that mounts this already holds it. */
  readonly changing: Accessor<boolean>
  readonly memory: FocusMemory
  /** The connection's status, for the diary's words. */
  readonly status: Accessor<string>
  /** The connection diary's card entry, as `./Offline.tsx` writes it. */
  readonly card: (card: Extract<LinkEvent, { readonly _tag: "Card" }>) => void
}) {
  let panel!: HTMLDivElement
  /** Kept up past the change, for one second after the first stopped input. */
  const [holding, setHolding] = createSignal(false)
  /** An input was stopped while this card is up. */
  const [dropped, setDropped] = createSignal(false)
  const up = createMemo(() => props.changing() || holding())

  let handing: (() => void) | undefined
  const stopHanding = () => { handing?.(); handing = undefined }
  onCleanup(stopHanding)

  createEffect(
    () => up(),
    (shown) => {
      if (!shown) return
      stopHanding()
      setDropped(false)
      const status = untrack(props.status)
      const at = Date.now()
      panel.showPopover()
      props.card({ _tag: "Card", shown: true, status, urged: true })
      let release: ReturnType<typeof setTimeout> | undefined
      const stop = (event: Event): void => {
        event.stopPropagation()
        const chord = event instanceof KeyboardEvent && (event.ctrlKey || event.metaKey)
        if (!chord) event.preventDefault()
        if (release !== undefined) return
        setDropped(true)
        setHolding(true)
        release = setTimeout(() => setHolding(false), DROPPED_HOLD_MS)
      }
      for (const type of [...STOPPED, ...KEYS]) window.addEventListener(type, stop, true)
      return () => {
        for (const type of [...STOPPED, ...KEYS]) window.removeEventListener(type, stop, true)
        clearTimeout(release)
        setHolding(false)
        if (panel.matches(":popover-open")) panel.hidePopover()
        props.card({ _tag: "Card", shown: false, status, urged: true, after: Date.now() - at })
        handing = handBackFocus(props.memory)
      }
    },
  )

  return (
    <div
      ref={panel}
      popover="manual"
      role="status"
      aria-live="polite"
      data-testid={TESTID.pluginChange}
      // THE SCRIM, as the outage card's backdrop is, and the panel in the
      // middle of it. No `display` here: a popover's UA rule hides it while it
      // is closed, and a utility setting `display` would beat that rule.
      class="fixed inset-0 m-0 size-full max-h-none max-w-none border-0 bg-black/60 p-0"
    >
      <div class="grid size-full place-items-center">
        <div class="max-w-sm rounded-surface border border-rule bg-panel px-6 py-5 text-ink shadow-overlay">
          <h2 class="m-0 mb-1 text-title font-bold">Updating plugins…</h2>
          <p class="m-0 text-body text-muted">
            {dropped() ? "That was not taken. Do it again when this closes." : "Keys and clicks wait until this is done."}
          </p>
        </div>
      </div>
    </div>
  )
}
