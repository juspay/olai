import { createRoot, createSignal, flush, onSettled } from "solid-js"
import { expect, test } from "bun:test"

import { createRouter } from "./router.tsx"
import { atFile, HOME_ROUTE } from "./routes.ts"
import { lone, panesOf } from "./workspace.ts"

/**
 * THE REAL ROUTER over a history that behaves like a browser's where it
 * matters to lanes: one stack, `pushState` discarding what is ahead, and
 * `history.go` answering LATER with a `popstate` — so a seek is several
 * traversals the router has to see through without drawing any of them.
 */
const browser = (first = "/", before: ReadonlyArray<{ state: unknown; url: string }> = []) => {
  const entries: Array<{ state: unknown; url: string }> = [...before, { state: null, url: first }]
  let index = before.length
  const popstate = new Set<() => void>()
  const scrolled = new Set<() => void>()
  let top = 0
  const url = () => new URL(entries[index]!.url, "http://localhost")
  const history = {
    scrollRestoration: "auto",
    get state() { return entries[index]!.state },
    pushState(state: unknown, _: string, next?: string) {
      entries.splice(index + 1)
      entries.push({ state, url: next ?? entries[index]!.url })
      index += 1
    },
    replaceState(state: unknown, _: string, next?: string) {
      entries[index] = { state, url: next ?? entries[index]!.url }
    },
    go(delta: number) {
      setTimeout(() => {
        const to = index + delta
        if (delta === 0 || to < 0 || to >= entries.length) return
        index = to
        for (const listener of popstate) listener()
      }, 0)
    },
  }
  const globals: Record<string, unknown> = {
    history,
    location: { get pathname() { return url().pathname }, get search() { return url().search }, get hash() { return url().hash } },
    addEventListener: (type: string, listener: () => void) => {
      if (type === "popstate") popstate.add(listener)
      if (type === "scroll") scrolled.add(listener)
    },
    removeEventListener: (type: string, listener: () => void) => {
      popstate.delete(listener)
      scrolled.delete(listener)
    },
    scrollTo: (to: { top: number }) => { top = to.top },
    requestAnimationFrame: (run: () => void) => setTimeout(run, 0),
    cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
  }
  const saved: Array<readonly [string, PropertyDescriptor | undefined]> = [...Object.keys(globals), "scrollY"].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)
  for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { configurable: true, value })
  Object.defineProperty(globalThis, "scrollY", { configurable: true, get: () => top })
  return {
    path: () => url().pathname,
    /** The reader scrolling the page to `to`. */
    scroll: (to: number) => {
      top = to
      for (const listener of scrolled) listener()
    },
    top: () => top,
    address: () => entries[index]!.url,
    back: () => history.go(-1),
    forward: () => history.go(1),
    restore: () => {
      for (const [name, descriptor] of saved) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor)
        else Reflect.deleteProperty(globalThis, name)
      }
    },
  }
}

/** Every queued traversal, and every traversal a seek queues after it. */
const settled = async () => {
  for (let turn = 0; turn < 12; turn += 1) await new Promise((resolve) => setTimeout(resolve, 0))
}

const withRouter = async (
  run: (router: ReturnType<typeof createRouter>, page: ReturnType<typeof browser>) => Promise<void>,
  first?: string,
  before?: ReadonlyArray<{ state: unknown; url: string }>,
) => {
  const page = browser(first, before)
  let dispose = () => {}
  try {
    const router = createRoot((stop) => {
      dispose = stop
      return createRouter()
    })
    await run(router, page)
  } finally {
    dispose()
    page.restore()
  }
}

const drawn = (router: ReturnType<typeof createRouter>) => router.routes.href(router.route())

test("Back walks the lane in front and skips another lane's pages", async () => {
  await withRouter(async (router, page) => {
    router.switchLane("a")
    router.go(atFile("one.md"))
    router.go(atFile("two.md"))
    router.switchLane("b", { workspace: lone(HOME_ROUTE) })
    router.go(atFile("three.md"))
    page.back()
    await settled()
    expect(drawn(router)).toBe("/")
    expect(page.path()).toBe("/")
    // The start of b: Back bounces, and the reader stays where they were —
    // the same workspace, not a fresh one, and no landing minted on the way.
    const before = router.workspace()
    page.back()
    await settled()
    expect(page.path()).toBe("/")
    expect(router.workspace()).toBe(before)
    expect(router.landing(0)).toBeUndefined()
    page.forward()
    await settled()
    expect(drawn(router)).toBe("/three.md")
  })
})

