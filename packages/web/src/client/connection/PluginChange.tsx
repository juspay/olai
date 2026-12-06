/**
 * A PLUGIN CHANGE, SAID — the card this page draws while it changes which
 * plugins it runs (juspay/olai#769).
 *
 * A plugin switched on or off moves the page under the person using it: its
 * browser halves start and stop. The outage card (`./Offline.tsx`) was the
 * wrong card for that — it said `Connection lost` over a connection that, for
 * most changes, nobody lost: a change that moves no surface keeps its socket,
 * and one that moves a surface keeps it until the replacement is open (kolu's
 * `conn.redial`).
 * This one says what is happening, and that keys and clicks wait until it is
 * done.
 *
 * ## Up while the change is in flight, and a moment longer if it took a key
 *
 * Up exactly while `../wire.ts`'s `switchingPlugins` holds — a roster change
 * in flight on a page that has composed once (the first composition is the
 * page load, which is the outage card's). Input is stopped at the window for
 * as long as it is up: a key, a press or an edit sent to the page while its
 * plugins are moving would land on a control about to be replaced, or nowhere.
 * Nothing is held and nothing is replayed, by design. What the card
 * does instead is SAY it: the first input that BEGINS under it changes its
 * line to "That was not taken", and keeps the card up for
 * {@link DROPPED_HOLD_MS} after that first one, however soon the change ends,
 * so the person sees why. Input that only trails something begun before —
 * a key released, a press let go, a click — and a modifier pressed alone are
 * stopped too, and say nothing: nothing was lost by them.
 *
 * THE BROWSER'S OWN KEYS ARE KEPT: a chord with Ctrl, Meta or Alt and a
 * function key keep their default (reload, back, full screen, the developer
 * tools), though the page hears none of them. An edit such a chord would make
 * is stopped at `beforeinput`.
 *
 * THE OUTAGE CARD OUTRANKS IT. A change can be waiting on the server when the
 * connection goes, and if the server was replaced the outage card offers a
 * reload: while that card is up this one is down and stops nothing, so its
 * Reload can be pressed.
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

/** Input that BEGINS something, stopped and said: a press starting, typing,
 *  pasting, cutting, dropping. (`keydown` is sorted by {@link begins}.) */
const BEGINNING: ReadonlySet<string> = new Set(["pointerdown", "mousedown", "touchstart", "beforeinput", "paste", "cut", "drop"])
/** Input that only TRAILS what began before — stopped, and said nothing of. */
const TRAILING = [
  "pointerup", "mouseup", "click", "dblclick", "auxclick", "contextmenu", "touchend", "keyup", "keypress",
] as const
/** The keys a modifier is pressed with: alone, they begin nothing. */
const MODIFIERS: ReadonlySet<string> = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "Fn", "FnLock", "NumLock", "ScrollLock", "OS", "Hyper", "Super", "Symbol", "SymbolLock"])

/** Whether `event` begins input the page did not take: one of
 *  {@link BEGINNING}, or a key going down that is neither a modifier alone
 *  nor a held key repeating (that one began before the card). */
const begins = (event: Event): boolean =>
  BEGINNING.has(event.type)
  || (event instanceof KeyboardEvent && event.type === "keydown" && !event.repeat && !MODIFIERS.has(event.key))

/** The browser's own keys: a Ctrl, Meta or Alt chord, or a function key. */
const browsers = (event: KeyboardEvent): boolean =>
  event.ctrlKey || event.metaKey || event.altKey || /^F\d{1,2}$/.test(event.key)

export function PluginChange(props: {
  /** Whether a plugin change is in flight (`../wire.ts`'s `switchingPlugins`).
   *  Passed in for `./Offline.tsx`'s reason: `../wire.ts` dials at module
   *  scope, and the frame that mounts this already holds it. */
  readonly changing: Accessor<boolean>
  /** Whether the outage card is up (`./freeze.ts`'s `frozen`): it owns
   *  the page while it is, and this card is down. */
  readonly outage: Accessor<boolean>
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
  const up = createMemo(() => !props.outage() && (props.changing() || holding()))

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
        if (!(event instanceof KeyboardEvent && browsers(event))) event.preventDefault()
        if (release !== undefined || !begins(event)) return
        setDropped(true)
        setHolding(true)
        release = setTimeout(() => setHolding(false), DROPPED_HOLD_MS)
      }
      const types = [...BEGINNING, ...TRAILING, "keydown"] as const
      for (const type of types) window.addEventListener(type, stop, true)
      return () => {
        for (const type of types) window.removeEventListener(type, stop, true)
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
