/**
 * Whose arrival it is, and whether it has happened — the landing rules, done as
 * arithmetic.
 *
 * They lived inside `./router.tsx` until this file, where the only way to reach
 * them was to drive a browser at a two-pane address and read where a heading
 * ended up. Those scenarios still hold what only a browser can say — that a
 * reader really is in front of the section (`second_pane.feature`,
 * `html_previews.feature`) — but which pane is owed what, and what a navigation
 * next door does to it, is a question about a map, and a question about a map
 * should be answered by asking one.
 *
 * The five claims:
 *
 *   - **every pane that named a section is owed one**, which is what a two-pane
 *     link is and what one slot for the workspace could never pay;
 *   - **a mark is about the page the act that made it was about**, so an
 *     address that has come to mean something else — a plugin switched on, a
 *     claim table arriving after the first paint — owes the pane what it names
 *     now;
 *   - **a pane's landing is only ever news about that pane**, so a navigation
 *     next door leaves it exactly as it was;
 *   - **spending names what it spends** — the pane, the page and the place —
 *     because an act is performed a frame after it is decided on and a
 *     navigation can arrive in between;
 *   - **nothing to say is said with the same map** (`asTheyWere`, and every
 *     spend of a landing there is nothing to spend), because the signal these
 *     live on compares by identity and a fresh map where nothing changed would
 *     wake every pane to tell it nothing.
 *
 * IT SITS BESIDE `./landing.ts` NOW, and did not: routing became this row and
 * the bench stayed in `@olai/web` as `client/landing.test.ts`, spelling
 * `olai-plugin-navigation` three times from a package that is supposed to name
 * no plugin at all. `@olai/bundle`'s `fence.test.ts` is where that equality is
 * held, and it reads `[]` for every general package now.
 */

import { describe, expect, test } from "bun:test"

import { landingIn, landingOf, landingsOf, marked, nowhere, NOWHERE, spent } from "./landing.ts"
import { routingIn } from "./routes.testlib.ts"

/** No plugin claims a URL — see `./routes.test.ts`. */
const routes = routingIn()
const { routeOf } = routes
import { lone, panesOf, workspaceOf } from "./workspace.ts"

/** A two-pane address whose panes both name a heading — the shape the whole
 *  per-pane rule exists for. */
const BOTH = workspaceOf(routes, "/s/notes%2Fbeds.md%23slats/notes%2Fdeep.html%23beds")

describe("what an address is owed", () => {
  test("a heading address is a landing; a whole page is not", () => {
    expect(landingOf(routeOf("/notes/beds.md#slats"))).toEqual({
      file: "notes/beds.md",
      at: "slats",
      spent: false,
    })
    expect(landingOf(routeOf("/notes/beds.md"))).toBeUndefined()
  })

  test("a ROW of an outline is the outline's landing; a bare node is none", () => {
    expect(landingOf(routeOf("/house.olai#kitchen"))).toEqual({
      file: "house.olai",
      at: "kitchen",
      spent: false,
    })
    // `/#id` is the zoom permalink — an arrival AT the node's page rather
    // than inside one, so nothing performs an act over its rows.
    expect(landingOf(routeOf("/#kitchen"))).toBeUndefined()
  })

  test("every pane that named a section is owed one, not just the focused", () => {
    const owed = landingsOf(BOTH)
    const panes = panesOf(BOTH)
    expect(landingIn(routes, owed, 0, panes[0]!.route)).toEqual({ file: "notes/beds.md", at: "slats", spent: false })
    expect(landingIn(routes, owed, 1, panes[1]!.route)).toEqual({ file: "notes/deep.html", at: "beds", spent: false })
  })

  test("a pane at a whole page is owed nothing, beside one that is", () => {
    const both = workspaceOf(routes, "/s/house.olai/notes%2Fbeds.md%23slats")
    const owed = landingsOf(both)
    const panes = panesOf(both)
    expect(landingIn(routes, owed, 0, panes[0]!.route)).toBeUndefined()
    expect(landingIn(routes, owed, 1, panes[1]!.route)?.at).toBe("slats")
  })

  test("a lone page is the same question with one pane", () => {
    const here = lone(routeOf("/notes/beds.md#slats"))
    expect(landingIn(routes, landingsOf(here), 0, panesOf(here)[0]!.route)?.at).toBe("slats")
    const whole = lone(routeOf("/house.olai"))
    expect(landingIn(routes, landingsOf(whole), 0, panesOf(whole)[0]!.route)).toBeUndefined()
  })

  test("a pane nobody has spoken about is owed nothing, address or no address", () => {
    expect(landingIn(routes, NOWHERE, 0, routeOf("/notes/beds.md#slats"))).toBeUndefined()
  })
})

