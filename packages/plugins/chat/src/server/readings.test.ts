import { BusyFailure } from "@olai/format"
import { expect, test } from "bun:test"
import { Deferred, Effect, Option, Queue, Stream } from "effect"
import { CHAT_OFF, type ChatEntry, type ChatState, TRANSCRIPT_WINDOW } from "../wire.ts"
import { readings } from "./readings.ts"
import type { Panel } from "../chat.ts"
import type { ReadingObserver } from "../scoped.ts"
import type { CollectionDeltasMsg } from "@kolu/surface/define"

type Deltas = CollectionDeltasMsg<string, ChatEntry>

test("a shared reader publishes opening state before load finishes and releases its work", async () => {
  let acquired = 0
  let released = 0
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const opening = yield* Deferred.make<void>()
    const started = yield* Deferred.make<void>()
    const seen = yield* Queue.unbounded<ChatState>()
    const source = yield* readings(Effect.succeed({
      reading: (_to, observer) => Effect.gen(function*() {
        yield* Effect.acquireRelease(Effect.sync(() => { acquired++ }), () => Effect.sync(() => { released++ }))
        observer.state({ ...CHAT_OFF, status: "booting" })
        yield* Deferred.succeed(started, undefined)
        yield* Deferred.await(opening)
        observer.state({ ...CHAT_OFF, status: "idle" })
        return yield* Effect.never
      }),
      seats: () => () => {},
    }))
    const to = { agent: "test", session: "held" }
    yield* Effect.forkScoped(Stream.runDrain(source.transcript.source(to)))
    yield* Effect.forkScoped(Stream.runForEach(source.state.source(to), value => Queue.offer(seen, value)))
    let state = yield* Queue.take(seen)
    while (state.status !== "booting") state = yield* Queue.take(seen)
    yield* Deferred.await(started)
    expect(acquired).toBe(1)
    expect(released).toBe(0)
    yield* Deferred.succeed(opening, undefined)
    do { state = yield* Queue.take(seen) } while (state.status !== "idle")
  })))
  expect(released).toBe(1)
})


test("a scheduler refusal is published into the requested reading", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const source = yield* readings(Effect.succeed({
      reading: () => Effect.fail(new BusyFailure({ reason: "all agent slots are held" })),
      seats: () => () => {},
    }))
    const state = yield* Stream.runHead(source.state.source({ agent: "test", session: "ninth" }).pipe(
      Stream.filter(state => state.unopened !== null),
    ))
    expect(state).toMatchObject({ value: { unopened: { what: "ninth", why: "all agent slots are held" } } })
  })))
})

/** A scheduler's seat door, as the readings see it: whoever is registered at
 *  the instant of an announcement hears it, and nothing is remembered on this
 *  side — which is the shape the reading has to survive. */
const seatBench = () => {
  const listeners = new Set<() => void>()
  return {
    held: () => listeners.size,
    free: () => { for (const one of [...listeners]) one() },
    seats: (listen: () => void) => {
      listeners.add(listen)
      return () => { listeners.delete(listen) }
    },
  }
}

const capacity = new BusyFailure({
  reason: "All 8 agents are awake — put one to sleep in Chats.",
  cause: { kind: "capacity", capacity: 8 },
})

/**
 * THE ONE REFUSAL THAT MENDS ITSELF, held open from the reading's side.
 *
 * A full pool is not a fault: nothing about this conversation has to change
 * for it to open, so the attempt waits on the scheduler's own announcement and
 * the panel opens by itself. What is asserted is both halves — the sentence
 * and its cause reach the tab, and the SAME reading then goes live without
 * anybody subscribing again.
 */
test("a full pool holds the attempt, and the reading opens itself when a seat frees", async () => {
  const bench = seatBench()
  let attempts = 0
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const seen = yield* Queue.unbounded<ChatState>()
    const source = yield* readings(Effect.succeed({
      reading: (_to, observer) => Effect.suspend(() => {
        attempts++
        if (attempts === 1) return Effect.fail(capacity)
        observer.state({ ...CHAT_OFF, status: "idle" })
        return Effect.never
      }),
      seats: bench.seats,
    }))
    const to = { agent: "test", session: "ninth" }
    yield* Effect.forkScoped(Stream.runForEach(source.state.source(to), value => Queue.offer(seen, value)))
    let state = yield* Queue.take(seen)
    while (state.unopened === null) state = yield* Queue.take(seen)
    expect(state.unopened).toEqual({
      what: "ninth",
      why: "All 8 agents are awake — put one to sleep in Chats.",
      cause: { kind: "capacity", capacity: 8 },
    })
    // A SEAT FREES, and nobody presses anything: the attempt the reading kept
    // is retried where it stood.
    yield* Effect.sync(bench.free)
    while (state.unopened !== null) state = yield* Queue.take(seen)
    expect(state.status).toBe("idle")
    expect(attempts).toBe(2)
  })))
  expect(bench.held()).toBe(0)
})

