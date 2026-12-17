/**
 * The pane list, as a row of pages or a strip of tabs.
 *
 * On a desktop the workspace is columns: each pane is the full page
 * component (`./PageView.tsx`), a divider between them resizes, a pane
 * below the minimum width collapses to a labelled rail (click expands —
 * collapse and close are different verbs), and dragging a header reorders.
 * On a narrow screen the same list projects to a tab strip over one
 * column. The URL is the list either way (`../workspace.ts`).
 *
 * One pane is a plain page: no header, no mark, no rail. Closing the
 * second-to-last returns to that.
 *
 * A split draws no boxes. Each pane keeps one quiet line on paper — its page's
 * name and a close button — and the pane with the caret is marked by a 2px
 * accent edge along its top and its name in ink.
 */
import { TESTID } from "olai-plugin-layout/testids"
import type {Navigation} from "olai-plugin-navigation/contract"
import { createSignal,createMemo,createEffect,createRenderEffect,For,onCleanup,onSettled,Show,untrack } from "solid-js"
import { createMembership } from "@olai/ui-primitives/membership.ts"

import { TARGET_BOX } from "@olai/ui-primitives/touch.ts"
import { LAYER, WITHIN } from "@olai/web/client/layer.ts"
import { drag as pointerDrag } from "@olai/web/client/pointer.ts"

import { PaneProvider } from "olai-plugin-navigation/pane"
import { RouterProvider, ShownProvider, useRouter } from "olai-plugin-navigation/routing"
import {
flexOf,
isLone,
panesOf,
type Pane,
} from "olai-plugin-navigation/workspace"
import { desktop, phoneTabsClaim } from "../layout/live.ts"
import { SHELL_LONE,SHELL_SPLIT } from "../layout/sheet.ts"
import { sameList } from "@olai/web/client/same.ts"
import { QUIET_AT_REST } from "../layout/entry.ts"
import { TAB, TAB_BEHIND, TAB_FRONT } from "../layout/tab.ts"
import { PANE_RAIL_PX,snap } from "./geometry.ts"
import { nodeChatTitle } from "@olai/format"
import { nameOf } from "../routing.ts"

/** A pane's name. A node page's title is read from the page it is drawing,
 *  and a title written as one markdown link goes by its label (the rule a
 *  row is called by everywhere); everything else keeps navigation's name. */
const titleOfPane = (router: ReturnType<typeof useRouter>, index: number, route: Parameters<typeof nameOf>[0]): string => {
  const title = router.info(index)?.title
  if (title === undefined) return nameOf(route)
  const label = nodeChatTitle(title)
  return label === title ? nameOf(route) : label
}

export { PANE_MIN_PX,PANE_RAIL_PX } from "./geometry.ts"

/** Layout owns hosts, navigation owns lane state. Visibility never replaces a
 * host or its page; a lane leaving the declared list is the disposal boundary. */
export function Panes() {
  const nav = useRouter() as Navigation
  return <For each={nav.lanes()}>{lane =>
    <RouterProvider router={lane}>
      <LanePanes page={nav.page} />
    </RouterProvider>
  }</For>
}

/** The gestures that end a restore in flight: a reader who has taken the page
 *  over owns where it is (`olai-plugin-navigation`'s `scroll.ts`, the same
 *  discipline and the same list). */
const TAKEOVER = ["wheel", "touchstart", "keydown", "pointerdown"] as const

