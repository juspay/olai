/**
 * A ROW ASKING WHERE ITS CHAT IS DRAWN WAKES FOR ITS OWN CHAT ALONE
 * (`./drawn.ts`, `./ChatBeside.tsx`'s `useBeside`).
 *
 * Asked of the panes directly, every such row of a long outline woke whenever
 * any pane's page moved (juspay/olai#766). From the page's store, only the row
 * whose chat a pane now draws does.
 *
 * UNDER THE BROWSER CONDITION: the server build never re-runs a memo.
 */

import { expect, test } from "bun:test"
import { createEffect, createRoot, createSignal, flush, type Accessor } from "solid-js"
import type { Navigation } from "olai-plugin-navigation/contract"
import { PaneProvider } from "olai-plugin-navigation/pane"
import { atFile, type Route } from "olai-plugin-navigation/routes"
import { RouterProvider, type Router } from "olai-plugin-navigation/routing"

import { holdDrawnChats } from "../navigation.ts"
import { useBeside } from "./ChatBeside.tsx"
import { drawnChats } from "./drawn.ts"
import { chatRouteOf } from "./route.ts"

const KEYS = Array.from({ length: 40 }, (_, at) => `node-${at}`)
const resolve = (view: unknown): unknown => typeof view === "function" ? resolve(view()) : view

test("a pane moving to one chat's page wakes the row asking about that chat alone", () => {
  // A stand-in for the page's router: two panes, each with a route of its own.
  const [left] = createSignal<Route>(atFile("house.olai"))
  const [right, setRight] = createSignal<Route>(atFile("yard.olai"))
  const panes = (): ReadonlyArray<{ readonly id: string; readonly route: Accessor<Route> }> =>
    [{ id: "left", route: left }, { id: "right", route: right }]
  const router = { panes, lanes: () => [] } as unknown as Navigation & Router
  const asked = new Map<string, number>(KEYS.map((key) => [key, 0]))
  const answers = new Map<string, number | null>()
  // MADE AND HELD AS THE ACTIVATION DOES: the store in a root of its own, the
  // hold (a write) outside every owner.
  const drawn = drawnChats(router)
  const release = holdDrawnChats(drawn)
  // THE ROWS' QUESTIONS, asked under the page as a row asks them. The page
  // is kept DRAWN — an effect reads what it returns, as a renderer inserting
  // it would — or what it made is let go the moment nobody reads it.
  const besides: Array<readonly [string, Accessor<number | null>]> = []
  const stopPage = createRoot((dispose) => {
    const page = RouterProvider({
      router,
      get children() {
        return PaneProvider({
          index: 0,
          get children() {
            for (const key of KEYS) {
              besides.push([key, useBeside(() => {
                asked.set(key, asked.get(key)! + 1)
                return key
              })])
            }
            return undefined
          },
        })
      },
    })
    createEffect(() => resolve(page), () => {})
    return dispose
  })
  flush()
  // ...and read by one effect each, as each row's drawing reads it.
  const stopRows = createRoot((dispose) => {
    for (const [key, beside] of besides) createEffect(beside, (at) => { answers.set(key, at) })
    return dispose
  })
  flush()
  expect(besides.length).toBe(KEYS.length)
  const before = new Map(asked)
  setRight(chatRouteOf({ kind: "node", id: "node-7" }))
  flush()
  const again = KEYS.filter((key) => asked.get(key) !== before.get(key))
  expect(again).toEqual(["node-7"])
  expect(answers.get("node-7")).toBe(1)
  expect(answers.get("node-8")).toBeNull()
  stopRows()
  stopPage()
  release()
  drawn.dispose()
})
