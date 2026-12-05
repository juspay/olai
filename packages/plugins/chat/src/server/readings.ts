/** A conversation's three wire members share one reading and one cadence.
 * RcMap ties that resource to its subscribers and the chat server's scope.
 *
 * THE TRANSCRIPT HERE IS THE WHOLE CONVERSATION, and the window is a fact about
 * one DELIVERY of it: `transcript.source` ships the newest
 * {@link TRANSCRIPT_WINDOW} rows, and `page` (below) answers the older ones a
 * reader pulls by hand. The reading itself keeps everything — the page is read
 * off the same map — because what a tab is handed and what the server knows are
 * two different questions, and a window that bounded the READING would make
 * history unfetchable. */
import { Data, Effect, Exit, Queue, RcMap, Scope, Stream } from "effect"
import type { CollectionDeltasMsg } from "@kolu/surface/define"
import type { OpFailure } from "@olai/format"

import { type Cadence, cadence } from "../cadence.ts"
import type { Chat, ReadingObserver } from "../scoped.ts"
import type { PanelAddress } from "../wire/session.ts"
import { CHAT_OFF, type ChatEntry, type ChatState, TRANSCRIPT_WINDOW } from "../wire.ts"
import type { Saying } from "@kolu/acp/wire"

/** `current` is part of the key: a pair asked for as a node's current chat and
 *  the same pair visited are two readings, because only the first may be
 *  answered with nothing. So is `kept`: a reading that keeps a conversation
 *  loaded is not one that counts as somebody reading it. */
class Key extends Data.Class<{ readonly node: string | null; readonly agent: string | null; readonly session: string | null; readonly current: boolean; readonly kept: boolean }> {}

type Sink<A> = (value: A) => void
type Deltas<T> = CollectionDeltasMsg<string, T>
interface Reading {
  readonly state: () => ChatState
  readonly entries: ReadonlyMap<string, ChatEntry>
  readonly clock: Cadence
  /** Each takes a subscriber and answers how to let it go. A subscriber the
   *  reading cannot answer yet — it has not heard — is answered when it does. */
  readonly onState: (send: Sink<ChatState>) => () => void
  readonly onRows: (send: Sink<Deltas<ChatEntry>>) => () => void
  readonly onPieces: (send: Sink<Deltas<Saying>>) => () => void
  /** Ask a reading its scheduler told CLOSED to open its conversation again,
   *  and wait for the first state after the ask that is not closed: the new
   *  upload lifetime, or the refusal. Answers at once on a reading that is not
   *  closed. */
  readonly open: Effect.Effect<ChatState>
}

/** Which reading a `PanelAddress` names — the RcMap key, spelled once so the
 *  subscribe path and the page path cannot key one conversation two ways. */
const keyOf = (to: PanelAddress): Key =>
  new Key("node" in to
    ? { node: to.node, agent: null, session: null, current: false, kept: false }
    : { node: null, agent: to.agent, session: to.session, current: to.current === true, kept: to.kept === true })

/** The newest {@link TRANSCRIPT_WINDOW} rows, in conversation order — what one
 *  subscribe ships. Sorted by `seq` rather than trusted to the map's insertion
 *  order, because the window's meaning is "the recent end of the CONVERSATION"
 *  and a map's order is a delivery detail. */
const rowsBySeq = (entries: ReadonlyMap<string, ChatEntry>): Array<ChatEntry> =>
  [...entries.values()].sort((one, other) => one.seq - other.seq)

const newest = (entries: ReadonlyMap<string, ChatEntry>): Array<[string, ChatEntry]> =>
  rowsBySeq(entries).slice(-TRANSCRIPT_WINDOW).map((entry) => [entry.id, entry])

/** The newest page of rows strictly below `before`, in conversation order. The
 *  newest `limit` of them, so a reader walking backwards never has to name an
 *  upper bound it has already seen. */
