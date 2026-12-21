import { expect, test } from "bun:test"

import { channelFor, createBadge } from "./badge.ts"

test("an installed app with the API badges its own icon", () => {
  expect(channelFor(true, true)).toBe("app")
})

test("a plain tab marks its title and favicon, API or not", () => {
  // `setAppBadge` exists in a Chromium TAB and is ignored there, so the
  // presence of the API is not the question — where the page is running is.
  expect(channelFor(true, false)).toBe("tab")
  expect(channelFor(false, false)).toBe("tab")
})

test("an install on a browser with no badging API still gets the tab's mark", () => {
  expect(channelFor(false, true)).toBe("tab")
})

/** Run `body` with `window` and `navigator` standing as a page installed as an
 *  app (`installed`) or open in a tab would show them, and put both back. */
const asPage = (installed: boolean, navigator: object, body: () => void): void => {
  const saved = [["window", Object.getOwnPropertyDescriptor(globalThis, "window")], ["navigator", Object.getOwnPropertyDescriptor(globalThis, "navigator")]] as const
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: { isSecureContext: true, matchMedia: () => ({ matches: installed }) } })
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: navigator })
    body()
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
}

test("each attention owner starts fresh and cleanup uses its captured badge sink", () => {
  asPage(false, {}, () => {
    const first: boolean[] = [], second: boolean[] = []
    const oldBadge = createBadge(value => first.push(value))
    oldBadge.wear(1)
    oldBadge.wear(1)
    const nextBadge = createBadge(value => second.push(value))
    nextBadge.wear(1)
    // Clearing a departed attention instance must neither look up a removed
    // global settings provider nor clear the replacement instance's badge.
    oldBadge.wear(0)
    expect(first).toEqual([true, false])
    expect(second).toEqual([true])
    nextBadge.wear(0)
    expect(second).toEqual([true, false])
  })
})

test("clearing the icon takes an installed app's count down and never writes the tab's mark", () => {
  const asked: Array<string> = []
  asPage(true, {
    setAppBadge: (count: number) => { asked.push(`set ${count}`); return Promise.resolve() },
    clearAppBadge: () => { asked.push("clear"); return Promise.resolve() },
  }, () => {
    const tab: boolean[] = []
    const badge = createBadge(value => tab.push(value))
    badge.clearIcon()
    expect(asked).toEqual([])
    badge.wear(2)
    badge.clearIcon()
    badge.clearIcon()
    expect(asked).toEqual(["set 2", "clear"])
    expect(tab).toEqual([])
  })
})

test("in a tab, clearing the icon leaves the tab's mark to its own reader", () => {
  asPage(false, {}, () => {
    const tab: boolean[] = []
    const badge = createBadge(value => tab.push(value))
    badge.wear(3)
    badge.clearIcon()
    expect(tab).toEqual([true])
  })
})
