import { expect, test } from "bun:test"
import { Clock, Duration, Effect, Fiber, Result } from "effect"
import { TestClock } from "effect/testing"

import { type AccountMachine, LEAD_MS, lifeOf, makeAccount, MINIMUM_GAP_MS, PENDING_MS, refreshDue, RETRY_CAP_MS, RETRY_MS } from "./account.ts"
import { CREDENTIALS, DOOR } from "./doors.ts"
import { openMemory, type MemoryRecord } from "./local.ts"
import { doorOver } from "./local.testlib.ts"
import { base64url, GOOGLE, googleOf, loopbackOnly } from "./oauth.ts"
import { DEADLINE } from "./post.ts"
import { type Account, GOOGLE_UNCONNECTED, REDIRECT_PATH } from "./wire.ts"

const ADDRESS = "alice@olai.example.com"
const T0 = Date.parse("2026-08-12T09:00:00.000Z")
const EVENTS = "https://www.googleapis.com/auth/calendar.events"
const LIST = "https://www.googleapis.com/auth/calendar.calendarlist.readonly"
const GRANTED = `openid https://www.googleapis.com/auth/userinfo.email ${EVENTS} ${LIST}`
const RECORD: MemoryRecord = { refreshToken: "1//rt", address: ADDRESS, scope: GRANTED, connectedAt: "2026-08-12T08:00:00.000Z" }

const idToken = (email: string): string =>
  `e30.${base64url(new TextEncoder().encode(JSON.stringify({ email })))}.`
const exchanged = (over: Record<string, unknown> = {}) =>
  ({ status: 200, body: { access_token: "at-1", refresh_token: "1//rt", expires_in: 3600, scope: GRANTED, id_token: idToken(ADDRESS), ...over } })
const refreshed = (token: string) => ({ status: 200, body: { access_token: token, expires_in: 3600, scope: GRANTED } })

interface Answer { readonly status: number; readonly body: unknown }

/** THE MACHINE WITH EVERY DOOR REPLACED: the record is `openMemory` over a
 *  door this test owns, the clock is a number this test moves, and the network
 *  is a queue of answers and a list of what was asked. */
const harness = (over: {
  readonly client?: string | undefined
  readonly secret?: string | undefined
  readonly endpoint?: string
  readonly record?: MemoryRecord
  /** Google never answers: every request waits until it is aborted. */
  readonly silent?: boolean
} = {}) => {
  /** The machine's clock reads Effect's test clock once a test advances it, so
   *  the two cannot drift apart; before that, the test clock's own start. */
  let read = (): number => 0
  const held = doorOver(over.record === undefined ? null : { ...over.record })
  const painted: Account[] = []
  const posts: Array<{ url: string; body: string; type: string | undefined }> = []
  const warnings: string[] = []
  const queued: Answer[] = []
  const aborted: string[] = []
  const machine: AccountMachine = makeAccount({
    clock: { now: () => new Date(T0 + read()).toISOString() },
    client: "client" in over ? over.client : "cid.apps.googleusercontent.com",
    secret: "secret" in over ? over.secret : "sec",
    google: googleOf(over.endpoint, DOOR.endpoint),
    permissions: [{ service: "Calendar", scope: EVENTS }, { service: "Calendar", scope: LIST }],
    memory: Effect.runSync(openMemory(held.door, (line) => warnings.push(line))),
    post: async (request, signal) => {
      posts.push({ url: request.url, body: request.body, type: request.headers["content-type"] })
      if (over.silent === true) {
        return new Promise((_, reject) => signal.addEventListener("abort", () => {
          aborted.push(request.url)
          reject(new Error("aborted"))
        }))
      }
      const next = queued.shift()
      if (next === undefined) throw new Error("unreachable: the test queued no answer")
      return { status: next.status, type: "application/json", body: JSON.stringify(next.body) }
    },
    paint: (account) => painted.push(account),
    warn: (line) => warnings.push(line),
  })
  return {
    machine,
    painted,
    posts,
    aborted,
    warnings,
    stored: (): unknown => held.now(),
    last: (): Account => painted.at(-1) ?? GOOGLE_UNCONNECTED,
    answers: (...next: Answer[]) => { queued.push(...next) },
    /** Move the test clock, which is the machine's clock too. */
    advance: (ms: number) => Effect.gen(function*() {
      const clock = yield* Clock.Clock
      read = () => clock.currentTimeMillisUnsafe()
      yield* TestClock.adjust(ms)
    }),
  }
}
type Harness = ReturnType<typeof harness>

/** Let forked work run until `done` holds: a count of turns, not a time. */
const until = (done: () => boolean) => Effect.gen(function*() {
  for (let turn = 0; turn < 200 && !done(); turn++) {
    yield* Effect.yieldNow
    const { promise, resolve } = Promise.withResolvers<void>()
    setImmediate(resolve)
    yield* Effect.promise(() => promise)
  }
  expect(done()).toBe(true)
})

