/**
 * What chat's attention leaves on the alerts channel's badge as its parts go
 * (`./attention.ts`). The badge is the channel's and outlives chat, so taking
 * a count off it is a write. A row's count leaves the map in the cleanup its
 * effect returns, and the list's effect wears what is left; the activation's
 * count goes in the undo its settled step returns. The development build's
 * preload fails the test on any diagnostic.
 *
 * No DOM in this leg: the document is hidden and unfocused (so nobody is
 * looking and every waiting question counts), and the readings are a held
 * fake with only what the circuits read.
 */

import { afterEach, beforeEach, expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"
import type { Channel } from "olai-plugin-alerts/contract"
import type { Router } from "olai-plugin-navigation/routing"

import { holdAgentReadings, type AgentReadings } from "../../agents/reading.ts"
import { createAttention } from "./attention.ts"

const saved = Object.fromEntries(["window", "document", "BroadcastChannel"].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
class Silent extends EventTarget {
  constructor(_name: string) { super() }
  postMessage(_value: unknown) {}
  close() {}
}
beforeEach(() => {
  for (const [key, value] of Object.entries({
    window: new EventTarget(),
    document: Object.assign(new EventTarget(), { visibilityState: "hidden", hasFocus: () => false }),
    BroadcastChannel: Silent,
  })) Object.defineProperty(globalThis, key, { value, configurable: true })
})
afterEach(() => {
  for (const [key, descriptor] of Object.entries(saved)) {
    if (descriptor === undefined) Reflect.deleteProperty(globalThis, key)
    else Object.defineProperty(globalThis, key, descriptor)
  }
})

/** Two agents with questions waiting, as the roster's rows say it. */
const row = (id: string, waiting: number) =>
  ({ id, waiting, title: id, said: null, session: null, unread: false, engine: "invented" })

const withAttention = (run: (worn: Array<number>, leave: (id: string) => void, made: () => { readonly dispose: () => void }) => void): void => {
  const [ids, setIds] = createSignal(["kitchen", "garden"])
  const rows = new Map([["kitchen", row("kitchen", 2)], ["garden", row("garden", 3)]])
  const readings = {
    agents: { rows: () => ids().map((id) => rows.get(id)!), at: (id: string) => ids().includes(id) ? rows.get(id) : undefined },
    shownChat: () => undefined,
  } as unknown as AgentReadings
  const release = holdAgentReadings(readings)
  const worn: Array<number> = []
  const alerts = {
    onPress: () => () => {},
    wear: (count: number) => { worn.push(count) },
    chime: () => {},
    notify: async () => {},
  } as unknown as Channel
  try {
    run(
      worn,
      (id) => setIds((now) => now.filter((one) => one !== id)),
      () => createRoot((dispose) => { createAttention({} as Router, alerts, () => false); return { dispose } }),
    )
  } finally {
    release()
  }
}

test("a row leaving takes its count off, and the activation going takes chat's off", () => {
  withAttention((worn, leave, made) => {
    const attention = made()
    flush()
    expect(worn.at(-1)).toBe(5)
    leave("garden")
    flush()
    expect(worn.at(-1)).toBe(2)
    attention.dispose()
    flush()
    expect(worn.at(-1)).toBe(0)
  })
})

test("an activation dropped before it settled wore nothing and takes nothing off", () => {
  withAttention((worn, _leave, made) => {
    made().dispose()
    flush()
    expect(worn).toEqual([])
  })
})
