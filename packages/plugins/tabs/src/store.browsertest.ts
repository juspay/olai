import { expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"

import type { Navigation } from "olai-plugin-navigation/contract"
import { atFile, NO_PAGES, routingOver } from "olai-plugin-navigation/routes"
import { lone, panesOf, type Workspace, workspaceOf, workspaceRoutingOver } from "olai-plugin-navigation/workspace"

import { TABS_KEY } from "./persist.ts"
import { createTabs } from "./store.ts"

/**
 * THE STORE OVER A ROUTER THAT WRITES DOWN WHAT IT WAS ASKED — which lane was
 * switched in with which key, which lane was forgotten, in what order — so the
 * order the store drives the navigation row in is a claim here rather than
 * something only the browser suite could notice.
 */
const fakeRouter = (first: string) => {
  const routes = workspaceRoutingOver(routingOver(() => undefined, () => NO_PAGES))
  const [workspace, setWorkspace] = createSignal<Workspace>(workspaceOf(routes, first))
  let key = "k0"
  let lane: string | null = null
  let minted = 0
  const said: Array<string> = []
  const laneOf = (name: () => string | null, shown: () => Workspace) =>
    ({ workspace: shown, panes: () => panesOf(shown()).map(pane => ({ route: () => pane.route })), info: () => undefined, lane: name, routes })
  // THE LANES BUILT HIDDEN, after the one in front: what `warmLane` made.
  const [warmed, setWarmed] = createSignal<ReadonlyArray<ReturnType<typeof laneOf>>>([])
  const front = laneOf(() => lane, workspace)
  const router = {
    routes,
    workspace,
    lanes: () => [front, ...warmed()],
    warmLane: (name: string, seed: Workspace) => {
      said.push(`warm ${name} ${routes.href(panesOf(seed)[0]!.route)}`)
      setWarmed(all => [...all, laneOf(() => name, () => seed)])
    },
    focus: (index: number) => said.push(`focus ${index}`),
    entryKey: () => key,
    lane: () => lane,
    switchLane: (next: string | null, to?: { readonly workspace: Workspace; readonly key?: string }) => {
      lane = next
      if (to !== undefined) key = to.key ?? `m${++minted}`
      said.push(`switch ${next} ${to === undefined ? key : (to.key ?? "(new)")}`)
      if (to !== undefined) setWorkspace(to.workspace)
      return key
    },
    forgetLane: (lane: string) => said.push(`forget ${lane}`),
    open: (next: Workspace) => {
      key = `m${++minted}`
      said.push("open")
      setWorkspace(next)
    },
    go: (route: Parameters<Navigation["go"]>[0]) => setWorkspace(lone(route)),
  }
  return { router: router as unknown as Navigation, said, go: router.go, setKey: (next: string) => { key = next } }
}

const storage = () => {
  const kept = new Map<string, string>()
  const saved = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (name: string) => kept.get(name) ?? null,
      setItem: (name: string, value: string) => kept.set(name, value),
      removeItem: (name: string) => kept.delete(name),
    },
  })
  return {
    kept,
    restore: () => saved ? Object.defineProperty(globalThis, "localStorage", saved) : Reflect.deleteProperty(globalThis, "localStorage"),
  }
}

const withStore = (first: string, run: (parts: ReturnType<typeof fakeRouter> & { tabs: ReturnType<typeof createTabs>; desk: (on: boolean) => void; kept: Map<string, string> }) => void, stored?: string) => {
  const store = storage()
  if (stored !== undefined) store.kept.set(TABS_KEY, stored)
  let dispose = () => {}
  try {
    // MADE inside a root; REGISTERED and pressed outside it. A registration is
    // a write, and the plugin's own are made from its `apply` (`./browser.tsx`),
    // which is nobody's owned scope — a root's body is.
    const made = createRoot((stop) => {
      dispose = stop
      const router = fakeRouter(first)
      const tabs = createTabs(router.router)
      const [desktop, setDesk] = createSignal(false)
      return { ...router, tabs, desktop, setDesk, kept: store.kept }
    })
    const stopDraw = made.tabs.draw(made.desktop)
    const stopLane = made.tabs.takeLane()
    const stopFollow = made.tabs.follow()
    flush()
    run({ ...made, desk: (on: boolean) => { made.setDesk(on); flush() } })
    stopFollow()
    stopLane()
    stopDraw()
  } finally {
    dispose()
    store.restore()
  }
}

