import { createMemo, createRoot, createSignal, getOwner, runWithOwner } from "solid-js"
import { randomUuid } from "@olai/web/client/uuid.ts"
import { createRevealing } from "../reveal.ts"
import type { LivePane } from "../routing.tsx"
import { hrefHeld, sameReading, type Route } from "../routes.ts"
import { isLone, panesOf, type Layout, type Workspace, type WorkspaceRouting } from "../workspace.ts"

/**
 * Pane identity is local to a lane and never serialized. Each pane has narrow
 * signals: moving a neighbour cannot notify its route readers.
 *
 * A PANE KEEPS ITS ADDRESS AND READS A ROUTE OUT OF IT. The two are not the
 * same fact: an address is where the reader is, and a route is what this app
 * makes of it with the plugins that are mounted right now. A pane that kept the
 * ROUTE would have to be written to when the claim table moved — a plugin
 * switched on in the panel, a renderer contributing after the first paint — and
 * that write is a copy of something already derivable, which every reader of it
 * pays for twice: once in the flush the claim table changed, once after the
 * write landed (Solid says so: EFFECT_RELAY_TEAR). Keeping the address instead
 * makes the page a DERIVATION, so a pane moves in the very flush its meaning
 * does. It is also the only reading that survives a tenant LEAVING: a plugin
 * route whose plugin has gone spells the front page (`../routes.ts`'s
 * `hrefOfIn`), so a pane that re-printed its route would go home instead of
 * showing what its address means without that plugin.
 */
