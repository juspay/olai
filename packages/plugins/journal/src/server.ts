/** The part of a published vault revision this plugin keeps. The Vault door
 * deliberately lets each tenant narrow its opaque payload at its own edge. */

import { type ImplementSurfaceDeps, inMemoryChannel } from "@kolu/surface/server"
import {
  Attention,
  definePlugin,
  Offers,
  Ops,
  Surfaces,
  Vault,
} from "@olai/plugin-api/services"
import {
  agendaOf,
  dailyNotePathFor,
  isDay,
  markdownIn,
  owedReading,
  type OwedReading,
  sameDated,
  sameOwedReading,
  samePageReading,
  type OpFailure,
  type PageReading,
  type Reading,
  UsageFailure,
} from "@olai/format"
import { Effect } from "effect"

import { agendaPartOf, type AgendaPart } from "./agenda-part.ts"
import { agendaAttention, ATTENTION_CAP } from "./attention.ts"
import { door as agendaDoor, WORD as AGENDA_WORD } from "./agenda.ts"
import { coming, dated, owed } from "./readings.ts"
import { faces, name, surface } from "./wire.ts"
import { nowPartHref } from "olai-plugin-now/contract"

export { faces, name, surface } from "./wire.ts"

const noDay = (date: string): OpFailure =>
  new UsageFailure({ reason: `\`${date}\` is not a day (YYYY-MM-DD), so there is no note to mint for it` })

const noReading = (): OpFailure =>
  new UsageFailure({ reason: "the vault has not published a reading, so the journal is not ready" })
interface VaultRevision {
  readonly value: Reading
}

export default definePlugin({
  name,
  needs: [Attention, Offers, Ops, Surfaces, Vault],
  apply: Effect.gen(function*() {
    const offers = yield* Offers
    const ops = yield* Ops
    const surfaces = yield* Surfaces
    const vault = yield* Vault

    // One retained revision and one pulse for the two small derived readings.
    // Keeping the Reading object whole keeps its incrementally patched owed
    // index with the set it describes; day and agenda pages go through core's
    // one standing page cache below.
    let current: Reading | undefined
    /** Every replacement moves the reading on, which is what the part below is
     *  worked out against. */
    let turn = 0
    const revisions = inMemoryChannel<void>()
    const replace = (next: Reading | undefined): void => {
      current = next
      turn++
      revisions.publish(undefined)
    }
    const install = (_input: unknown, onEvent: () => void): (() => void) =>
      revisions.consume({ onEvent, onError: () => {} })

    /**
     * WHAT IS OWED, HANDED TO THE NOW PAGE through core's `Attention` door:
     * overdue rows, then today's, for the day the reader asked about. It says
     * `changed` when a revision moves that reading, and only then: the last
     * answer is kept and compared, so a revision that touched nothing owed
     * costs the page no read.
     */
    let asked: string | undefined
    let told: OwedReading | undefined
    /** The last part worked out, kept until the revision or the day moves. */
    let wholeAt: { readonly turn: number; readonly day: string; readonly view: AgendaPart } | undefined
    const owedFor = (day: string): OwedReading | undefined =>
      current === undefined ? undefined : owedReading(current.derived, day, ATTENTION_CAP)
    const { changed } = yield* (yield* Attention).register({
      said: "Agenda",
      order: 20,
      // THE PART, not a page: the agenda is drawn as the Now page's Agenda
      // part, and the source's own line is the way to it.
      href: nowPartHref("agenda"),
      read: (day) => Effect.sync(() => {
        asked = day
        told = owedFor(day)
        if (told === undefined || current === undefined) return { items: [] }
        return agendaAttention(told, day, coming(current.derived, day))
      }),
      // THE AGENDA PART, AS A VALUE, for a reader outside the page: worked out
      // once per revision and day from the reading already held, never a look.
      whole: (day) => Effect.sync(() => {
        if (current === undefined) return undefined
        if (wholeAt === undefined || wholeAt.turn !== turn || wholeAt.day !== day) {
          wholeAt = { turn, day, view: agendaPartOf(agendaOf(current.derived, day), day) }
        }
        return wholeAt.view
      }),
    })
    const moved = Effect.suspend(() => {
      if (asked === undefined) return Effect.void
      const next = owedFor(asked)
      return told !== undefined && next !== undefined && sameOwedReading(told, next) ? Effect.void : changed
    })
    yield* vault.revision((revision: VaultRevision) =>
      Effect.andThen(Effect.sync(() => replace(revision.value)), moved)
    )
    yield* vault.unloaded(Effect.andThen(Effect.sync(() => replace(undefined)), moved))

    const reading: Effect.Effect<Reading, OpFailure> = Effect.suspend(() =>
      current === undefined ? Effect.fail(noReading()) : Effect.succeed(current)
    )
    const page = (request: unknown): Effect.Effect<PageReading, OpFailure> =>
      Effect.map(
        Effect.mapError(ops.page(request), (failure) => failure as OpFailure),
        (answer) => answer as PageReading,
      )
    /**
     * THE READINGS, OFFERED TO OTHER PLUGINS — `journal.agenda` ({@link ./agenda.ts}).
     *
     * The bare word, because the runtime composes it with this fiber's own
     * name: a plugin cannot spell another's namespace and this file does not
     * spell its own. It carries no state and takes the reading in, so there is
     * nothing here to acquire and nothing to release beyond the offer itself —
     * which the row's scope revokes when it leaves, taking the key off
     * `plugins.inspect` and putting every consumer back to `waiting`.
     */
    yield* offers.own(AGENDA_WORD, () => agendaDoor)

    yield* surfaces.register({
      surface,
      faces,
      deps: {
        streams: {
          dated: {
            read: (input) => Effect.runPromise(Effect.map(reading, (at) => dated(at.derived, input))),
            install,
            isEqual: sameDated,
          },
          owed: {
            read: (input) => Effect.runPromise(Effect.map(reading, (at) => owed(at.derived, input))),
            install,
            isEqual: sameOwedReading,
          },
          day: {
            read: (input) => Effect.runPromise(page(input)),
            install,
            isEqual: samePageReading,
          },
          agenda: {
            read: (input) => Effect.runPromise(page(input)),
            install,
            isEqual: samePageReading,
          },
        },
        // A transient vault read must be visible without taking down every
        // subscriber. The framework requires this for poll-shaped streams.
        onStreamReadError: (error, { stream }) => {
          Effect.runFork(Effect.logWarning(`journal ${stream} read failed: ${String(error)}`))
        },
        procedures: {
          note: {
            mint: ({ input }) => Effect.gen(function*() {
              if (!isDay(input.date)) return yield* Effect.fail(noDay(input.date))
              const at = yield* reading
              const file = dailyNotePathFor(
                at.claims,
                markdownIn(at.set).map((document) => document.path),
                input.date,
              )
              if (file === null) return yield* Effect.fail(new UsageFailure({reason: "the markdown row is off, so no document can be created"}))
              return yield* Effect.as(
                Effect.mapError(ops.document(file), (failure) => failure as OpFailure),
                { file },
              )
            }),
          },
        },
      } satisfies ImplementSurfaceDeps<typeof surface.spec>,
    })
  }),
})