const pageOf = (
  entries: ReadonlyMap<string, ChatEntry>,
  before: number,
  limit: number,
): ReadonlyArray<ChatEntry> =>
  rowsBySeq(entries).filter((entry) => entry.seq < before).slice(-limit)

/** What a caller reads off a held reading without subscribing — the last member,
 *  the `conversation.earlier` verb's answer. It is not a stream: it is one reply
 *  to one request, and the reader that asked is the only one who wants it. */
export const readings = (ready: Effect.Effect<Pick<Chat, "reading" | "seats">>) => Effect.gen(function*() {
  /**
   * A REFUSED OPEN, TOLD TO THE KEEPERS OF ITS PAIR. A page shows a followed
   * chat's rows from the KEPT reading and asks for the chat to be opened on a
   * reading of its own (`../wire/session.ts`'s `PanelAddress`); the scheduler
   * fans every frame of a live seat out to both, but a refusal is not a seat's
   * frame, it is this module's: the attempt that failed writes it on its own
   * reading. So it is handed to the kept readings of the same pair as well, and
   * the page says why the chat did not open. The next live frame replaces it.
   */
  const refusals = new Map<string, { said: ChatState | null; readonly keepers: Set<(state: ChatState) => void> }>()
  const refusalOf = (pair: string) => {
    const known = refusals.get(pair)
    if (known !== undefined) return known
    const made = { said: null as ChatState | null, keepers: new Set<(state: ChatState) => void>() }
    refusals.set(pair, made)
    return made
  }
  const forget = (pair: string): void => {
    const known = refusals.get(pair)
    if (known !== undefined && known.said === null && known.keepers.size === 0) refusals.delete(pair)
  }
  const held = yield* RcMap.make({
    lookup: (key: Key) => Effect.gen(function*() {
      const to: PanelAddress = key.node !== null
        ? { node: key.node }
        : { agent: key.agent!, session: key.session!, ...(key.current ? { current: true as const } : {}), ...(key.kept ? { kept: true as const } : {}) }
      const pair = key.node === null ? JSON.stringify([key.agent, key.session]) : null
      let state: ChatState = CHAT_OFF
      const entries = new Map<string, ChatEntry>()
      const states = new Set<Sink<ChatState>>()
      const rows = new Set<Sink<Deltas<ChatEntry>>>()
      const pieces = new Set<Sink<Deltas<Saying>>>()
      /**
       * WHETHER THE READING HAS HEARD, and it says nothing until it has
       * (juspay/olai#766). A reading is dropped and built again whenever its
       * last subscriber leaves — a plugin switch that replaces the socket does
       * exactly that — and a fresh one answering at once would tell every page
       * "off, nothing drawn" before the scheduler had spoken: the page would
       * throw every row away and draw them all again a moment later. So the
       * first frame a subscriber gets is the first thing the reading learns:
       * the conversation's state, a refusal, or — when the attempt ends having
       * said nothing — `CHAT_OFF`. Heard is one-way: a reading that has spoken
       * once does not fall silent again when its conversation is reopened.
       */
      let heard = false
      const hear = (value: ChatState): void => {
        state = value
        heard = true
        for (const send of states) send(value)
      }
      /**
       * ...AND THE SAME FOR THE TRANSCRIPT. A subscriber that joins before the
       * reading has its rows waits here, and is handed ONE snapshot of the
       * newest window when they come — never also the delta that carried
       * them, which would be every row again. An attempt that ends with no
       * rows told answers the waiting with an empty snapshot.
       */
      let transcribed = false
      const waiting = new Set<Sink<Deltas<ChatEntry>>>()
      const transcribe = (): void => {
        if (transcribed) return
        transcribed = true
        const first: Deltas<ChatEntry> = { kind: "snapshot", entries: newest(entries) }
        for (const send of waiting) {
          send(first)
          rows.add(send)
        }
        waiting.clear()
      }
      const clock = yield* Effect.acquireRelease(
        Effect.sync(() => cadence({ onFrame: (frame) => {
          for (const key of frame.rows.removes) entries.delete(key)
          for (const [key, value] of frame.rows.upserts) entries.set(key, value)
          for (const send of rows) send({ kind: "delta", upserts: frame.rows.upserts.map(([key, value]) => [key, value]), removes: [...frame.rows.removes] })
          if (frame.rows.upserts.length > 0 || frame.rows.removes.length > 0) transcribe()
          for (const send of pieces) send({ kind: "delta", upserts: frame.pieces.upserts.map(([key, value]) => [key, value]), removes: [...frame.pieces.removes] })
        } })),
        (clock) => Effect.sync(clock.stop),
      )
      const chat = yield* ready
      /**
       * A SEAT, WAITED FOR — one announcement, held until somebody takes it.
       *
       * The scheduler fans an announcement out to whoever is registered at
       * that instant and keeps no record of it ({@link Chat.seats}), so this
       * side has to do both of the things that makes safe. The registration
       * is the READING's, acquired beside the cadence above and released with
       * the scope that owns both: a listener that existed only while a fiber
       * was parked would miss every close that landed between one attempt
       * coming back and the next park — and two readings racing for two seats
       * is enough to lose one, with no *Try again* on that face to get out
       * with. And the announcement is REMEMBERED, which is what a queue of one
       * is: an offer with nobody taking stays until the next take, and a
       * second offer behind it slides the first out rather than queueing a
       * backlog, because "a seat freed since I last looked" is one bit and two
       * closes are not two seats for this reading to take.
       */
      const freed = yield* Queue.sliding<void>(1)
      /** A reading told its conversation closed, ASKED to open it again — by a
       *  send, an attachment or a resend, or by a page opened on it. One bit,
       *  like {@link freed}: two asks are one open. */
      const asked = yield* Queue.sliding<void>(1)
      yield* Effect.acquireRelease(
        Effect.sync(() => chat.seats(() => { Queue.offerUnsafe(freed, undefined) })),
        (off) => Effect.sync(off),
      )
      /**
       * THE ATTEMPT, KEPT — because this is the one refusal that mends itself.
       *
       * Every other reason an open fails is a thing a person has to do
       * something about, and the face says so and offers the retry. "All eight
       * agents are awake" is not: it stops being true the moment one of them
       * is put to sleep, and nothing about THIS conversation has to change for
       * it to open. So the attempt stays here, waiting on the scheduler's own
       * announcement, and the panel opens by itself.
       *
       * ONE OBSERVER ACROSS EVERY ATTEMPT, which is why it is a `const` and
       * not a literal in the call: a reader is held by IDENTITY (`scoped.ts`'s
       * `nodeReaders`), and a retry that handed over a fresh object would
       * leave the refused attempt's one behind — a reader nobody can release,
       * which is a slot the idle timer may never reap.
       *
       * EACH ATTEMPT GETS A SCOPE OF ITS OWN, closed when it fails. `reading`
       * registers its reader before it asks for a seat (`scoped.ts`), so a
       * refused attempt leaves a finalizer behind; on the reading's own scope
       * that is one more per retry, for the life of a tab. The SUCCESSFUL
       * attempt's scope is the one that must outlive the loop, so it is handed
       * to the reading's scope as a finalizer and released with it.
       *
       * THE LOOP IS OWNED BY THE READING, forked into its scope: a reader that
       * closes the tab takes the wait with it, and a serve shutting down
       * interrupts it where it stands.
       */
      const observer: ReadingObserver = {
        state: (value) => {
          hear(value)
          // SOMEBODY ELSE OPENED IT: a reading that was told it closed, and is
          // waiting to be asked, is handed the open conversation's frames by
          // the seat that opened it, and whoever asked has their answer.
          if (answered && value.closed !== true) answer()
        },
        transcript: clock.publish,
      }
      if (pair !== null && key.kept) {
        yield* Effect.acquireRelease(Effect.sync(() => {
          const known = refusalOf(pair)
          known.keepers.add(hear)
          // A REFUSAL ALREADY SAID is what this reading knows from the start.
          if (known.said !== null) {
            state = known.said
            heard = true
          }
        }), () => Effect.sync(() => {
          refusals.get(pair)?.keepers.delete(hear)
          forget(pair)
        }))
      }
      const refused = (value: ChatState | null): void => {
        if (pair === null || key.kept) return
        const known = value === null ? refusals.get(pair) : refusalOf(pair)
        if (known === undefined) return
        known.said = value
        if (value !== null) for (const tell of known.keepers) tell(value)
        forget(pair)
      }
      yield* Effect.addFinalizer(() => Effect.sync(() => refused(null)))
      /** Whether the latest attempt has ended, opened or refused, and who is
       *  waiting to hear that it has ({@link open}). */
      let answered = false
      const answers = new Set<() => void>()
      const answer = (): void => {
        answered = true
        for (const done of [...answers]) done()
      }
      yield* Effect.forkScoped(Effect.gen(function*() {
        while (true) {
          const attempt = Scope.makeUnsafe()
          // THE HAND-OFF IS THE EXIT ITSELF, so there is no instant where the
          // child belongs to nobody: an open that SUCCEEDED gives its scope to
          // the reading's, and every other ending — refused, or the loop
          // interrupted mid-open — closes it where it stands.
          //
          // A SUCCESS WITH NO PANEL is a pair asked for as a node's current
          // chat that is not one any more (`../scoped.ts`'s `Chat.reading`).
          // It is not a refusal: the reader stays as it was built, at
          // `CHAT_OFF`, with nothing drawn and nothing to wait for, and the
          // registration it holds goes with the reading like an open one's.
          // Its subscribers are told so: an attempt that ended having said
          // nothing has heard `CHAT_OFF` and an empty transcript.
          const result = yield* Effect.result(
            Effect.provideService(chat.reading(to, observer), Scope.Scope, attempt).pipe(
              Effect.onExit(exit =>
                Exit.isSuccess(exit)
                  ? Effect.addFinalizer(() => Scope.close(attempt, Exit.void))
                  : Scope.close(attempt, Exit.void)),
            ),
          )
          if (result._tag === "Success") {
            if (!heard) hear(state)
            transcribe()
            refused(null)
            answer()
            // A KEPT READING NEVER OPENS ANYTHING, so it is never asked: it
            // follows whatever seat opens its pair, told by the scheduler.
            if (key.kept) return
            // THE CLOSE ITSELF ASKS FOR NOTHING. The loop waits here until
            // somebody acts on the CLOSED conversation — an ask that came while
            // it was open is not one — and only then opens it again, in a fresh
            // attempt, once the old attempt's reader has gone.
            do yield* Queue.take(asked)
            while (state.closed !== true)
            answered = false
            yield* Scope.close(attempt, Exit.void)
            continue
          }
          const failure = result.failure
          const cause = failure._tag === "BusyFailure" ? failure.cause : undefined
          hear({ ...CHAT_OFF, status: "idle", unopened: {
            what: "session" in to ? to.session : null,
            why: failure.message,
            ...(cause === undefined ? {} : { cause }),
          } })
          transcribe()
          refused(state)
          answer()
          if (cause?.kind !== "capacity") return
          yield* Queue.take(freed)
        }
      }))
      /** THE ASK, from somebody acting on the conversation, and it always
       *  ends: with the state the attempt it waited on left — the new upload
       *  lifetime, the refusal, or a conversation still closed when the
       *  attempt opened nothing (a pair that is no longer its node's chat) —
       *  or with the open state another reader's open brought. A reading still
       *  on its first attempt is waited for; one told closed is asked to open
       *  again; one that is open answers at once. */
      const open: Effect.Effect<ChatState> = Effect.suspend(() => {
        if (answered && state.closed !== true) return Effect.succeed(state)
        return Effect.callback<ChatState>((resume) => {
          const done = (): void => {
            answers.delete(done)
            resume(Effect.succeed(state))
          }
          answers.add(done)
          if (answered) Queue.offerUnsafe(asked, undefined)
          return Effect.sync(() => { answers.delete(done) })
        })
      })
      const listen = <A>(listeners: Set<Sink<A>>, send: Sink<A>) => {
        listeners.add(send)
        return () => { listeners.delete(send) }
      }
      return {
        state: () => state,
        entries,
        clock,
        onState: (send) => {
          if (heard) send(state)
          return listen(states, send)
        },
        // A SUBSCRIBER WAITING FOR ITS SNAPSHOT moves from `waiting` to `rows`
        // when the transcript comes, so letting it go looks in both.
        onRows: (send) => {
          if (transcribed) {
            send({ kind: "snapshot", entries: newest(entries) })
            rows.add(send)
          } else waiting.add(send)
          return () => {
            waiting.delete(send)
            rows.delete(send)
          }
        },
        // NOT HELD BACK: the pieces on the wire are a fresh reading's empty
        // map until its first frame, and a piece is an acceleration of a row
        // the transcript also carries whole.
        onPieces: (send) => {
          send({ kind: "snapshot", entries: [...clock.onWire()] })
          return listen(pieces, send)
        },
        open,
      } satisfies Reading
    }),
  })

  const subscribe = <A>(to: PanelAddress, connect: (
    value: Reading, send: Sink<A>,
  ) => () => void, asks = false) => Stream.callback<A, OpFailure>((queue) => Effect.gen(function*() {
    const value = yield* RcMap.get(held, keyOf(to))
    const send: Sink<A> = (frame) => { Queue.offerUnsafe(queue, frame) }
    yield* Effect.acquireRelease(
      Effect.sync(() => connect(value, send)),
      (release) => Effect.sync(release),
    )
    // A PAGE OPENED ON A CLOSED CONVERSATION ASKS FOR IT, as a page opened
    // after a reload does — once, on the state subscription, and never from a
    // kept reading, which asks for nothing. A page that was already reading
    // when the conversation closed subscribed before it closed, and does not.
    if (asks && !("kept" in to && to.kept === true) && value.state().closed === true) yield* Effect.forkScoped(value.open)
  })).pipe(Stream.orDie)

  return {
    state: { source: (to: PanelAddress) => subscribe<ChatState>(to, (value, send) => value.onState(send), true) },
    transcript: { source: (to: PanelAddress) => subscribe<Deltas<ChatEntry>>(to, (value, send) => value.onRows(send)) },
    saying: { source: (to: PanelAddress) => subscribe<Deltas<Saying>>(to, (value, send) => value.onPieces(send)) },
    page: (to: PanelAddress, before: number, limit: number) =>
      // SCOPED because an `RcMap.get` ACQUIRES a reference: the scope releases
      // it when the page is read, so a request does not pin the reading alive
      // behind the tabs that already hold it. A tab that has the conversation
      // open holds its own reference through its subscriptions, so the reading
      // it reads is the same one.
      Effect.scoped(
        Effect.map(RcMap.get(held, keyOf(to)), (value) => pageOf(value.entries, before, limit)),
      ),
    /**
     * OPEN A CONVERSATION SOMEBODY IS ACTING ON — a send, an attachment or a
     * resend from a page whose conversation was closed under it. Asked of the
     * reading that opens (a kept address is asked as the reading it keeps
     * for), and answered with the state once that reading has the new upload
     * lifetime, or the refusal. The reference is held until then, so the open
     * is not dropped half way by the last subscriber leaving.
     */
    open: (to: PanelAddress) => {
      const acting: PanelAddress = "node" in to ? to : { agent: to.agent, session: to.session, ...(to.current === true ? { current: true as const } : {}) }
      return Effect.scoped(Effect.flatMap(RcMap.get(held, keyOf(acting)), (value) => value.open))
    },
  }
})
