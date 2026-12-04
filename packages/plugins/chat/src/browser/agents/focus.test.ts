/** WHERE A CHAT PRESS LANDS — `./focus.ts`'s `pressOf` as a table over the
 *  panes in front, and `focusAgent` as the order its four cases are tried in.
 *
 *  A press is a thing a person repeats, so the table is about what a SECOND
 *  press does too: a conversation is drawn once, so a chat already in a pane
 *  is where the press goes, and a chat kept in another tab is brought forward
 *  rather than opened again. */
import { describe, expect, test } from "bun:test"
import { atFile, zoomNode, type Route } from "olai-plugin-navigation/routes"
import { panesOf, type Workspace } from "olai-plugin-navigation/workspace"

import { besideAgent, type BesideDoors, focusAgent, focusNextNeeding, pressOf, type PressDoors } from "./focus.ts"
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

describe("what a press does with the panes in front", () => {
  test("a chat already in a pane is focused there, wherever in the layout it is", () => {
    expect(pressOf(row(), [PLAN, CHAT])).toEqual({ kind: "focus", index: 1 })
    expect(pressOf(row(), [HOUSE, CHAT, INSTALL])).toEqual({ kind: "focus", index: 1 })
  })

  test("a chat in no pane goes to its desk: the page to look for, and the pair to open", () => {
    const press = pressOf(row(), [HOUSE, PLAN])
    if (press.kind !== "desk") throw new Error("this press focused a pane")
    expect(press.page).toEqual(CHAT)
    // THE PAIR IS THE NOTE AND ITS CHAT, the chat focused, whatever was open:
    // a desk is a tab of its own, so nothing in front is overwritten.
    expect(shape(press.pair)).toEqual({ routes: [PLAN, CHAT], focus: 1 })
  })

  test("a node's chat opens beside the node's own page", () => {
    const press = pressOf(row({ id: "install", kind: "node", file: "house.olai", title: "install" }), [HOUSE])
    if (press.kind !== "desk") throw new Error("this press focused a pane")
    expect(press.page).toEqual(NODE_CHAT)
    expect(shape(press.pair)).toEqual({ routes: [INSTALL, NODE_CHAT], focus: 1 })
  })
})

describe("the order a press tries its doors in", () => {
  /** Navigation's doors, answering as told, recording what was asked. */
  const doors = (routes: ReadonlyArray<Route>, answers: { readonly forward: boolean; readonly tab: boolean }) => {
    const asked: Array<string> = []
    const nav: PressDoors = {
      // Only the route of each pane is read.
      panes: () => routes.map((route) => ({ route: () => route })) as never,
      focus: (index) => { asked.push(`focus ${index}`) },
      bringForward: () => { asked.push("bring forward"); return answers.forward },
      openTab: () => { asked.push("open a tab"); return answers.tab },
      open: () => { asked.push("open in place") },
    }
    return { nav, asked }
  }

  test("a chat in front is focused and no tab is asked for", () => {
    const { nav, asked } = doors([HOUSE, CHAT], { forward: true, tab: true })
    focusAgent(nav, row())
    expect(asked).toEqual(["focus 1"])
  })

  test("a chat kept in another tab is brought forward and nothing opens", () => {
    const { nav, asked } = doors([HOUSE], { forward: true, tab: true })
    focusAgent(nav, row())
    expect(asked).toEqual(["bring forward"])
  })

  test("a chat with no tab gets a new one", () => {
    const { nav, asked } = doors([HOUSE], { forward: false, tab: true })
    focusAgent(nav, row())
    expect(asked).toEqual(["bring forward", "open a tab"])
  })

  test("with no tabs drawn the pair opens in place", () => {
    const { nav, asked } = doors([HOUSE], { forward: false, tab: false })
    focusAgent(nav, row())
    expect(asked).toEqual(["bring forward", "open a tab", "open in place"])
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
      panes: () => [] as never,
      focus: () => {},
      bringForward: (route) => { asked.push(JSON.stringify(route)); return true },
      openTab: () => true,
      open: () => {},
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