function LanePanes(props: { readonly page: Navigation["page"] }) {
  const router = useRouter()
  const columns = createMemo(() => router.split() && desktop())
  const focused = createMembership(() => [router.focusIndex()])
  let host: HTMLDivElement | undefined
  /** The box this lane had while it was last on screen — a PLAIN value, not a
   *  signal. It is a measurement, and where it goes is this element's own
   *  style: written through a signal, the lane's style binding painted the
   *  hidden lane at the box it had two hides ago and corrected it a flush
   *  later. Kept only while it is a real box, so a lane hidden before it was
   *  ever laid out stays where the last good read put it. */
  let laneBox: DOMRect | undefined
  /** The four the freeze owns; everything else about being hidden is in the
   *  style below, where it is a function of `visible()` alone. */
  const FROZEN = ["left", "top", "width", "height"] as const
  /** Pin a hidden lane where it was, or hand the four back when it returns. */
  const holdBox = (shown: boolean): void => {
    if (host === undefined) return
    if (shown) {
      for (const name of FROZEN) host.style.removeProperty(name)
      return
    }
    const box = host.getBoundingClientRect()
    if (box.width > 0 && box.height > 0) laneBox = box
    // A LANE THAT WAS NEVER ON SCREEN has no box of its own to keep: it stands
    // where the lanes stand — the nearest enclosing element that has a box, as
    // a wrapper that is only `display: contents` has none.
    const standing = (): DOMRect | undefined => {
      let stands = host?.parentElement ?? null
      while (stands !== null && stands.getBoundingClientRect().width === 0) stands = stands.parentElement
      return stands?.getBoundingClientRect()
    }
    const at = laneBox ?? standing()
    host.style.left = `${at?.x ?? 0}px`
    host.style.top = `${at?.y ?? 0}px`
    host.style.width = `${at?.width ?? 0}px`
    host.style.height = `${at?.height ?? 0}px`
  }
  const scrolls = new Map<HTMLElement, Scroll>()
  let alive = true
  onCleanup(() => { alive = false; scrolls.clear() })
  // Read positions and the lane box before hiding its contents. Restore after
  // it has geometry, before transcript followers perform their next-frame jump.
  const visible = router.shown
  /**
   * WHETHER THIS LANE HAS BEEN IN FRONT. `content-visibility: hidden` keeps
   * the rendering a lane already has, which is what makes bringing a visited
   * tab back cheap — and a lane built hidden, a tab that was never in front
   * (a split restored from the address, with another tab in front), has none:
   * skipped from birth, its
   * first time in front laid the whole page out under the press. So until a
   * lane has been in front once it is hidden by `visibility` alone, which the
   * browser still lays out — its pages, and every row that arrives in them
   * while it waits — and its contents are skipped only after that.
   */
  const seen = createMemo<boolean>((was = false) => was || visible(), { name: "lane.seen" })
  /**
   * ...AND WHETHER WHAT IT HOLDS HAS BEEN LAID OUT, said on the lane's own
   * element as `data-laid-out`: at once for a lane that has been in front, and
   * for one built hidden, once the browser has laid its content out with
   * something in it. A `ResizeObserver` reports a box after layout, so this is
   * the layout having happened rather than a count of frames.
   */
  const [measured, setMeasured] = createSignal(false)
  // The watch lives while the lane has not been in front, and goes when it
  // has: from then on the lane is laid out by being shown.
  createEffect(seen, (shown) => {
    if (shown || row === undefined) return
    // PINNED AGAIN, NOW THAT IT IS IN THE DOCUMENT. The element's ref runs
    // before the lane is inserted, when it has no parent to stand where, so
    // a lane born hidden was pinned at nothing and laid out at nothing.
    holdBox(false)
    const watch = new ResizeObserver((boxes) => {
      if (boxes.some((box) => box.contentRect.height > 0)) setMeasured(true)
    })
    watch.observe(row)
    return () => watch.disconnect()
  }, { name: "lane.measured" })
  // WHETHER THIS LANE IS IN FRONT is read where it is used: by the render
  // effect's first function, and by the restore's microtask and the element's
  // ref when they run — a read at the event, the same age as any copy of it
  // would be, and with no copy to fall a flush behind.
  createRenderEffect(visible, shown => {
    holdBox(shown)
    if (!shown) {
      for (const host of scrolls.keys()) scrolls.set(host, readScroll(host))
    }
  }, { name: "lane.leaving" })
  createEffect(visible, shown => {
    if (shown) queueMicrotask(() => {
      if (!alive || !visible()) return
      for (const [host, at] of scrolls) restoreScroll(host, at)
    })
  }, { name: "lane.restore" })
  let row: HTMLDivElement | undefined
  const [live, setLive] = createSignal<ReadonlyArray<number> | undefined>()
  const grow = createMemo(
    () => live() ?? flexOf(router.panes().map(pane => ({ route: pane.route(), width: pane.width() }))),
    // A fresh array of the same shares is the same layout: without this every
    // pane's `flex-grow` binding re-runs whenever anything upstream moves.
    { equals: sameList, name: "lane.grow" },
  )
  /**
   * EACH TAB KEEPS ITS OWN PLACE — the phone's half of what a column gets for
   * free.
   *
   * A split below `md` is one strip of tabs over one page, and the thing that
   * scrolls there is the DOCUMENT: the lane grows with whatever tab is drawn
   * (above), so the window's scroll is shared by every tab in it. Switching
   * from a note read at its top to a chat landed at the top of the
   * conversation — nine thousand pixels above its newest line — and switching
   * back and forth drifted, because each arrival inherited wherever the one
   * before it had left the window.
   *
   * So the place is remembered per PANE, and the two halves are two phases of
   * one update: the leaving tab's position is read in a `createRenderEffect`,
   * which runs before the DOM is touched and therefore still measures the
   * page that is on screen, and the arriving tab's is put back in a
   * `createEffect`, after the swap. A tab nobody has read yet starts at the
   * top, which is where a chat's own transcript takes over and goes to its
   * end (`olai-plugin-chat`'s `Transcript.tsx`, whose follow runs on the next
   * frame and so lands after this).
   *
   * BY PANE ID rather than by index: opening and closing renumber the panes,
   * and an index remembered across a splice is another pane's place.
   *
   * ...AND BY THE PAGE AS WELL AS THE PANE. A tab is a column, not a
   * document: the page in it changes — a link an agent wrote opens in the
   * OTHER tab, which is a page arriving in a tab somebody had left part way
   * down a note. A place kept by tab alone is then offered to a page nobody
   * has read a word of, and the note's own place is lost the moment that tab
   * shows anything else. So a place belongs to the PAIR, and the pair is what
   * is written down when a tab is left and what is asked for when one comes
   * back: a page this tab has not shown opens at its top, and the note comes
   * back where the reader was.
   *
   * BY THE PAGE'S OWN ADDRESS (`routes.href`), which is the app's one answer
   * to "the same page": a filter narrowed is a different address and starts
   * again, which is the same bargain a column's own scrollport strikes.
   *
   * WRITTEN DOWN WHENEVER EITHER HALF CHANGES, and put back only when the
   * TAB does. A page replaced inside the tab in front is a NAVIGATION, and
   * where a navigation leaves the page is navigation's own rule — to the top
   * for a press, back to the line it was left on for a Back
   * (`olai-plugin-navigation`'s `scroll.ts`); a second opinion from here
   * would be two restores racing over one window.
   */
  const tabbed = createMemo(() => router.split() && !desktop(), { name: "lane.tabbed" })
  const places = new Map<string, number>()
  /** The tab in front and the page it is showing — the pair a place belongs
   *  to. A memo of both, so what an effect is handed as `before` is the pane
   *  AND the page it was showing while it was on screen. HELD STILL while
   *  neither half moves: the pair IS those two strings, so a fresh object
   *  saying the same two is the same tab, and a memo that minted one per
   *  upstream change would hand both effects a "new" tab over and over. */
  type Front = { readonly id: string; readonly page: string }
  const front = createMemo<Front | undefined>(
    () => {
      const pane = router.panes()[router.focusIndex()]
      return pane === undefined ? undefined : { id: pane.id, page: router.routes.href(pane.route()) }
    },
    { equals: (was, is) => was?.id === is?.id && was?.page === is?.page, name: "lane.front" },
  )
  /** What the two effects below are about: whether this lane draws tabs at
   *  all, and which one is in front. BOTH READ HERE, in a tracking scope — an
   *  apply is untracked, so a `tabbed()` read inside one is the answer from
   *  the run that created it and never changes again. */
  const tabFront = createMemo(
    () => ({ tabbed: tabbed(), front: front() }),
    { equals: (was, is) => was.tabbed === is.tabbed && was.front === is.front, name: "lane.tabFront" },
  )
  const placeOf = (at: Front): string => `${at.id}\n${at.page}`
  /**
   * WHERE THE WINDOW STANDS, as a plain value beside the event that moves it
   * — a measurement, written where its cause is.
   *
   * It cannot be read when the tab is left. The effect below runs in the
   * flush that swaps the tabs, and by then the arriving tab's page is the one
   * in the document: reading `scrollY` there forces the layout that CLAMPS it
   * to that page's height, so a note left eight screens down a long page was
   * written down at the short chat page's floor and came back there. The
   * scroll event is the only reading taken while the page it is about is the
   * page on screen — and it is never late, because the clamp's own scroll
   * event is dispatched at the rendering update, after this flush.
   */
  let standing = window.scrollY
  const stood = (): void => { standing = window.scrollY }
  addEventListener("scroll", stood, { passive: true })
  onCleanup(() => removeEventListener("scroll", stood))
  createRenderEffect(tabFront, (now, before) => {
    const was = before?.front
    if (!now.tabbed || was === undefined) return
    if (was.id === now.front?.id && was.page === now.front?.page) return
    places.set(placeOf(was), standing)
  }, { name: "lane.leftTab" })
  /** The restore still being asked for, while the arriving tab is short of
   *  the place it was left. */
  let asking: (() => void) | undefined
  onCleanup(() => asking?.())
  const stand = (top: number): void => {
    asking?.()
    asking = undefined
    window.scrollTo({ top, behavior: "instant" })
    if (top === 0 || window.scrollY >= top) return
    // SHORT OF IT, so the arriving tab has not finished laying out: a page
    // that was `display: none` a moment ago is measured from what its blocks
    // say they are, and the real height arrives as they are drawn. The window
    // clamps a scroll to the height it has at that instant, so the ask is
    // repeated as the page GROWS — not on a clock and not frame by frame:
    // a growth is the only event that can change the answer, and the reader
    // taking the page over ends it at once.
    //
    // AND IT GIVES WAY once the window has moved since its own last write,
    // whoever moved it. The window has other owners: a conversation that is
    // following its newest words puts it at its end one frame after its tab
    // is shown (`olai-plugin-chat`'s `follow.ts`), and an ask repeated after
    // that wrote the window back UP to the place saved before — a move the
    // conversation can only read as a hand, which lets go of following, so
    // the chat's tab came back above its end and stayed there. The one move
    // that is not another owner's is the browser's clamp, which lowers the
    // window to the floor of a page that got shorter under it: that is what
    // this ask exists to outlast.
    let wrote = window.scrollY
    const stop = (): void => {
      growing.disconnect()
      for (const gesture of TAKEOVER) removeEventListener(gesture, stop)
      asking = undefined
    }
    const growing = new ResizeObserver(() => {
      const stands = window.scrollY
      const floor = document.documentElement.scrollHeight - window.innerHeight
      const clamped = stands < wrote && stands >= floor - 1
      if (Math.abs(stands - wrote) > 1 && !clamped) {
        stop()
        return
      }
      window.scrollTo({ top, behavior: "instant" })
      wrote = window.scrollY
      if (wrote >= top) stop()
    })
    asking = stop
    for (const gesture of TAKEOVER) addEventListener(gesture, stop, { passive: true })
    growing.observe(document.documentElement)
  }
  createEffect(tabFront, (now, before) => {
    const was = before?.front
    const at = now.front
    if (!now.tabbed || at === undefined || was === undefined || was.id === at.id) return
    // Reading the height first is what makes the restore land at all: the
    // arriving tab was `display: none`, and a window asked to scroll before
    // anything of that page has been laid out is clamped to the height of the
    // page it replaced.
    void document.documentElement.scrollHeight
    stand(places.get(placeOf(at)) ?? 0)
  }, { name: "lane.arrivedTab" })
  // THE STRIP, SAID OUT LOUD while this lane draws one: what the document
  // reserves at its top for an in-page jump is the bar plus this strip, and
  // that is written on `:root` from outside every lane (`../layout/css.ts`).
  // The lane in front is the one that counts — a hidden lane's strip is not
  // over anybody's page.
  //
  // WHETHER, not WHEN: the lane registers the question and the reader asks it,
  // so the breakpoint and the strip answer in one flush (`../layout/live.ts`
  // says what the count did instead).
  createEffect(
    // The REGISTRY is read here, not taken in the apply: it is the layout
    // state's, and an apply is untracked — a lane that took one from the apply
    // would go on claiming against a layout state that has since been replaced.
    () => phoneTabsClaim(),
    (claim) => {
      // The release IS the cleanup: a lane stops claiming when the layout
      // state it claimed against is replaced, and when the lane itself goes.
      const release = claim(() => visible() && tabbed())
      return release
    },
    { name: "lane.strip" },
  )
  return <div ref={element => { host = element; holdBox(visible()) }} data-testid={TESTID.lane} data-lane-front={String(visible())}
    data-laid-out={String(seen() || measured())}
    // WHERE A HIDDEN LANE IS PINNED is not here: it is the box this lane had
    // while it was on screen, written onto this element by `holdBox` in the
    // render effect above — the one scope that can read it before the hide.
    // HOW IT IS HIDDEN depends on whether it has been seen. One that has keeps
    // its rendering under `content-visibility: hidden`, and its own box is
    // clipped away, which takes its paint and its hits: `visibility` and
    // `pointer-events` are INHERITED, so setting them restyled every element
    // in the lane — an outline with conversations open under its rows is tens
    // of thousands, all at the press that hid it. One built hidden is hidden
    // by those two, so the browser lays it out and nothing reaches it.
    style={{
      "content-visibility": visible() || !seen() ? undefined : "hidden",
      "clip-path": visible() || !seen() ? undefined : "inset(100%)",
      visibility: visible() || seen() ? undefined : "hidden",
      position: visible() ? undefined : "fixed",
      "pointer-events": visible() || seen() ? undefined : "none",
      overflow: visible() ? undefined : "hidden",
      "overflow-anchor": "none",
    }}
    // COLUMNS ARE A VIEWPORT-HEIGHT BOX, one scrollport each; a phone is one
    // page under a strip of tabs and scrolls the DOCUMENT, so the lane there
    // GROWS with what is in it exactly as a lone page does. A split clamped
    // to the viewport on a phone was the bug behind "the way back scrolls
    // away": a `sticky` child is held by its own containing block, so a strip
    // pinned inside a box one screen tall left the screen on the second
    // screen of a long conversation.
    class={["flex min-w-0 flex-col bg-paper", { [SHELL_SPLIT]: columns(), [SHELL_LONE]: !columns() }]}>
    <Show when={tabbed()}><TabStrip /></Show>
    <div ref={row} class="flex min-h-0 min-w-0 flex-1">
      <For each={router.panes()}>{pane => {
        let element: HTMLDivElement | undefined
        let scrollHost: HTMLDivElement | undefined
        // The pane's element is lent to the pane for as long as this drawing
        // stands, and its scroll host is remembered for as long: both are
        // released by this owner, since a ref has none to register them with.
        onSettled(() => {
          const unmount = pane.mount(element!)
          return unmount
        })
        onCleanup(() => { if (scrollHost !== undefined) scrolls.delete(scrollHost) })
        const share = createMemo(() => grow()[pane.index()] ?? 0)
        const drawn = createMemo(() => !router.split() || (columns() ? share() > 0 : focused(pane.index())))
        const shown = createMemo(() => router.shown() && drawn())
        const reading = () => ({ route: pane.route(), width: pane.width() })
        return <>
          <Show when={columns() && pane.index() > 0}>
            <Divider left={pane.index() - 1} right={pane.index()} row={() => row} onLive={setLive} />
          </Show>
          <Show when={columns() && share() === 0}><Rail index={pane.index()} pane={reading()} focused={() => focused(pane.index())} /></Show>
          <div ref={root => { element = root }}
            data-pane-id={pane.id}
            style={{ display: drawn() ? undefined : "none", "flex-grow": columns() ? String(share()) : "1", "flex-basis": "0" }}
            // WHICH PANE HAS THE CARET: a 2px accent edge along its TOP, and
            // a 2px gap where the others would wear it, so the panes' lines
            // stand level. A border rather than a box-shadow, which High
            // Contrast deletes; and only the focused pane has one, because a
            // transparent border is repainted in the screen's own colour there
            // and every pane would look marked.
            class={["group/pane flex min-h-0 min-w-0 flex-col", {
              "border-t-2 border-accent": columns() && focused(pane.index()),
              "pt-[2px]": columns() && !focused(pane.index()),
            }]}>
            <Show when={columns()}><Header index={pane.index()} pane={reading()} row={() => row} focused={() => focused(pane.index())} /></Show>
            <div ref={host => { scrollHost = host; scrolls.set(host, { top: 0, left: 0, anchor: undefined }) }} class={["flex min-h-0 flex-1 flex-col", { "overflow-y-auto": columns() }]}
              // WHAT A STICKY ROW INSIDE THIS PAGE CLEARS. A column is its own
              // scrollport and its top already clears the app's chrome, so it
              // reserves nothing; a phone reserves the bar, and the tab strip
              // under it when the lane has one, or a page's pinned head would
              // slide beneath the way back to the other tab.
              style={{ "--height-chrome": columns() ? "0px" : router.split() ? "calc(var(--height-header) + var(--height-tabs))" : undefined }}>
              <ShownProvider shown={shown}>
                <PaneProvider index={pane.index()} id={pane.id} element={element}>{props.page(pane.index)}</PaneProvider>
              </ShownProvider>
            </div>
          </div>
        </>
      }}</For>
    </div>
  </div>
}