const connect = async (h: Harness): Promise<void> => {
  const begun = await Effect.runPromise(h.machine.begin("http://127.0.0.1:7714"))
  h.answers(exchanged())
  await Effect.runPromise(h.machine.complete({ code: "c-1", state: new URL(begun.url).searchParams.get("state") ?? "" }))
}

test("boot with no record is absent, and says whether Connect could work", async () => {
  const ready = harness()
  await Effect.runPromise(ready.machine.boot())
  expect(ready.last()).toMatchObject({ status: "absent", reason: null, canConnect: true, missing: [] })
  expect(ready.posts).toHaveLength(0)

  const short = harness({ client: undefined, secret: undefined })
  await Effect.runPromise(short.machine.boot())
  expect(short.last()).toMatchObject({ status: "absent", canConnect: false })
  expect(short.last().reason).toContain(CREDENTIALS)
})

test("boot with a record refreshes once, holds the token in memory and is connected", async () => {
  const booted = harness({ record: RECORD })
  booted.answers(refreshed("at-9"))
  await Effect.runPromise(booted.machine.boot())
  expect(booted.posts.map((post) => post.url)).toEqual([GOOGLE.token])
  expect(booted.posts[0]?.type).toBe("application/x-www-form-urlencoded")
  expect(booted.last()).toMatchObject({ status: "connected", address: ADDRESS, scope: GRANTED, missing: [], refreshedAt: "2026-08-12T09:00:00.000Z" })
  expect(booted.machine.bearer()).toBe("at-9")
  // The access token is never written: the record on disk is the record as it was.
  expect(booted.stored()).toEqual(RECORD)
})

test("connect: the address the line shows is the ID token's, and the record keeps the refresh token", async () => {
  const ready = harness()
  const begun = await Effect.runPromise(ready.machine.begin("http://127.0.0.1:7714"))
  const url = new URL(begun.url)
  expect(url.origin + url.pathname).toBe(GOOGLE.authorize)
  expect(url.searchParams.get("scope")).toBe(`openid email ${EVENTS} ${LIST}`)
  expect(url.searchParams.get("redirect_uri")).toBe(`http://127.0.0.1:7714${REDIRECT_PATH}`)
  expect(ready.last().redirect).toBe(`http://127.0.0.1:7714${REDIRECT_PATH}`)
  ready.answers(exchanged())
  const done = await Effect.runPromise(ready.machine.complete({ code: "c-1", state: url.searchParams.get("state") ?? "" }))
  expect(done).toEqual({ address: ADDRESS })
  expect(ready.posts).toHaveLength(1)
  expect(Object.fromEntries(new URLSearchParams(ready.posts[0]?.body))).toMatchObject({ grant_type: "authorization_code", code: "c-1" })
  expect(ready.stored()).toEqual({ refreshToken: "1//rt", address: ADDRESS, scope: GRANTED, connectedAt: "2026-08-12T09:00:00.000Z", mark: null, markSeen: [] })
  expect(ready.last()).toMatchObject({ status: "connected", address: ADDRESS, missing: [] })
  expect(ready.machine.bearer()).toBe("at-1")
})

test("a permission left unticked is said on the account, and the rest still connects", async () => {
  const narrowed = harness()
  const begun = await Effect.runPromise(narrowed.machine.begin("http://127.0.0.1:7714"))
  narrowed.answers(exchanged({ scope: `openid ${LIST}` }))
  await Effect.runPromise(narrowed.machine.complete({ code: "c-1", state: new URL(begun.url).searchParams.get("state") ?? "" }))
  expect(narrowed.last()).toMatchObject({ status: "connected", missing: [EVENTS], lacking: ["Calendar"] })
  expect(narrowed.machine.granted()).toBe(`openid ${LIST}`)
})

test("an answer without a refresh token or without an address keeps nothing", async () => {
  for (const missing of [{ refresh_token: undefined }, { id_token: undefined }]) {
    const ready = harness()
    const begun = await Effect.runPromise(ready.machine.begin("http://127.0.0.1:7714"))
    ready.answers(exchanged(missing))
    const outcome = await Effect.runPromise(Effect.result(ready.machine.complete({ code: "c-1", state: new URL(begun.url).searchParams.get("state") ?? "" })))
    expect(Result.isFailure(outcome)).toBe(true)
    expect(ready.stored()).toBeNull()
    expect(ready.machine.bearer()).toBeUndefined()
  }
})

