import { expect, test } from "bun:test"
import { createRoot, createSignal, flush, onCleanup } from "solid-js"
import { followReading, type SearchProvider } from "./contracts/reading.ts"

test("withdrawn search releases its query and disables takes; return opens a fresh query", () => {
  let closes = 0, opens = 0, takes = 0
  // The provider is spelled out here and CALLED under the root below, so what
  // it registers still belongs to the query's owner while the writes that
  // withdraw and return it are made from outside it.
  const provider: SearchProvider = () => {
    const generation = ++opens
    onCleanup(() => { closes++ })
    return {
      hits: () => [], totals: () => undefined, total: () => generation, failure: () => null,
      refusals: () => [], answering: () => "cabinet", settled: () => true,
      taking: act => act(),
    }
  }
  const state = createRoot(dispose => {
    const [active, setActive] = createSignal<SearchProvider | undefined>(() => provider)
    return { dispose, setActive, found: followReading(active, () => "cabinet") }
  })
  const found = state.found
  expect(found.total()).toBe(1)
  found.taking(() => { takes++ })
  state.setActive(undefined)
  flush()
  expect(closes).toBe(1)
  expect(found.failure()).toContain("Search is unavailable")
  expect(found.answering()).toBeNull()
  found.taking(() => { takes++ })
  expect(takes).toBe(1)
  state.setActive(() => provider)
  flush()
  expect(found.total()).toBe(2)
  expect(found.failure()).toBeNull()
  state.dispose()
  expect(closes).toBe(2)
})

test("a consuming query follows a reactive kind and clears with its owner", () => {
  let released = 0
  const provider: SearchProvider = (_text, pick) => {
    onCleanup(() => { released++ })
    return {
      hits: () => [], total: () => pick?.() === "node" ? 1 : 2,
      totals: () => undefined, failure: () => null, refusals: () => [],
      answering: () => "orchid", settled: () => true, taking: act => act(),
    }
  }
  const state = createRoot(dispose => {
    const [kind, setKind] = createSignal<"node" | "file" | undefined>(undefined)
    return { dispose, setKind, result: followReading(() => provider, () => "orchid", kind) }
  })
  expect(state.result.total()).toBe(2)
  state.setKind("node")
  flush()
  expect(state.result.total()).toBe(1)
  expect(released).toBe(0)
  state.dispose()
  expect(released).toBe(1)
})
