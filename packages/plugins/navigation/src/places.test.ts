/**
 * GOING TO A PLACE — `./places.ts`'s rule as a table: which kind of gesture a
 * press is, what "already shows it" reads, and which of the rule's three
 * answers a place gets, for a page, a pair and a layout.
 */

import { describe, expect, test } from "bun:test"
import { intentOf, type Press } from "@olai/surface"

import { gestureOf, goToPlace, GOES_TO_PLACES, openingOf, PLACES_SELECTOR, sameAddress, shownIn, type Finding, type PlaceDoors } from "./places.ts"
import { atFile, zoomNode, type Route } from "./routes.ts"
import { lone, openRight, panesOf, type Workspace } from "./workspace.ts"

const HOUSE = atFile("house.olai")
const PLAN = atFile("notes/plan.md")
const INSTALL = zoomNode("install")
const href = (route: Route) => JSON.stringify(route)
const byAddress = sameAddress(href)
const row = (...routes: ReadonlyArray<Route>): Workspace =>
  routes.slice(1).reduce((at, route, index) => openRight(at, index, route, true), lone(routes[0]!))

describe("which kind of gesture a press is", () => {
  const press = (over: Partial<Press>): Press =>
    ({ defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...over }) as Press
  const kind = (over: Partial<Press>, marked: boolean) => {
    const intent = intentOf(press(over))
    return intent === null ? "the browser's" : gestureOf(intent, marked)
  }

  test("a plain press under the mark goes to a place, and anywhere else reads on", () => {
    expect(kind({}, true)).toBe("go to a place")
    expect(kind({}, false)).toBe("read on")
  })

  test("Alt and Alt + Shift open beside, marked or not", () => {
    for (const marked of [true, false]) {
      expect(kind({ altKey: true }, marked)).toBe("beside")
      expect(kind({ altKey: true, shiftKey: true }, marked)).toBe("beside")
    }
  })

  test("Ctrl, Cmd, Shift and the middle button stay the browser's, marked or not", () => {
    for (const marked of [true, false]) {
      expect(kind({ ctrlKey: true }, marked)).toBe("the browser's")
      expect(kind({ metaKey: true }, marked)).toBe("the browser's")
      expect(kind({ shiftKey: true }, marked)).toBe("the browser's")
      expect(kind({ button: 1 }, marked)).toBe("the browser's")
    }
  })

  test("the selector is the attribute a face marks its subtree with", () => {
    expect(PLACES_SELECTOR).toBe(`[${GOES_TO_PLACES}]`)
  })
})

describe("what already shows a place", () => {
  test("a page is shown by any pane that has it, alone or beside others", () => {
    expect(shownIn(byAddress, lone(HOUSE), { page: HOUSE })).toBe(0)
    expect(shownIn(byAddress, row(PLAN, HOUSE, INSTALL), { page: HOUSE })).toBe(1)
    expect(shownIn(byAddress, row(PLAN, INSTALL), { page: HOUSE })).toBe(-1)
  })

  test("a layout is shown by the same pages in the same order, whatever is focused, and keeps its focus", () => {
    const whole = row(HOUSE, PLAN)
    expect(shownIn(byAddress, whole, { whole })).toBe(1)
    expect(shownIn(byAddress, { ...whole, focus: 0 }, { whole })).toBe(0)
    expect(shownIn(byAddress, row(PLAN, HOUSE), { whole })).toBe(-1)
    expect(shownIn(byAddress, row(HOUSE, PLAN, INSTALL), { whole })).toBe(-1)
    expect(shownIn(byAddress, lone(HOUSE), { whole })).toBe(-1)
  })
})

describe("the rule's one answer", () => {
  /** Navigation's doors, recording what was asked. */
  const doors = (front: Workspace) => {
    const asked: Array<string> = []
    const place: PlaceDoors = {
      here: {
        routes: { href } as never,
        workspace: () => front,
        focusIndex: () => front.focus,
        focus: (index) => { asked.push(`focus ${index}`) },
        goIn: (index, route) => { asked.push(`in pane ${index}: ${JSON.stringify(route)}`) },
        open: (workspace) => { asked.push(`open in place ${JSON.stringify(panesOf(workspace).map((pane) => pane.route))}`) },
      },
    }
    return { place, asked }
  }
  const PAGE: Finding = { page: PLAN }
  const PAIR = row(HOUSE, PLAN)
  const LAYOUT: Finding = { whole: row(HOUSE, INSTALL) }

  const inPlace = (front: Workspace, found: Finding, open?: Workspace) => {
    const { place, asked } = doors(front)
    expect(goToPlace(place, found, open)).toBe("in place")
    return asked
  }

  test("a page opens as itself", () => {
    expect(openingOf(PAGE)).toEqual(lone(PLAN))
  })

  test("a page goes into the pane with the caret, even where another pane shows it", () => {
    expect(inPlace(row(HOUSE, INSTALL), PAGE)).toEqual([`in pane 1: ${JSON.stringify(PLAN)}`])
    expect(inPlace({ ...row(PLAN, INSTALL), focus: 1 }, PAGE)).toEqual([`in pane 1: ${JSON.stringify(PLAN)}`])
  })

  test("a pair focuses the pane in front that draws its page, and otherwise becomes the window", () => {
    expect(inPlace(row(INSTALL, PLAN), PAGE, PAIR)).toEqual(["focus 1"])
    expect(inPlace(lone(INSTALL), PAGE, PAIR)).toEqual([`open in place ${JSON.stringify([HOUSE, PLAN])}`])
  })

  test("a layout becomes the window, as a pinned layout always did", () => {
    expect(inPlace(lone(INSTALL), LAYOUT)).toEqual([`open in place ${JSON.stringify([HOUSE, INSTALL])}`])
    expect(inPlace(row(HOUSE, INSTALL), LAYOUT)).toEqual([`open in place ${JSON.stringify([HOUSE, INSTALL])}`])
  })
})
