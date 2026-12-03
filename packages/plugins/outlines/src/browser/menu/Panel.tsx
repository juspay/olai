import { createAfterGesture } from "@olai/web/client/after-gesture.ts"
import { focusMenuAfterMount, RetainedContent } from "./RetainedContent.tsx"
import { useShown } from "olai-plugin-navigation/routing"
import { PAGE_SUBJECT } from "olai-plugin-navigation/contract"
import { useHere } from "olai-plugin-navigation/routing"
/**
 * What is INSIDE the open panel: the list, or the question one verb asks first
 * (`./Confirm.tsx`).
 *
 * It lives in `DropdownMenu.Content`, which Kobalte unmounts when the menu
 * shuts — so `asking` dies with the panel, and a menu closed on Escape and
 * reopened is a menu that is not still asking. That disposal is also the one
 * event in the whole primitive that fires on every close, which is why the
 * caret's way home hangs off it (`onGone`, and `./Dropdown.tsx`'s `handBack`
 * for why Kobalte's own hook cannot be the one to do it).
 *
 * Everything here is Kobalte's `Item` and `Separator` wearing this app's own
 * classes — the library ships none — so this file is the whole of what the
 * `role="menu"` looks like, and `./Dropdown.tsx` is the whole of how it
 * behaves. That is the seam the primitive drew: the two used to be one file
 * and had no reason left to be.
 */
import { MENU_ITEM, MENU_PANEL } from "@olai/ui-primitives/menu.ts"
import { TESTID } from "olai-plugin-outlines/testids"
import { nestedMenus, type NestedMenus } from "./nested.ts"
import { DropdownMenu } from "@kobalte/core/dropdown-menu"
import { createEffect, createSignal, flush, For, onCleanup, Show } from "solid-js"
import { LAYER } from "@olai/web/client/layer.ts"

import { asks, isSub, type MenuAction, type MenuEntry, type MenuSub } from "./action.ts"
import { Confirm } from "./Confirm.tsx"
import { overlayRoot } from "../overlay.ts"

/** What the root panel listens for, handed to each submenu too: a submenu is
 *  portalled beside the panel, not inside it (`./Dropdown.tsx`). */
export interface Gestures {
  readonly onFocusIn: (event: FocusEvent) => void
  readonly onKeyDown: () => void
  readonly onPointerDown: () => void
  readonly onPointerUp: (event: PointerEvent) => void
}

