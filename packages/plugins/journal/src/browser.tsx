import type {} from "olai-plugin-navigation/slots"
import type {} from "olai-plugin-sidebar/slots"
import {Clocks} from "@olai/plugin-api"
import {fileAccess} from "olai-plugin-vault/contract"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { holdLocations } from "./browser/locations.ts"
import { documentEditing } from "olai-plugin-markdown/contract"
import { holdDocumentActions } from "./browser/editing.ts"
import { holdServed, servedDirectory } from "./browser/vault.ts"
import { useToday } from "./browser/clock.ts"
import { holdOwed, owedToday } from "./browser/owed.ts"
import { createOwed } from "./browser/dates.ts"
import { holdReady, journalReady } from "./browser/ready.ts"
import { holdClocks } from "./browser/clock.ts"
import { propertyRoutes } from "olai-plugin-outlines/contract"
import { definePlugin, Slots, Wired } from "@olai/plugin-api"
import type { Drawn } from "olai-plugin-outlines/page"
import { only } from "@olai/web/client/narrow.ts"
import { defineAppPage } from "olai-plugin-navigation/routes"
import type { Shown } from "@olai/format"
import { Effect } from "effect"

import { AgendaPage } from "./browser/agenda/AgendaPage.tsx"
import { DayPage } from "./browser/day/DayPage.tsx"
import { AgendaEntry, JournalRail, TodayEntry } from "./browser/sidebar.tsx"
import { AgendaThumb, TodayThumb } from "./browser/thumbs.tsx"
import { thumbs } from "olai-plugin-layout/contract"
import { followCalendar } from "./browser/calendar/fold.ts"
import { followAgendaRows } from "./browser/agenda/fold.ts"
import { agenda as agendaKind, agendaRoute, day as dayKind, dayRoute } from "./browser/routes.ts"
import { type JournalClient, holdJournalWire } from "./browser/wire.ts"
import { name, surface } from "./wire.ts"

export { name, surface } from "./wire.ts"

function DayFace(props: {
  readonly page: Extract<Shown, { readonly kind: "day" }>
  readonly drawn: Drawn
  readonly today: string
}) {
  const drawn = () => only(props.drawn, "day")
  return (
    <DayPage
      date={props.page.date}
      groups={drawn()?.groups ?? []}
      notes={drawn()?.notes ?? []}
      noted={(only(props.page, "day")?.notes.length ?? 0) > 0}
      today={props.today}
    />
  )
}

function AgendaFace(props: {
  readonly page: Extract<Shown, { readonly kind: "agenda" }>
  readonly drawn: Drawn
  readonly today: string
}) {
  const drawn = () => only(props.drawn, "agenda")?.agenda
  const present = () => { const directory = servedDirectory(), row = directory?.outlineRow(); return row === undefined || directory?.claims().byKind.has(row) === true }
  return <Show when={present()} fallback={<section><h1>Agenda</h1><p>the {servedDirectory()?.outlineRow()} row is off.</p></section>}>{drawn() === undefined ? null : <AgendaPage agenda={drawn()!} today={props.page.date} />}</Show>
}

export default definePlugin({
  name,
  needs: [Slots, Wired, fileAccess, Clocks, rendererSlots],
  apply: Effect.gen(function*() {
    const slots = yield* Slots
    // A day row and a day's note are other rows' contributions; this row walks
    // their locations through the renderer it already names
    // (`./browser/locations.ts`).
    const locations = yield* rendererSlots
    yield* Effect.acquireRelease(Effect.sync(() => holdLocations(locations.read)), stop => Effect.sync(stop))
    // The served directory, held for this activation (`./browser/vault.ts`).
    const served = yield* fileAccess
    yield* Effect.acquireRelease(Effect.sync(() => holdServed(served)), stop => Effect.sync(stop))
    // ...and the clock a day is drawn against (`./browser/clock.ts`).
    const clock = yield* Clocks
    yield* Effect.acquireRelease(Effect.sync(() => holdClocks(clock)), stop => Effect.sync(stop))
    const wired = yield* Wired
    yield* holdJournalWire(() => wired.client() as JournalClient)
    const owed = yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot(dispose => {
      const today = useToday()
      return { value: createOwed(() => today() || undefined), dispose }
    }))), state => Effect.sync(state.dispose))
    yield* Effect.acquireRelease(Effect.sync(() => holdOwed(owed.value)), stop => Effect.sync(stop))


    yield* slots.register("app.route", defineAppPage(dayKind, DayFace))
    yield* slots.register("app.route", defineAppPage(agendaKind, AgendaFace))
    yield* slots.register("sidebar.entry", {
      place: "top",
      body: AgendaEntry,
      rail: JournalRail,
    })
    // TODAY, directly under Agenda: one row that goes to today's page, with the
    // month folded under a chevron (`./browser/sidebar.tsx`). A `top` entry and
    // not a section, so it stands among the column's first doors rather than
    // after the plugin sections. Whether the month is open is this browser's
    // preference, followed for as long as this activation stands.
    yield* slots.register("sidebar.entry", { place: "top", body: TodayEntry })
    // ...AND THE SAME TWO DOORS UNDER A THUMB, on a phone (`./browser/thumbs.tsx`).
    yield* locations.contribute(thumbs, { order: 10, body: TodayThumb })
    yield* locations.contribute(thumbs, { order: 20, body: AgendaThumb })
    yield* Effect.acquireRelease(Effect.sync(followCalendar), stop => Effect.sync(stop))
    // ...and whether the owed rows under Agenda are folded away
    // (`./browser/agenda/fold.ts`), followed across this browser's tabs for as
    // long as this activation stands. Folding is drawing, never the reading:
    // the owed stream above keeps running either way.
    yield* Effect.acquireRelease(Effect.sync(followAgendaRows), stop => Effect.sync(stop))
    yield* slots.register("app.palette", {
      id: "nav-today",
      label: "Go to today",
      hint: "Today's page",
      search: "go to today journal day calendar",
      href: dayKind.href({ today: true }),
    })
    yield* slots.register("app.palette", {
      id: "nav-agenda",
      label: "Go to Agenda",
      hint: "What's due",
      search: "go to agenda due overdue upcoming owed",
      href: agendaKind.href({}),
    })
    yield* Effect.acquireRelease(Effect.sync(holdReady), stop => Effect.sync(stop))
  }),
})

