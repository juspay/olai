/**
 * THE APP, FROZEN — one overlay over everything, drawn exactly while a
 * question cannot reach the server.
 *
 * The human's ruling (`https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/vault-in-browser.md` §5b): "the app
 * freezes with an offline overlay." It is the "live or nothing" doctrine —
 * this app ships no service worker, because a cached shell shows outlines that
 * have stopped being true — carried to the end it was always headed for. The
 * browser used to hold the whole vault, so a dead wire only paused UPDATES and
 * the page could go on answering out of its local copy. It answers nothing for
 * itself any more: navigation, search, the filter, tag completion, the shelf
 * are all questions now, so a page left interactive under a dead socket is a
 * page of doors that pretend. There are no half-alive pages here.
 *
 * ## When it is up
 *
 * Exactly while `./reaching.ts` says a question cannot be asked — `connecting`,
 * `reconnecting`, `retired` — and the readout's `presentingDown` says the
 * down-state has been down long enough to present; that is the same predicate
 * the doors that ask questions consult, not a second list of state names kept
 * in step by hand. `live` and `degraded` are NOT frozen: a degraded readout
 * means a subscription riding the socket stopped, so the wire still carries a
 * question, and the pill already names what stopped in its own words. The
 * first dial presents through the same window as any other down state — it is
 * the same fact (there is nowhere to send anything yet), and §5b names
 * `connecting` as one of the three the overlay draws its words from.
 *
 * ONE OF THE THREE IS HELD BACK, and only the drop nobody asked for. The
 * readout carries `presentingDown` — kolu's grace-windowed "not live"
 * (kolu#2312) — so a drop the wire heals in well under a second never presents
 * the card, and `retired` presents at once. The page's FIRST composition — the
 * page loading its plugins — is the exception (`wire.ts`'s `rosterChanging`,
 * handed in only until the page has followed its first roster): it freezes
 * IMMEDIATELY, and that is load-bearing, not conservative, because the freeze
 * is also the owner of the keyboard hand-back ({@link handBackFocus}).
 *
 * A PLUGIN CHANGE AFTER THAT IS NOT THIS CARD'S: `./PluginChange.tsx` says it,
 * in its own words, and a plugin change no longer urges this card. A change
 * that moves no surface keeps the socket it has. One that does replaces it,
 * and the standing socket keeps serving until its replacement is OPEN
 * (kolu's `conn.redial`), so the readout never reads `reconnecting` for a
 * plugin change; the moved plugin's own feeds starting again may read
 * `degraded` for that moment, which is not this card's news. Any other drop
 * is graced: it presents this card only if it outlasts the grace, and then
 * it reads `Connection lost`. The DOORS disagree with the overlay on purpose:
 * `./reaching.ts` stays instantaneous, because a question sent down a socket
 * that is going is a question wasted, while a full-screen alarm for a short
 * blink is noise — two clocks for two costs.
 *
 * DISMISSAL IS ONLY THE WIRE COMING BACK. There is no close button, `Escape`
 * is refused (`onCancel`), and nothing under it can take a keystroke. The one
 * state that has something else to offer is `retired` — the server that served
 * this page has been replaced, so no reconnect is ever coming and the recovery
 * is a reload — and that offer is made HERE rather than on a screen of its
 * own, which is what this file replaces (`Restarted.tsx`, deleted with it).
 *
 * ## The words are the pill's
 *
 * Every sentence on it comes from `./status.ts`'s `lookOf`, which is what the
 * connection pill in the header says. Two wordings of one wire are two claims
 * free to disagree, and this app already had that bug once, on a hand-kept
 * list of terminal states. What is this file's own is the one line about the
 * FREEZE ({@link FROZEN}) — a fact about the app rather than about the socket,
 * and the only thing the pill has no reason to say.
 *
 * ## Why a `<dialog>`, and why it spells no layer
 *
 * "Nothing underneath is interactive" is the modal dialog's contract, and the
 * browser is the only thing that can actually keep it. `showModal()` puts this
 * in the TOP LAYER — above every stacking context on the page, including the
 * panels that portal to `document.body` and open at `LAYER.over` — makes the
 * whole rest of the document inert (no pointer, no focus, no tab stop, nothing
 * for a screen reader to wander into), and puts focus in here. A `z-index`
 * cannot make that claim: `../layer.ts`'s table orders the page's own stack,
 * and a menu portalled to the body AFTER this mounted would sit at the same
 * number and paint over it, which is exactly the hole a freeze may not have.
 * IT IS NO LONGER THE ONLY ONE UP THERE, and that is the half of this worth
 * reading twice. The ⌘K palette and the shortcuts sheet it opens are modal
 * dialogs too, for their own reasons, and the top layer stacks in the order
 * it was ENTERED — so a palette opened after this card would stand over the
 * freeze. It cannot be: a chord is swallowed while this is up and the page
 * under it is inert, and nothing else in this client opens a modal without a
 * gesture or a message. `../layer.ts` argues that in full beside its table,
 * and `../claims.test.ts` sweeps who may call `showModal` at all.
 *
 * No fallback for a browser without `showModal`, deliberately: this app's
 * support floor (`@olai/appearance`'s `chrome.css` states it) is already
 * years above the dialog's (Safari 15.4, March 2022). A guard here would be a
 * branch nothing this app runs in can take, drawing a half-freeze in the name
 * of a browser that cannot render the page anyway.
 *
 * The one thing the top layer does not cover is a listener on the WINDOW: an
 * inert element cannot be pressed, but a global chord is not pressed on an
 * element (`../keys.ts`'s chords are heard on the window, and ⌘Z would fire an
 * edit into a socket that is not there). So the freeze swallows keys at the
 * capture phase for as long as it is up — `stopPropagation` and never
 * `preventDefault`, so the reload button on this card still activates on
 * `Enter` while every listener under it hears nothing.
 */