/**
 * THE WAIT LEAVES WITH THE READING, asserted where it is actually load-bearing:
 * a reading that is STILL PARKED when its last subscriber goes.
 *
 * The earlier version of this claim freed a seat first and then checked the
 * count, which proved nothing — the announcement had already unregistered the
 * waiter. Here nothing ever frees a seat, so the only thing that can take the
 * listener off is the scope closing, which is the ownership this file is
 * responsible for.
 */
test("a reading that is still waiting for a seat takes its listener with it", async () => {
  const bench = seatBench()
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const seen = yield* Queue.unbounded<ChatState>()
    const source = yield* readings(Effect.succeed({
      reading: () => Effect.fail(capacity),
      seats: bench.seats,
    }))
    yield* Effect.forkScoped(Stream.runForEach(
      source.state.source({ agent: "test", session: "forever" }),
      value => Queue.offer(seen, value),
    ))
    let state = yield* Queue.take(seen)
    while (state.unopened === null) state = yield* Queue.take(seen)
    expect(bench.held()).toBe(1)
  })))
  expect(bench.held()).toBe(0)
})

/**
 * AN ANNOUNCEMENT THAT LANDS BETWEEN TWO PARKS IS NOT LOST.
 *
 * This is the race two readings make for two seats: the first announcement
 * wakes both, one of them wins the scheduler's gate, and the second
 * announcement fires while the loser is INSIDE its retry rather than parked.
 * The scheduler keeps no record of it, so a listener that lived only for the
 * duration of a park would leave that reading waiting for something that has
 * already happened — and that face has no *Try again* on it.
 *
 * It is written as one reading and a fake that frees a seat from inside the
 * attempt, because that is the same instant and it is the deterministic way to
 * stand in it: attempt 2 announces and then refuses, so the latch is all there
 * is between it and attempt 3.
 */
test("a seat freed while the reading is between attempts is not lost", async () => {
  const bench = seatBench()
  let attempts = 0
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const seen = yield* Queue.unbounded<ChatState>()
    const source = yield* readings(Effect.succeed({
      reading: (_to, observer) => Effect.suspend(() => {
        attempts++
        if (attempts === 1) return Effect.fail(capacity)
        if (attempts === 2) {
          // The announcement nobody is parked for.
          bench.free()
          return Effect.fail(capacity)
        }
        observer.state({ ...CHAT_OFF, status: "idle" })
        return Effect.never
      }),
      seats: bench.seats,
    }))
    const to = { agent: "test", session: "loser" }
    yield* Effect.forkScoped(Stream.runForEach(source.state.source(to), value => Queue.offer(seen, value)))
    let state = yield* Queue.take(seen)
    while (state.unopened === null) state = yield* Queue.take(seen)
    // One real announcement starts the second attempt; the one that fires
    // inside it is the one a lost wakeup would drop.
    yield* Effect.sync(bench.free)
    while (state.unopened !== null) state = yield* Queue.take(seen)
    expect(state.status).toBe("idle")
    expect(attempts).toBe(3)
  })))
  expect(bench.held()).toBe(0)
})

/**
 * NOT A NODE'S CHAT IS NOT A REFUSAL. A page following a node asked for a pair
 * the node has just replaced; the scheduler acquired nothing for it, and the
 * page's own roster is about to move it on. So nothing is drawn — no sentence,
 * no *Try again* — and nothing is waited for: a seat freeing is no reason to
 * ask again for a chat that is not the node's.
 */