test("a lane brought back walks its own pages again, past the other lane's", async () => {
  await withRouter(async (router, page) => {
    router.switchLane("a")
    router.go(atFile("one.md"))
    const left = router.entryKey()
    router.switchLane("b", { workspace: lone(HOME_ROUTE) })
    router.go(atFile("three.md"))
    router.switchLane("a", { workspace: lone(atFile("one.md")), key: left })
    expect(router.entryKey()).toBe(left)
    page.back()
    await settled()
    // one.md's own entry became b's when b came forward over it, so a's
    // history before it is the page it started on.
    expect(drawn(router)).toBe("/")
    expect(router.lane()).toBe("a")
  })
})

test("a forgotten lane's entries are passed over, and with no lane every entry is walked", async () => {
  await withRouter(async (router, page) => {
    router.switchLane("a")
    router.go(atFile("one.md"))
    router.go(atFile("two.md"))
    router.switchLane("b", { workspace: lone(atFile("b.md")) })
    router.go(atFile("b2.md"))
    router.switchLane("a", { workspace: lone(atFile("two.md")) })
    router.forgetLane("b")
    page.back()
    await settled()
    expect(drawn(router)).toBe("/one.md")

    // With the window's history back, the closed lane's page is a page again.
    router.switchLane(null)
    page.forward()
    await settled()
    expect(drawn(router)).toBe("/b.md")
  })
})

test("switching to the page already drawn keeps it, and the first lane adopts what came before", async () => {
  await withRouter(async (router, page) => {
    router.go(atFile("before.md"))
    const workspace = router.workspace()
    router.switchLane("a")
    expect(router.workspace()).toBe(workspace)
    page.back()
    await settled()
    expect(drawn(router)).toBe("/")
  })
})

test("taking a lane over the page already drawn leaves the address bar alone, before any tenant has claimed it", async () => {
  // No claims are held: a page whose reading needs the roster prints as
  // something else until it settles, and must not be written back as that.
  const address = "/s/house.olai%23handles/notes%2Fdeep.html%23beds"
  await withRouter(async (router, page) => {
    router.switchLane("a")
    expect(page.address()).toBe(address)
    router.switchLane(null)
    expect(page.address()).toBe(address)
  }, address)
})

test("Forward at the end of a lane bounces and leaves the page alone", async () => {
  await withRouter(async (router, page) => {
    router.switchLane("a")
    router.go(atFile("one.md"))
    router.switchLane("b", { workspace: lone(atFile("b.md")) })
    router.go(atFile("b2.md"))
    router.switchLane("a", { workspace: lone(atFile("one.md")) })
    page.back()
    await settled()
    expect(drawn(router)).toBe("/")
    page.forward()
    await settled()
    expect(drawn(router)).toBe("/one.md")
    const before = router.workspace()
    page.forward()
    await settled()
    expect(page.path()).toBe("/one.md")
    expect(router.workspace()).toBe(before)
  })
})

test("an entry written before positions existed is dead while a lane is in force", async () => {
  await withRouter(async (router, page) => {
    router.switchLane("a")
    const before = router.workspace()
    page.back()
    await settled()
    expect(page.path()).toBe("/here.md")
    expect(router.workspace()).toBe(before)
  }, "/here.md", [{ state: { key: "from-an-older-build" }, url: "/older.md" }])
})

test("forgetting the lane in force still leaves Back somewhere to come home to", async () => {
  await withRouter(async (router, page) => {
    router.switchLane("a")
    router.go(atFile("one.md"))
    router.forgetLane("a")
    page.back()
    await settled()
    expect(page.path()).toBe("/one.md")
    expect(drawn(router)).toBe("/one.md")
    // ...and the lane switched in afterwards walks as usual.
    router.switchLane("b", { workspace: lone(atFile("b.md")) })
    router.go(atFile("b2.md"))
    page.back()
    await settled()
    expect(drawn(router)).toBe("/b.md")
  })
})

test("a lane brought back with its entry's key comes back to where it was scrolled", async () => {
  await withRouter(async (router, page) => {
    router.switchLane("a")
    router.go(atFile("one.md"))
    page.scroll(300)
    const left = router.entryKey()
    router.switchLane("b", { workspace: lone(atFile("b.md")) })
    await settled()
    expect(page.top()).toBe(0)
    router.switchLane("a", { workspace: lone(atFile("one.md")), key: left })
    await settled()
    expect(page.top()).toBe(300)
  })
})