const hrefs = (tabs: ReturnType<typeof createTabs>) => tabs.tabs().map((tab) => tab.href)

test("the lane is held only while a strip draws on a desk, and given back when it stops", () => {
  withStore("/house.olai", ({ tabs, said, desk }) => {
    expect(said).toEqual([])
    desk(true)
    expect(said).toEqual(["switch t1 k0"])
    desk(false)
    expect(said).toEqual(["switch t1 k0", "switch null k0"])
    expect(tabs.front()).toBe("t1")
  })
})

test("bringing a tab forward records where the outgoing tab was left, then switches its lane in with its key", () => {
  withStore("/house.olai", ({ tabs, said, desk, setKey }) => {
    desk(true)
    const garden = tabs.open(lone(atFile("garden.olai")), { behind: true })
    flush()
    expect(tabs.front()).toBe("t1")
    setKey("left-on-house")
    tabs.show(garden)
    flush()
    expect(tabs.tabs()[0]?.key).toBe("left-on-house")
    expect(tabs.tabs()[1]?.key).toBe("m1")
    said.length = 0
    tabs.show("t1")
    flush()
    expect(said).toEqual(["switch t1 left-on-house"])
  })
})

test("closing the tab in front forgets its lane before the neighbour's is switched in", () => {
  withStore("/house.olai", ({ tabs, said, desk }) => {
    desk(true)
    tabs.open(lone(atFile("garden.olai")), { behind: true })
    flush()
    said.length = 0
    tabs.close("t1")
    flush()
    expect(said[0]).toBe("forget t1")
    expect(said[1]?.startsWith("switch t2")).toBe(true)
    expect(tabs.front()).toBe("t2")
  })
})

test("with no strip on a desk, a new tab is gone to in the window's own history", () => {
  withStore("/house.olai", ({ tabs, said }) => {
    tabs.open(lone(atFile("garden.olai")), { behind: true })
    flush()
    expect(tabs.front()).toBe("t2")
    expect(said).toEqual(["open"])
    expect(hrefs(tabs)).toEqual(["/house.olai", "/garden.olai"])
  })
})

test("ids are never reused while the tab holding one is open, and the last tab leaves the front page", () => {
  withStore("/house.olai", ({ tabs, desk }) => {
    desk(true)
    const second = tabs.open(lone(atFile("garden.olai")))
    flush()
    tabs.close("t1")
    flush()
    const third = tabs.open(lone(atFile("finishes.md")))
    flush()
    expect(new Set([second, third, ...tabs.tabs().map((tab) => tab.id)]).size).toBe(2)
    tabs.closeOthers(third)
    flush()
    tabs.close(third)
    flush()
    expect(hrefs(tabs)).toEqual(["/"])
  })
})

test("the front tab mirrors the router, and a restored front takes the address and a fresh name", () => {
  const stored = JSON.stringify({ v: 1, front: "t2", tabs: [
    { id: "t1", href: "/garden.olai", title: "garden" },
    { id: "t2", href: "/old.md", title: "a name from last session" },
  ] })
  withStore("/house.olai", ({ tabs, go, kept, desk }) => {
    expect(hrefs(tabs)).toEqual(["/garden.olai", "/house.olai"])
    expect(tabs.tabs()[1]?.title).toBe("house.olai")
    const written = kept.get(TABS_KEY)
    go(atFile("finishes.md"))
    flush()
    expect(hrefs(tabs)).toEqual(["/garden.olai", "/finishes.md"])
    // The page in front moved, and what is kept did not: no write.
    expect(kept.get(TABS_KEY)).toBe(written)
    desk(true)
    tabs.show("t1")
    flush()
    // ...until that tab leaves the front, with its last address.
    expect(JSON.parse(kept.get(TABS_KEY)!).tabs[1].href).toBe("/finishes.md")
  }, stored)
})