/** Where a hidden pane was read, and the element the reader was reading. */
type Scroll = { readonly top: number; readonly left: number; readonly anchor: { readonly element: Element; readonly y: number } | undefined }

/** The browser's scroll anchoring does not run for a hidden lane: its
 * content is not laid out. Something above the reader that resizes meanwhile
 * (a pinned head losing its "Working…" line) would move the text under a
 * restored pixel offset. So remember the deepest in-flow element at the top
 * of the scrollport, as the browser picks one, and put it back where it was.
 * Like the browser's, a scrollport at its very top has no anchor. */
function readScroll(host: HTMLElement): Scroll {
  if (host.scrollTop === 0) return { top: 0, left: host.scrollLeft, anchor: undefined }
  const top = host.getBoundingClientRect().top
  const below = (parent: Element): Element | undefined => {
    for (const child of parent.children) {
      const style = getComputedStyle(child)
      if (style.display === "contents") {
        const inner = below(child)
        if (inner !== undefined) return inner
        continue
      }
      const box = child.getBoundingClientRect()
      if (box.height > 0 && box.bottom > top && !/sticky|fixed/.test(style.position)) return child
    }
    return undefined
  }
  let anchor: Element | undefined
  for (let next = below(host); next !== undefined; next = below(next)) anchor = next
  return { top: host.scrollTop, left: host.scrollLeft, anchor: anchor && { element: anchor, y: anchor.getBoundingClientRect().top - top } }
}

