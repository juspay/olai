/** The announcement over the day, its owed reading and the stored choices —
 * and the press that opens the agenda, which is the ACTIVATION's to claim
 * (`../../browser.tsx`). Nothing replays a skipped sound: the day is recorded
 * before either device is asked. */
import { type Accessor, createEffect, getOwner, runWithOwner, until } from "solid-js"
import type { Owed } from "@olai/format"
import type { Channel } from "olai-plugin-alerts/contract"
import type { Navigation } from "olai-plugin-navigation/contract"
import { agendaRoute, dayRoute } from "../routes.ts"
import type { RemindersState } from "./said.ts"
import { remind } from "./rule.ts"
import { noticeOf } from "./notice.ts"

/** How long a press waits for the agenda to be nameable before it gives up.
 *  A notice whose press went to the front page is the failure this exists to
 *  refuse, and a wait nothing ends is the other one. */
const NAMEABLE_WITHIN = 10_000

export const createReminders = (input: {
  readonly today: Accessor<string>
  readonly owed: Accessor<Owed | undefined>
  readonly state: RemindersState
  /** Whether this row can NAME a page yet. Registration finishes before
   *  navigation publishes the route face, and both halves wait on it: a press
   *  answered before `goTo` knows a page prints as the home address, and a
   *  notice nobody can follow is the same cold press one gesture later. */
  readonly ready: Accessor<boolean>
  /** Whether the Now page — which hosts the agenda — is served at all. With
   *  it off there is no agenda to open, and the press opens the day instead. */
  readonly served: Accessor<boolean>
  readonly channel: Pick<Channel, "alertsOn" | "notify" | "chime">
  readonly called: Accessor<string | undefined>
  /** Navigation's door for going to a place: a notification is pressed
   *  outside any pane, so Agenda opens in a tab of its own or brings forward
   *  the tab that shows it, and replaces no page. */
  readonly goTo: Navigation["goTo"]
}): { readonly openAgenda: () => void } => {
  // THE CIRCUIT'S OWN OWNER, for the one thing that outlives a press: the wait
  // below. A withdrawal ends it with everything else here.
  const owner = getOwner()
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
  return {
    /**
     * THE PRESS ON A DUE NOTICE, answered where the press is: the activation
     * claims the kind (`../../browser.tsx`), so a press held for a claimant
     * that was not there yet is handed over outside the graph rather than
     * inside an effect's apply — navigating from one made the navigation the
     * effect's own, and everything the workspace write reached ran twice for
     * it.
     *
     * A press that arrives before this row can NAME a page waits for it under
     * this circuit's owner rather than going somewhere wrong.
     *
     * WHERE IT GOES is the agenda where there is one: the Now page with its
     * Agenda part unfolded (`../routes.ts`). With the Now row switched off
     * there is no part and no page to send anybody to, so the press opens the
     * day the notice is about — which is where the work it named lives, and
     * the one door this row always has.
     */
    openAgenda: () => {
      const open = (): void => {
        input.goTo({ page: input.served() ? agendaRoute : dayRoute(input.today()) })
      }
      if (input.ready()) { open(); return }
      void runWithOwner(owner, () => until(input.ready, { timeout: NAMEABLE_WITHIN }))
        .then(open, () => {})
    },
  }
}