test("a switch asked for mid-travel is written once the browser is back on its entry", async () => {
  await withRouter(async (router, page) => {
    router.switchLane("a")
    router.go(atFile("one.md"))
    router.switchLane("b", { workspace: lone(atFile("b.md")) })
    page.back() // b's start: this will bounce
    router.switchLane("c", { workspace: lone(atFile("c.md")) })
    await settled()
    expect(page.path()).toBe("/c.md")
    expect(router.lane()).toBe("c")
    expect(drawn(router)).toBe("/c.md")
    router.go(atFile("c2.md"))
    page.back()
    await settled()
    expect(drawn(router)).toBe("/c.md")
  })
})


test("lane reports propagate loading and failure changes with an unchanged title", async () => {
  await withRouter(async router => {
    const owner = createRoot(dispose => {
      const [pending, setPending] = createSignal(true)
      const [failure, setFailure] = createSignal<string>()
      onSettled(router.report(() => 0, () => ({ title: "same page", file: "one.md", pending: pending(), failure: failure() })))
      return { dispose, setPending, setFailure }
    })
    flush()
    expect(router.info(0)?.pending).toBe(true)
    owner.setPending(false)
    flush()
    expect(router.info(0)?.pending).toBe(false)
    expect(router.focused()?.pending).toBe(false)
    owner.setFailure("read refused")
    flush()
    expect(router.focused()?.failure).toBe("read refused")
    owner.setFailure(undefined)
    flush()
    expect(router.info(0)?.failure).toBeUndefined()
    owner.dispose()
  })
})

test("a history arrival keeps its unavailable address until a provider returns", async () => {
  const { holdRoutePages } = await import("./pages.ts")
  const { defineAppPage, defineAppRoute, settleRoutePages, NO_PAGES } = await import("./routes.ts")
  const day = defineAppPage(defineAppRoute<{ date: string }, { kind: "day"; date: string }>({
    claims: [{ kind: "prefix", path: "/d/" }],
    parse: path => path.startsWith("/d/") ? { date: path.slice(3) } : null,
    href: value => `/d/${value.date}`,
    breadcrumb: value => value.date,
    narrowable: true,
    request: value => ({ kind: "day", date: value.date }),
    stream: { use: () => () => undefined },
  }), () => null)
  const pages = settleRoutePages([{ plugin: "journal", face: day }])
  const [claims, setClaims] = createSignal(pages)
  const release = holdRoutePages(claims)
  try {
    await withRouter(async (router, page) => {
      router.go(atFile("other.olai"))
      setClaims(NO_PAGES)
      page.back()
      await settled()
      expect(page.path()).toBe("/d/2019-11-05")
      expect(router.route().kind).not.toBe("plugin")
      setClaims(pages)
      flush()
      expect(router.route().kind).toBe("plugin")
      expect(drawn(router)).toBe("/d/2019-11-05")
    }, "/d/2019-11-05")
  } finally { release() }
})

test("forgetting the front keeps its live readings until a replacement is installed", async () => {
  await withRouter(async router => {
    router.switchLane("a")
    const retained = router.lanes()[0]!
    router.forgetLane("a")
    router.openRight(0, atFile("second.md"), true)
    flush()
    expect(router.lanes()).toEqual([retained])
    expect(retained.split()).toBe(true)
    expect(retained.focusIndex()).toBe(1)
    expect(router.routes.href(retained.route())).toBe("/second.md")
    router.switchLane("b", { workspace: lone(HOME_ROUTE) })
    flush()
    expect(router.lanes()).not.toContain(retained)
  })
})

test("content visibility gates retained lanes without changing their owners", async () => {
  await withRouter(async router => {
    const lane = router.lanes()[0]!
    const pane = lane.panes()[0]!
    const [ready, setReady] = createSignal(true)
    const release = router.drawContent(ready)
    flush()
    expect(lane.shown()).toBe(true)
    setReady(false)
    flush()
    expect(lane.shown()).toBe(false)
    expect(router.shown()).toBe(true)
    router.go(atFile("while-reading.md"))
    setReady(true)
    flush()
    expect(lane.shown()).toBe(true)
    expect(lane.panes()[0]).toBe(pane)
    expect(router.routes.href(pane.route())).toBe("/while-reading.md")
    expect("switchLane" in lane).toBe(false)
    expect("forgetLane" in lane).toBe(false)
    expect("lanes" in lane).toBe(false)
    expect("entryKey" in lane).toBe(false)
    release()
  })
})

