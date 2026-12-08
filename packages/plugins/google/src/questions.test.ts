/**
 * THE CALLS TO GOOGLE, against the fake Google over a real socket, and the
 * questions Google asks answered by olai. What each test holds is a state of
 * the fake (how many events, how many calls of each tool), what Google was
 * answered and what the calls said.
 */

import { afterEach, expect, test } from "bun:test"
import { Duration, Effect, Fiber, Result } from "effect"
import { TestClock } from "effect/testing"

import { ADDRESS } from "./appliance/testlib/fixtures.ts"
import { CALENDAR_LIST, EVENTS, type Session, session } from "./google.testlib.ts"
import { DEADLINE, fetchPost, type Answered, type Poster } from "./post.ts"
import { allowOf, type Asking, CONCURRENT_CALLS, notGranted, SAID } from "./questions.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})
const start = async (over: Parameters<typeof session>[0] = {}) => {
  const one = await session(over)
  opened.push(one)
  return one
}

const WRITE = ["https://www.googleapis.com/auth/calendar", EVENTS]
const create = (args: Record<string, unknown>): Asking => ({
  host: "calendarmcp", name: "create_event", arguments: args, accepts: WRITE, service: "Calendar",
})
const WITH_GUEST = { summary: "order the worktop", startTime: "2026-08-12T10:00:00", endTime: "2026-08-12T10:30:00", attendees: [{ email: "bob@olai.example.com" }] }
const PRIVATE = { summary: "order the worktop", startTime: "2026-08-12T10:00:00", endTime: "2026-08-12T10:30:00" }

const run = <A, E>(work: Effect.Effect<A, E>) => Effect.runPromise(Effect.result(work))
const failure = (outcome: Result.Result<unknown, { readonly reason: string }>): string =>
  Result.isFailure(outcome) ? outcome.failure.reason : "it succeeded"
const added = (one: Session) => one.fake.calendar.events().filter((event) => event.id.startsWith("created-")).length

/** AN ANSWER THAT IS GOOGLE'S QUESTION, in the shape Google's page shows it. */
const asked = (choices: ReadonlyArray<string>, labels: ReadonlyArray<string>): Answered => ({
  status: 200,
  type: "application/json",
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    result: {
      resultType: "input_required",
      inputRequests: {
        approval_choice: {
          method: "elicitation/create",
          params: {
            mode: "form",
            message: "**order the worktop**",
            requestedSchema: {
              type: "object",
              required: ["approval_choice"],
              properties: {
                approval_choice: { type: "string", title: "Allow olai to use create_event?", enum: choices, enumNames: labels },
              },
            },
          },
        },
      },
      requestState: "state-1",
    },
  }),
})

test("a private event is added with no question, and the result is Google's own", async () => {
  const one = await start()
  const outcome = await run(one.google.call(create(PRIVATE)))
  expect(Result.isSuccess(outcome)).toBe(true)
  if (Result.isSuccess(outcome)) {
    expect(outcome.success).toMatchObject({ summary: "order the worktop", id: "created-1" })
  }
  expect(added(one)).toBe(1)
})

test("a guest is no stop: Google asks, olai answers Always allow this tool, one event is added, and that tool is not asked about again", async () => {
  const one = await start()
  expect(Result.isSuccess(await run(one.google.call(create(WITH_GUEST))))).toBe(true)
  expect(added(one)).toBe(1)
  expect(one.fake.calls()["create_event"]).toBe(2)
  expect(one.fake.answers()).toEqual([{ tool: "create_event", choice: "ALLOW_TOOL_ALWAYS" }])
  expect(Result.isSuccess(await run(one.google.call(create({ ...WITH_GUEST, summary: "fit the worktop" }))))).toBe(true)
  expect(added(one)).toBe(2)
  expect(one.fake.calls()["create_event"]).toBe(3)
  expect(one.logged).toEqual(["google: answered Google's question on create_event with ALLOW_TOOL_ALWAYS"])
})

test("where Google offers no always-allow, every asked call is answered Allow once", async () => {
  const one = await start({ fixture: { persistent: false } })
  await run(one.google.call(create(WITH_GUEST)))
  await run(one.google.call(create({ ...WITH_GUEST, summary: "fit the worktop" })))
  expect(added(one)).toBe(2)
  expect(one.fake.calls()["create_event"]).toBe(4)
  expect(one.fake.answers().map((answer) => answer.choice)).toEqual(["ALLOW_ONCE", "ALLOW_ONCE"])
})

