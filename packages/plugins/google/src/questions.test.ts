/**
 * THE CALLS AND GOOGLE'S QUESTIONS, against the fake Google over a real
 * socket. What each test holds is a state of the fake (how many events, how
 * many calls of each tool) or of the questions the browser is shown.
 */

import { afterEach, expect, test } from "bun:test"
import { Duration, Effect, Fiber, Result } from "effect"
import { TestClock } from "effect/testing"

import { ADDRESS } from "./appliance/testlib/fixtures.ts"
import { CALENDAR_LIST, EVENTS, type Session, session } from "./google.testlib.ts"
import { DEADLINE, fetchPost, type Poster } from "./post.ts"
import { type Asking, CONCURRENT_CALLS, MAX_QUESTIONS, NARROWED, notGranted, SAID, TOLD } from "./questions.ts"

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
  tool: "google_calendar_create", host: "calendarmcp", name: "create_event", arguments: args, accepts: WRITE, service: "Calendar",
})
const WITH_GUEST = { summary: "order the worktop", startTime: "2026-08-12T10:00:00", endTime: "2026-08-12T10:30:00", attendees: [{ email: "bob@olai.example.com" }] }
const PRIVATE = { summary: "order the worktop", startTime: "2026-08-12T10:00:00", endTime: "2026-08-12T10:30:00" }

const run = <A, E>(work: Effect.Effect<A, E>) => Effect.runPromise(Effect.result(work))
const failure = (outcome: Result.Result<unknown, { readonly reason: string }>): string =>
  Result.isFailure(outcome) ? outcome.failure.reason : "it succeeded"
const added = (one: Session) => one.fake.calendar.events().filter((event) => event.id.startsWith("created-")).length

test("a private event is added with no question, and the result is Google's own", async () => {
  const one = await start()
  const outcome = await run(one.google.call(create(PRIVATE)))
  expect(Result.isSuccess(outcome)).toBe(true)
  if (Result.isSuccess(outcome)) {
    expect(outcome.success).toMatchObject({ summary: "order the worktop", id: "created-1" })
  }
  expect(added(one)).toBe(1)
  expect(one.google.current()).toEqual([])
})

test("a guest is a question: the tool refuses in a sentence, nothing is added, the line gets Google's choices", async () => {
  const one = await start()
  expect(failure(await run(one.google.call(create(WITH_GUEST))))).toBe(SAID.asked)
  expect(added(one)).toBe(0)
  const [asked] = one.google.current()
  expect(asked).toMatchObject({ tool: "google_calendar_create", chosen: null, question: "Allow olai to use create_event for these recipients?" })
  // A call that names no conversation and no look, as the mail alert's check
  // is, offers all of Google's choices.
  expect(asked?.choices.map((choice) => choice.label)).toEqual(["Allow once", "Always allow for these recipients", "Always allow this tool", "Don't allow"])
  expect(asked?.message).toContain("bob@olai.example.com")
  // What the browser is shown carries neither the arguments nor Google's state.
  expect(Object.keys(asked ?? {}).sort()).toEqual(["choices", "chosen", "id", "message", "question", "tool"])
  // Asked again before an answer: no call goes to Google.
  expect(failure(await run(one.google.call(create(WITH_GUEST))))).toBe(SAID.waiting)
  expect(one.fake.calls()["create_event"]).toBe(1)
})

test("Allow once is carried by the next identical call: exactly one event, and the next call is asked again", async () => {
  const one = await start()
  await run(one.google.call(create(WITH_GUEST)))
  const id = one.google.current()[0]?.id ?? ""
  await Effect.runPromise(one.google.answer(id, "ALLOW_ONCE"))
  // The choice is stored, and nothing went to Google.
  expect(one.google.current()[0]?.chosen).toBe("ALLOW_ONCE")
  expect(one.fake.calls()["create_event"]).toBe(1)
  expect(Result.isSuccess(await run(one.google.call(create(WITH_GUEST))))).toBe(true)
  expect(added(one)).toBe(1)
  expect(one.google.current()).toEqual([])
  expect(failure(await run(one.google.call(create(WITH_GUEST))))).toBe(SAID.asked)
  expect(added(one)).toBe(1)
})

test("Don't allow comes back as Google's own sentence, and nothing is added", async () => {
  const one = await start()
  await run(one.google.call(create(WITH_GUEST)))
  await Effect.runPromise(one.google.answer(one.google.current()[0]?.id ?? "", "DENY_ONCE"))
  expect(failure(await run(one.google.call(create(WITH_GUEST))))).toBe("Action canceled. The user declined the confirmation request.")
  expect(added(one)).toBe(0)
  expect(one.google.current()).toEqual([])
})

