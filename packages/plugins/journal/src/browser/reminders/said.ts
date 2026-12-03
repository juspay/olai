/** Browser choices and the daily record belong to the reminders activation.
 * Followers leave with it; the stored day survives withdrawal and reconnection. */
import { Effect } from "effect"
import { isDay } from "@olai/format"
import { boolCodec, createPreference, type PreferenceCodec, readPreference, writePreference } from "@olai/web/client/preference.ts"

const SAID = "olai.reminders.said"

const dayCodec: PreferenceCodec<string | null> = {
  parse: raw => raw !== null && isDay(raw) ? raw : null,
  print: day => day,
}

export const createRemindersState = Effect.gen(function*() {
  const on = createPreference("olai.reminders", boolCodec(true))
  let active = true
  yield* Effect.addFinalizer(() => Effect.sync(() => { active = false }))
  yield* Effect.acquireRelease(Effect.sync(on.follow), stop => Effect.sync(stop))
  const change = <T,>(set: (value: T) => void, value: T) => {
    if (!active) throw new Error("The reminders owner is no longer active")
    set(value)
  }
  return {
    on: on.value, setOn: (value: boolean) => change(on.set, value),
    /** The record of the day spent, as the ENTRY stands right now. No signal
     *  holds it: nothing draws it, and the one reader is the reminder's guard,
     *  which asks at the moment it would announce — so a day spent before this
     *  reload, or by another tab, is spent all the same. */
    spent: () => dayCodec.parse(readPreference(SAID)),
    say: (day: string) => change((next: string) => { writePreference(SAID, dayCodec.print(next)) }, day),
  }
})
export type RemindersState = Effect.Success<typeof createRemindersState>