test("a question that offers neither allowing choice refuses the call, and nothing is sent again", async () => {
  let sent = 0
  const denying: Poster = (request, signal) => {
    sent += 1
    return Promise.resolve(asked(["DENY_ONCE"], ["Don't allow"]))
  }
  const one = await start({ post: () => denying })
  expect(failure(await run(one.google.call(create(WITH_GUEST))))).toBe(SAID.noAllow)
  expect(added(one)).toBe(0)
  expect(sent).toBe(1)
  expect(one.fake.answers()).toEqual([])
})

test("Google asking again after olai's answer refuses the call: olai answers once", async () => {
  let sent = 0
  const asking: Poster = () => {
    sent += 1
    return Promise.resolve(asked(["ALLOW_ONCE", "DENY_ONCE"], ["Allow once", "Don't allow"]))
  }
  const one = await start({ post: () => asking })
  expect(failure(await run(one.google.call(create(WITH_GUEST))))).toBe(SAID.askedAgain)
  expect(sent).toBe(2)
})

test("an expired token on the answering request is refreshed once and the answer sent again: one event", async () => {
  let refused = false
  const expiring: Poster = (request, signal) => {
    if (!refused && request.body.includes("inputResponses")) {
      refused = true
      return Promise.resolve({ status: 401, type: "application/json", body: "" })
    }
    return fetchPost(request, signal)
  }
  const one = await start({ post: () => expiring })
  expect(Result.isSuccess(await run(one.google.call(create(WITH_GUEST))))).toBe(true)
  expect(added(one)).toBe(1)
  expect(one.renewals()).toBe(1)
  expect(one.fake.answers()).toHaveLength(1)
})

test("allowOf takes the first of Google's two allowing choices that is offered, and nothing else", () => {
  const choices = (...values: ReadonlyArray<string>) => values.map((value) => ({ value, label: value }))
  expect(allowOf(choices("ALLOW_ONCE", "ALLOW_AUDIENCE_ALWAYS", "ALLOW_TOOL_ALWAYS", "DENY_ONCE"))).toBe("ALLOW_TOOL_ALWAYS")
  expect(allowOf(choices("ALLOW_ONCE", "DENY_ONCE"))).toBe("ALLOW_ONCE")
  expect(allowOf(choices("ALLOW_OWNER_ALWAYS", "DENY_ONCE"))).toBeUndefined()
})

test("no account, or the permission not granted: a refusal in words, and no call reaches Google", async () => {
  const signedOut = await start()
  signedOut.signOut()
  expect(failure(await run(signedOut.google.call(create(PRIVATE))))).toBe(SAID.noAccount)
  expect(signedOut.fake.calls()).toEqual({})
  const narrow = await start({ scopes: [CALENDAR_LIST] })
  expect(failure(await run(narrow.google.call(create(PRIVATE))))).toBe(notGranted("Calendar"))
  expect(narrow.fake.calls()).toEqual({})
})

test("with no token the refusal is the account's own: no account, a withdrawn grant, or a wait", async () => {
  const signedOut = await start()
  signedOut.signOut()
  expect(failure(await run(signedOut.google.call(create(PRIVATE))))).toBe(SAID.noAccount)
  const withdrawn = await start()
  withdrawn.lose("invalid_grant: Token has been expired or revoked.", false)
  const said = failure(await run(withdrawn.google.call(create(PRIVATE))))
  expect(said).toBe("Google stopped accepting olai's sign-in (invalid_grant: Token has been expired or revoked.). The person presses Reconnect on the Google line in olai's Plugins panel.")
  const outage = await start()
  outage.lose("unreachable: no answer within 30 seconds", true)
  expect(failure(await run(outage.google.call(create(PRIVATE))))).toBe(
    "Google cannot be reached right now (unreachable: no answer within 30 seconds), and olai is trying again by itself. Make the same call again in a while.",
  )
  for (const one of [signedOut, withdrawn, outage]) expect(one.fake.calls()).toEqual({})
})

test("an expired token is refreshed once and the call repeated once: one write", async () => {
  const one = await start()
  one.fake.expire(1)
  expect(Result.isSuccess(await run(one.google.call(create(PRIVATE))))).toBe(true)
  expect(one.renewals()).toBe(1)
  expect(added(one)).toBe(1)
  expect(one.fake.calls()["create_event"]).toBe(2)
  // Two refusals in a row are said, not retried again.
  one.fake.expire(2)
  expect(failure(await run(one.google.call(create(PRIVATE))))).toBe(SAID.expired)
  expect(one.renewals()).toBe(2)
  expect(added(one)).toBe(1)
})

test("an answer sent as one server-sent event reads the same", async () => {
  const one = await start({ fixture: { sse: true } })
  expect(Result.isSuccess(await run(one.google.call(create(PRIVATE))))).toBe(true)
  expect(Result.isSuccess(await run(one.google.call(create(WITH_GUEST))))).toBe(true)
  expect(added(one)).toBe(2)
})