import { TESTID } from "@olai/web/client/testids.ts"
import { reloadForUpdate } from "@kolu/surface-app/lifecycle"
import { createEffect, createMemo, onCleanup, Show, type Accessor } from "solid-js"
import type { LinkEvent } from "@olai/log/link"

import { handBackFocus, withOfflineFocus, type FocusMemory } from "./focus.ts"
import { reachable } from "./reaching.ts"
import { frozenLookOf, isFrozen, type SurfaceReadout } from "./status.ts"
import { Reload } from "../Reload.tsx"

/** THE FREEZE, as the frame holds it — what the outage card paints, and what
 *  the plugin card (`./PluginChange.tsx`) steps aside for: while the outage
 *  card is up it owns the page, its Reload included. */
export interface Freeze {
  /** The down was this page's own first composition (see {@link createFreeze}). */
  readonly urged: Accessor<boolean>
  /** The outage card is up. */
  readonly frozen: Accessor<boolean>
}

/**
 * The freeze, as one bit — the reachability rule, read from the one module
 * that holds it, so the overlay and the doors cannot disagree about whether the
 * wire carries a question. Made by the frame that mounts both cards, under its
 * owner, so each card reads the same answer.
 *
 * MEMOS, because the effects that read them are the whole of what they drive
 * and what they are derived from moves far more often than they do: a readout
 * carries the ATTEMPT COUNT while the wire is reconnecting, so a plain
 * function had the effects tracking every field of it — and one unregistered
 * and re-registered the window's keydown swallower on every attempt,
 * mid-freeze, for a boolean that had not moved
 * (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/reactivity-after-the-flip.md §4.1).
 *
 * The RULE lives in `./status.ts`'s `isFrozen`, so the test that holds the
 * grace honest reads the same predicate the overlay paints. It is the
 * READOUT's `presentingDown` (kolu#2312) plus the latch below — no local
 * `gracedDown`, no list of the states that are graced here.
 *
 * TWO KINDS OF DOWN, and only one is held back:
 *
 *   - the page's first composition is a KNOWN, SELF-INFLICTED down
 *     (`rosterChanging`, handed in only until the page has followed its first
 *     roster). The page must be frozen for the whole of it — that is also
 *     what makes the keyboard hand-back ({@link handBackFocus}) belong to it.
 *   - a drop nobody asked for is the readout's own bit: the framework holds
 *     the card back until the down-state has PRESENTED
 *     (`DISCONNECT_OVERLAY_GRACE_MS`), so the half-open watchdog recovering
 *     or a Wi-Fi roam never flashes it.
 *
 * The urging is LATCHED for the WHOLE down: `rosterChanging` goes false when
 * the composition resolves, which can be a moment before the readout says
 * `live`; without the latch the overlay would close that moment and reopen if
 * the grace had not elapsed. Cleared only when the wire is reachable again.
 * Derived, latch and all: the answer is the composition's news over the one
 * the memo last gave. Nothing writes it.
 *
 * The doors that ask questions keep reading `reachable` instantaneously
 * (`./reaching.ts`), which is the half of the split worth keeping: a call and
 * a full-screen alarm want different patience.
 */