describe("a mark is about the page it was made about", () => {
  // The reinterpretation: a pane keeps its ADDRESS and reads a route out of it,
  // so a plugin that claims the URL already in the bar hands the pane a page
  // nobody has ever been taken into — and the section that address names is an
  // arrival it has not had.
  test("an address that has come to mean something else owes what it now names", () => {
    const before = routeOf("/notes/beds.md")
    const excused = marked(NOWHERE, 0, before, undefined)
    const after = routeOf("/notes/beds.md#slats")
    expect(landingIn(routes, excused, 0, before)).toBeUndefined()
    expect(landingIn(routes, excused, 0, after)).toEqual({ file: "notes/beds.md", at: "slats", spent: false })
  })

  test("a pane told it is owed nothing stays owed nothing while it shows that page", () => {
    const route = routeOf("/notes/beds.md#slats")
    expect(landingIn(routes, marked(NOWHERE, 0, route, undefined), 0, route)).toBeUndefined()
  })

  test("the panes a renumbering leaves are told about the pages they show", () => {
    const left = nowhere(BOTH)
    const panes = panesOf(BOTH)
    expect(landingIn(routes, left, 0, panes[0]!.route)).toBeUndefined()
    expect(landingIn(routes, left, 1, panes[1]!.route)).toBeUndefined()
  })
})

describe("one pane's news is one pane's", () => {
  test("marking a pane leaves the others exactly as they were", () => {
    const owed = landingsOf(BOTH)
    const other = routeOf("/notes/other.md#top")
    const after = marked(owed, 0, other, landingOf(other))
    expect(landingIn(routes, after, 0, other)?.file).toBe("notes/other.md")
    expect(after.get(1)).toBe(owed.get(1))
  })

  test("a pane navigated to a whole page is owed nothing, and nobody else moves", () => {
    const owed = landingsOf(BOTH)
    const whole = routeOf("/notes/deep.html")
    const after = marked(owed, 1, whole, undefined)
    expect(landingIn(routes, after, 1, whole)).toBeUndefined()
    expect(after.get(0)).toBe(owed.get(0))
  })
})

describe("spending an arrival", () => {
  const beds = () => panesOf(BOTH)[0]!.route
  const deep = () => panesOf(BOTH)[1]!.route

  test("the act is performed once, and the slug is still readable after", () => {
    const owed = landingsOf(BOTH)
    const after = spent(routes, owed, 0, beds(), "notes/beds.md", "slats")
    // Still there to be READ, slug and all: the preview builds its frame's URL
    // out of it, so a landing that VANISHED when it was spent would re-point
    // the frame at the file for nobody's reason.
    expect(landingIn(routes, after, 0, beds())).toEqual({ file: "notes/beds.md", at: "slats", spent: true })
    // …and not spendable twice.
    expect(spent(routes, after, 0, beds(), "notes/beds.md", "slats")).toBe(after)
  })

  test("an act about the landing before this one spends nothing", () => {
    const owed = landingsOf(BOTH)
    expect(spent(routes, owed, 0, beds(), "notes/beds.md", "somewhere-else")).toBe(owed)
    expect(spent(routes, owed, 0, beds(), "notes/gone.md", "slats")).toBe(owed)
    // …including one aimed at the pane next door's page.
    expect(spent(routes, owed, 0, beds(), "notes/deep.html", "beds")).toBe(owed)
  })

  test("a pane owed nothing cannot be spent", () => {
    expect(spent(routes, NOWHERE, 0, beds(), "notes/beds.md", "slats")).toBe(NOWHERE)
  })

  test("an arrival at a page the address came to name is spent against THAT page", () => {
    const excused = marked(NOWHERE, 0, routeOf("/notes/beds.md"), undefined)
    const after = spent(routes, excused, 0, beds(), "notes/beds.md", "slats")
    expect(landingIn(routes, after, 0, beds())).toEqual({ file: "notes/beds.md", at: "slats", spent: true })
  })

  test("spending one pane leaves the other owed", () => {
    const after = spent(routes, landingsOf(BOTH), 1, deep(), "notes/deep.html", "beds")
    expect(landingIn(routes, after, 1, deep())?.spent).toBe(true)
    expect(landingIn(routes, after, 0, beds())?.spent).toBe(false)
  })
})
