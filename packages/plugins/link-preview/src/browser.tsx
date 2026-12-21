import { definePlugin } from "@olai/plugin-api"
import { Effect } from "effect"
import { createEffect, createMemo, createSignal, createUniqueId, onCleanup, onSettled, Show } from "solid-js"
import { Dynamic, Portal, type JSX } from "@solidjs/web"
import { Popper } from "@kobalte/core/popper"
import { navigation, linkPreviews, type Route, type LinkPreview } from "olai-plugin-navigation/contract"
import { PaneProvider } from "olai-plugin-navigation/pane"
import { RouterProvider, targetOf } from "olai-plugin-navigation/routing"
import { focusedRoute } from "olai-plugin-navigation/workspace"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { overlays } from "olai-plugin-layout/contract"
import { LAYER } from "@olai/web/client/layer.ts"
import { footnoteNote, markerAt, markerPlace, type MarkerPlace } from "@olai/markdown-ui/footnotes.ts"
import { blockRoot } from "@olai/markdown-ui/root.ts"
import { name } from "./index.ts"
import { TESTID } from "./testids.ts"
import { matchPreview } from "./matching.ts"
import { pointerEdges } from "./pointer.ts"

/** What a card is open on: a link to a page of the app, or a footnote's
 *  marker, whose card draws its note. A footnote is not a route, so no row of
 *  `navigation.link-previews` draws it; `@olai/markdown-ui` says what one is. */
type Target =
  | { readonly element: HTMLElement; readonly pane: number; readonly route: Route }
  | { readonly element: HTMLElement; readonly pane: number; readonly footnote: MarkerPlace }
const OPEN_MS = 400
const CLOSE_MS = 200
const CARD = "[data-link-preview]"
const EDITOR = '[contenteditable]:not([contenteditable="false"]), [data-editing="true"]'

