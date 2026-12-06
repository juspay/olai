/**
 * A SLOT'S READERS WAKE FOR THAT SLOT ALONE (`./remembered.ts`).
 *
 * The facade answers every slot under one counter, so a face hung anywhere
 * woke every reader of every slot — each row of a long outline, for a plugin
 * switch that hung nothing on a row (juspay/olai#766).
 *
 * UNDER THE BROWSER CONDITION: the server build never re-runs an effect, so a
 * suite about which effects re-run would pass having re-run nothing.
 */

import { expect, test } from "bun:test"
import { createEffect, createRoot, createSignal, flush } from "solid-js"
import type { Faces, Hung } from "@olai/plugin-api"

import { rememberFaces } from "./remembered.ts"

/** A stand-in for the facade: a table of slots read under one counter that
 *  moves on every change anywhere, as the host's batched signal does. */
const table = () => {
  const [revision, setRevision] = createSignal(0)
  const slots = new Map<string, ReadonlyArray<Hung<unknown> & { readonly key?: string }>>()
  const facade = {
    hung: (slot: string) => { revision(); return [...(slots.get(slot) ?? [])] },
    dressed: (slot: string) => { revision(); return new Map((slots.get(slot) ?? []).map((one) => [one.key ?? one.plugin, one.face])) },
    only: (slot: string) => { revision(); return slots.get(slot)?.[0] ?? null },
  } as unknown as Faces
  const hang = (slot: string, one: Hung<unknown> & { readonly key?: string }): void => {
    slots.set(slot, [...(slots.get(slot) ?? []), one])
    setRevision((value) => value + 1)
    flush()
  }
  return { facade, hang }
}

const READERS = 50
const SLOT = "outline.row.placement"

/** N effects reading one slot's dressing through `faces`; their runs. */
const readers = (faces: Faces) => {
  const runs = Array.from({ length: READERS }, () => 0)
  const stop = createRoot((dispose) => {
    for (let at = 0; at < READERS; at++) {
      createEffect(() => faces.dressed(SLOT as never), () => { runs[at]! += 1 })
    }
    return dispose
  })
  flush()
  return { runs: () => [...runs], stop }
}

test("a face hung in another slot wakes no reader of this one", () => {
  const { facade, hang } = table()
  const remembered = rememberFaces(facade)
  const { runs, stop } = readers(remembered.faces)
  const before = runs()
  hang("outline.row.aside", { plugin: "git", face: {} })
  expect(runs()).toEqual(before)
  // ...and a face hung in THIS slot wakes each of them once.
  hang(SLOT, { plugin: "tabs", key: "tabs:pinned", face: {} })
  expect(runs()).toEqual(before.map((one) => one + 1))
  stop()
  remembered.dispose()
})

test("read through the facade itself, every reader wakes for any slot", () => {
  const { facade, hang } = table()
  const { runs, stop } = readers(facade)
  const before = runs()
  hang("outline.row.aside", { plugin: "git", face: {} })
  expect(runs()).toEqual(before.map((one) => one + 1))
  stop()
})

test("the lists and the one seat are remembered too, compared by what they hold", () => {
  const { facade, hang } = table()
  const remembered = rememberFaces(facade)
  let lists = 0
  let seats = 0
  const stop = createRoot((dispose) => {
    createEffect(() => remembered.faces.hung("outline.row.aside" as never), () => { lists += 1 })
    createEffect(() => remembered.faces.only("app.viewer" as never), () => { seats += 1 })
    return dispose
  })
  flush()
  hang("outline.row.fold", { plugin: "chat", face: {} })
  expect([lists, seats]).toEqual([1, 1])
  hang("outline.row.aside", { plugin: "git", face: {} })
  expect([lists, seats]).toEqual([2, 1])
  stop()
  remembered.dispose()
})