export function createPaneState(seed: Workspace, routes: WorkspaceRouting, seedAddresses?: readonly string[]) {
  // The owner every pane's reading belongs to: this lane. A pane is born in a
  // verb (a handler), where there is no owner at all, and its root is what ends
  // its subscription to the claim table when the pane is closed.
  const owner = getOwner()
  // THE WORKSPACE THE VERBS WROTE — the shape, the widths and the focus. What
  // each pane SHOWS is below, and the published workspace is the two together.
  const [written, publish] = createSignal(seed)
  // ...and as a plain value beside the signal that publishes it. Two verbs in
  // one frame — open a pane, then reorder — is the second one deciding from
  // what the first wrote, which a signal read answers only after a flush.
  let standingWritten = seed
  const make = (id: string, index: number, href: string, width?: number) =>
    runWithOwner(owner, () => createRoot((dispose) => {
      const [at, setIndex] = createSignal(index)
      const [address, setAddress] = createSignal(href)
      const [size, setWidth] = createSignal(width)
      const [element, setElement] = createSignal<HTMLElement>()
      // The release asks whether its own element is still the one in; a plain
      // record answers that at once, where a read of the signal would answer
      // only after a flush.
      let mounted: HTMLElement | undefined
      // ...and the address the same way, for the matching below: it runs inside
      // the write, against the panes as the write before it left them.
      let on = href
      // WHAT THIS PANE SHOWS: the reading of its own address. The gate is the
      // reading rather than the object, so a claim table that changes without
      // changing what this address means leaves every reader of this pane
      // alone, and a reading that MOVED replaces the route in the same flush.
      //
      // THE SECOND READING IS THE OUTLINE'S. An address that names a NODE and
      // no file (`/#<id>`) means wherever that node lives, which only the
      // outline can say and only over its wire — so a pane's route is its
      // address read under the claim table and then under that answer, both
      // derived (`../reveal.ts`).
      const parsed = createMemo(() => routes.routeOf(address()),
        { equals: (a, b) => sameReading(routes, a, b), name: "pane.parsed" })
      const revealing = createRevealing(parsed)
      const route = createMemo(() => revealing.reading(parsed()),
        { equals: (a, b) => sameReading(routes, a, b), name: "pane.route" })
      const value: LivePane = { element, mount: root => {
        mounted = root
        setElement(root)
        return () => {
          if (mounted !== root) return
          mounted = undefined
          setElement(undefined)
        }
      }, id, index: at, route, revealState: revealing.state, width: size }
      return { value, dispose, setIndex, setWidth,
        // The reading as it stands, for the verbs: a memo answers with the
        // frame before the write that is still in flight, and a verb deciding
        // from one would decide from the page before the one it just opened.
        // Where the address HAS settled, the memo is the reading — it is the
        // one that carries the outline's answer, which no plain parse can.
        get reading() { return on === address() ? route() : routes.routeOf(on) },
        get href() { return on },
        setHref: (next: string) => { on = next; setAddress(next) } }
    }))
  let held = panesOf(seed).map((pane, index) =>
    make(randomUuid(), index, seedAddresses?.[index] ?? hrefHeld(pane.route), pane.width))
  const [panes, setPanes] = createSignal<readonly LivePane[]>(held.map(one => one.value))
  // From the plain record the setter keeps, which is the panes as they stand
  // now; the signal answers only after a flush.
  const ids = () => held.map(one => one.value.id)
  /** The layout the verbs wrote, with each pane's own reading of its address in
   *  it — `read` is how a leaf's route is asked for, which is the memo for a
   *  reader and the plain reading for a verb. */
  const over = (shape: Workspace, read: (index: number) => Route | undefined): Workspace => {
    let index = 0
    const walk = (layout: Layout): Layout => {
      if (layout.kind !== "split") {
        const route = read(index++)
        return route === undefined || route === layout.route ? layout : { ...layout, route }
      }
      return { ...layout, children: layout.children.map(child => ({ ...child, layout: walk(child.layout) })) }
    }
    const layout = walk(shape.layout)
    return layout === shape.layout ? shape : { ...shape, layout }
  }
  const sameLayout = (a: Layout, b: Layout): boolean => a === b || (a.kind === b.kind && (a.kind === "leaf"
    ? b.kind === "leaf" && sameReading(routes, a.route, b.route)
    : b.kind === "split" && a.axis === b.axis && a.children.length === b.children.length
      && a.children.every((child, at) => child.fraction === b.children[at]!.fraction
        && sameLayout(child.layout, b.children[at]!.layout))))
  const sameWorkspace = (a: Workspace, b: Workspace): boolean =>
    a === b || (a.focus === b.focus && sameLayout(a.layout, b.layout))
  const workspace = createMemo(() => over(written(), index => held[index]?.value.route()),
    { name: "lane.workspace", equals: sameWorkspace })
  const standing = (): Workspace => over(standingWritten, index => held[index]?.reading)
  const setWorkspace = (next: Workspace, keys?: readonly string[], addresses?: readonly string[]) => {
    const incoming = panesOf(next)
    // THE ADDRESS EACH PANE IS AT, spelled by the ROUTE ITSELF — or handed in,
    // where the caller HAS the address and the routes are what it read out of
    // it (a reload, a Back). It is spelled by the route's own grammar
    // (`../routes.ts`'s `hrefHeld`) and not through the mounted roster: a page
    // whose tenant has not mounted YET would print as the front page, and a
    // pane that kept that string would have lost the page rather than shown it
    // a frame late.
    const spelled = incoming.map((pane, index) => addresses?.[index] ?? hrefHeld(pane.route))
    const previous = held
    const unused = new Set(previous)
    // A PANE THE VERB DID NOT TOUCH KEEPS THE VERY STRING IT WAS AT, and that
    // is what `moved` below is: every verb builds the next workspace out of
    // `standing()`, whose leaves ARE the panes' own readings, so a leaf that
    // carries the identical route object is a pane nothing navigated. Re-
    // printing one of those is how an address is LOST: a pane's reading is its
    // address under the claim table AS IT STANDS, and that reading is the
    // front page for a beat whenever the grammar that owns the address is not
    // mounted yet or its table has not arrived — a conversation docked beside
    // a plugin page, read back after a reload before chat's own page is up.
    // Print that beat back into the pane and `/chat/notes/plan.md` is gone for
    // good; keep the string and the pane shows the chat the moment the
    // grammar can read it.
    const moved = (one: (typeof previous)[number], index: number) =>
      addresses?.[index] !== undefined || one.reading !== incoming[index]!.route
    // KEYS NAME THE OWNERS, so a caller that has them has already said which
    // pane is which, and the addresses it hands in are the addresses it means:
    // the verbs build the next workspace out of this one, and a pane that did
    // not move carries the very address it carried before. Without them the
    // ADDRESS names them — a workspace parsed back out of the bar (a Back, a
    // reload) has nothing but the string for each pane, and the owner of one
    // that did not move has to survive that. Reserve address matches before
    // positional fallbacks: a changed address must not steal the owner of an
    // unchanged pane later in the list.
    const matches = incoming.map((pane, index) => {
      const old = keys ? previous.find(one => one.value.id === keys[index])
        : [previous[index], ...previous].find(one =>
          one && unused.has(one) && (one.href === spelled[index] || !moved(one, index)))
      if (old) unused.delete(old)
      return old
    })
    held = incoming.map((pane, index) => {
      const old = matches[index] ?? (!keys && incoming.length === previous.length && unused.has(previous[index]!) ? previous[index] : undefined)
      if (old) unused.delete(old)
      const href = old && !moved(old, index) ? old.href : spelled[index]!
      const one = old ?? make(keys?.[index] ?? randomUuid(), index, href, pane.width)
      one.setIndex(index); one.setHref(href); one.setWidth(pane.width)
      return one
    })
    standingWritten = next
    publish(next)
    if (held.length !== previous.length || held.some((one, i) => one !== previous[i])) setPanes(held.map(one => one.value))
    // A PANE THAT IS GONE TAKES ITS READING WITH IT. The memo over its address
    // is the pane's own root, so a closed pane stops asking the claim table
    // what its address means the moment it is closed rather than when the lane
    // is disposed.
    for (const one of unused) one.dispose()
  }
  return { workspace, standing, setWorkspace, panes, ids,
    focusIndex: createMemo(() => written().focus, { name: "lane.focus" }),
    split: createMemo(() => !isLone(written()), { name: "lane.split" }) }
}
