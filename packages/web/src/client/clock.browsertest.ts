/**
 * COMING BACK TO A PAGE THAT WAS ASLEEP (`./clock.ts`'s `createToday`).
 *
 * The timer is the easy half, and the arithmetic it runs on is `./clock.test.ts`'s
 * — a value in and a value out, with no Solid in it. This half is the one a
 * timer cannot do: a machine that slept through midnight ran no timer, and a
 * backgrounded tab had its throttled to minutes, so the page comes back showing
 * yesterday at exactly the moment somebody is looking at it.
 *
 * Under the browser condition, because the whole of that half is an effect: the
 * listener goes on in `onSettled` and the wake writes a signal somebody then
 * reads. On a server-resolved Solid the `onSettled` never runs, so no listener
 * is ever attached — every case below would pass having watched nothing, and go
 * on passing on the day the wake is deleted (`justfile`'s `test` leg).
 */
import { afterEach, expect, setSystemTime, test } from "bun:test"
import { createRoot, flush } from "solid-js"

import { createToday } from "./clock.ts"

/** An instant built from LOCAL parts, which is what this module reads. A UTC
 *  literal would make the suite pass or fail by the runner's time zone, which
 *  is the very confusion the module exists to keep out of the app. */
const at = (
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
): Date => new Date(year, month - 1, day, hour, minute)

/** A `document` with nothing on it but the one event this file listens for,
 *  installed in the global the client reads, and returning only what a test
 *  drives it by. Enough to run the clock outside a browser, which is what makes
 *  the wake testable at all — everything else about it is a clock reading, and
 *  `setSystemTime` is how a machine is put to sleep in a unit test. */
const fakePage = () => {
  const listeners = new Set<EventListener>()
  let visibility = "visible"

  const went = (state: string): void => {
    visibility = state
    for (const listener of [...listeners]) listener(new Event("visibilitychange"))
  }

  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      // A getter, as it is on the real thing: the clock asks AFTER the event,
      // and a field read at install time would answer for the wrong moment.
      get visibilityState() {
        return visibility
      },
      addEventListener: (type: string, listener: EventListener): void => {
        if (type === "visibilitychange") listeners.add(listener)
      },
      removeEventListener: (_type: string, listener: EventListener): void => {
        listeners.delete(listener)
      },
    },
  })

  return {
    /** The reader comes back to this tab. */
    show: (): void => went("visible"),
    /** They go somewhere else — another tab, another app. */
    hide: (): void => went("hidden"),
    /** How many listeners are still attached: what a teardown has to leave. */
    watching: (): number => listeners.size,
  }
}

afterEach(() => {
  setSystemTime()
  Reflect.deleteProperty(globalThis, "document")
})

/** The clock, in a root that can be torn down the way a component is —
 *  flushed, because the listener goes on in `onSettled` and nothing has
 *  happened until the settle is past. The tab's comings and goings are driven
 *  from OUTSIDE the root, which is where they come from on a page. */
const running = (): { readonly today: () => string; readonly dispose: () => void } => {
  const clock = createRoot((dispose) => ({ today: createToday(), dispose }))
  flush()
  return clock
}

test("a laptop shut before midnight and opened after it wakes on the new day", () => {
  const page = fakePage()
  setSystemTime(at(2026, 8, 9, 23, 50))
  const clock = running()
  expect(clock.today()).toBe("2026-08-09")

  // Asleep for eight hours: no timer ran, and the one that was pending is
  // hours late. Nothing but the wake can move this.
  setSystemTime(at(2026, 8, 10, 7, 30))
  page.show()
  flush()
  expect(clock.today()).toBe("2026-08-10")
  clock.dispose()
})

test("a tab being hidden past midnight does not re-read anything", () => {
  const page = fakePage()
  setSystemTime(at(2026, 8, 9, 23, 50))
  const clock = running()

  setSystemTime(at(2026, 8, 10, 7, 30))
  page.hide()
  flush()
  // Nobody is reading a hidden tab, so there is nothing to be stale FOR: the
  // day it shows is settled on the way back in, which is the assertion above.
  expect(clock.today()).toBe("2026-08-09")
  clock.dispose()
})

test("the listener lives exactly as long as the clock", () => {
  const page = fakePage()
  const clock = running()
  expect(page.watching()).toBe(1)
  clock.dispose()
  expect(page.watching()).toBe(0)
})
