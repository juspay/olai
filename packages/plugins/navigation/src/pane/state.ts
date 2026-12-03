import { createMemo, createSignal } from "solid-js"
import { randomUuid } from "@olai/web/client/uuid.ts"
import type { LivePane } from "../routing.tsx"
import type { Route } from "../routes.ts"
import { isLone, panesOf, type Layout, type Workspace, type WorkspaceRouting } from "../workspace.ts"

/** Pane identity is local to a lane and never serialized. Each pane has narrow
 * signals: moving a neighbour cannot notify its route readers. */
export function createPaneState(seed: Workspace, routes: WorkspaceRouting) {
  const [workspace, publish] = createSignal(seed)
  const make = (id: string, index: number, route: Route, width?: number) => {
    const [at, setIndex] = createSignal(index)
    const [page, setRoute] = createSignal(route)
    const [size, setWidth] = createSignal(width)
    const [element, setElement] = createSignal<HTMLElement>()
    // The release asks whether its own element is still the one in; a plain
    // record answers that at once, where a read of the signal would answer
    // only after a flush.
    let mounted: HTMLElement | undefined
    const value: LivePane = { element, mount: root => {
      mounted = root
      setElement(root)
      return () => {
        if (mounted !== root) return
        mounted = undefined
        setElement(undefined)
      }
    }, id, index: at, route: page, width: size }
    return { value, setIndex, setRoute, setWidth }
  }
  let held = panesOf(seed).map((pane, index) => make(randomUuid(), index, pane.route, pane.width))
  const [panes, setPanes] = createSignal<readonly LivePane[]>(held.map(one => one.value))
  // From the plain record the setter keeps, which is the panes as they stand
  // now; the signal answers only after a flush.
  const ids = () => held.map(one => one.value.id)
  const sameRoute = (a: Route, b: Route) => a.kind === b.kind && routes.href(a) === routes.href(b)
    && (a.kind !== "plugin" || b.kind !== "plugin" || a.source === b.source)
  const setWorkspace = (next: Workspace, keys?: readonly string[]) => {
    const incoming = panesOf(next)
    const previous = held
    const unused = new Set(previous)
    const stable: Route[] = []
    // Reserve address matches before positional fallbacks: a changed address
    // must not steal the owner of an unchanged pane later in the list.
    const matches = incoming.map((pane, index) => {
      const old = keys ? previous.find(one => one.value.id === keys[index])
        : [previous[index], ...previous].find(one => one && unused.has(one) && sameRoute(one.value.route(), pane.route))
      if (old) unused.delete(old)
      return old
    })
    held = incoming.map((pane, index) => {
      const old = matches[index] ?? (!keys && incoming.length === previous.length && unused.has(previous[index]!) ? previous[index] : undefined)
      if (old) unused.delete(old)
      const route = old && sameRoute(old.value.route(), pane.route) ? old.value.route() : pane.route
      stable.push(route)
      const one = old ?? make(keys?.[index] ?? randomUuid(), index, route, pane.width)
      one.setIndex(index); one.setRoute(route); one.setWidth(pane.width)
      return one
    })
    let index = 0
    const reuse = (layout: Layout): Layout => layout.kind === "leaf"
      ? { ...layout, route: stable[index++]! }
      : { ...layout, children: layout.children.map(child => ({ ...child, layout: reuse(child.layout) })) }
    publish({ ...next, layout: reuse(next.layout) })
    if (held.length !== previous.length || held.some((one, i) => one !== previous[i])) setPanes(held.map(one => one.value))
  }
  return { workspace, setWorkspace, panes, ids,
    focusIndex: createMemo(() => workspace().focus), split: createMemo(() => !isLone(workspace())) }
}