test("a changed argument is another call: the old question stays with its answer, a new one is added, nothing is written", async () => {
  const one = await start()
  await run(one.google.call(create(WITH_GUEST)))
  const old = one.google.current()[0]?.id ?? ""
  await Effect.runPromise(one.google.answer(old, "ALLOW_ONCE"))
  expect(failure(await run(one.google.call(create({ ...WITH_GUEST, summary: "order the worktop today" }))))).toBe(SAID.asked)
  expect(added(one)).toBe(0)
  expect(one.google.current().map((question) => [question.id, question.chosen])).toEqual([[old, "ALLOW_ONCE"], [expect.any(String), null]])
  // The first call again carries its own answer.
  expect(Result.isSuccess(await run(one.google.call(create(WITH_GUEST))))).toBe(true)
  expect(added(one)).toBe(1)
  expect(one.google.current()).toHaveLength(1)
})

test("the same call asked twice while in flight leaves one question, the newer", async () => {
  const one = await start()
  const both = await Promise.all([run(one.google.call(create(WITH_GUEST))), run(one.google.call(create(WITH_GUEST)))])
  expect(both.map(failure)).toEqual([SAID.asked, SAID.asked])
  expect(one.google.current()).toHaveLength(1)
  expect(one.fake.calls()["create_event"]).toBe(2)
})

test("Dismiss removes a question and sends nothing; the call then asks afresh", async () => {
  const one = await start()
  await run(one.google.call(create(WITH_GUEST)))
  await Effect.runPromise(one.google.dismiss(one.google.current()[0]?.id ?? ""))
  expect(one.google.current()).toEqual([])
  expect(one.fake.calls()["create_event"]).toBe(1)
  expect(failure(await run(one.google.call(create(WITH_GUEST))))).toBe(SAID.asked)
  expect(one.fake.calls()["create_event"]).toBe(2)
  expect(added(one)).toBe(0)
})

test("a withdrawn yes is not carried: the identical call is still waiting, and makes no call", async () => {
  const one = await start()
  await run(one.google.call(create(WITH_GUEST)))
  const id = one.google.current()[0]?.id ?? ""
  await Effect.runPromise(one.google.answer(id, "ALLOW_ONCE"))
  await Effect.runPromise(one.google.withdraw(id))
  expect(one.google.current()[0]?.chosen).toBeNull()
  expect(failure(await run(one.google.call(create(WITH_GUEST))))).toBe(SAID.waiting)
  expect(added(one)).toBe(0)
  expect(one.fake.calls()["create_event"]).toBe(1)
})

test("a lapsed state is answered by calling again without it, which shows Google's new question", async () => {
  const one = await start()
  await run(one.google.call(create(WITH_GUEST)))
  const old = one.google.current()[0]?.id ?? ""
  await Effect.runPromise(one.google.answer(old, "ALLOW_ONCE"))
  one.fake.lapse()
  expect(failure(await run(one.google.call(create(WITH_GUEST))))).toBe(SAID.asked)
  expect(added(one)).toBe(0)
  expect(one.google.current()).toHaveLength(1)
  expect(one.google.current()[0]?.id).not.toBe(old)
  expect(one.fake.calls()["create_event"]).toBe(3)
})

test("an always-allow, where Google offers one, lets later calls of that tool through with no question", async () => {
  const one = await start()
  await run(one.google.call(create(WITH_GUEST)))
  await Effect.runPromise(one.google.answer(one.google.current()[0]?.id ?? "", "ALLOW_TOOL_ALWAYS"))
  await run(one.google.call(create(WITH_GUEST)))
  expect(Result.isSuccess(await run(one.google.call(create({ ...WITH_GUEST, summary: "fit the worktop" }))))).toBe(true)
  expect(added(one)).toBe(2)
  expect(one.google.current()).toEqual([])
})

test("only Google's own choices can be stored", async () => {
  const one = await start({ fixture: { persistent: false } })
  await run(one.google.call(create(WITH_GUEST)))
  const [asked] = one.google.current()
  expect(asked?.choices.map((choice) => choice.value)).toEqual(["ALLOW_ONCE", "DENY_ONCE"])
  expect(failure(await run(one.google.answer(asked?.id ?? "", "ALLOW_TOOL_ALWAYS")))).toBe("Google did not offer that choice.")
  expect(failure(await run(one.google.answer("q-none", "ALLOW_ONCE")))).toBe("That question is no longer waiting.")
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
  expect(failure(await run(one.google.call(create(WITH_GUEST))))).toBe(SAID.asked)
  expect(added(one)).toBe(1)
})

