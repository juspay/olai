import { expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"
import { NO_CLAIMS, TEST_CLAIMS } from "@olai/format/testlib/claims"
import type { Home } from "olai-plugin-outlines/references"
import { createPaneState } from "./pane/state.ts"
import { createReveal } from "./reveal.ts"
import { nodeTargets } from "./nodes.ts"
import { holdFiles } from "./pages.ts"
import { atFile, atNode, type Route } from "./routes.ts"
import { routingIn } from "./routes.testlib.ts"
import { navigateIn, workspaceOf } from "./workspace.ts"

/** A provider whose answers the test sets; each `home` call is one reading. */
const provider = () => {
  const asked: string[] = []
  const [answer, setAnswer] = createSignal<Home>()
  return { asked, setAnswer, value: { reveal: () => false, home: (id: string) => { asked.push(id); return answer } } }
}

/** A followed reveal lands in the continuation of the press that asked for it,
 *  so the claim is made a turn of the queue after the flush that answered. */
const settled = async () => {
  flush()
  const { promise, resolve } = Promise.withResolvers<void>()
  setTimeout(resolve, 0)
  await promise
  flush()
}

const lane = (address: string) => {
  const routes = routingIn()
  const arrived: string[] = []
  let dispose = () => {}
  const state = createRoot(stop => {
    dispose = stop
    const panes = createPaneState(workspaceOf(routes, address), routes)
    const reveal = createReveal(panes.panes, (_, route: Route | undefined) => { if (route) arrived.push(routes.href(route)) })
    return { ...panes, reveal, routes }
  })
  return { state, arrived, dispose }
}

test("an answer, missing included, is read once per route and provider", () => {
  const files = holdFiles({ claims: () => TEST_CLAIMS, asked: (ask) => ask(TEST_CLAIMS), paths: () => [], standing: () => "loaded", head: () => () => undefined })
  const first = provider()
  let release = nodeTargets.hold(first.value)
  flush()
  const { state, dispose } = lane("/s/%23missing/house.olai")
  try {
    flush()
    expect(first.asked).toEqual(["missing"])
    state.setWorkspace(navigateIn(state.standing(), 1, atFile("garden.olai")))
    first.setAnswer(null)
    flush()
    expect(state.panes()[0]!.revealState()).toBe("missing")
    state.setWorkspace(navigateIn(state.standing(), 1, atFile("other.olai")))
    flush()
    expect(first.asked).toEqual(["missing"])
    release()
    const second = provider()
    release = nodeTargets.hold(second.value)
    flush()
    expect(second.asked).toEqual(["missing"])
    second.setAnswer(new Error("no wire"))
    flush()
    expect(state.panes()[0]!.revealState()).toBe("unavailable")
  } finally { dispose(); release(); files() }
})

test("a pane reads its own node address once the claim table names the file", () => {
  const [table, setTable] = createSignal(NO_CLAIMS)
  const files = holdFiles({ claims: table, asked: (ask) => ask(table()), paths: () => [], standing: () => "loaded", head: () => () => undefined })
  const reader = provider()
  const release = nodeTargets.hold(reader.value)
  flush()
  const { state, arrived, dispose } = lane("/#order")
  try {
    reader.setAnswer("house.olai")
    flush()
    // Nothing is navigated: the pane holds the address it was opened at and
    // reads a route out of it.
    expect(arrived).toEqual([])
    expect(state.routes.href(state.panes()[0]!.route())).toBe("/#order")
    expect(state.panes()[0]!.revealState()).toBe("finding")
    setTable(TEST_CLAIMS)
    flush()
    expect(state.routes.href(state.panes()[0]!.route())).toBe("/house.olai#order")
    expect(arrived).toEqual([])
  } finally { dispose(); release(); files() }
})

test("a followed link keeps its page until the node lands, then pushes", async () => {
  const files = holdFiles({ claims: () => TEST_CLAIMS, asked: (ask) => ask(TEST_CLAIMS), paths: () => [], standing: () => "loaded", head: () => () => undefined })
  const reader = provider()
  const release = nodeTargets.hold(reader.value)
  flush()
  const { state, arrived, dispose } = lane("/garden.olai")
  try {
    expect(state.reveal.follow(0, atNode("order"))).toBe(true)
    await settled()
    expect(reader.asked).toEqual(["order"])
    expect(state.routes.href(state.panes()[0]!.route())).toBe("/garden.olai")
    expect(arrived).toEqual([])
    reader.setAnswer("house.olai")
    await settled()
    expect(arrived).toEqual(["/house.olai#order"])
  } finally { dispose(); release(); files() }
})

test("an ask whose pane has moved on is spent rather than landed", async () => {
  const files = holdFiles({ claims: () => TEST_CLAIMS, asked: (ask) => ask(TEST_CLAIMS), paths: () => [], standing: () => "loaded", head: () => () => undefined })
  const reader = provider()
  const release = nodeTargets.hold(reader.value)
  flush()
  const { state, arrived, dispose } = lane("/garden.olai")
  try {
    expect(state.reveal.follow(0, atNode("order"))).toBe(true)
    await settled()
    state.setWorkspace(navigateIn(state.standing(), 0, atFile("other.olai")))
    reader.setAnswer("house.olai")
    await settled()
    expect(arrived).toEqual([])
  } finally { dispose(); release(); files() }
})