test("two strips holding the same breakpoint are two registrations, and releasing one keeps the other", () => {
  withStore("/house.olai", ({ tabs, said, desk }) => {
    desk(true)
    const [breakpoint] = [() => true]
    const first = tabs.draw(breakpoint)
    const second = tabs.draw(breakpoint)
    flush()
    desk(false)
    expect(tabs.drawn()).toBe(true)
    first()
    flush()
    expect(tabs.drawn()).toBe(true)
    expect(said.filter((line) => line.startsWith("switch null"))).toEqual([])
    second()
    flush()
    expect(tabs.drawn()).toBe(false)
  })
})

test("two dot readings with the same paint are two registrations", () => {
  withStore("/house.olai", ({ tabs }) => {
    const reading = { ids: () => new Set(["t1"]), paint: "bg-doing", label: "Needs you", rank: 2 }
    const first = tabs.dot(reading)
    const second = tabs.dot(reading)
    first()
    flush()
    expect(tabs.dotted().get("t1")?.paint).toBe("bg-doing")
    second()
    flush()
    expect(tabs.dotted().size).toBe(0)
  })
})

test("the higher-ranked reading wins a tab, whatever order they were registered in", () => {
  // A conversation can be BOTH waiting and unread, and which mark a tab then
  // wears has to be a rule rather than the order two components mounted in:
  // the question is the one asking for something (`./contract.ts`'s `Dots.rank`).
  withStore("/house.olai", ({ tabs }) => {
    const unread = { ids: () => new Set(["t1"]), paint: "bg-muted/60", label: "Unread", rank: 1 }
    const needing = { ids: () => new Set(["t1"]), paint: "bg-doing", label: "Needs you", rank: 2 }
    const first = tabs.dot(unread)
    const second = tabs.dot(needing)
    flush()
    expect(tabs.dotted().get("t1")?.label).toBe("Needs you")
    // ...and the quieter mark is still there for the tab that only it catches.
    const quiet = { ...unread, ids: () => new Set(["t2"]) }
    const third = tabs.dot(quiet)
    flush()
    expect(tabs.dotted().get("t1")?.label).toBe("Needs you")
    expect(tabs.dotted().get("t2")?.label).toBe("Unread")
    // The winner going away leaves the other standing on the tab it caught.
    second()
    flush()
    expect(tabs.dotted().get("t1")?.label).toBe("Unread")
    third()
    first()
    flush()
    expect(tabs.dotted().size).toBe(0)
  })
})

test("mirroring one lane never rereads another lane's workspace or labels", () => {
  const saved = storage()
  const counts = [0, 0, 0]
  let dispose = () => {}
  try {
    const state = createRoot(stop => {
      dispose = stop
      const fake = fakeRouter("/house.olai")
      const pages = ["house.olai", "garden.olai", "finishes.md"]
      const lanes = pages.map((file, index) => {
        const [workspace, setWorkspace] = createSignal(lone(atFile(file)))
        const pane = { route: () => panesOf(workspace())[0]!.route }
        return {
          workspace: () => { counts[index]!++; return workspace() },
          panes: () => [pane], info: () => undefined,
          lane: () => `t${index + 1}`, setWorkspace,
        }
      })
      Object.assign(fake.router, { lanes: () => lanes })
      return { tabs: createTabs(fake.router), lanes }
    })
    // The opens and the mirror are the reader's, outside the root that holds
    // the set: both are writes.
    state.tabs.open(lone(atFile("garden.olai")), { behind: true })
    flush()
    state.tabs.open(lone(atFile("finishes.md")), { behind: true })
    flush()
    const stopFollow = state.tabs.follow()
    flush()
    const before = [...counts]
    state.lanes[1]!.setWorkspace(lone(atFile("changed.olai")))
    flush()
    expect(counts.map((count, i) => count - before[i]!)).toEqual([0, 1, 0])
    expect(state.tabs.tabs().find(tab => tab.id === "t2")?.href).toBe("/changed.olai")
    expect(state.tabs.tabs().find(tab => tab.id === "t1")?.href).toBe("/house.olai")
    stopFollow()
  } finally { dispose(); saved.restore() }
})

/** A split of `left` and `right`, the right one focused. */
const pair = (left: string, right: string): Workspace => ({
  layout: { kind: "split", axis: "row", children: [{ layout: { kind: "leaf", route: atFile(left) } }, { layout: { kind: "leaf", route: atFile(right) } }] },
  focus: 1,
})