export const createFreeze = (readout: Accessor<SurfaceReadout>, rosterChanging: Accessor<boolean>): Freeze => {
  const urged = createMemo<boolean>((was = false) =>
    reachable(readout()) ? false : rosterChanging() || was
  )
  const frozen = createMemo(() => isFrozen(readout(), urged()))
  return { urged, frozen }
}

export function Offline(props: {
  readonly readout: SurfaceReadout
  readonly memory: FocusMemory
  /** The freeze this card paints ({@link createFreeze}), made by the frame
   *  that mounts it beside the plugin card. */
  readonly freeze: Freeze
  /**
   * SAY THE CARD in the connection's diary: up, which state put it there,
   * whether this page's roster change urged it, and how long it stayed. An
   * operation passed in rather than the diary imported: the diary is
   * `../wire.ts`'s, which dials at module scope, and the frame that mounts
   * this component already holds the operation (`connectionCard`).
   */
  readonly card: (card: Extract<LinkEvent, { readonly _tag: "Card" }>) => void
}) {
  let overlay!: HTMLDialogElement
  const urged = props.freeze.urged
  const frozen = props.freeze.frozen
  /** The hand-back in progress, if any. ONE at a time: it is cancelled before a
   *  new one starts, when the freeze goes back up, and when this component
   *  leaves — the three ways a frame could otherwise outlive the dialog that
   *  started it, or a second hand-back could run underneath the first. */
  let handing: (() => void) | undefined
  const stopHanding = () => { handing?.(); handing = undefined }
  onCleanup(stopHanding)
  const look = () => frozenLookOf(props.readout)

  // WHAT THE CARD SAYS, handed in from the compute below. An apply is
  // untracked, so the status and the urging read there were the ones standing
  // when the effect was created — a card raised by a later drop said the first
  // drop's words. The card that went up is remembered, so the line for it
  // coming down says which card it was and how long it stayed, not the readout
  // it lifted into.
  let up: { readonly at: number; readonly status: string; readonly urged: boolean } | undefined
  const cardUp = (words: { readonly status: string; readonly urged: boolean }) => {
    up = { at: Date.now(), status: words.status, urged: words.urged }
    props.card({ _tag: "Card", shown: true, status: up.status, urged: up.urged })
  }
  const cardDown = () => {
    if (up === undefined) return
    props.card({ _tag: "Card", shown: false, status: up.status, urged: up.urged, after: Date.now() - up.at })
    up = undefined
  }

  // OPENING IS A CALL, not a class: the top layer is only entered through
  // `showModal`, and the inertness of everything else comes with it. Guarded on
  // `open` because a second call on an open dialog throws.
  createEffect(
    // EVERY READ THE APPLY NEEDS: the freeze itself, and the two words a card
    // raised in this run would carry. `status` rather than the whole readout,
    // so the attempt count a reconnect carries does not re-run this.
    () => { return { freeze: frozen(), status: props.readout.status, urged: urged() } },
    ({ freeze, status, urged: wasUrged }) => {
      if (freeze) {
        // THE KEYBOARD IS TAKEN AGAIN: a hand-back still waiting on the last
        // freeze is over — the dialog it was for is up again.
        stopHanding()
        if (!overlay.open) {
          withOfflineFocus(() => overlay.showModal())
          cardUp({ status, urged: wasUrged })
        }
        return
      }
      // The wire came back. Closing hands focus back to whatever had it when
      // the freeze began: the browser restores it when nothing moved the caret
      // first, and `./focus.ts` hands it back when something did — a control
      // the roster froze goes `disabled` under the caret, which is a blur the
      // browser makes, and the dialog that opens after it would otherwise
      // record the <body> as the focus it took and restore the caret to the
      // top of the document. "The page resumes" is then true for a reader who
      // was mid-row, not only for the pixels.
      if (overlay.open) {
        overlay.close()
        stopHanding()
        handing = handBackFocus(props.memory)
        cardDown()
      }
    },
  )

  // THE CHORDS, for as long as the freeze is up. Capture on the window, which
  // is ahead of every listener in this client (`../keys.ts`'s global layer, the
  // palette's, the outline's bulk keys, the completion menus): they are heard
  // on the window and on the document, and an inert page does not silence a
  // listener that was never on an element.
  createEffect(
    () => frozen(),
    (freeze) => {
      if (!freeze) return
      const swallow = (event: KeyboardEvent) => event.stopPropagation()
      window.addEventListener("keydown", swallow, true)
      return () => window.removeEventListener("keydown", swallow, true)
    },
  )

  return (
    <dialog
      ref={overlay}
      // No `z-*` of any kind, and that is the point — see the header. The
      // backdrop is the dim, painted by the browser over the whole viewport
      // including the app bar, and the box is the card.
      //
      // `focus:outline-none` because `showModal` FOCUSES this: with no reload
      // button on it the dialog itself takes the focus, and a focus ring drawn
      // around a card nobody navigated to reads as a border somebody chose.
      // The focus itself is kept — it is half of what makes the page under this
      // unreachable by keyboard. (It works here, unlike on the controls that
      // used to spell it: the app's ring selects buttons, links and fields,
      // and a `<dialog>` is none of those — `@olai/appearance/chrome.css`.)
      //
      // THE EDGE IS A `border`, NOT A `ring`, for the reason `../readout.ts`'s
      // panel box states at length: `ring-1` is a `box-shadow`, Windows High
      // Contrast REMOVES box-shadows, and this card would be a slab of
      // `Canvas` over a `Canvas` page — with its `shadow-overlay` gone too and
      // the backdrop's own black repainted — at exactly the moment the app is
      // trying to tell somebody it has lost the wire. A border's colour is
      // forced, not deleted. `rule/40` goes with it: a hairline tuned to be
      // half-there is not the thing to measure a system palette against.
      class="m-auto max-w-sm rounded-surface border border-rule bg-panel px-6 py-5 text-ink shadow-overlay focus:outline-none backdrop:bg-black/60"
      data-testid={TESTID.offline}
      // WHICH state froze it, for a test and for whoever is reading the DOM —
      // the same attribute and the same values the pill publishes
      // (`./Indicator.tsx`), because it is the same fact and a scenario should
      // not have to learn two spellings of it.
      data-connection={props.readout.status}
      // `Escape` closes a dialog by default. Not this one: the only thing that
      // dismisses the freeze is the wire coming back, and a page that could be
      // uncovered by a keystroke would be interactive underneath again with
      // nothing to answer it.
      onCancel={(event) => event.preventDefault()}
    >
      <h2 class="m-0 mb-1 text-title font-bold">{look().title}</h2>
      <Show when={look().line}>
        {(line) => <p class="m-0 text-body text-muted">{line()}</p>}
      </Show>
      {/* The recovery, where there is one. `needsReload` rides the readout
          (kolu#2160) rather than being re-derived from a list of terminal
          states kept here by hand — the hand-kept list is what once drew
          "reconnecting…" over a page that never would. */}
      <Show when={props.readout.needsReload}>
        <div class="mt-4">
          <Reload onReload={reloadForUpdate} />
        </div>
      </Show>
    </dialog>
  )
}
