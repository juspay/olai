/**
 * THE STRIP — the row of tabs in the header, over the pages they hold, on a
 * desktop.
 *
 * The bar's own ground and hairline under it; the tab in front is paper with
 * a rule round its top and sides and none under it, so it paints over the
 * bar's hairline and reads as the top of its page; the others are muted words
 * that take a wash on hover. A press brings a tab forward when it is let go,
 * a drag reorders it with the pane header's threshold and pointer helper, a
 * middle-click closes it, and a
 * right-click opens its menu. `+` opens a front-page tab. A tab says the name
 * of what it holds (`./face.ts`'s `facesOf`: a document by its stem, the way
 * the files sidebar says it) and carries its address in this app's own tip
 * (`@olai/web`'s `client/Tip.tsx`) AND in its own accessible name, since a
 * tip answers a pointer and nothing else; the menu copies that address.
 *
 * It draws the list and nothing else: every verb is `tabs.state`'s.
 */
import { createEffect, createMemo, createSignal, For, Loading, Show } from "solid-js"
import { createMembership } from "@olai/ui-primitives/membership.ts"

import { DOT } from "@olai/web/client/readout.ts"
import { createDrags } from "@olai/web/client/pointer.ts"
import { SHOWN_WITHOUT_HOVER } from "@olai/ui-primitives/touch.ts"
import type { Navigation } from "olai-plugin-navigation/contract"
import { LAYER } from "@olai/web/client/layer.ts"
import type { MenuOpening } from "@olai/web/client/menu-focus.ts"
import { contextMenuKey } from "./menuKey.ts"
import { Tip } from "@olai/web/client/Tip.tsx"
import { HOME_ROUTE } from "olai-plugin-navigation/routes"
import { lone } from "olai-plugin-navigation/workspace"
import { TAB, TAB_BEHIND, TAB_FRONT } from "olai-plugin-layout/tab"

import type { Tab, TabsState } from "./contract.ts"
import { createFaces, glyphOf } from "./face.ts"
import { PointMenu } from "./chunk.ts"
import { TESTID } from "./testids.ts"

/** How far a press on a tab travels before it is a drag — the pane header's. */
const DRAG_PX = 8