import { alertsChannel } from "olai-plugin-alerts/contract"
import { navigation } from "olai-plugin-navigation/contract"
import { deployment } from "olai-plugin-layout/contract"
import { sections } from "olai-plugin-preferences/contract"
import { Show, createMemo, createRoot, runWithOwner } from "solid-js"
import { createRemindersState } from "./browser/reminders/said.ts"
import { reminderServices, reminderState } from "./browser/reminders/held.ts"
import { createReminders } from "./browser/reminders/circuit.ts"
import { ReminderRow } from "./browser/reminders/ReminderRow.tsx"

/** Date-property navigation is an integration, independent of journal readings. */
export const components = {
  reminders: definePlugin({ name: "reminders", needs: [alertsChannel, navigation, deployment], apply: Effect.gen(function*() {
    const channel = yield* alertsChannel
    const route = yield* navigation
    const named = yield* deployment
    yield* Effect.acquireRelease(Effect.sync(() => reminderServices.hold({ channel, navigation: route, deployment: named })), stop => Effect.sync(stop))
    const state = yield* createRemindersState
    yield* Effect.acquireRelease(Effect.sync(() => reminderState.hold(state)), stop => Effect.sync(stop))
    const circuit = yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot(dispose => {
      // Registration finishes before navigation publishes the route face, so
      // readiness is handed to the circuit rather than gating its creation:
      // a press answered before goTo can name the agenda prints as the home
      // address.
      const ready = createMemo(() => !!journalReady() && !!route.routes.face(agendaRoute), { name: "journalRemindersReady" })
      // The services this activation was handed, as values: the hold above
      // publishes them to the faces, and is not read back here, where its
      // write has not been applied yet.
      return { dispose, ...createReminders({ today: useToday(), owed: owedToday, state, ready,
        channel, called: named.called, goTo: route.goTo }) }
    }))), ({ dispose }) => Effect.sync(dispose))
    // THE PRESS ON A DUE NOTICE IS THIS ACTIVATION'S CLAIM, held here rather
    // than from inside the circuit's graph: the channel hands a press that
    // arrived before anyone claimed the kind straight to the claimant, and a
    // claim made in an effect's apply took that press — and the navigation it
    // asks for — into the graph with it.
    yield* Effect.acquireRelease(
      Effect.sync(() => channel.onPress("due", function openAgenda() { circuit.openAgenda() })),
      stop => Effect.sync(stop),
    )
  }) }),
  "reminder-controls": definePlugin({ name: "reminder-controls", needs: [alertsChannel, rendererSlots], apply: Effect.gen(function*() {
    const channel = yield* alertsChannel
    yield* (yield* rendererSlots).contribute(sections, { heading: "notifications" as const, order: 1, scope: "browser" as const, body: () =>
      <Show when={reminderState.read()}>{state => <ReminderRow channel={channel} state={state()} />}</Show> })
  }) }),
  /** Where a minted note is opened, DECLARED — a component of its own so the
   *  calendar, the agenda and every day page keep working with no document row
   *  mounted (`./browser/editing.ts`). */
  editing: definePlugin({ name: "editing", needs: [documentEditing], apply: Effect.gen(function*() {
    const actions = yield* documentEditing
    yield* Effect.acquireRelease(Effect.sync(() => holdDocumentActions(actions)), stop => Effect.sync(stop))
  }) }),
  properties: definePlugin({ name: "properties", needs: [rendererSlots], apply: Effect.gen(function*() {
    // THE ROW'S OWN CONSTRUCTOR, not a round trip through the app's live URL
    // parser: `day.to` is `defineAppRoute`'s pure answer for this row's own
    // page (`./browser/routes.ts`), and asking the grammar to parse a URL this
    // row had just spelled made the answer depend on whether this row's own
    // claim had settled in the renderer yet.
    yield* (yield* rendererSlots).contribute(propertyRoutes, meaning => meaning.kind === "day" ? dayRoute(meaning.date) : undefined)
  }) }),
}