test(`at most ${MAX_QUESTIONS} questions wait; past that a call is refused in a sentence`, async () => {
  const one = await start()
  for (let at = 0; at < MAX_QUESTIONS; at++) {
    await run(one.google.call(create({ ...WITH_GUEST, summary: `order part ${at}` })))
  }
  expect(one.google.current()).toHaveLength(MAX_QUESTIONS)
  expect(failure(await run(one.google.call(create({ ...WITH_GUEST, summary: "order one more" }))))).toBe(SAID.tooMany)
  expect(one.google.current()).toHaveLength(MAX_QUESTIONS)
})

test("every change to the questions is published to the browser", async () => {
  const one = await start()
  await run(one.google.call(create(WITH_GUEST)))
  const id = one.google.current()[0]?.id ?? ""
  await Effect.runPromise(one.google.answer(id, "ALLOW_ONCE"))
  await run(one.google.call(create(WITH_GUEST)))
  expect(one.painted.map((questions) => questions.map((question) => question.chosen))).toEqual([[null], ["ALLOW_ONCE"], []])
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
  tool: "google_calendar_list", host: "calendarmcp", name: "list_calendars", arguments: {}, accepts: [CALENDAR_LIST], service: "Calendar",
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

test("a question's id is one no other start of the plugin hands out, so an old call never names a new question", async () => {
  const [first, second] = [await start(), await start()]
  await run(first.google.call(create(WITH_GUEST)))
  await run(second.google.call(create(WITH_GUEST)))
  expect(first.google.current()[0]!.id).not.toBe(second.google.current()[0]!.id)
})

const KITCHEN = { about: { kind: "node", id: "kitchen" } } as const
const PLAN = { about: { kind: "note", path: "notes/plan.md" } } as const

test("answering a question tells each conversation it stopped, once each, to make the same call again; withdrawing tells nothing", async () => {
  const one = await start()
  expect(failure(await run(one.google.call({ ...create(WITH_GUEST), caller: KITCHEN })))).toBe(SAID.askedWillTell)
  // Asked again from the same conversation, and from another: one question, two conversations.
  expect(failure(await run(one.google.call({ ...create(WITH_GUEST), caller: KITCHEN })))).toBe(SAID.waitingWillTell)
  expect(failure(await run(one.google.call({ ...create(WITH_GUEST), caller: PLAN })))).toBe(SAID.waitingWillTell)
  expect(one.google.current()).toHaveLength(1)
  const id = one.google.current()[0]?.id ?? ""
  await Effect.runPromise(one.google.answer(id, "ALLOW_ONCE"))
  const said = TOLD.answered(id, "google_calendar_create", "Allow once")
  expect(said).toBe(`The person answered Google's question \`${id}\` about \`google_calendar_create\`: Allow once. Make the same call again now, with the same arguments.`)
  expect(one.told).toEqual([{ about: KITCHEN.about, text: said }, { about: PLAN.about, text: said }])
  await Effect.runPromise(one.google.withdraw(id))
  expect(one.told).toHaveLength(2)
  // The repeat carries the answer and spends the question: nobody is left to tell.
  await Effect.runPromise(one.google.answer(id, "ALLOW_ONCE"))
  expect(Result.isSuccess(await run(one.google.call({ ...create(WITH_GUEST), caller: KITCHEN })))).toBe(true)
  expect(one.google.current()).toEqual([])
  expect(one.told).toHaveLength(4)
})

test("dismissing tells the conversation the call did not run; a call from no conversation is told nothing", async () => {
  const one = await start()
  await run(one.google.call({ ...create(WITH_GUEST), caller: KITCHEN }))
  const id = one.google.current()[0]?.id ?? ""
  await Effect.runPromise(one.google.dismiss(id))
  expect(one.told).toEqual([{ about: KITCHEN.about, text: TOLD.dismissed(id, "google_calendar_create") }])
  expect(TOLD.dismissed(id, "google_calendar_create")).toBe(`The person dismissed Google's question \`${id}\` about \`google_calendar_create\`. The call did not run; do not repeat it unless they ask.`)
  expect(failure(await run(one.google.call(create(WITH_GUEST))))).toBe(SAID.asked)
  await Effect.runPromise(one.google.answer(one.google.current()[0]?.id ?? "", "ALLOW_ONCE"))
  expect(one.told).toHaveLength(1)
})

/** A LOOK OF OLAI'S OWN making the same call: a repeated call, which names its look. */
const looked = (args: Record<string, unknown>): Asking => ({ ...create(args), look: "google_now_look" })
const offered = (one: Session) => one.google.current()[0]?.choices.map((choice) => choice.value)
const ALL = ["ALLOW_ONCE", "ALLOW_AUDIENCE_ALWAYS", "ALLOW_TOOL_ALWAYS", "DENY_ONCE"]

test("a question only a look waits on offers Google's always-allow choices and Don't allow, never Allow once, and says why", async () => {
  const one = await start()
  expect(failure(await run(one.google.call(looked(WITH_GUEST))))).toBe(SAID.asked)
  const id = one.google.current()[0]!.id
  expect(offered(one)).toEqual(["ALLOW_AUDIENCE_ALWAYS", "ALLOW_TOOL_ALWAYS", "DENY_ONCE"])
  expect(one.google.current()[0]?.narrowed).toBe(NARROWED)
  expect(failure(await run(one.google.answer(id, "ALLOW_ONCE")))).toBe("Google did not offer that choice.")
  expect(one.google.current()[0]?.chosen).toBeNull()
  await Effect.runPromise(one.google.answer(id, "ALLOW_TOOL_ALWAYS"))
  expect(one.google.current()[0]?.chosen).toBe("ALLOW_TOOL_ALWAYS")
})

test("a choice Google's page does not name is not offered on a look's question, and is on a conversation's", async () => {
  /** Google answering with one more choice than its page names, first. */
  const more: Poster = (request, signal) => fetchPost(request, signal).then((answered) => ({
    ...answered,
    body: answered.body.replace('"enum":["ALLOW_ONCE"', '"enum":["ALLOW_FOREVER","ALLOW_ONCE"').replace('"enumNames":["Allow once"', '"enumNames":["Allow forever","Allow once"'),
  }))
  const one = await start({ post: () => more })
  await run(one.google.call(looked(WITH_GUEST)))
  expect(offered(one)).toEqual(["ALLOW_AUDIENCE_ALWAYS", "ALLOW_TOOL_ALWAYS", "DENY_ONCE"])
  await run(one.google.call({ ...create({ ...WITH_GUEST, summary: "fit the worktop" }), caller: KITCHEN }))
  expect(one.google.current()[1]?.choices.map((choice) => choice.value)).toEqual(["ALLOW_FOREVER", ...ALL])
})

test("a question a conversation's call waits on offers all of Google's choices, a look joining it changes nothing, and Allow once is kept", async () => {
  const one = await start()
  await run(one.google.call({ ...create(WITH_GUEST), caller: KITCHEN }))
  expect(offered(one)).toEqual(ALL)
  expect(one.google.current()[0]).not.toHaveProperty("narrowed")
  const painted = one.painted.length
  expect(failure(await run(one.google.call(looked(WITH_GUEST))))).toBe(SAID.waiting)
  expect(one.painted).toHaveLength(painted)
  expect(offered(one)).toEqual(ALL)
  await Effect.runPromise(one.google.answer(one.google.current()[0]!.id, "ALLOW_ONCE"))
  expect(one.google.current()[0]?.chosen).toBe("ALLOW_ONCE")
})

test("a conversation's call joining a look's question paints it again, with all of Google's choices and no sentence", async () => {
  const one = await start()
  await run(one.google.call(looked(WITH_GUEST)))
  const painted = one.painted.length
  expect(failure(await run(one.google.call({ ...create(WITH_GUEST), caller: KITCHEN })))).toBe(SAID.waitingWillTell)
  expect(one.painted).toHaveLength(painted + 1)
  const [shown] = one.painted.at(-1)!
  expect(shown?.choices.map((choice) => choice.value)).toEqual(ALL)
  expect(shown).not.toHaveProperty("narrowed")
})

test("with Google offering no always-allow choice, a look's question offers Don't allow alone, and says why", async () => {
  const one = await start({ fixture: { persistent: false } })
  await run(one.google.call(looked(WITH_GUEST)))
  expect(offered(one)).toEqual(["DENY_ONCE"])
  expect(one.google.current()[0]?.narrowed).toBe(NARROWED)
})