export function Strip(props: { readonly tabs: TabsState; readonly router: Navigation }) {
  const tabs = props.tabs
  const [menu, setMenu] = createSignal<{ readonly id: string; readonly x: number; readonly y: number; readonly opening: MenuOpening } | null>(null)
  const [lifted, setLifted] = createSignal<string | null>(null)
  /** Where a carried tab would land: the tab it is over, while it travels. */
  const [over, setOver] = createSignal<{ readonly id: string; readonly side: "before" | "after" } | null>(null)
  let row: HTMLDivElement | undefined
  // One gesture at a time, torn down with the strip — a strip removed
  // mid-drag (the row switched off, the breakpoint crossed) leaves no window
  // listener and no selection guard behind.
  const drags = createDrags()

  /** The index a tab carried from `from` lands at, for a pointer at `x`. */
  const landingAt = (x: number, from: number): number => {
    const faces = row === undefined ? [] : [...row.querySelectorAll(`[data-testid="${TESTID.tabsTab}"]`)]
    const hit = faces.findIndex((face) => {
      const box = face.getBoundingClientRect()
      return x >= box.left && x <= box.right
    })
    if (hit >= 0) return hit
    return x < (faces[0]?.getBoundingClientRect().left ?? 0) ? 0 : Math.max(from, faces.length - 1)
  }

  /** Every tab's name and tooltip, read together: a name shared by two
   *  different pages is spelled out on both (`./face.ts`). */
  const faces = createFaces(props.router.routes, tabs.tabs)

  /** The tab's address as a link somebody can paste. A clipboard the browser
   *  refuses (plain http to another machine is the usual one) is not
   *  swallowed: the address is handed over to copy by hand instead. Inside a
   *  `then` because plain http does not refuse with a rejected write — it has
   *  no `navigator.clipboard` at all, and the call throws before any promise
   *  exists for a `catch` to hang on. */
  const copyAddress = (id: string): void => {
    const href = tabs.tabs().find((tab) => tab.id === id)?.href
    if (href === undefined) return
    const url = new URL(href, location.href).href
    Promise.resolve().then(() => navigator.clipboard.writeText(url)).catch(() => {
      window.prompt("Couldn't copy the address. Copy it from here:", url)
    })
  }

  // The tab in front is kept in view when it CHANGES — a chord or a new tab can
  // bring one forward that the strip has scrolled past. Only the strip's own
  // row scrolls, sideways: `scrollIntoView` could also move ancestor scroll
  // containers despite the strip being pinned, and the front id is compared so a
  // navigation inside the tab (which rewrites its record) moves nothing.
  const isFront = createMembership(() => [tabs.front()])
  const lifting = createMembership(() => [lifted()])
  const front = createMemo(() => tabs.front())
  createEffect(front, (id) => {
    queueMicrotask(() => {
      if (row === undefined || !row.isConnected) return
      const face = row.querySelector<HTMLElement>(`[data-tab-id="${CSS.escape(id)}"]`)
      if (face === null) return
      const left = face.offsetLeft - row.offsetLeft
      if (left < row.scrollLeft) row.scrollLeft = left
      else if (left + face.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = left + face.offsetWidth - row.clientWidth
    })
  }, { name: "strip.follow" })

  // A PRESS THAT DOES NOT TRAVEL brings the tab forward when it is let go, not
  // when it goes down: the page coming back asks for its old scroll position,
  // and that request stands down for the reader's own pointerdown — which the
  // one still being dispatched would be.
  const press = (event: PointerEvent, tab: Tab) => {
    if (event.button !== 0) return
    if ((event.target as HTMLElement).closest("button")) return
    const from = tabs.tabs().findIndex((one) => one.id === tab.id)
    let moved = false
    drags.start(event, {
      threshold: DRAG_PX,
      onStart: () => {
        moved = true
        setLifted(tab.id)
      },
      onMove: (move) => {
        const to = landingAt(move.clientX, from)
        const target = tabs.tabs()[to]
        setOver(to === from || target === undefined ? null : { id: target.id, side: to < from ? "before" : "after" })
      },
      onEnd: (up) => {
        setLifted(null)
        setOver(null)
        if (up === null) return
        if (!moved) return tabs.show(tab.id)
        const to = landingAt(up.clientX, from)
        if (to !== from) tabs.reorder(from, to)
      },
    })
  }

  return (
    <div data-testid={TESTID.tabsStrip} class="flex h-full items-end gap-1 pl-1.5 pr-1">
      <div ref={row} role="tablist" aria-label="Open tabs"
        class="flex h-full min-w-0 flex-1 items-end gap-0.5 overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
        <For each={tabs.tabs()} keyed={(tab) => tab.id}>{(tab, index) => {
          const front = () => isFront(tab().id)
          const href = createMemo(() => tab().href)
          const glyph = createMemo(() => glyphOf(props.router.routes, href()))
          const face = createMemo(() => faces().get(tab().id), { equals: (a, b) => a?.title === b?.title && a?.tip === b?.tip })
          const title = () => face()?.title ?? tab().title
          const dot = () => tabs.dotted().get(tab().id)
          const isLifted = () => lifting(tab().id)
          const drop = () => (over()?.id === tab().id ? over()!.side : undefined)
          /** WHAT THE TAB IS CALLED, to a reader who is not looking at it: the
           *  words it draws, the mark it wears, and the ADDRESS it holds —
           *  which the strip truncates at 14rem and used to keep in a `title`,
           *  where only a pointer could ask for it. The tip says the address
           *  too, but a tip is drawn `role="presentation"` and reaches nobody
           *  who does not hover, and the strip must go on DRAWING no address
           *  of its own, so this is a name rather than hidden words. */
          const said = () =>
            [title(), dot()?.label, face()?.tip ?? tab().href]
              .filter((one): one is string => one !== undefined && one !== "")
              .join(", ")
          return (
            <Tip text={face()?.tip ?? tab().href} layer={LAYER.over}>
              <div
                role="tab"
                aria-selected={front() ? "true" : "false"}
                aria-label={said()}
                tabindex={front() ? 0 : -1}
                data-testid={TESTID.tabsTab}
                data-tab={String(index())}
                data-tab-id={tab().id}
                data-tab-front={front() ? "true" : undefined}
                data-href={tab().href}
                data-lifted={isLifted() ? "true" : undefined}
                data-drop={drop()}
                // EVERY TAB THE SAME WIDTH, up to a cap: a title that changes
                // (a page naming itself as it arrives) must not move its
                // neighbours along the strip. Shorter than the bar and
                // standing on its foot, so the front tab's paper meets the page.
                // The shape is the frame's one tab (`olai-plugin-layout/tab`);
                // a tab behind here also takes a wash on hover.
                class={[`${TAB} group/tab relative flex h-[2.125rem] min-w-[5rem] flex-1 basis-0 cursor-default select-none items-center gap-1.5 whitespace-nowrap pl-3 pr-1`, {
                  [TAB_FRONT]: front(),
                  [`${TAB_BEHIND} hover:bg-ink/5`]: !front(),
                  "opacity-40": isLifted(),
                }]}
                draggable="false"
                onPointerDown={(event) => press(event, tab())}
                onMouseDown={(event) => { if (event.button === 1) event.preventDefault() }}
                onAuxClick={(event) => {
                  if (event.button !== 1) return
                  event.preventDefault()
                  tabs.close(tab().id)
                }}
                onContextMenu={(event) => {
                  event.preventDefault()
                  // THE CHUNK FIRST, THEN THE MENU (`./chunk.ts`). Put up
                  // before its module was in hand, the panel's boundary drew
                  // its fallback for the length of one fetch and took it away
                  // again — a flicker, which Solid counts (FALLBACK_FLASH).
                  // The press asks for the chunk; the panel goes up when there
                  // is something to draw in it.
                  const at = {
                    id: tab().id, x: event.clientX, y: event.clientY,
                    // The context-menu key (and Shift+F10) is the one
                    // `contextmenu` with no button — `button` −1, where the
                    // mouse's right-click says 2 (`./menuKey.ts` holds the
                    // measurement). Only that one wants the first entry.
                    opening: contextMenuKey(event) ? "first" as const : "pointer" as const,
                  }
                  void PointMenu.preload().then(() => setMenu(at))
                }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                    event.preventDefault()
                    tabs.step(event.key === "ArrowRight" ? 1 : -1)
                  }
                }}
              >
                {/* WHERE THE CARRIED TAB WOULD LAND, drawn on the tab it is over. */}
                <Show when={drop()}>{(side) =>
                  <span aria-hidden="true" class={["pointer-events-none absolute inset-y-1.5 w-0.5 rounded-full bg-accent",
                    { "-left-0.5": side() === "before", "-right-0.5": side() === "after" }]} />
                }</Show>
                <span aria-hidden="true" class="shrink-0 text-caption opacity-70">{glyph()}</span>
                <span data-testid={TESTID.tabsTitle} class="min-w-0 flex-1 truncate">{title()}</span>
                <Show when={dot()}>{(mark) =>
                  <span data-testid={TESTID.tabsDot} data-tab-dot="true" role="img" aria-label={mark().label} class={`${DOT} ${mark().paint}`} />
                }</Show>
                {/* THE × IS THE FRONT TAB'S ALWAYS and the others' on hover —
                    a strip of eight tabs each wearing a close button is eight
                    invitations to lose a page. On a touch screen there is no
                    hover to make the offer with, and this strip is drawn
                    wherever the window is wide enough for it: a tablet in
                    landscape had a row of tabs it could only close through the
                    long-press menu. `SHOWN_WITHOUT_HOVER` is the one rule for
                    that (`@olai/ui-primitives`), and it leaves the pointer's
                    strip exactly as it was. */}
                <Tip text="Close tab" layer={LAYER.over}>
                  <button
                    type="button"
                    data-testid={TESTID.tabsClose}
                    aria-label={`Close ${title()}`}
                    class={[`flex size-5 shrink-0 items-center justify-center rounded-control text-body leading-none text-muted hover:bg-ink/10 hover:text-ink focus-visible:opacity-100 group-hover/tab:opacity-100 ${SHOWN_WITHOUT_HOVER}`,
                      { "opacity-0": !front() }]}
                    onClick={(event) => {
                      event.stopPropagation()
                      tabs.close(tab().id)
                    }}
                  >×</button>
                </Tip>
              </div>
            </Tip>
          )
        }}</For>
      </div>
      <Tip text="New tab" layer={LAYER.over}>
        <button
          type="button"
          data-testid={TESTID.tabsNew}
          aria-label="New tab"
          class="flex size-6 shrink-0 items-center justify-center self-center rounded-control text-muted hover:bg-ink/5 hover:text-ink"
          onClick={() => tabs.open(lone(HOME_ROUTE))}
        >+</button>
      </Tip>
      <Show when={menu()} keyed>{(open) =>
        <Loading><PointMenu x={open.x} y={open.y} label="Tab menu" opening={open.opening} close={() => setMenu(null)} entries={[
          { label: "Duplicate tab", run: () => tabs.duplicate(open.id) },
          { label: "Close other tabs", run: () => tabs.closeOthers(open.id) },
          { label: "Copy address", run: () => copyAddress(open.id) },
          { rule: true },
          { label: "Close", run: () => tabs.close(open.id) },
        ]} /></Loading>
      }</Show>
    </div>
  )
}