test("the tab already showing a page is brought forward with that pane focused, and nothing opens", () => {
  withStore("/house.olai", ({ tabs, said, desk }) => {
    desk(true)
    tabs.open(pair("notes/plan.md", "garden.olai"), { behind: true })
    flush()
    said.length = 0
    expect(tabs.owner.bringForward({ page: atFile("notes/plan.md") })).toBe(true)
    flush()
    expect(tabs.front()).toBe("t2")
    expect(tabs.tabs().length).toBe(2)
    expect(said.at(-1)).toBe("focus 0")
    // A PAGE THE TAB IN FRONT SHOWS needs only its pane focused.
    said.length = 0
    expect(tabs.owner.bringForward({ page: atFile("garden.olai") })).toBe(true)
    expect(said).toEqual(["focus 1"])
    // ...AND A PAGE NO TAB SHOWS is not opened by this door.
    expect(tabs.owner.bringForward({ page: atFile("yard.olai") })).toBe(false)
    expect(tabs.tabs().length).toBe(2)
  })
})

/** A TAB REMEMBERED ACROSS A RELOAD AND NOT DRAWN YET is found by the address
 *  it will show: nothing has made its lane, and the press brings it forward
 *  all the same rather than opening a second tab on the same page. */
test("a tab not drawn yet is brought forward by the page it will show", () => {
  const stored = JSON.stringify({ v: 1, front: "t1", tabs: [
    { id: "t1", href: "/house.olai", title: "house" },
    { id: "t2", href: "/garden.olai", title: "garden" },
  ] })
  withStore("/house.olai", ({ tabs, said, desk }) => {
    desk(true)
    flush()
    expect(said.filter((one) => one.startsWith("warm"))).toEqual([])
    said.length = 0
    expect(tabs.owner.bringForward({ page: atFile("garden.olai") })).toBe(true)
    flush()
    expect(tabs.front()).toBe("t2")
    expect(tabs.tabs().length).toBe(2)
    expect(said.at(-1)).toBe("focus 0")
  }, stored)
})

/** A PINNED LAYOUT IS FOUND BY ITS WHOLE ADDRESS: the same pages in the same
 *  order, whichever pane has the caret — and only that. */
test("a layout is brought forward by the tab whose pages are the same, in the same order", () => {
  withStore("/house.olai", ({ tabs, said, desk }) => {
    desk(true)
    tabs.open(pair("notes/plan.md", "garden.olai"), { behind: true })
    flush()
    said.length = 0
    expect(tabs.owner.bringForward({ whole: pair("garden.olai", "notes/plan.md") })).toBe(false)
    expect(tabs.owner.bringForward({ whole: { ...pair("notes/plan.md", "garden.olai"), focus: 0 } })).toBe(true)
    flush()
    expect(tabs.front()).toBe("t2")
    expect(tabs.tabs().length).toBe(2)
    // ...KEEPING THE PANE IT HAD FOCUSED: a layout is all its panes.
    expect(said.at(-1)).toBe("focus 1")
  })
})

test("with no strip drawing the tabs, both doors answer false and the set is untouched", () => {
  withStore("/house.olai", ({ tabs, said }) => {
    tabs.open(lone(atFile("garden.olai")), { behind: true })
    flush()
    said.length = 0
    expect(tabs.owner.bringForward({ page: atFile("garden.olai") })).toBe(false)
    expect(tabs.owner.open(lone(atFile("yard.olai")))).toBe(false)
    flush()
    expect(said).toEqual([])
    expect(hrefs(tabs)).toEqual(["/house.olai", "/garden.olai"])
  })
})

test("a strip on a desk opens a new tab through the door, in front", () => {
  withStore("/house.olai", ({ tabs, desk }) => {
    desk(true)
    expect(tabs.owner.open(lone(atFile("yard.olai")))).toBe(true)
    flush()
    expect(tabs.front()).toBe("t2")
    expect(hrefs(tabs)).toEqual(["/house.olai", "/yard.olai"])
  })
})