test("a reading that is not a node's chat stays off, draws no refusal and waits for nothing", async () => {
  const bench = seatBench()
  let attempts = 0
  let released = 0
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const asked = yield* Deferred.make<void>()
    const seen = yield* Queue.unbounded<ChatState>()
    const source = yield* readings(Effect.succeed({
      reading: () => Effect.gen(function*() {
        attempts++
        yield* Effect.acquireRelease(Effect.void, () => Effect.sync(() => { released++ }))
        yield* Deferred.succeed(asked, undefined)
        return null
      }),
      seats: bench.seats,
    }))
    const to = { agent: "test", session: "replaced", current: true as const }
    yield* Effect.forkScoped(Stream.runForEach(source.state.source(to), value => Queue.offer(seen, value)))
    yield* Deferred.await(asked)
    yield* Effect.sync(bench.free)
    const late = Option.getOrThrow(yield* Stream.runHead(source.state.source(to)))
    expect(late).toEqual(CHAT_OFF)
    expect(attempts).toBe(1)
    // What the attempt holds is the reading's, released with it, as an open
    // reading's is.
    expect(released).toBe(0)
    expect([...yield* Queue.takeAll(seen)].every(state => state.unopened === null)).toBe(true)
  })))
  expect(released).toBe(1)
})

/**
 * THE WINDOW AND THE PAGE — the two halves of juspay/olai#663's delivery.
 *
 * The transcript here is a hundred rows; the delivery is the newest
 * {@link TRANSCRIPT_WINDOW} of them (their oldest `seq` is the count a reader
 * derives), and the page is the run strictly below the cursor the tab names.
 * None of it is a claim about the transcript — the reading keeps every row, and
 * `page` reads them — so what is asserted is exactly the boundary the frame
 * moved.
 */
const longRows = (count: number): Array<ChatEntry> =>
  Array.from({ length: count }, (_, at) => ({
    kind: "user" as const,
    id: `m${at}`,
    seq: at,
    since: "2020-01-01T00:00:00.000Z",
    text: `m${at}`,
  }))

test("a subscribe ships the newest window, and pages read the rest back", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const filled = yield* Deferred.make<void>()
    const source = yield* readings(Effect.succeed({
      reading: (_to, observer) => Effect.gen(function*() {
        observer.transcript({ upserts: longRows(TRANSCRIPT_WINDOW + 40), removes: [], appends: [] })
        yield* Deferred.succeed(filled, undefined)
        return yield* Effect.never
      }),
      seats: () => () => {},
    }))
    const to = { agent: "test", session: "long" }
    // The reading is built and filled by the first subscriber; a tab that joins
    // afterwards is the one that meets the window.
    yield* Effect.forkScoped(Stream.runDrain(source.state.source(to)))
    yield* Deferred.await(filled)

    const snapshot = Option.getOrThrow(yield* Stream.runHead(source.transcript.source(to)))
    if (snapshot.kind !== "snapshot") throw new Error(`expected a snapshot, got a ${snapshot.kind}`)
    expect(snapshot.entries).toHaveLength(TRANSCRIPT_WINDOW)
    // The window is the RECENT end: the oldest row it carries is the one that
    // leaves exactly `40` older — the oldest `seq` a tab would derive its door
    // from.
    expect(snapshot.entries[0]?.[1].seq).toBe(40)

    const page = yield* source.page(to, 40, 10)
    expect(page.map((row) => row.seq)).toEqual([30, 31, 32, 33, 34, 35, 36, 37, 38, 39])
  })))
})

/**
 * A SEAT THAT CLOSES AND IS ASKED FOR AGAIN, from the reading's side.
 *
 * The scheduler's half is `close` telling every reading (`../scoped.ts`); this
 * is what a reading does with being told. The bench counts attempts, hands
 * each one's observer back, and opens on an attempt by saying a state with a
 * lifetime of its own — or, set to, opens nothing and says nothing, which is
 * the scheduler answering a pair that is no longer its node's chat.
 */
const openBench = () => {
  let attempts = 0
  let observer: ReadingObserver | undefined
  let opensNothing = false
  return {
    attempts: () => attempts,
    opensNothing: () => { opensNothing = true },
    closed: () => observer!.state({ ...CHAT_OFF, status: "idle", uploadScope: null, closed: true }),
    chat: {
      reading: (_to: unknown, seen: ReadingObserver) => Effect.sync(() => {
        attempts++
        observer = seen
        if (opensNothing) return null
        seen.state({ ...CHAT_OFF, status: "idle", uploadScope: `lifetime-${attempts}` })
        return {} as Panel
      }),
      seats: () => () => {},
    },
  }
}

