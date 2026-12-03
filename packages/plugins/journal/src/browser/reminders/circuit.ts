/** Two effects: the press follower, and the announcement over the day, its
 * owed reading and the stored choices. Nothing replays a skipped sound: the
 * day is recorded before either device is asked. */
import { type Accessor, createEffect } from "solid-js"
import type { Owed } from "@olai/format"
import type { Channel } from "olai-plugin-alerts/contract"
import type { Navigation } from "olai-plugin-navigation/contract"
import { agendaRoute } from "../routes.ts"
import type { RemindersState } from "./said.ts"
import { remind } from "./rule.ts"
import { noticeOf } from "./notice.ts"

export const createReminders = (input: {
  readonly today: Accessor<string>
  readonly owed: Accessor<Owed | undefined>
  readonly state: RemindersState
  /** Whether the agenda can be NAMED yet. Registration finishes before
   *  navigation publishes the route face, and both halves wait on it: a press
   *  answered before `go` knows the agenda prints as the home address, and a
   *  notice nobody can follow is the same cold press one gesture later. */
  readonly ready: Accessor<boolean>
  readonly channel: Pick<Channel, "alertsOn" | "notify" | "chime" | "onPress">
  readonly called: Accessor<string | undefined>
  readonly go: Navigation["go"]
}): void => {
  createEffect(
    () => {
      return input.ready()
    },
    (ready) => {
      if (!ready) return
      const release = input.channel.onPress("due", function openAgenda() { input.go(agendaRoute) })
      return () => { release() }
    },
  )
  // WHICH DAY THIS CIRCUIT HAS SPENT, as a plain value beside the stored day
  // it writes (`ui-primitives/held.ts`'s idiom). The compute may not read that
  // record: it is this effect's own write, so reading it back would make the
  // announcement its own input — one flush to announce and a second to find
  // out it had.
  let announced: string | null = null
  createEffect(
    () => {
      if (!input.ready()) return undefined
      const day = input.today()
      const owed = input.owed()
      const on = input.state.on() && input.channel.alertsOn()
      // `called` is read HERE, with the rest: a rename of this box re-runs
      // this compute and announces nothing, because the day it would announce
      // for has already been spent.
      const called = input.called()
      return remind(day, owed, announced, on) ? { day, owed: owed!, called } : undefined
    },
    (due) => {
      if (due === undefined) return
      // THE ENTRY AS IT STANDS, read here rather than tracked: the record is
      // storage, and this guard is the one place that needs it. It answers
      // both a day spent before this reload and one another tab spent, and it
      // is read at the moment of announcing rather than kept in the graph.
      const spent = input.state.spent()
      // The day is spent first, so a device that throws or a frame that
      // re-runs cannot sound twice.
      announced = due.day
      if (spent === due.day) return
      input.state.say(due.day)
      void input.channel.notify(noticeOf(due.day, due.owed, due.called))
      input.channel.chime()
    },
  )
}