test("named tabs are drawn hidden one at a time while a strip draws on a desk, and others are not", async () => {
  const idle = async () => { for (let turn = 0; turn < 4; turn++) { await new Promise(resolve => setTimeout(resolve, 0)); flush() } }
  const saved = storage()
  let dispose = () => {}
  try {
    const made = createRoot((stop) => {
      dispose = stop
      const fake = fakeRouter("/house.olai")
      const [desktop, setDesktop] = createSignal(false)
      return { ...fake, tabs: createTabs(fake.router), desktop, setDesktop }
    })
    const { tabs, said } = made
    const stops = [tabs.draw(made.desktop), tabs.takeLane(), tabs.follow()]
    const release = tabs.warm(() => new Set(["t1", "t2", "t4"]))
    flush()
    // NO STRIP, NO LANE: nothing is drawn ahead.
    tabs.open(lone(atFile("garden.olai")))
    flush()
    await idle()
    expect(said.filter(line => line.startsWith("warm"))).toEqual([])
    tabs.close("t2")
    made.setDesktop(true)
    flush()
    for (const file of ["garden.olai", "yard.olai", "finishes.md"]) {
      tabs.open(lone(atFile(file)), { behind: true })
      flush()
    }
    flush()
    await idle()
    // THE FRONT TAB IS NOT DRAWN AGAIN, THE TAB NOBODY NAMED IS NOT DRAWN, AND
    // THE REST ARE DRAWN IN STRIP ORDER (each was opened right after the front).
    expect(tabs.front()).toBe("t1")
    expect(said.filter(line => line.startsWith("warm"))).toEqual(["warm t4 /finishes.md", "warm t2 /garden.olai"])
    release()
    for (const stop of stops.reverse()) stop()
  } finally { dispose(); saved.restore() }
})

/** The browser's idle queue, held: every wait asked for is kept until this
 *  test runs it, and a cancelled one is counted rather than dropped quietly. */
const heldIdle = () => {
  const asked: Array<() => void> = []
  const cancelled: Array<number> = []
  const saved = ["requestIdleCallback", "cancelIdleCallback"].map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)
  Object.defineProperty(globalThis, "requestIdleCallback", { configurable: true, value: (run: () => void) => asked.push(run) })
  Object.defineProperty(globalThis, "cancelIdleCallback", { configurable: true, value: (handle: number) => { cancelled.push(handle) } })
  return {
    asked,
    cancelled,
    /** The oldest wait still unspent, run as the browser would run it. */
    run: () => { asked[cancelled.length]!(); flush() },
    restore: () => {
      for (const [name, was] of saved) was ? Object.defineProperty(globalThis, name, was) : Reflect.deleteProperty(globalThis, name)
    },
  }
}

test("a frame that leaves the next tab to draw where it was keeps the idle wait already asked for", () => {
  const idle = heldIdle()
  try {
    withStore("/house.olai", ({ tabs, said, go, desk }) => {
      desk(true)
      // [t1 in front, t3 /yard.olai, t2 /garden.olai] — each opened right
      // after the front — and the two behind are the ones a reading named.
      for (const file of ["garden.olai", "yard.olai"]) {
        tabs.open(lone(atFile(file)), { behind: true })
        flush()
      }
      const release = tabs.warm(() => new Set(["t2", "t3"]))
      flush()
      expect(idle.asked.length).toBe(1)
      // A TITLE MIRRORED and A TAB NOBODY NAMED OPENED: the list is a new
      // list both times, and neither moves the next tab to draw, so the wait
      // standing is neither cancelled nor asked for again.
      go(atFile("study.olai"))
      flush()
      expect(tabs.tabs()[0]!.href).toBe("/study.olai")
      tabs.open(lone(atFile("shed.olai")), { behind: true })
      flush()
      expect(tabs.tabs().map(tab => tab.id)).toEqual(["t1", "t4", "t3", "t2"])
      expect(idle.asked.length).toBe(1)
      expect(idle.cancelled).toEqual([])
      // The wait kept is the one that draws the tab it was asked for, and the
      // lane arriving is what asks for the next.
      idle.run()
      expect(said.filter(line => line.startsWith("warm"))).toEqual(["warm t3 /yard.olai"])
      expect(idle.asked.length).toBe(2)
      idle.run()
      expect(said.filter(line => line.startsWith("warm"))).toEqual(["warm t3 /yard.olai", "warm t2 /garden.olai"])
      release()
    })
  } finally { idle.restore() }
})
