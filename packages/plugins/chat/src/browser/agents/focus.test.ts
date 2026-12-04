/** WHERE A CHAT PRESS GOES — `./focus.ts`'s `placeOf` as a table, and
 *  `focusAgent` as a caller of navigation's one rule for going to a place,
 *  holding no verb of the router's but that one.
 *
 *  WHICH of the rule's answers a press gets — the pane in front focused, a
 *  tab brought forward, a new tab, or in place — is navigation's own table
 *  (`olai-plugin-navigation`'s `places.test.ts`). What is chat's is what the
 *  place IS: found by the chat's own page, opened as the pair. */
import { describe, expect, test } from "bun:test"
import type { Finding } from "olai-plugin-navigation/places"
import { atFile, zoomNode, type Route } from "olai-plugin-navigation/routes"
import { panesOf, type Workspace } from "olai-plugin-navigation/workspace"

import { besideAgent, type BesideDoors, focusAgent, focusNextNeeding, placeOf, type PressDoors } from "./focus.ts"
import { chatRouteOf } from "./route.ts"
import type { Row } from "./roster.ts"

const NOTE = { kind: "note", path: "notes/plan.md" } as const
const CHAT = chatRouteOf(NOTE)
const PLAN = atFile("notes/plan.md")
const HOUSE = atFile("house.olai")
const INSTALL = zoomNode("install")
const NODE_CHAT = chatRouteOf({ kind: "node", id: "install" })

const row = (over: Partial<Row> = {}): Row => ({
  id: "/notes/plan.md", kind: "note", file: "notes/plan.md", title: "plan",
  engine: "one", session: "s1", memory: 0, waiting: 0, standing: "idle",
  said: null, seen: null, unread: false, sleeps: false, sleep: null, ...over,
})

/** A workspace's panes, left to right, and the one with the caret. */
const shape = (workspace: Workspace) => ({ routes: panesOf(workspace).map((pane) => pane.route), focus: workspace.focus })

describe("the place a press on a chat goes to", () => {
  test("a note's chat is found by its own page and opened as the note and its chat", () => {
    const place = placeOf(row())
    expect(place.found).toEqual({ page: CHAT })
    // THE PAIR IS THE NOTE AND ITS CHAT, the chat focused: a desk is a tab of
    // its own, so nothing in front is overwritten.
    expect(shape(place.open)).toEqual({ routes: [PLAN, CHAT], focus: 1 })
  })

  test("a node's chat opens beside the node's own page", () => {
    const place = placeOf(row({ id: "install", kind: "node", file: "house.olai", title: "install" }))
    expect(place.found).toEqual({ page: NODE_CHAT })
    expect(shape(place.open)).toEqual({ routes: [INSTALL, NODE_CHAT], focus: 1 })
  })
})

describe("a press is a caller of navigation's rule", () => {
  /** The one door a press may spend. Typed as chat's `PressDoors`, so a press
   *  that reached for any other verb of the router's would not compile. */
  const doors = () => {
    const asked: Array<{ readonly found: Finding; readonly open: Workspace | undefined }> = []
    const nav: PressDoors = { goTo: (found, open) => { asked.push({ found, open }) } }
    return { nav, asked }
  }

  test("a press asks navigation to go to the chat's place, once, and does nothing else", () => {
    const { nav, asked } = doors()
    focusAgent(nav, row())
    expect(asked).toHaveLength(1)
    expect(asked[0]!.found).toEqual({ page: CHAT })
    expect(shape(asked[0]!.open!)).toEqual({ routes: [PLAN, CHAT], focus: 1 })
  })
})

describe("Alt + click, Alt + Shift + click, and Open beside", () => {
  const doors = (routes: ReadonlyArray<Route>, focused: number) => {
    const asked: Array<string> = []
    const nav: BesideDoors = {
      panes: () => routes.map((route) => ({ route: () => route })) as never,
      focus: (index) => { asked.push(`focus ${index}`) },
      focusIndex: () => focused,
      openRight: (from, route, forceNew) => { asked.push(`right of ${from}${forceNew === true ? " anew" : ""}: ${JSON.stringify(route)}`) },
    }
    return { nav, asked }
  }

  test("the chat goes to the right of the pane with the caret, in the tab in front", () => {
    const { nav, asked } = doors([HOUSE, INSTALL], 0)
    besideAgent(nav, row())
    expect(asked).toEqual([`right of 0: ${JSON.stringify(CHAT)}`])
  })

  test("a chat already in a pane of this tab is focused there instead", () => {
    const { nav, asked } = doors([HOUSE, CHAT], 0)
    besideAgent(nav, row())
    expect(asked).toEqual(["focus 1"])
  })

  /** `Alt` + `Shift` is "a pane of its own" everywhere in the app, so it
   *  opens one even where the chat is already drawn beside. */
  test("Alt + Shift forces a new pane, drawn once or not", () => {
    const { nav, asked } = doors([HOUSE, CHAT], 0)
    besideAgent(nav, row(), true)
    expect(asked).toEqual([`right of 0 anew: ${JSON.stringify(CHAT)}`])
  })
})

describe("the next chat that needs you", () => {
  const needs = (id: string) => row({ id, kind: "node", file: "house.olai", title: id, standing: "needs-you" })
  const idle = (id: string) => row({ id, kind: "node", file: "house.olai", title: id })
  const pressed = (seated: ReadonlyArray<Row>, front: string | undefined) => {
    const asked: Array<string> = []
    const nav: PressDoors = {
      goTo: (found) => { if ("page" in found) asked.push(JSON.stringify(found.page)) },
    }
    focusNextNeeding(nav, seated, (one) => one.id === front)
    return asked
  }

  test("goes to the next waiting chat after the one in front, wrapping", () => {
    const list = [needs("a"), idle("b"), needs("c")]
    expect(pressed(list, "a")).toEqual([JSON.stringify(chatRouteOf({ kind: "node", id: "c" }))])
    expect(pressed(list, "c")).toEqual([JSON.stringify(chatRouteOf({ kind: "node", id: "a" }))])
  })

  test("does nothing with none waiting", () => {
    expect(pressed([idle("a"), idle("b")], "a")).toEqual([])
  })
})
