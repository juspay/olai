import { createMemo, createSignal } from "solid-js"
import { randomUuid } from "@olai/web/client/uuid.ts"
import type { LivePane } from "../routing.tsx"
import type { Route } from "../routes.ts"
import { isLone, panesOf, type Layout, type Workspace, type WorkspaceRouting } from "../workspace.ts"

/** Pane identity is local to a lane and never serialized. Each pane has narrow
 * signals: moving a neighbour cannot notify its route readers. */
export function createPaneState(seed: Workspace, routes: WorkspaceRouting) {
  const [workspace, publish] = createSignal(seed)
  // THE WORKSPACE AS IT STANDS, as a plain value beside the signal that
  // publishes it. Two verbs in one frame — open a pane, then reorder — is the
  // second one deciding from what the first wrote, which a signal read answers
  // only after a flush; and a lane reinterprets its routes from an effect,
  // where reading the signal would be a read in the wrong place besides.
  let standing = seed
  const make = (id: string, index: number, route: Route, width?: number) => {
    const [at, setIndex] = createSignal(index)
    const [page, setRoute] = createSignal(route)
    const [size, setWidth] = createSignal(width)
    const [element, setElement] = createSignal<HTMLElement>()
    // The release asks whether its own element is still the one in; a plain
    // record answers that at once, where a read of the signal would answer
    // only after a flush.
    let mounted: HTMLElement | undefined
    // ...and the route the same way, for the matching below: it runs inside
    // the write, against the panes as the write before it left them.
    let on = route
    const value: LivePane = { element, mount: root => {
      mounted = root
      setElement(root)
      return () => {
        if (mounted !== root) return
        mounted = undefined
        setElement(undefined)
      }
    }, id, index: at, route: page, width: size }
    return { value, setIndex, setWidth,
      get route() { return on },
      setRoute: (next: Route) => { on = next; setRoute(next) } }
  }
  let held = panesOf(seed).map((pane, index) => make(randomUuid(), index, pane.route, pane.width))
  const [panes, setPanes] = createSignal<readonly LivePane[]>(held.map(one => one.value))
  // From the plain record the setter keeps, which is the panes as they stand
  // now; the signal answers only after a flush.
  const ids = () => held.map(one => one.value.id)
  const sameRoute = (a: Route, b: Route) => a === b || (a.kind === b.kind && routes.href(a) === routes.href(b)
    && (a.kind !== "plugin" || b.kind !== "plugin" || a.source === b.source))
  const setWorkspace = (next: Workspace, keys?: readonly string[]) => {
    const incoming = panesOf(next)
    const previous = held
    const unused = new Set(previous)
    const stable: Route[] = []
    // KEYS NAME THE OWNERS, so a caller that has them has already said which
    // pane is which, and the routes it hands in are the routes it means: the
    // verbs build the next workspace out of this one, and a pane that did not
    // move carries the very route object it carried before. Without them the
    // ADDRESS names them — a workspace parsed back out of the bar (a Back, a
    // reload) carries a fresh route object for every pane, and the owner of
    // one that did not move has to survive that. Reserve address matches
    // before positional fallbacks: a changed address must not steal the owner
    // of an unchanged pane later in the list.
    const matches = incoming.map((pane, index) => {
      const old = keys ? previous.find(one => one.value.id === keys[index])
        : [previous[index], ...previous].find(one => one && unused.has(one) && sameRoute(one.route, pane.route))
      if (old) unused.delete(old)
      return old
    })
    held = incoming.map((pane, index) => {
      const old = matches[index] ?? (!keys && incoming.length === previous.length && unused.has(previous[index]!) ? previous[index] : undefined)
      if (old) unused.delete(old)
      const route = !keys && old && sameRoute(old.route, pane.route) ? old.route : pane.route
      stable.push(route)
      const one = old ?? make(keys?.[index] ?? randomUuid(), index, route, pane.width)
      one.setIndex(index); one.setRoute(route); one.setWidth(pane.width)
      return one
    })
    let index = 0
    const reuse = (layout: Layout): Layout => layout.kind === "leaf"
      ? { ...layout, route: stable[index++]! }
      : { ...layout, children: layout.children.map(child => ({ ...child, layout: reuse(child.layout) })) }
    standing = { ...next, layout: reuse(next.layout) }
    publish(standing)
    if (held.length !== previous.length || held.some((one, i) => one !== previous[i])) setPanes(held.map(one => one.value))
  }
  return { workspace, standing: () => standing, setWorkspace, panes, ids,
    focusIndex: createMemo(() => workspace().focus), split: createMemo(() => !isLone(workspace())) }
}