function restoreScroll(host: HTMLElement, at: Scroll): void {
  host.scrollTop = at.top
  host.scrollLeft = at.left
  const anchor = at.anchor
  if (anchor === undefined || !anchor.element.isConnected || !host.contains(anchor.element)) return
  host.scrollTop += anchor.element.getBoundingClientRect().top - host.getBoundingClientRect().top - anchor.y
}

function Header(props: { readonly index: number; readonly pane: Pane; readonly row: () => HTMLDivElement | undefined; readonly focused: () => boolean }) {
  const router = useRouter()
  const focused = props.focused
  const name = () => titleOfPane(router, props.index, props.pane.route)
  let stop: (() => void) | undefined
  onCleanup(() => stop?.())

  return (
    <div
      class="flex h-8 shrink-0 cursor-grab items-center gap-1 pl-10 pr-2"
      data-testid={TESTID.paneHeader}
      data-pane={String(props.index)}
      data-pane-focused={focused() ? "true" : undefined}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        if ((event.target as HTMLElement).closest("button")) return
        router.focus(props.index)
        const originX = event.clientX
        const from = props.index
        stop?.()
        stop = pointerDrag(event, {
          threshold: 8,
          onEnd: (up) => {
            stop = undefined
            if (up === null) return
            const headers = [
              ...(props.row()?.querySelectorAll(`[data-testid="${TESTID.paneHeader}"]`) ?? []),
            ]
            const overHeader = headers.find((el) => {
              const box = el.getBoundingClientRect()
              return up.clientX >= box.left && up.clientX <= box.right
            })
            const over = Number(overHeader?.getAttribute("data-pane") ?? -1)
            if (over >= 0 && over !== from) router.reorder(from, over)
            else if (Math.abs(up.clientX - originX) < 8) router.focus(from)
          },
        })
      }}
    >
      <span class={["min-w-0 flex-1 truncate text-label",
        { "font-medium text-ink": focused(), "text-muted": !focused() }]}>
        {name()}
      </span>
      {/* THE × ON HOVER of the pane, and otherwise quiet at rest as the
          column's `+` is (`../layout/entry.ts`'s `QUIET_AT_REST`). */}
      <button
        type="button"
        class={`${TARGET_BOX} inline-flex items-center justify-center rounded-control text-muted hover:text-ink ${QUIET_AT_REST} group-hover/pane:opacity-100`}
        data-testid={TESTID.paneClose}
        aria-label={`Close ${name()}`}
        onClick={() => router.close(props.index)}
      >
        <span aria-hidden="true" class="text-title leading-none">×</span>
      </button>
    </div>
  )
}