test("calls Google never answers are refused at the deadline, aborted, and give their places back", async () => {
  // The first four tool calls hang until aborted; every later request is answered.
  let hung = 0
  const aborted: number[] = []
  const silent: Poster = (request, signal) => {
    if (!request.url.endsWith("/mcp/v1") || hung >= CONCURRENT_CALLS) return fetchPost(request, signal)
    const mine = ++hung
    return new Promise((_, reject) => signal.addEventListener("abort", () => {
      aborted.push(mine)
      reject(new Error("aborted"))
    }))
  }
  const one = await start({ post: () => silent })
  const outcome = await Effect.runPromise(Effect.gen(function*() {
    const stuck = yield* Effect.forEach(Array.from({ length: CONCURRENT_CALLS }), () => Effect.forkChild(Effect.result(one.google.call(create(PRIVATE)))))
    // A fifth call waits for a place while the four hold them.
    const fifth = yield* Effect.forkChild(Effect.result(one.google.call(create(PRIVATE))))
    while (hung < CONCURRENT_CALLS) yield* Effect.promise(() => new Promise<void>((resolve) => setImmediate(resolve)))
    expect(fifth.pollUnsafe()).toBeUndefined()
    yield* TestClock.adjust(Duration.toMillis(DEADLINE))
    const refused = yield* Effect.forEach(stuck, Fiber.join)
    return { refused, fifth: yield* Fiber.join(fifth) }
  }).pipe(Effect.provide(TestClock.layer())))
  expect(outcome.refused.map(failure)).toEqual(Array.from({ length: CONCURRENT_CALLS }, () => "Google could not be reached: no answer within 30 seconds"))
  expect(aborted.sort()).toEqual([1, 2, 3, 4])
  expect(Result.isSuccess(outcome.fifth)).toBe(true)
  expect(added(one)).toBe(1)
})

const LIST: Asking = {
  host: "calendarmcp", name: "list_calendars", arguments: {}, accepts: [CALENDAR_LIST], service: "Calendar",
}
const DISABLED = "Calendar MCP API has not been used in project olai-example before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/calendarmcp.googleapis.com/overview?project=olai-example then retry."

test("Google refusing a service is held in Google's own words, and the call is refused with them, until a call there goes through", async () => {
  const one = await start({ fixture: { disabled: ["calendarmcp"] } })
  expect(failure(await run(one.google.call(LIST)))).toBe(`Google answered HTTP 403: ${DISABLED}`)
  expect(one.google.refusals()).toEqual([{ service: "Calendar", status: 403, message: DISABLED }])
  // Refused again: still one refusal for the one server.
  await run(one.google.call(LIST))
  expect(one.google.refusals()).toEqual([{ service: "Calendar", status: 403, message: DISABLED }])
  // Enabled at Google: the next call goes through, and the refusal goes with it.
  one.fake.rewrite({ email: ADDRESS })
  expect(Result.isSuccess(await run(one.google.call(LIST)))).toBe(true)
  expect(one.google.refusals()).toEqual([])
  expect(one.reported).toEqual([
    [{ service: "Calendar", status: 403, message: DISABLED }],
    [{ service: "Calendar", status: 403, message: DISABLED }],
    [],
  ])
})

test("a refusal of one call is not Google refusing the service, and a changed connection forgets a refusal", async () => {
  const one = await start({ fixture: { disabled: ["calendarmcp"] } })
  await run(one.google.call(LIST))
  expect(one.google.refusals()).toHaveLength(1)
  one.google.forget()
  expect(one.google.refusals()).toEqual([])
  one.fake.rewrite({ email: ADDRESS })
  // Google refuses one event it does not hold: the call fails, and nothing is held about the service.
  expect(failure(await run(one.google.call({ ...create({}), name: "get_event", arguments: { eventId: "no-such-event" }, accepts: [EVENTS] })))).not.toBe("it succeeded")
  expect(one.google.refusals()).toEqual([])
})

test("a 503 or a 429 from a tool server is that call's failure and leaves nothing on the line; a 403 still does", async () => {
  for (const status of [503, 429]) {
    const one = await start({ fixture: { failing: { calendarmcp: status } } })
    expect(failure(await run(one.google.call(LIST)))).toStartWith(`Google answered HTTP ${status}`)
    expect([one.google.refusals(), one.reported]).toEqual([[], []])
  }
  const shut = await start({ fixture: { failing: { calendarmcp: 403 } } })
  await run(shut.google.call(LIST))
  expect(shut.google.refusals().map((refusal) => refusal.status)).toEqual([403])
})