export function Panel(props: {
  readonly actions: ReadonlyArray<MenuEntry>
  readonly onPick: (action: MenuAction) => void | Promise<void>
  readonly onGone: () => void
  readonly gestures: Gestures
  /** The root panel's record of the submenus open under it (`./nested.ts`). */
  readonly nested: NestedMenus
}) {
  const shown = useShown()
  const here = useHere()
  const [asking, setAsking] = createSignal<MenuAction | null>(null)
  onCleanup(() => props.onGone())
  /** The entries as they stand, by the verb each one is for — so cancelling
   *  below can hand the caret back to an ELEMENT rather than look one up by a
   *  selector. Rewritten as the list is redrawn, which is what makes it right
   *  after the swap back from the question. */
  const entries = new Map<string, HTMLElement>()

  /** Backing out of the question, with the caret put back where it was asked
   *  from. The confirm takes the focus when it opens (a panel that swapped its
   *  content under an unmoved focus would leave the keyboard on an element that
   *  is gone), so cancelling has to hand it back — otherwise a person who
   *  opened this menu with the keyboard is returned to the top of the document
   *  and has to walk down the whole page again. The entry being aimed at does
   *  not exist until the list is redrawn, and the menu makes it focusable, and
   *  knows it as one of its items, only as that redraw lands — so the press
   *  lands it (`flush`, Solid's own "apply now" for a handler) and then hands
   *  the caret over. */
  const cancel = (action: MenuAction): void => {
    setAsking(null)
    flush()
    entries.get(action.id)?.focus()
  }

  /**
   * A SUBMENU — `Mark ›`, `More ›`, a plugin's choice — as Kobalte's own `Sub`,
   * so the arrows, Enter, Escape and typeahead walk into and out of it exactly
   * as they walk the list. Its content is portalled into the same overlay the
   * panel is (`../overlay.ts`), at the panel's layer. A verb inside it that
   * asks first swaps the ROOT panel for the question, which takes the submenu
   * down with the list it hung off.
   */
  const Sub = (sub: { readonly entry: MenuSub; readonly nested: NestedMenus }) => {
    const [open, setOpen] = createSignal(false)
    const afterGesture = createAfterGesture()
    let focusOutside = false
    let lastFocused: HTMLElement | undefined
    /** This submenu's own level: the panels opened from inside it. */
    const nested = nestedMenus(sub.nested)
    const focusAfterMount = focusMenuAfterMount(shown)
    const mount = overlayRoot()
    /** The panel's own element, taken from its ref and recorded HERE: a ref
     *  runs with no owner, and the record is held for exactly as long as this
     *  submenu is mounted. */
    const [panel, setPanel] = createSignal<HTMLElement>()
    createEffect(
      () => panel(),
      (el) => {
        if (el === undefined) return
        const drop = sub.nested.record(el)
        return () => { drop() }
      },
    )
    /**
     * WHICH PAGE this panel belongs to, written ONTO the element rather than
     * handed to Kobalte as a prop.
     *
     * It was a spread of the computed key (`PAGE_SUBJECT`), and a spread into
     * a COMPONENT is a source the props merge calls on every key it is asked
     * for — so Kobalte reading any prop of its own in its body (it reads two)
     * read this pane's index with nothing tracking it, once per lookup. The
     * attribute is this file's to write and the element is right here.
     */
    createEffect(
      () => {
        const el = panel()
        return el === undefined ? undefined : { el, subject: String(here()) }
      },
      (at) => {
        if (at === undefined) return
        at.el.setAttribute(PAGE_SUBJECT, at.subject)
      },
    )
    return (
    // `overlap`: on a phone there is no room beside the panel, so the submenu
    // may slide back over it rather than hang off the screen's edge.
    <DropdownMenu.Sub gutter={2} shift={-5} overlap open={open()} onOpenChange={next => {
      if (!shown() || (!next && focusOutside)) return
      if (next) setOpen(true)
      else afterGesture(() => { if (shown() && !nested.holds(document.activeElement)) setOpen(false) })
    }}>
      <DropdownMenu.SubTrigger
        ref={el => entries.set(sub.entry.id, el)}
        class={`${MENU_ITEM} flex items-center justify-between gap-6 data-[expanded]:bg-rule`}
        data-testid={TESTID.nodeMenuItem}
        data-action={sub.entry.id}
        // Opens on its click, which a tap's ghost-eater must leave alone
        // (`./Dropdown.tsx`'s `tappedInPanel`).
        data-opens=""
      >
        <span>{sub.entry.label}</span>
        <span class="text-muted" aria-hidden="true">›</span>
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal mount={mount}>
        <RetainedContent draw={content => <DropdownMenu.SubContent
          ref={(el: HTMLElement) => {
            // On the record of the level that opened it, for as long as this
            // panel is mounted (the effect above).
            setPanel(el)
            // Kobalte preventDefault's its own focus of the first row, and the
            // list's deferred autofocus is a timer the next key can beat.
            // Focusing the row runs its own onFocus, which is what makes the
            // following arrow move off it. A caret already inside the submenu
            // is left where the arrows put it.
            const remembered = lastFocused
            focusAfterMount(el, () => {
              if (remembered?.isConnected) return remembered
              const active = document.activeElement
              if (active !== el && el.contains(active)) return undefined
              const first = el.querySelector('[role="menuitem"]')
              return first instanceof HTMLElement ? first : undefined
            })
          }}
          class={`${MENU_PANEL} ${LAYER.row} pointer-events-auto`}
          data-testid={TESTID.nodeMenuSub}
          data-sub={sub.entry.id}
          aria-label={sub.entry.label}
          onFocusIn={function rememberSubFocus(event: FocusEvent) {
            // Pending writes land first, for the list's own handler after this
            // one (`./Dropdown.tsx`'s `rememberFocus`, kobaltedev/kobalte#826).
            // A named exception, as that one is: it goes when a Kobalte release
            // carries kobaltedev/kobalte#827; it prints FLUSH_IN_EFFECT_CALLBACK
            // when Kobalte moves focus from an effect; and `menu_panel.feature`
            // :58 and :131 fail without it. The function's NAME is how the
            // allowance ledger knows that finding came from here
            // (`@olai/web/solid-diagnostics`).
            flush()
            if (event.target instanceof HTMLElement && event.target.getAttribute("role") !== "menu") lastFocused = event.target
            props.gestures.onFocusIn(event)
          }}
          onFocusOutside={event => {
            event.preventDefault()
            // Kobalte's SubContent calls close even after preventDefault.
            // Keep that synchronous request from closing a retained submenu
            // while its parent content shell restores focus on show.
            focusOutside = true
            queueMicrotask(() => { focusOutside = false })
          }}
          onPointerDownOutside={event => {
            if (nested.holds(event.detail.originalEvent.target)) event.preventDefault()
          }}
          onKeyDown={props.gestures.onKeyDown}
          onPointerDown={props.gestures.onPointerDown}
          onPointerUp={props.gestures.onPointerUp}
        >{content()}</DropdownMenu.SubContent>}>
          <Entries entries={sub.entry.entries} nested={nested} />
        </RetainedContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
    )
  }

  const Entries = (list: { readonly entries: ReadonlyArray<MenuEntry>; readonly nested: NestedMenus }) => (
    <For each={list.entries} keyed={(entry) => entry.id}>
      {(entry) => (
        <>
          {/* The rule between groups, as a `role="separator"` rather than as
              a border on the entry below it: the same 4px above, hairline,
              4px below the `<li>` used to draw, and this way the hover band
              is still exactly the entry. */}
          <Show when={entry().divider}>
            <DropdownMenu.Separator class="my-1 border-t border-rule" />
          </Show>
          <Show when={isSub(entry())} fallback={<Verb action={entry() as MenuAction} />}><Sub entry={entry() as MenuSub} nested={list.nested} /></Show>
        </>
      )}
    </For>
  )

  const Verb = (one: { readonly action: MenuAction }) => {
    const action = () => one.action
    return (
              <DropdownMenu.Item
                ref={el => entries.set(action().id, el)}
                // The classes are this app's own — Kobalte ships no styles —
                // so this is the same box the hand-rolled `<button>` was, in a
                // `role="menuitem"` this time. `data-[highlighted]` is where
                // the entry the KEYBOARD is standing on shows, in the same
                // band a pointer gets: the arrow keys are new here, and a
                // walk nobody can see is not a walk. It JOINS the app's focus
                // ring rather than replacing it — this used to say the
                // opposite, on the strength of a `focus:outline-none` that
                // could never have worked (`@olai/appearance/chrome.css` is
                // unlayered and outranks every utility). A pointer walk gets
                // the band alone, because `:focus-visible` is false for one;
                // a keyboard walk gets both, which is right. The band's own
                // forced-colours answer is in `@olai/ui-primitives/all.css`,
                // where the class it is keyed on lives.
                class={MENU_ITEM}
                data-testid={TESTID.nodeMenuItem}
                data-action={action().id}
                closeOnSelect={!asks(action())}
                onSelect={() =>
                  asks(action()) ? setAsking(action()) : void props.onPick(action())}
              >
                {action().label}
              </DropdownMenu.Item>
    )
  }

  return (
    <Show when={asking()} fallback={<Entries entries={props.actions} nested={props.nested} />}>
      {(action) => (
        <Confirm action={action()} onGo={props.onPick} onCancel={cancel} />
      )}
    </Show>
  )
}