const follow = (source: Effect.Success<ReturnType<typeof readings>>, to: { agent: string; session: string; current: true }) =>
  Effect.gen(function*() {
    const seen = yield* Queue.unbounded<ChatState>()
    yield* Effect.forkScoped(Stream.runForEach(source.state.source(to), value => Queue.offer(seen, value)))
    const next = (until: (state: ChatState) => boolean) => Effect.gen(function*() {
      let state = yield* Queue.take(seen)
      while (!until(state)) state = yield* Queue.take(seen)
      return state
    })
    return next
  })

test("a reading told its conversation closed asks for nothing", async () => {
  const bench = openBench()
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const source = yield* readings(Effect.succeed(bench.chat))
    const next = yield* follow(source, { agent: "test", session: "slept", current: true })
    yield* next((state) => state.uploadScope === "lifetime-1")
    bench.closed()
    yield* next((state) => state.closed === true)
    yield* Effect.sleep("50 millis")
    expect(bench.attempts()).toBe(1)
  })))
})

test("an ask while the conversation is open is answered at once and opens nothing", async () => {
  const bench = openBench()
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const source = yield* readings(Effect.succeed(bench.chat))
    const to = { agent: "test", session: "open", current: true } as const
    const next = yield* follow(source, to)
    yield* next((state) => state.uploadScope === "lifetime-1")
    const answer = yield* source.open(to)
    expect(answer.uploadScope).toBe("lifetime-1")
    expect(bench.attempts()).toBe(1)
  })))
})

test("two asks on a closed conversation make one open, and both are answered with its lifetime", async () => {
  const bench = openBench()
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const source = yield* readings(Effect.succeed(bench.chat))
    const to = { agent: "test", session: "slept", current: true } as const
    const next = yield* follow(source, to)
    yield* next((state) => state.uploadScope === "lifetime-1")
    bench.closed()
    yield* next((state) => state.closed === true)
    const answers = yield* Effect.all([source.open(to), source.open({ ...to, kept: true })], { concurrency: "unbounded" })
    expect(answers.map((one) => one.uploadScope)).toEqual(["lifetime-2", "lifetime-2"])
    expect(bench.attempts()).toBe(2)
  })))
})

test("an ask whose attempt opens nothing is answered with the conversation still closed", async () => {
  const bench = openBench()
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const source = yield* readings(Effect.succeed(bench.chat))
    const to = { agent: "test", session: "moved", current: true } as const
    const next = yield* follow(source, to)
    yield* next((state) => state.uploadScope === "lifetime-1")
    bench.closed()
    yield* next((state) => state.closed === true)
    bench.opensNothing()
    const answer = yield* source.open(to).pipe(Effect.timeout("2 seconds"))
    expect(answer.closed).toBe(true)
    expect(answer.uploadScope).toBe(null)
    expect(bench.attempts()).toBe(2)
  })))
})

/**
 * A READING SAYS ONLY WHAT IT KNOWS — juspay/olai#766's teardown, from the
 * reading's side. A plugin switch that replaces the socket drops a reading and
 * builds it again; a fresh one that answered its subscribers at once would say
 * "off, empty" before the scheduler had spoken, and the page would throw away
 * every row it had drawn to draw them again a moment later. So until it has
 * heard, a reading sends nothing, and the first frame is the first thing it
 * learns.
 */
test("a subscriber is told nothing until the conversation has spoken, and then its true state", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const speak = yield* Deferred.make<void>()
    const started = yield* Deferred.make<void>()
    const seen = yield* Queue.unbounded<ChatState>()
    // ONE LOG, IN THE ORDER THINGS HAPPENED: the conversation speaking and the
    // subscriber receiving. A frame before the speaking is the fault.
    const log: string[] = []
    const source = yield* readings(Effect.succeed({
      reading: (_to, observer) => Effect.gen(function*() {
        yield* Deferred.succeed(started, undefined)
        yield* Deferred.await(speak)
        log.push("spoke")
        observer.state({ ...CHAT_OFF, status: "idle", uploadScope: "spoken" })
        return yield* Effect.never
      }),
      seats: () => () => {},
    }))
    yield* Effect.forkScoped(Stream.runForEach(source.state.source({ agent: "test", session: "quiet" }), value => {
      log.push("frame")
      return Queue.offer(seen, value)
    }))
    yield* Deferred.await(started)
    yield* Deferred.succeed(speak, undefined)
    const first = yield* Queue.take(seen)
    expect(log.slice(0, 2)).toEqual(["spoke", "frame"])
    expect(first.status).toBe("idle")
    expect(first.uploadScope).toBe("spoken")
  })))
})

