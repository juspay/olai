import { expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"
import type { AttentionRow } from "olai-plugin-chat/attention"
import { fileNamed, NO_PAGES, type Route, routingOver } from "olai-plugin-navigation/routes"
import { marksOver } from "./attention.ts"
import type { Dots, Tab } from "./contract.ts"

/** Chat's `isCurrent` is chat's own rule (its tests hold it); here a row is
 *  current on the tab showing its file, which is all these marks need. */
const chatOver = (rows: () => readonly AttentionRow[]) =>
  ({
    agents: { rows, at: (id: string) => rows().find(row => row.id === id) },
    folding: { unfolded: () => true },
    isCurrent: (route: Route, row: AttentionRow) => fileNamed(route) === row.file,
  })

/** The mark a reading is, by its own name — the two are told apart by what they
 *  are CALLED and by their rank, never by their paint. */
const mark = (marks: ReadonlyArray<Dots>, label: string): Dots => {
  const found = marks.find(one => one.label === label)
  if (found === undefined) throw new Error(`no mark called ${label}; there are ${marks.map(one => one.label).join(", ")}`)
  return found
}

test("tab attention parses no addresses until a conversation needs one, and reparses only the changed address", () => {
  let parsed = 0
  const base = routingOver(() => undefined, () => NO_PAGES)
  const routes = { ...base, routeOf: (...args: Parameters<typeof base.routeOf>) => { parsed++; return base.routeOf(...args) } }
  const [rows, setRows] = createSignal<readonly AttentionRow[]>([])
  const [tabs, setTabs] = createSignal<readonly Tab[]>([
    { id: "a", href: "/house.olai", title: "House" }, { id: "b", href: "/garden.olai", title: "Garden" },
  ])
  const view = createRoot(dispose => ({ dispose, marks: marksOver(chatOver(rows), routes, tabs) }))
  try {
    const needing = mark(view.marks, "Needs you")
    expect(needing.ids().size).toBe(0)
    expect(parsed).toBe(0)
    setTabs(all => all.map(tab => ({ ...tab, title: "renamed" })))
    flush()
    expect(parsed).toBe(0)
    // A ROSTER WITH NOTHING ON IT reads no address either: an agent that is
    // neither waiting nor unread is not something a tab is marked for, and the
    // gate is derived from what the marks are ABOUT rather than from there being
    // any agent at all.
    setRows([{ id: "node", file: "house.olai", kind: "node", standing: "idle", unread: false }])
    flush()
    expect(parsed).toBe(0)
    setRows([{ id: "node", file: "house.olai", kind: "node", standing: "needs-you", unread: false }])
    flush()
    expect([...needing.ids()]).toEqual(["a"])
    // ONE PARSE PER TAB, whoever is reading: the two marks share the walk, so
    // the second is not a second `workspaceOf` per tab.
    expect(parsed).toBe(2)
    setTabs(all => all.map(tab => tab.id === "b" ? { ...tab, href: "/other.olai" } : tab))
    flush()
    expect(parsed).toBe(3)
    setRows([])
    setTabs(all => all.map(tab => ({ ...tab, href: "/elsewhere.olai" })))
    flush()
    expect(needing.ids().size).toBe(0)
    expect(parsed).toBe(3)
  } finally { view.dispose() }
})

test("the unread mark reads chat's own fact, and ranks below the question", () => {
  // The two readings differ in two things only — which rows they are over and
  // how the mark looks — so what is asserted here is that the second one reads
  // `unread` rather than the standing beside it, and that it is the QUIETER of
  // the two (`./contract.ts`'s rank), which is what makes a tab that is both
  // waiting and unread wear the asking mark.
  const routes = routingOver(() => undefined, () => NO_PAGES)
  const [rows, setRows] = createSignal<readonly AttentionRow[]>([])
  const tabs = () => [
    { id: "a", href: "/house.olai", title: "House" }, { id: "b", href: "/garden.olai", title: "Garden" },
  ] as const
  const view = createRoot(dispose => ({ dispose, marks: marksOver(chatOver(rows), routes, tabs) }))
  try {
    const unread = mark(view.marks, "Unread")
    const needing = mark(view.marks, "Needs you")
    // A conversation that is standing idle — the sidebar's dot, not this mark.
    setRows([{ id: "node", file: "house.olai", kind: "node", standing: "idle", unread: false }])
    flush()
    expect(unread.ids().size).toBe(0)
    setRows([{ id: "node", file: "house.olai", kind: "node", standing: "idle", unread: true }])
    flush()
    expect([...unread.ids()]).toEqual(["a"])
    expect(unread.rank).toBeLessThan(needing.rank)
    // The rows are disjoint by construction — an idle conversation is nobody's
    // question — so the two marks are two readings of one roster.
    expect([...needing.ids()]).toEqual([])
    setRows([])
    flush()
    expect(unread.ids().size).toBe(0)
  } finally { view.dispose() }
})
