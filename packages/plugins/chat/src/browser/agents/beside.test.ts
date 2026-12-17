/** Which pane a conversation is already drawn in — the whole of the
 *  drawn-once rule (`./beside.ts`). */
import { describe, expect, test } from "bun:test"
import type { AgentItem } from "@olai/format"
import { atFile, zoomNode, type Route } from "olai-plugin-navigation/routes"

import { besideOf, drawnByKey, drawnIn, marginHolds, marginOwner } from "./beside.ts"
import { chatRouteOf } from "./route.ts"

/** The page's own form (`./ChatBeside.tsx`'s `useBeside`): every chat's pane
 *  in one walk, then the answer as seen from pane `here`. */
const beside = (routes: ReadonlyArray<Route>, key: string, here: number): number | null =>
  besideOf(drawnByKey(routes).get(key), here)

const NOTE: AgentItem = { kind: "note", path: "notes/plan.md" }
const NODE: AgentItem = { kind: "node", id: "install" }
const chat = chatRouteOf

describe("the pane a chat is drawn in", () => {
  test("a chat page in the layout is found by the item's key", () => {
    expect(beside([atFile("notes/plan.md"), chat(NOTE)], "/notes/plan.md", 0)).toBe(1)
    expect(beside([chat(NODE), atFile("house.olai")], "install", 1)).toBe(0)
  })

  test("another item's chat is not this item's", () => {
    expect(beside([chat(NODE), atFile("house.olai")], "/notes/plan.md", 1)).toBeNull()
  })

  test("the item's own page is not its chat's page", () => {
    expect(beside([atFile("notes/plan.md"), zoomNode("install")], "/notes/plan.md", 1)).toBeNull()
    expect(beside([zoomNode("install"), atFile("house.olai")], "install", 1)).toBeNull()
  })

  // THE PANE THAT DRAWS IS NOT "BESIDE" ITSELF: the leftmost pane holding the
  // chat page draws the conversation, and a page that counted itself would
  // draw a sentence about its own column instead.
  test("the pane that draws is never its own answer", () => {
    expect(beside([chat(NOTE)], "/notes/plan.md", 0)).toBeNull()
  })

  // TWO PANES ON ONE CHAT settle on the SAME pane: pane 0 draws, pane 1 says
  // so. Each answering "the other one" is how both panes end up drawing a
  // sentence and the conversation nowhere.
  test("with two panes on one chat the leftmost draws and the other points at it", () => {
    expect(beside([chat(NOTE), chat(NOTE)], "/notes/plan.md", 0)).toBeNull()
    expect(beside([chat(NOTE), chat(NOTE)], "/notes/plan.md", 1)).toBe(0)
  })

  // WHAT A PRESS ASKS — where the chat already is, including the pane
  // pressing, so *Open beside* from the chat page itself goes nowhere new
  // rather than opening a second column with the same route.
  test("a press is told the pane holding it, its own included", () => {
    expect(drawnIn([chat(NOTE)], "/notes/plan.md")).toBe(0)
    expect(drawnIn([chat(NOTE), chat(NOTE)], "/notes/plan.md")).toBe(0)
    expect(drawnIn([atFile("notes/plan.md")], "/notes/plan.md")).toBeNull()
  })

  test("with no pane drawing it, nothing is beside", () => {
    expect(beside([], "install", 0)).toBeNull()
    expect(beside([atFile("house.olai")], "install", 0)).toBeNull()
  })
})

// THE RULE FOR EVERY KEY AT ONCE is the same rule: over every layout the cases
// above use, the one walk's answer for each key is `drawnIn`'s — the walk a
// press takes for one key.
describe("every chat's pane at once", () => {
  const layouts: ReadonlyArray<ReadonlyArray<Route>> = [
    [atFile("notes/plan.md"), chat(NOTE)],
    [chat(NODE), atFile("house.olai")],
    [atFile("notes/plan.md"), zoomNode("install")],
    [zoomNode("install"), atFile("house.olai")],
    [chat(NOTE)],
    [chat(NOTE), chat(NOTE)],
    [chat(NODE), chat(NOTE), chat(NODE)],
    [atFile("house.olai")],
    [],
  ]
  const keys = ["/notes/plan.md", "install", "elsewhere"]
  test.each(layouts.map((routes) => [routes.length, routes] as const))("a layout of %i panes", (_, routes) => {
    const all = drawnByKey(routes)
    for (const key of keys) {
      expect(all.get(key) ?? null).toBe(drawnIn(routes, key))
    }
  })
})


describe("a conversation's claim on a page's margin", () => {
  test("one claim per conversation, first pane wins", () => {
    const claims = [
      { pane: "pane-b", index: 1, key: "install" },
      { pane: "pane-a", index: 0, key: "install" },
    ]
    expect(marginHolds(claims, "pane-a", "install")).toBe(true)
    expect(marginHolds(claims, "pane-b", "install")).toBe(true)
    expect(marginHolds(claims, "pane-a", "order")).toBe(false)
    expect(marginHolds([], "pane-a", "install")).toBe(false)
    expect(marginOwner(claims, "install")?.pane).toBe("pane-a")
    expect(marginOwner(claims, "order")).toBeUndefined()
  })
})