test("a subscriber that was waiting gets the newest window once", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const fill = yield* Deferred.make<void>()
    const more = yield* Deferred.make<void>()
    const started = yield* Deferred.make<void>()
    const seen = yield* Queue.unbounded<Deltas>()
    // ONE ROW LATER than the window, said after it: every frame before the one
    // that carries it is what the subscriber was sent for the window itself.
    const later = longRows(TRANSCRIPT_WINDOW + 41).at(-1)!
    const source = yield* readings(Effect.succeed({
      reading: (_to, observer) => Effect.gen(function*() {
        yield* Deferred.succeed(started, undefined)
        yield* Deferred.await(fill)
        observer.transcript({ upserts: longRows(TRANSCRIPT_WINDOW + 40), removes: [], appends: [] })
        yield* Deferred.await(more)
        observer.transcript({ upserts: [later], removes: [], appends: [] })
        return yield* Effect.never
      }),
      seats: () => () => {},
    }))
    yield* Effect.forkScoped(Stream.runForEach(source.transcript.source({ agent: "test", session: "late" }), value => Queue.offer(seen, value)))
    yield* Deferred.await(started)
    yield* Deferred.succeed(fill, undefined)
    const first = yield* Queue.take(seen)
    if (first.kind !== "snapshot") throw new Error(`expected a snapshot, got a ${first.kind}`)
    expect(first.entries.map(([, row]) => row.seq)).toEqual(Array.from({ length: TRANSCRIPT_WINDOW }, (_, at) => at + 40))
    yield* Deferred.succeed(more, undefined)
    const rowsOf = (frame: Deltas) => frame.kind === "delta" ? frame.upserts : frame.entries
    const between: Array<Deltas> = []
    for (;;) {
      const next = yield* Queue.take(seen)
      if (rowsOf(next).some(([, row]) => row.id === later.id)) break
      between.push(next)
    }
    const window = new Set(first.entries.map(([key]) => key))
    expect(between.flatMap(rowsOf).filter(([key]) => window.has(key))).toEqual([])
  })))
})

test("an open that ends with nothing said tells its subscribers off and empty", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const end = yield* Deferred.make<void>()
    const started = yield* Deferred.make<void>()
    const states = yield* Queue.unbounded<ChatState>()
    const rows = yield* Queue.unbounded<Deltas>()
    // ONE LOG, IN ORDER: the attempt ending, and each frame either subscriber
    // receives. A frame before the attempt ended is the fault.
    const log: string[] = []
    const source = yield* readings(Effect.succeed({
      reading: () => Effect.gen(function*() {
        yield* Deferred.succeed(started, undefined)
        yield* Deferred.await(end)
        log.push("attempt ended")
        return null
      }),
      seats: () => () => {},
    }))
    const to = { agent: "test", session: "nothing", current: true as const }
    yield* Effect.forkScoped(Stream.runForEach(source.state.source(to), value => {
      log.push("frame received")
      return Queue.offer(states, value)
    }))
    yield* Effect.forkScoped(Stream.runForEach(source.transcript.source(to), value => {
      log.push("frame received")
      return Queue.offer(rows, value)
    }))
    yield* Deferred.await(started)
    yield* Deferred.succeed(end, undefined)
    expect(yield* Queue.take(states)).toEqual(CHAT_OFF)
    expect(yield* Queue.take(rows)).toEqual({ kind: "snapshot", entries: [] })
    expect(log).toEqual(["attempt ended", "frame received", "frame received"])
  })))
})

/** A kept reading has heard from the moment it is built when its pair's open
 *  was already refused: the refusal is what it knows, so it is the first frame. */
test("a kept reading whose pair was refused before it subscribed is told the refusal first", async () => {
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const source = yield* readings(Effect.succeed({
      reading: (to) => "kept" in to && to.kept === true
        ? Effect.never
        : Effect.fail(new BusyFailure({ reason: "the engine refused" })),
      seats: () => () => {},
    }))
    const opener = yield* follow(source, { agent: "test", session: "refused", current: true })
    yield* opener((state) => state.unopened !== null)
    const first = Option.getOrThrow(yield* Stream.runHead(source.state.source({ agent: "test", session: "refused", kept: true })))
    expect(first.unopened).toMatchObject({ what: "refused", why: "the engine refused" })
  })))
})