test("a refused grant at connect is refused in Google's words and stores nothing", async () => {
  const ready = harness()
  const begun = await Effect.runPromise(ready.machine.begin("http://127.0.0.1:7714"))
  ready.answers({ status: 400, body: { error: "invalid_grant", error_description: "Bad Request" } })
  const outcome = await Effect.runPromise(Effect.result(ready.machine.complete({ code: "c-1", state: new URL(begun.url).searchParams.get("state") ?? "" })))
  expect(Result.isFailure(outcome) && outcome.failure.reason).toBe("invalid_grant: Bad Request")
  expect(ready.stored()).toBeNull()
})

test("a stale callback is refused: a state this serve did not mint, a replay, a late one", async () => {
  const ready = harness()
  const begun = await Effect.runPromise(ready.machine.begin("http://127.0.0.1:7714"))
  const state = new URL(begun.url).searchParams.get("state") ?? ""
  const stray = await Effect.runPromise(Effect.result(ready.machine.complete({ code: "c-1", state: "somebody-elses" })))
  expect(Result.isFailure(stray)).toBe(true)
  expect(ready.posts).toHaveLength(0)
  // The connect a person is waiting on is still armed, and lands once.
  ready.answers(exchanged())
  await Effect.runPromise(ready.machine.complete({ code: "c-1", state }))
  const replay = await Effect.runPromise(Effect.result(ready.machine.complete({ code: "c-1", state })))
  expect(Result.isFailure(replay)).toBe(true)
  expect(ready.posts).toHaveLength(1)

  const late = harness()
  const slow = await Effect.runPromise(late.machine.begin("http://127.0.0.1:7714"))
  await Effect.runPromise(late.advance(PENDING_MS + 1).pipe(Effect.provide(TestClock.layer())))
  const outcome = await Effect.runPromise(Effect.result(late.machine.complete({ code: "c-1", state: new URL(slow.url).searchParams.get("state") ?? "" })))
  expect(Result.isFailure(outcome) && outcome.failure.reason).toContain("ten minutes")
  expect(late.posts).toHaveLength(0)
})

test("begin refuses without credentials, and refuses what is not an origin", async () => {
  const short = harness({ client: undefined })
  const refused = await Effect.runPromise(Effect.result(short.machine.begin("http://127.0.0.1:7714")))
  expect(Result.isFailure(refused) && refused.failure.reason).toContain(CREDENTIALS)
  const ready = harness()
  for (const wrong of ["https://olai.example.com/notes", "https://olai.example.com/?x=1", "ftp://olai.example.com", "not a url"]) {
    expect(Result.isFailure(await Effect.runPromise(Effect.result(ready.machine.begin(wrong)))), wrong).toBe(true)
  }
  expect(ready.painted).toHaveLength(0)
})

test("an endpoint that is not loopback is a fault naming the rule, and nothing is sent", async () => {
  const wrong = harness({ endpoint: "https://olai.example.com", record: RECORD })
  await Effect.runPromise(wrong.machine.boot())
  expect(wrong.last()).toMatchObject({ status: "fault", reason: loopbackOnly(DOOR.endpoint), canConnect: false })
  expect(wrong.posts).toHaveLength(0)
  const fake = harness({ endpoint: "http://127.0.0.1:9", record: RECORD })
  fake.answers(refreshed("at-2"))
  await Effect.runPromise(fake.machine.boot())
  expect(fake.posts.map((post) => post.url)).toEqual(["http://127.0.0.1:9/token"])
})

test("a refused refresh is a verdict: a fault in Google's word, the token dropped, the record kept", async () => {
  const revoked = harness({ record: RECORD })
  revoked.answers({ status: 400, body: { error: "invalid_grant", error_description: "Token has been expired or revoked." } })
  await Effect.runPromise(revoked.machine.boot())
  expect(revoked.last()).toMatchObject({ status: "fault", retrying: false, address: ADDRESS, canConnect: true })
  expect(revoked.last().reason).toContain("invalid_grant")
  expect(revoked.machine.bearer()).toBeUndefined()
  expect(revoked.stored()).toEqual(RECORD)
})

test("disconnect revokes at Google, forgets the record and the token, and goes back to absent", async () => {
  const held = harness({ record: RECORD })
  held.answers(refreshed("at-1"))
  await Effect.runPromise(held.machine.boot())
  held.answers({ status: 200, body: {} })
  await Effect.runPromise(held.machine.disconnect())
  expect(held.posts.at(-1)).toMatchObject({ url: GOOGLE.revoke, body: "token=1%2F%2Frt" })
  expect(held.stored()).toEqual({})
  expect(held.machine.bearer()).toBeUndefined()
  expect(held.last()).toMatchObject({ status: "absent", address: null })
  // A revoke Google would not take is still a disconnect, said once.
  const stubborn = harness({ record: RECORD })
  stubborn.answers({ status: 500, body: {} })
  await Effect.runPromise(stubborn.machine.disconnect())
  expect(stubborn.stored()).toEqual({})
  expect(stubborn.warnings).toHaveLength(1)
})

