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
import { propertyRoutes, browserState } from "olai-plugin-outlines/contract"
import { definePlugin, Edits, Slots, Wired } from "@olai/plugin-api"
import type { Drawn } from "olai-plugin-outlines/page"
import { only } from "@olai/web/client/narrow.ts"
import { defineAppPage } from "olai-plugin-navigation/routes"
import type { Shown } from "@olai/format"
import { Effect } from "effect"

import { DayPage } from "./browser/day/DayPage.tsx"
import { TodayEntry } from "./browser/sidebar.tsx"
import { followCalendar } from "./browser/calendar/fold.ts"
import { followAgendaPart } from "./browser/agenda/fold.ts"
import { agenda as agendaKind, agendaRoute, day as dayKind, dayRoute } from "./browser/routes.ts"
import { entryMark, name as nowRow, nowLineAct, nowPart, nowPartHref, nowRunning } from "olai-plugin-now/contract"
import { AgendaPart } from "./browser/agenda/Part.tsx"
import { createEntryMark } from "./browser/agenda/entry.tsx"
import { type JournalClient, holdJournalWire } from "./browser/wire.ts"
import { TESTID } from "./testids.ts"
import { holdNow, nowServed } from "./browser/now.ts"
import { connection } from "@olai/web/client/wire.ts"
import { TARGET } from "@olai/ui-primitives/touch.ts"
import { holdEdits, applying } from "./browser/writes.ts"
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

/**
 * WHAT `/agenda` DRAWS WHEN NOTHING CAN ANSWER IT.
 *
 * The address keeps its claim and hands its reader to the Now page's Agenda
 * part, filter and all (`./browser/routes.ts`'s `answersWith`) — but only
 * while that page is served. With the Now row switched off there is no part,
 * navigation lets the claim's own face stand, and this says so in the words
 * this app says about any absent row.
 */
function AgendaFace() {
  return <section data-testid={TESTID.agendaPage}><h1>Agenda</h1><p>the {nowRow} row is off.</p></section>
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
    // TODAY, the column's one journal door: a row that goes to today's page,
    // with the month folded under a chevron (`./browser/sidebar.tsx`). A `top`
    // entry and not a section, so it stands among the column's first doors
    // rather than after the plugin sections. Whether the month is open is this
    // browser's preference, followed for as long as this activation stands.
    //
    // THE AGENDA'S DOOR IS NOT HERE ANY MORE: what is owed hangs on the **Now**
    // room, out of the seat that room offers (`./browser/agenda/entry.tsx`),
    // and the phone's thumb for it goes with it.
    yield* slots.register("sidebar.entry", { place: "top", body: TodayEntry })
    yield* Effect.acquireRelease(Effect.sync(followCalendar), stop => Effect.sync(stop))
    // ...and the Agenda part's fold on the page itself (`./browser/agenda/fold.ts`)
    // is followed across this browser's tabs for as long as this activation stands.
    yield* Effect.acquireRelease(Effect.sync(followAgendaPart), stop => Effect.sync(stop))
    yield* slots.register("app.palette", {
      id: "nav-today",
      label: "Go to today",
      hint: "Today's page",
      search: "go to today journal day calendar",
      href: dayKind.href({ today: true }),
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
  /**
   * WHAT THE JOURNAL PUTS ON THE NOW PAGE, declared as one component so that
   * all of it comes and goes with that page.
   *
   * Three things, and each is the agenda read from a different distance: the
   * **Agenda part** on the page itself, the **mark on the Now room** (the
   * words it is said by, its count chip and the facts it states about
   * itself, in the bar's word and on the phone's thumb alike), and the
   * palette's **Go to Agenda**. With the Now plugin switched off there is no
   * page to draw a part on, no room to mark and nowhere for the palette to go
   * — so the component does not run and none of the three exists: one
   * condition rather than three.
   *
   * The journal does NOT import the Now plugin's drawing: what it names is
   * that plugin's contract — its seats, the spelling of a part's address, and
   * the service that stands for as long as the page does.
   */
  now: definePlugin({ name: "now", needs: [Slots, nowRunning, rendererSlots], apply: Effect.gen(function*() {
    const running = yield* nowRunning
    yield* Effect.acquireRelease(Effect.sync(() => holdNow(running)), stop => Effect.sync(stop))
    const locations = yield* rendererSlots
    yield* locations.contribute(nowPart, { key: "journal", word: "agenda", Part: AgendaPart })
    // THE MARK IS A READING and is built in a root this component owns, so the
    // memo behind its six answers is created once and disposed with the row
    // rather than rebuilt by whatever draws it.
    const mark = yield* Effect.acquireRelease(
      Effect.sync(() => runWithOwner(null, () => createRoot(dispose => ({ value: createEntryMark(), dispose })))),
      (held) => Effect.sync(held.dispose),
    )
    yield* locations.contribute(entryMark, mark.value)
    yield* (yield* Slots).register("app.palette", {
      id: "nav-agenda",
      label: "Go to Agenda",
      hint: "What's due",
      search: "go to agenda due overdue upcoming owed",
      href: nowPartHref("agenda"),
    })
  }) }),
  /** THE DONE BUTTON ON A NOW NEEDS-YOU LINE owned by this row's own outline
   *  nodes: the Now page draws it at the line's right for the `journal` key;
   *  the mark is an outline edit, sent through this activation's held writes
   *  so Cmd+Z takes it back. With outlines' browser state gone the component
   *  never starts, and no line has a button. */
  "now-done": definePlugin({ name: "now-done", needs: [nowRunning, rendererSlots, browserState, Edits], apply: Effect.gen(function*() {
    yield* nowRunning
    const locations = yield* rendererSlots
    const outlines = yield* browserState
    const edits = yield* Edits
    yield* Effect.acquireRelease(Effect.sync(() => holdEdits(edits, connection)), stop => Effect.sync(stop))
    const titleOf = (id: string): string => owedToday()?.rows.find((row) => row.id === id)?.title ?? id
    const Act = (props: { readonly id: string; readonly refuse: (said: string) => void }) => (
      <button type="button"
        class={`shrink-0 rounded-control border border-rule bg-panel px-2 text-label text-ink hover:bg-ink/5 ${TARGET} md:min-h-0`}
        aria-label={`Mark ${titleOf(props.id)} done`}
        onClick={() => {
          void applying({ verb: "mark", id: props.id, mark: "done" }, outlines.undo.record)
            .then((said) => { if (said !== undefined) props.refuse(said.text) })
        }}>Done</button>
    )
    yield* locations.contribute(nowLineAct, { key: "journal", Act })
  }) }),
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
      const ready = createMemo(() =>
        !!journalReady() && (!nowServed() || route.routes.href(agendaRoute) === nowPartHref("agenda")),
        { name: "journalRemindersReady" })
      // The services this activation was handed, as values: the hold above
      // publishes them to the faces, and is not read back here, where its
      // write has not been applied yet.
      return { dispose, ...createReminders({ today: useToday(), owed: owedToday, state, ready,
        // WHERE A PRESS GOES depends on whether the page that hosts the agenda
        // is served at all (`./browser/now.ts`), asked at the moment of the
        // press rather than when this circuit was built.
        served: nowServed,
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
