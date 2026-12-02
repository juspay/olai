/** Two effects over the day, its owed reading and the stored choices. Nothing
 * replays a skipped sound: the day is recorded before either device is asked. */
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
  createEffect(() => input.ready(), (ready) => {
    if (!ready) return
    const release = input.channel.onPress("due", function openAgenda() { input.go(agendaRoute) })
    return () => { release() }
  })
  createEffect(
    () => {
      if (!input.ready()) return undefined
      const day = input.today()
      const owed = input.owed()
      const on = input.state.on() && input.channel.alertsOn()
      return remind(day, owed, input.state.said(), on) ? { day, owed: owed! } : undefined
    },
    (due) => {
      if (due === undefined) return
      // The day is spent first, so a device that throws or a frame that
      // re-runs cannot sound twice. `called` is read here rather than in the
      // compute: a rename of this box is not news to announce.
      input.state.say(due.day)
      void input.channel.notify(noticeOf(due.day, due.owed, input.called()))
      input.channel.chime()
    },
  )
}