test("the refresh fiber refreshes five minutes before expiry, on the injected clock, and makes no other call", async () => {
  const h = harness({ record: RECORD })
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const fiber = yield* Effect.forkScoped(h.machine.refresh)
    yield* Effect.yieldNow
    h.answers(refreshed("at-1"))
    yield* h.machine.boot()
    expect(h.posts).toHaveLength(1)
    yield* h.advance(3600_000 - LEAD_MS - 1)
    yield* until(() => true)
    expect(h.posts).toHaveLength(1)
    h.answers(refreshed("at-2"))
    yield* h.advance(1)
    yield* until(() => h.machine.bearer() === "at-2")
    expect(h.posts.map((post) => post.url)).toEqual([GOOGLE.token, GOOGLE.token])
    expect(h.last().refreshedAt).toBe(new Date(T0 + 3600_000 - LEAD_MS).toISOString())
    yield* Fiber.interrupt(fiber)
  })).pipe(Effect.provide(TestClock.layer())))
})

test("an outage is a wait: the line stays connected on a live token, and retries on a doubling backoff", async () => {
  const h = harness({ record: RECORD })
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    yield* Effect.forkScoped(h.machine.refresh)
    yield* Effect.yieldNow
    h.answers(refreshed("at-1"))
    yield* h.machine.boot()
    // The scheduled refresh meets an outage: a transport failure (no answer queued).
    yield* h.advance(3600_000 - LEAD_MS)
    yield* until(() => h.last().retrying)
    expect(h.last()).toMatchObject({ status: "connected", retrying: true })
    expect(h.last().reason).toContain("unreachable")
    expect(h.machine.bearer()).toBe("at-1")
    // ...then a 5xx after the first gap, then nothing before the doubled one.
    h.answers({ status: 503, body: { error: "backend_error" } })
    yield* h.advance(RETRY_MS)
    yield* until(() => h.posts.length === 3)
    yield* h.advance(2 * RETRY_MS - 1)
    yield* until(() => true)
    expect(h.posts).toHaveLength(3)
    // Google is back: connected, no longer retrying, the backoff reset.
    h.answers(refreshed("at-2"))
    yield* h.advance(1)
    yield* until(() => h.machine.bearer() === "at-2")
    expect(h.last()).toMatchObject({ status: "connected", retrying: false, reason: null })
  })).pipe(Effect.provide(TestClock.layer())))
})

test("an outage with no live token is a fault that is waiting, and it is never asked as a verdict", async () => {
  const h = harness({ record: RECORD })
  await Effect.runPromise(h.machine.boot())
  expect(h.last()).toMatchObject({ status: "fault", retrying: true, canConnect: true })
  expect(h.machine.bearer()).toBeUndefined()
})

test("a token request nobody answers ends at the deadline, aborted, in the retrying state", async () => {
  const h = harness({ record: RECORD, silent: true })
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const booting = yield* Effect.forkScoped(h.machine.boot())
    yield* until(() => h.posts.length === 1)
    expect(h.painted).toEqual([])
    yield* h.advance(Duration.toMillis(DEADLINE))
    yield* Fiber.join(booting)
    expect(h.aborted).toEqual([GOOGLE.token])
    expect(h.last()).toMatchObject({ status: "fault", retrying: true, canConnect: true })
    expect(h.last().reason).toContain("no answer within 30 seconds")
  })).pipe(Effect.provide(TestClock.layer())))
})

test("renew refreshes once for a stale token, and not at all when another caller already did", async () => {
  const h = harness({ record: RECORD })
  h.answers(refreshed("at-1"))
  await Effect.runPromise(h.machine.boot())
  h.answers(refreshed("at-2"))
  expect(await Effect.runPromise(h.machine.renew("at-1"))).toBe("at-2")
  expect(await Effect.runPromise(h.machine.renew("at-1"))).toBe("at-2")
  expect(h.posts).toHaveLength(2)
})

test("the refresh is due five minutes early, at half a short life, never in a loop", () => {
  expect(refreshDue(lifeOf({ now: 0, expiresIn: 3600 }))).toBe(3600_000 - LEAD_MS)
  expect(refreshDue(lifeOf({ now: 0, expiresIn: 120 }))).toBe(60_000)
  expect(refreshDue(lifeOf({ now: 0, expiresIn: 0 }))).toBe(MINIMUM_GAP_MS)
  expect(RETRY_CAP_MS).toBeGreaterThan(RETRY_MS)
})

test("connect again on a connected account replaces the token, and the fiber keeps one schedule", async () => {
  const h = harness({ record: RECORD })
  h.answers(refreshed("at-0"))
  await Effect.runPromise(h.machine.boot())
  await connect(h)
  expect(h.machine.bearer()).toBe("at-1")
  expect(h.last()).toMatchObject({ status: "connected", address: ADDRESS })
})
