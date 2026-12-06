/**
 * A ROW RE-SHIPPED SAYING WHAT IT SAID WAKES NOBODY (`./held.ts`).
 *
 * A plugin switch, a reconnect and a reading built again all hand the page
 * every row a second time, each a new object with the same content. A reader
 * that woke for each would draw the whole conversation again — its markdown
 * parsed again, row by row — for nothing that changed (juspay/olai#766).
 *
 * UNDER THE BROWSER CONDITION, for `../settled.browsertest.ts`'s reason: the
 * server build never re-runs a memo, so a suite about which memos re-run would
 * pass having re-run nothing.
 */

import { expect, test } from "bun:test"
import { createEffect, createRoot, createSignal, flush } from "solid-js"
import type { ChatEntry } from "olai-plugin-chat/wire"

import { holdEntry } from "./held.ts"

/** One row's source, held the way a mapper holds it, and a reader counting
 *  how often it was woken. */
const reader = (initial: ChatEntry | undefined) => {
  const [source, setSource] = createSignal<ChatEntry | undefined>(initial)
  let runs = 0
  let seen: ChatEntry | undefined
  const stop = createRoot((dispose) => {
    const held = holdEntry(source)
    createEffect(held, (value) => {
      runs += 1
      seen = value
    })
    return dispose
  })
  flush()
  const ship = (next: ChatEntry | undefined): void => {
    setSource(() => next)
    flush()
  }
  return { ship, runs: () => runs, seen: () => seen, stop }
}

const said = (text: string): ChatEntry => ({
  kind: "agent",
  id: "a1",
  seq: 3,
  since: "2020-01-01T00:00:00.000Z",
  text,
})

const called = (reply: Extract<ChatEntry, { kind: "tool" }>["reply"]): ChatEntry => ({
  kind: "tool",
  id: "t1",
  seq: 4,
  since: "2020-01-01T00:00:00.000Z",
  text: "Read finishes.md",
  status: "completed",
  reply,
})

test("a row re-shipped saying what it said wakes nobody", () => {
  const row = reader(said("Done. See [finishes](finishes.md)."))
  const before = row.runs()
  row.ship(said("Done. See [finishes](finishes.md)."))
  expect(row.runs()).toBe(before)
  row.stop()
})

test("a tool row re-shipped with the same reply payload wakes nobody", () => {
  const row = reader(called({ lines: [1, 2, 3], file: { path: "finishes.md", kept: true } }))
  const before = row.runs()
  row.ship(called({ lines: [1, 2, 3], file: { path: "finishes.md", kept: true } }))
  expect(row.runs()).toBe(before)
  row.stop()
})

test("a row whose text moved wakes its reader once", () => {
  const row = reader(said("Done."))
  const before = row.runs()
  row.ship(said("Done. All three."))
  expect(row.runs()).toBe(before + 1)
  expect(row.seen()).toEqual(said("Done. All three."))
  row.stop()
})

test("a tool row whose reply moved wakes its reader once", () => {
  const row = reader(called({ lines: [1, 2, 3] }))
  const before = row.runs()
  row.ship(called({ lines: [1, 2, 4] }))
  expect(row.runs()).toBe(before + 1)
  row.stop()
})

test("a row leaving and returning passes through", () => {
  const row = reader(said("Done."))
  const before = row.runs()
  row.ship(undefined)
  expect(row.runs()).toBe(before + 1)
  expect(row.seen()).toBeUndefined()
  row.ship(undefined)
  expect(row.runs()).toBe(before + 1)
  row.ship(said("Done."))
  expect(row.runs()).toBe(before + 2)
  expect(row.seen()).toEqual(said("Done."))
  row.stop()
})