function Rail(props: { readonly index: number; readonly pane: Pane; readonly focused: () => boolean }) {
  const router = useRouter()
  const focused = props.focused
  const name = () => titleOfPane(router, props.index, props.pane.route)
  return (
    <button
      type="button"
      // The same mark a column wears: a 2px accent edge along its top, and the
      // same 2px kept as padding while it is not focused, so the name does
      // not move when focus arrives. Each state names its own top and its own
      // ink; a conditional class does not beat a static one that sets the
      // same property (Tailwind orders `text-ink` before `text-muted`).
      class={["flex w-9 shrink-0 flex-col items-center gap-2 border-x border-rule bg-desk pb-3 hover:text-ink", {
        "border-t-2 border-t-accent pt-3 text-ink": focused(),
        "pt-[calc(0.75rem+2px)] text-muted": !focused(),
      }]}
      style={{ width: `${PANE_RAIL_PX}px` }}
      data-testid={TESTID.paneRail}
      data-pane={String(props.index)}
      aria-label={`Expand ${name()}`}
      onClick={() => {
        router.expand(props.index)
        router.focus(props.index)
      }}
    >
      <span
        class="origin-center text-caption tracking-wide [writing-mode:vertical-rl] [text-orientation:mixed]"
      >
        {name()}
      </span>
    </button>
  )
}

