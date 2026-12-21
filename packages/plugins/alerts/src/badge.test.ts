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

test("each attention owner starts fresh and cleanup uses its captured badge sink", () => {
  const savedWindow = Object.getOwnPropertyDescriptor(globalThis, "window")
  const savedNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator")
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: { isSecureContext: true, matchMedia: () => ({ matches: false }) } })
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: {} })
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
  } finally {
    for (const [key, descriptor] of [["window", savedWindow], ["navigator", savedNavigator]] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})

test("clearing the icon takes an installed app's count down and never writes the tab's mark", () => {
  const savedWindow = Object.getOwnPropertyDescriptor(globalThis, "window")
  const savedNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator")
  try {
    const asked: Array<string> = []
    Object.defineProperty(globalThis, "window", { configurable: true, value: { isSecureContext: true, matchMedia: () => ({ matches: true }) } })
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        setAppBadge: (count: number) => { asked.push(`set ${count}`); return Promise.resolve() },
        clearAppBadge: () => { asked.push("clear"); return Promise.resolve() },
      },
    })
    const tab: boolean[] = []
    const badge = createBadge(value => tab.push(value))
    badge.clearIcon()
    expect(asked).toEqual([])
    badge.wear(2)
    badge.clearIcon()
    badge.clearIcon()
    expect(asked).toEqual(["set 2", "clear"])
    expect(tab).toEqual([])
  } finally {
    for (const [key, descriptor] of [["window", savedWindow], ["navigator", savedNavigator]] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})

test("in a tab, clearing the icon leaves the tab's mark to its own reader", () => {
  const savedWindow = Object.getOwnPropertyDescriptor(globalThis, "window")
  const savedNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator")
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: { isSecureContext: true, matchMedia: () => ({ matches: false }) } })
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: {} })
    const tab: boolean[] = []
    const badge = createBadge(value => tab.push(value))
    badge.wear(3)
    badge.clearIcon()
    expect(tab).toEqual([true])
  } finally {
    for (const [key, descriptor] of [["window", savedWindow], ["navigator", savedNavigator]] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})