test("Back and Forward across reorder preserve each address's pane owner", async () => {
  await withRouter(async (router, page) => {
    router.go(atFile("first.md"))
    router.openRight(0, atFile("second.md"), true)
    flush()
    const [first, second] = router.panes()
    router.reorder(0, 1)
    flush()
    expect(router.panes()).toEqual([second!, first!])
    page.back()
    await settled()
    expect(router.panes()[0]).toBe(first!)
    expect(router.panes()[1]).toBe(second!)
    expect(router.routes.href(first!.route())).toBe("/first.md")
    page.forward()
    await settled()
    expect(router.panes()[0]).toBe(second!)
    expect(router.panes()[1]).toBe(first!)
  })
})

test("reordering leaves across a nested sibling subtree keeps the actual permutation", async () => {
  await withRouter(async router => {
    router.open({ focus: 0, layout: { kind: "split", axis: "row", children: [
      { layout: { kind: "leaf", route: HOME_ROUTE } },
      { layout: { kind: "split", axis: "col", children: [
        { layout: { kind: "leaf", route: HOME_ROUTE } },
        { layout: { kind: "leaf", route: atFile("inner.md") } },
      ] } },
      { layout: { kind: "leaf", route: atFile("last.md") } },
    ] } })
    flush()
    const before = [...router.panes()]
    router.reorder(0, 3)
    flush()
    expect(router.panes().map(pane => pane.id)).toEqual([before[1]!.id, before[2]!.id, before[3]!.id, before[0]!.id])
  })
})

test("a lane made hidden is drawn without being shown, and a switch to it finds it there", async () => {
  await withRouter(async (router, page) => {
    router.switchLane("a")
    flush()
    const address = page.address()
    router.warmLane("b", lone(atFile("garden.olai")))
    flush()
    expect(router.lanes()).toHaveLength(2)
    const warmed = router.lanes()[1]!
    // NOTHING ON SCREEN MOVED: the front, its page and the address are as
    // they were, and the new lane is not shown.
    expect(warmed.shown()).toBe(false)
    expect(router.lane()).toBe("a")
    expect(page.address()).toBe(address)
    expect(router.routes.href(warmed.route())).toBe("/garden.olai")
    // A LANE THAT EXISTS IS LEFT AS IT IS.
    router.warmLane("b", lone(atFile("other.olai")))
    flush()
    expect(router.lanes()).toHaveLength(2)
    expect(router.routes.href(warmed.route())).toBe("/garden.olai")
    // THE SWITCH FINDS IT rather than building another.
    router.switchLane("b", { workspace: lone(atFile("garden.olai")) })
    flush()
    expect(router.lanes()[1]).toBe(warmed)
    expect(warmed.shown()).toBe(true)
    expect(drawn(router)).toBe("/garden.olai")
    // ...AND IT GOES AS ANY LANE GOES: with the window's history back, the
    // lanes behind are disposed.
    router.switchLane(null)
    flush()
    expect(router.lanes()).toHaveLength(1)
  })
})

test("with no lane in force nothing is drawn ahead", async () => {
  await withRouter(async router => {
    router.warmLane("b", lone(atFile("garden.olai")))
    flush()
    expect(router.lanes()).toHaveLength(1)
  })
})

test("going to a place asks a tab owner's two doors in order, goes in place with none, and takes one owner", async () => {
  await withRouter(async router => {
    // NO OWNER: the page goes into the pane with the caret.
    router.goTo({ page: atFile("garden.olai") })
    flush()
    expect(router.routes.href(router.route())).toBe("/garden.olai")
    const asked: Array<string> = []
    const release = router.offerTabs({
      open: (workspace) => { asked.push(`open ${router.routes.href(panesOf(workspace)[0]!.route)}`); return true },
      bringForward: (found) => { asked.push(`forward ${"page" in found ? router.routes.href(found.page) : "a layout"}`); return false },
    })
    // AN OWNER: asked to bring forward, then to open — and the window is left
    // as it was, the place being the owner's now.
    router.goTo({ page: atFile("yard.olai") })
    flush()
    expect(asked).toEqual(["forward /yard.olai", "open /yard.olai"])
    expect(router.routes.href(router.route())).toBe("/garden.olai")
    expect(() => router.offerTabs({ open: () => true, bringForward: () => true })).toThrow()
    // WITHDRAWN: in place again.
    release()
    router.goTo({ page: atFile("yard.olai") })
    flush()
    expect(router.routes.href(router.route())).toBe("/yard.olai")
    expect(asked).toHaveLength(2)
  })
})