function Divider(props: {
  readonly left: number
  readonly right: number
  readonly row: () => HTMLDivElement | undefined
  readonly onLive: (widths: ReadonlyArray<number> | undefined) => void
}) {
  const router = useRouter()
  let stop: (() => void) | undefined
  onCleanup(() => stop?.())

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize panes"
      data-testid={TESTID.paneResize}
      data-left={String(props.left)}
      data-right={String(props.right)}
      class={`group relative ${WITHIN.raised} h-full w-1.5 shrink-0 cursor-col-resize touch-none self-stretch`}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        const row = props.row()
        if (row === undefined) return
        const box = row.getBoundingClientRect()
        const start = flexOf(panesOf(router.workspace()))
        const originX = event.clientX
        event.preventDefault()
        stop?.()
        stop = pointerDrag(event, {
          onMove: (move) => {
            props.onLive(snap(start, move.clientX - originX, box.width, props.left, props.right))
          },
          onEnd: (up) => {
            stop = undefined
            const last = up === null
              ? snap(start, 0, box.width, props.left, props.right)
              : snap(start, up.clientX - originX, box.width, props.left, props.right)
            props.onLive(undefined)
            router.resize(last)
          },
        })
      }}
    >
      <span
        class="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-rule transition-colors group-hover:bg-accent group-active:bg-accent"
        aria-hidden="true"
      />
    </div>
  )
}