export default definePlugin({ name, needs: [navigation, rendererSlots], apply: Effect.gen(function*() {
  const nav = yield* navigation
  const slots = yield* rendererSlots
  const [target, setTarget] = createSignal<Target>()
  let root: HTMLDivElement
  let opening: ReturnType<typeof setTimeout> | undefined
  let closing: ReturnType<typeof setTimeout> | undefined
  let pending: HTMLElement | undefined
  // The open card's link: the target's own element, until a live edit
  // replaces that element and the card follows the replacement (below).
  const [anchor, setAnchor] = createSignal<HTMLElement | undefined>(() => target()?.element)
  let insideCard = false
  const clearOpening = () => { clearTimeout(opening); opening = undefined; pending = undefined }
  const hold = () => { clearTimeout(closing); closing = undefined }
  const close = () => { clearOpening(); hold(); insideCard = false; setTarget(undefined) }
  const leave = () => { clearOpening(); hold(); closing = setTimeout(close, CLOSE_MS) }
  const classify = (at: EventTarget | null): Target | undefined => {
    if (!(at instanceof Element) || at.closest(`${CARD}, ${EDITOR}`)) return
    const element = at.closest<HTMLAnchorElement>('a[href]')
    if (!element || element.closest(EDITOR)) return
    const footnote = markerPlace(element)
    if (footnote) {
      // The pane the marker is drawn in, so a link in the note opens there.
      const id = element.closest<HTMLElement>("[data-pane-id]")?.dataset.paneId
      const pane = id === undefined ? nav.focusIndex() : nav.panes().findIndex(pane => pane.id === id)
      return pane < 0 ? undefined : { element, pane, footnote }
    }
    const target = targetOf(nav, element, nav)
    // A LINK WHOSE DESTINATION IS A WHOLE LAYOUT — a **Chats** row carries the
    // pair its press opens, a pin carries the layout it saved — is previewed
    // by the pane the layout lands with the caret in, which is the page the
    // person is going to read.
    const route = target?.destination.kind === "page" ? target.destination.route
      : target?.destination.kind === "layout" ? focusedRoute(target.destination.workspace)
      : undefined
    return route && matchPreview(slots.read(linkPreviews), route)
      ? { element, route, pane: target!.index }
      : undefined
  }
  const enter = (event: PointerEvent | FocusEvent) => {
    if ((event.type === "focusin" && matchMedia("(pointer: coarse)").matches)
      || (event instanceof PointerEvent && event.pointerType === "touch")) return
    const inCard = event.target instanceof Element && event.target.closest(CARD) !== null
    if (event instanceof PointerEvent) insideCard = inCard
    if (inCard) { hold(); return }
    const next = classify(event.target)
    if (!next || (event.type === "focusin" && !next.element.matches(":focus-visible"))) return
    hold()
    if (anchor() === next.element || pending === next.element) return
    clearOpening()
    if (event.type === "focusin") { setTarget(next); return }
    pending = next.element
    opening = setTimeout(() => {
      clearOpening()
      if (next.element.isConnected && classify(next.element)) setTarget(next)
    }, OPEN_MS)
  }
  const pointer = pointerEdges<PointerEvent>(enter)
  const out = (event: PointerEvent | FocusEvent) => {
    if (!pending && !target()) return
    const next = event.relatedTarget
    if (event instanceof PointerEvent) insideCard = next instanceof Element && next.closest(CARD) !== null
    else if (insideCard) return
    if (next instanceof Node && (anchor()?.contains(next) || pending?.contains(next)
      || (next instanceof Element && next.closest(CARD)))) return
    leave()
  }
  const key = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !target()) return
    event.preventDefault()
    event.stopImmediatePropagation()
    close()
  }
  /** A press on a footnote's marker goes to the note on the page, so the card
   *  showing that note closes. A route link's press closes its card by
   *  leaving the page it was on. */
  const press = (event: MouseEvent) => {
    const at = target()
    if (at && "footnote" in at && event.target instanceof Node && anchor()?.contains(event.target)) close()
  }
  const activate = Effect.acquireRelease(Effect.sync(() => {
    const listeners = new AbortController()
    const options = { signal: listeners.signal }
    root = document.createElement("div")
    root.dataset.linkPreviewOverlay = ""
    root.className = `fixed left-0 top-0 ${LAYER.over}`
    document.body.append(root)
    document.addEventListener("pointerover", pointer.over, options)
    document.addEventListener("pointermove", pointer.move, options)
    document.addEventListener("pointerout", out, options)
    document.addEventListener("focusin", enter, options)
    document.addEventListener("focusout", out, options)
    document.addEventListener("keydown", key, { ...options, capture: true })
    document.addEventListener("click", press, { ...options, capture: true })
    return listeners
  }), listeners => Effect.sync(() => {
    close()
    listeners.abort()
    root.remove()
  }))
  function Body(props: { readonly renderer: LinkPreview; readonly route: Route }) {
    // The keyed target owns this mount and its immutable route contract.
    const route = props.route
    return <div data-testid={TESTID.linkPreviewBody} class="min-h-0 overflow-auto p-3 [overflow-wrap:anywhere]"><Dynamic component={props.renderer.Preview} route={route} /></div>
  }
  /** A footnote's note, copied out of the block its marker is in — copied
   *  again whenever the card follows its marker into a new drawing. The box
   *  is a block root, so its pictures follow markdown's rules here too. */
  function Note() {
    const note = createMemo(() => {
      const marker = anchor()
      if (marker === undefined) return []
      const copy = footnoteNote(marker)
      return copy === undefined ? [] : [...copy.childNodes]
    })
    return <div data-testid={TESTID.linkPreviewBody} class="min-h-0 overflow-auto p-3 [overflow-wrap:anywhere]"><div class="olai-md olai-md-compact" ref={blockRoot}>{note()}</div></div>
  }
  /** One open card, whatever it shows: its place beside the link, its name in
   *  the link's `aria-describedby`, and the watch that follows the link into a
   *  new drawing or closes when it is gone. */
  function Card(props: { readonly at: Target; readonly foot: string; readonly children: JSX.Element }) {
    const at = props.at
    const cardId = `link-preview-${createUniqueId()}`
    const [content, setContent] = createSignal<HTMLElement>()
    createEffect(() => anchor(), (element) => {
      if (element === undefined) return
      const tokens = () => (element.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean)
      element.setAttribute("aria-describedby", [...new Set([...tokens(), cardId])].join(" "))
      return () => {
        const remaining = tokens().filter(token => token !== cardId)
        if (remaining.length) element.setAttribute("aria-describedby", remaining.join(" "))
        else element.removeAttribute("aria-describedby")
      }
    })
    // Live edits can remove an anchor without a pointerout event. Its card
    // must release immediately, rather than reading at a detached element.
    const parent = at.element.parentElement
    const href = at.element.getAttribute("href")
    // Markdown can replace its HTML when membership changes. Follow the same
    // link in that owned block without remounting its live reading. A
    // footnote's marker is found by its place in the block: a new drawing
    // mints it a new id.
    const follow = (): HTMLElement | undefined => "footnote" in at ? markerAt(at.footnote)
      : parent?.isConnected ? [...parent.querySelectorAll<HTMLElement>("a[href]")].find(element => element.getAttribute("href") === href)
      : undefined
    const removed = new MutationObserver(() => {
      if (anchor()?.isConnected) return
      const replacement = follow()
      if (!replacement) { close(); return }
      setAnchor(replacement)
    })
    // The source can be in a pane, sidebar or portal, all of which may
    // themselves be removed. Observing a descendant misses removal of that
    // root; body is their narrowest shared surviving ancestor. The callback
    // does no search while the current anchor is still connected.
    removed.observe(document.body, { childList: true, subtree: true })
    onCleanup(() => removed.disconnect())
    return <Popper anchorRef={anchor} contentRef={content} placement="bottom-start" gutter={6} fitViewport overflowPadding={8}>
      <Portal mount={root}><Popper.Positioner>
        <aside data-pane-id={nav.panes()[at.pane]?.id} id={cardId} ref={setContent} data-link-preview="" data-testid={TESTID.linkPreview}
          aria-label="Link preview" style={{ "max-height": "var(--kb-popper-content-available-height, calc(100dvh - 16px))" }}
          class="flex flex-col w-[min(24rem,90vw)] rounded-surface border border-rule/60 bg-panel shadow-raised text-ink">
          {props.children}
          <footer class="shrink-0 border-t border-rule/60 px-3 py-2 text-xs text-muted">{props.foot} <span class="float-right">read-only</span></footer>
        </aside>
      </Popper.Positioner></Portal>
    </Popper>
  }
  function Preview() {
    // Closing writes the target, which outlives this drawing: the undo the
    // settled step returns, where a teardown may write (kolu#2489).
    onSettled(() => () => close())
    createEffect(() => nav.workspace(), () => { close() }, { defer: true })
    const matched = createMemo(() => { const at = target(); return at && "route" in at ? matchPreview(slots.read(linkPreviews), at.route) : undefined })
    return <RouterProvider router={nav}><Show when={target()} keyed>{at =>
      "footnote" in at
        ? <Card at={at} foot="Click goes to the note"><Note /></Card>
        : <Show when={matched()} keyed>{renderer =>
          <Card at={at} foot="Click opens · Alt-click opens on the right">
            <PaneProvider index={at.pane} id={nav.panes()[at.pane]?.id}><Body renderer={renderer} route={at.route} /></PaneProvider>
          </Card>
        }</Show>
    }</Show></RouterProvider>
  }
  yield* slots.contribute(overlays, Preview, { children: [linkPreviews], activate })
}) })
