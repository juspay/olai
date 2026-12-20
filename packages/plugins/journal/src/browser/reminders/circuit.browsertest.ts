import { expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"
import type { Owed } from "@olai/format"
import type { Channel } from "olai-plugin-alerts/contract"
import { createReminders } from "./circuit.ts"
import { agendaRoute, dayRoute } from "../routes.ts"

/** EVERY WRITE IS ITS OWN FRAME. What these claims are about is what ONE
 *  change wakes, so each write is applied before the next is made. */
const settle = <A>(made: A): A => { flush(); return made }
const wrote = <A>(write: (value: A) => void) => (value: A): void => { write(value); flush() }

/** `stored` is the entry as this tab finds it when the circuit starts: a day
 *  spent before a reload. */
const stage = (boot?: Owed, stored: string | null = null) => settle(createRoot(dispose => {
  const [day, setDay] = createSignal("2026-09-11")
  // The day the writers below have put in, kept as a plain value: `notify` is
  // called from an effect's apply, where a reactive read would be a stale one.
  let onTheClock = "2026-09-11"
  const [owed, setOwed] = createSignal<Owed | undefined>(boot)
  // THE ENTRY, as the stored day's own read answers it: a plain value, written
  // where the day is spent. A reload or another tab would arrive here too.
  let spent: string | null = stored
  const [on, setOn] = createSignal(true)
  const [alertsOn, setAlerts] = createSignal(true)
  const [called, setCalled] = createSignal("olai [box]")
  const calls: string[] = []
  let press: (() => void) | undefined
  let released = 0
  const channel: Pick<Channel, "alertsOn" | "notify" | "chime" | "onPress"> = {
    alertsOn,
    notify: async notice => { expect(calls.at(-1)).toBe(`said:${onTheClock}`); calls.push(`notify:${notice.body}`) },
    chime: () => { calls.push("chime") }, // No oscillator: skipped sounds still spend the day.
    onPress: (kind, action) => {
      expect(String(kind)).toBe("due")
      press = () => action({ kind } as Parameters<typeof action>[0])
      return () => { released++; press = undefined }
    },
  }
  const [served, setServed] = createSignal(true)
  const circuit = createReminders({ today: day, owed, channel, called, ready: () => true, served,
    state: { on, setOn, spent: () => spent, say: day => { calls.push(`said:${day}`); spent = day } },
    goTo: found => {
      // WHERE A PRESS LANDS is the whole of what `served` decides: the agenda
      // while the Now row is there to host it, and the day the notice is about
      // when it is not.
      expect(found).toEqual({ page: served() ? agendaRoute : dayRoute(onTheClock) })
      calls.push(served() ? "agenda" : "day")
    },
  })
  // THE CLAIM IS THE ACTIVATION'S, as it is in the app (`../../browser.tsx`):
  // the channel hands a press that was waiting for a claimant straight to it,
  // so claiming from inside the circuit's graph would take that press into an
  // effect's apply. Released with the circuit, which is what the activation's
  // `acquireRelease` does.
  const release = channel.onPress("due", function openAgenda() { circuit.openAgenda() })
  return {
    dispose: () => { release(); dispose() },
    calls, day: (value: string) => { onTheClock = value; setDay(value); flush() }, owed: wrote(setOwed),
    spent: () => spent,
    // Another tab spending a day: the entry moves, and nothing in this tab's
    // graph is told — which is exactly how a storage write arrives.
    otherTab: (value: string) => { spent = value },
    on: wrote(setOn), alerts: wrote(setAlerts), called: wrote(setCalled), served: wrote(setServed),
    press: () => { press?.(); flush() }, released: () => released,
  }
}))

test("the claim precedes notification and chime; frames, reconnects and naming never replay a skipped chime", () => {
  const s = stage({ overdue: 2, today: 3 })
  expect(s.calls).toEqual(["said:2026-09-11", "notify:Agenda: 2 overdue, 3 due today", "chime"])
  s.owed({ overdue: 2, today: 4 }); s.owed(undefined); s.owed({ overdue: 2, today: 4 }); s.called("olai [other]")
  expect(s.calls).toHaveLength(3)
  s.press(); expect(s.calls.at(-1)).toBe("agenda")
  s.dispose(); s.press(); s.owed({ overdue: 9, today: 9 })
  expect(s.calls).toHaveLength(4); expect(s.released()).toBe(1)
})

test("with the Now row off there is no agenda to open, so the press opens the day the notice is about", () => {
  const s = stage({ overdue: 2, today: 3 })
  s.served(false)
  s.press()
  expect(s.calls.at(-1)).toBe("day")
  // ...and back on, the same press is the agenda again: it is a question
  // asked at the moment of the press rather than when the circuit was built.
  s.served(true)
  s.press()
  expect(s.calls.at(-1)).toBe("agenda")
  s.dispose()
})

test("a day switched off is not spent; the first later frame and the next day can each announce", () => {
  const s = stage()
  s.on(false); s.owed({ overdue: 0, today: 1 })
  expect(s.calls).toEqual([]); expect(s.spent()).toBeNull()
  s.alerts(false); s.on(true)
  expect(s.calls).toEqual([])
  s.alerts(true)
  expect(s.calls).toHaveLength(3)
  s.owed(undefined); s.day("2026-09-12")
  expect(s.calls).toHaveLength(3)
  s.owed({ overdue: 1, today: 0 })
  expect(s.calls.slice(3)).toEqual(["said:2026-09-12", "notify:Agenda: 1 overdue", "chime"])
  s.dispose()
})

test("no clock, no frame and an empty agenda say nothing", () => {
  const s = stage()
  s.day(""); s.owed({ overdue: 1, today: 0 }); expect(s.calls).toEqual([])
  s.owed({ overdue: 0, today: 0 }); s.day("2026-09-12"); expect(s.calls).toEqual([])
  s.owed({ overdue: 0, today: 1 }); expect(s.calls).toHaveLength(3)
  s.dispose()
})

test("a day already spent when the circuit starts is not announced again; the next day is", () => {
  // A reload, or a tab opened after another one announced: the entry already
  // holds today, so the first frame that would announce finds it spent.
  const s = stage({ overdue: 2, today: 3 }, "2026-09-11")
  expect(s.calls).toEqual([])
  s.owed({ overdue: 2, today: 4 }); s.called("olai [other]")
  expect(s.calls).toEqual([])
  expect(s.spent()).toBe("2026-09-11")
  s.day("2026-09-12")
  expect(s.calls).toEqual(["said:2026-09-12", "notify:Agenda: 2 overdue, 4 due today", "chime"])
  s.dispose()
})

test("a day another tab spends before this one announces is not announced here", () => {
  // Nothing in this tab's graph hears the other tab's write: the guard asks
  // the entry at the moment it would announce, and finds the day spent.
  const s = stage()
  expect(s.calls).toEqual([])
  s.otherTab("2026-09-11")
  s.owed({ overdue: 1, today: 0 })
  expect(s.calls).toEqual([])
  s.owed({ overdue: 1, today: 2 })
  expect(s.calls).toEqual([])
  expect(s.spent()).toBe("2026-09-11")
  s.dispose()
})

import { createReactiveSubscription } from "@kolu/surface/solid"
import { Effect, Exit, Scope, Stream } from "effect"
import { holdJournalWire, type JournalClient } from "../wire.ts"
import { createOwed } from "../dates.ts"

test("the real owed adapter clears yesterday's frame before the reminder reads a new day", async () => {
  const scope = Scope.makeUnsafe()
  const requested: string[] = []
  const use = (input: () => { today: string } | null) => createReactiveSubscription(input, request => {
    requested.push(request.today)
    // ANSWERED IN A LATER TASK, as the wire answers: a frame handed back
    // inside the flush that asked for it would land on the subscription's
    // state while the readers of that flush are still running, which is a tear
    // no socket can produce.
    return Stream.fromEffect(Effect.map(Effect.yieldNow, () =>
      ({ overdue: request.today === "2026-09-11" ? 1 : 0, today: 0, rows: [] })))
  })
  await Effect.runPromise(Scope.provide(holdJournalWire(() => ({ streams: { owed: { use } } }) as unknown as JournalClient), scope))
  const s = createRoot(dispose => {
    const [day, setDay] = createSignal("")
    // As above: the day as a plain value, for the device the apply calls.
    let onTheClock = ""
    // As above: the entry, written where the day is spent.
    let spent: string | null = null
    const calls: string[] = []
    createReminders({ today: day, owed: createOwed(() => day() || undefined), ready: () => true, served: () => true,
      state: { on: () => true, setOn: () => {}, spent: () => spent, say: day => { spent = day } },
      called: () => undefined, goTo: () => {},
      channel: { alertsOn: () => true, notify: async () => { calls.push(onTheClock) }, chime: () => {} },
    })
    return { dispose, day: (value: string) => { onTheClock = value; setDay(value) }, spent: () => spent, calls }
  })
  try {
    await Bun.sleep(0)
    expect(requested).toEqual([])
    s.day("2026-09-11"); await Bun.sleep(0)
    expect(s.calls).toEqual(["2026-09-11"])
    s.day("2026-09-12")
    expect(s.spent()).toBe("2026-09-11")
    await Bun.sleep(0)
    expect(requested).toEqual(["2026-09-11", "2026-09-12"])
    expect(s.calls).toEqual(["2026-09-11"])
  } finally {
    s.dispose()
    await Effect.runPromise(Scope.close(scope, Exit.void))
  }
})