/**
 * THE PANES, ON A PHONE — one tab each, and the strip STAYS IN VIEW while the
 * page under it scrolls.
 *
 * A phone scrolls the document, so a strip in the flow scrolled away with it:
 * a reader half-way down a long conversation had no way back to the note it
 * was about without scrolling to the top first. Pinned under the header
 * (`../Header.tsx` is `sticky top-0` at `--height-header`), at the strip's own
 * layer, so it sits over the page and under anything the app puts in front.
 *
 * PINNED FOR THE WHOLE SCROLL, which is a fact about the box around it and
 * not about this class: a `sticky` row is held inside its containing block,
 * so the lane it sits in grows with the page on a phone (`LanePanes`) rather
 * than being clamped to one screen with the conversation spilling past it.
 *
 * ITS HEIGHT IS THE TABS TOKEN, because a page under it pins its own head at
 * `--height-chrome` — the bar plus this strip — and a strip whose height was
 * whatever its padding came to would be a second spelling of that sum.
 *
 * Each pane's tab is the frame's one tab shape (`../layout/tab.ts`), the one
 * the desktop's tabs in the header wear too.
 */
function TabStrip() {
  const router = useRouter()
  const isFocused = createMembership(() => [router.focusIndex()])
  return (
    <div
      class={`sticky top-[var(--height-header)] ${LAYER.strip} flex h-[var(--height-tabs)] shrink-0 items-end gap-0.5 overflow-x-auto bg-desk px-2 shadow-[inset_0_-1px_0_var(--color-rule)]`}
      data-testid={TESTID.paneTabs}
      role="tablist"
      aria-label="Panes"
    >
      <For each={router.panes()}>
        {(pane, i) => {
          const focused = () => isFocused(i())
          return (
            <button
              type="button"
              role="tab"
              aria-selected={focused() ? "true" : "false"}
              aria-current={focused() ? "page" : undefined}
              class={[`${TAB} h-[1.875rem] shrink-0 truncate px-2`, {
                [TAB_FRONT]: focused(),
                [TAB_BEHIND]: !focused(),
              }]}
              data-testid={TESTID.paneTab}
              data-pane={String(i())}
              onClick={() => router.focus(i())}
            >
              {titleOfPane(router, i(), pane.route())}
            </button>
          )
        }}
      </For>
    </div>
  )
}
