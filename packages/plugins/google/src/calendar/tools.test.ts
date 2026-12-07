/**
 * CALENDAR'S TOOLS, as an agent calls them: arguments decoded by the tool's own
 * schema, then the call made against the fake Google over a real socket. What
 * each test holds is the reply, the fake's calendar, or its call counts.
 */

import { afterEach, expect, test } from "bun:test"
import { Effect, Result, Schema } from "effect"

import { type Session, session } from "../google.testlib.ts"
import { notGranted, SAID } from "../questions.ts"
import { makeTools } from "../tools.ts"
import { calendar } from "./index.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.fake.stop()))
})

/** One agent's call: decode with the tool's schema, then call. A schema refusal
 *  never reaches the tool, as in the MCP face. */
const caller = async (over: Parameters<typeof session>[0] = {}) => {
  const one = await session(over)
  opened.push(one)
  const call = (name: string, args: unknown = {}) =>
    Effect.runPromise(Effect.result(Effect.scoped(Effect.gen(function*() {
      const tools = yield* makeTools(one.google, [calendar])
      const found = tools.find((each) => each.name === name)
      if (found === undefined || found.kind !== "surface") throw new Error(`no tool ${name}`)
      const decoded = yield* Schema.decodeUnknownEffect(found.schema as unknown as Schema.Codec<unknown>)(args)
      return yield* found.call(undefined as never, decoded as never)
    }))))
  return { one, call }
}

const reply = (outcome: Result.Result<unknown, unknown>): Record<string, unknown> => {
  if (Result.isFailure(outcome)) throw new Error(`refused: ${JSON.stringify(outcome.failure)}`)
  return outcome.success as Record<string, unknown>
}
const refusal = (outcome: Result.Result<unknown, unknown>): string => {
  if (Result.isSuccess(outcome)) return "it succeeded"
  const failure = outcome.failure as { readonly reason?: unknown; readonly message?: unknown }
  return String(failure.reason ?? failure.message)
}

test("Calendar's read tools are the four, none of them mutating", async () => {
  const { one } = await caller()
  const tools = await Effect.runPromise(Effect.scoped(makeTools(one.google, [calendar])))
  expect(tools.map((each) => each.name)).toEqual(["calendar_list", "calendar_events", "calendar_event", "calendar_search"])
  expect(tools.map((each) => each.kind === "surface" && each.mutates)).toEqual([false, false, false, false])
})

test("listing calendars answers Google's own result", async () => {
  const { one, call } = await caller()
  const answer = reply(await call("calendar_list"))
  expect(answer["google"]).toBe("calendar_list")
  expect((answer["structuredContent"] as { calendars: unknown[] }).calendars.map((each) => (each as { id: string }).id))
    .toEqual(["alice@olai.example.com", "house@olai.example.com"])
  expect(one.fake.calls()).toEqual({ list_calendars: 1 })
})

test("listing events maps olai's names onto Google's: the three of 2026-08-12, in time order", async () => {
  const { call } = await caller()
  const answer = reply(await call("calendar_events", { start: "2026-08-12T00:00:00", end: "2026-08-13T00:00:00", order: "startTime", max: 10 }))
  const events = (answer["structuredContent"] as { events: Array<{ summary: string }> }).events
  expect(events.map((event) => event.summary)).toEqual(["measure the kitchen", "cabinets delivery", "fitting with the joiner"])
  const words = reply(await call("calendar_events", { text: "cabinets" }))
  expect((words["structuredContent"] as { events: unknown[] }).events).toHaveLength(2)
})

test("reading one event answers it; an event someone outside owns is a question first", async () => {
  const { one, call } = await caller()
  const mine = reply(await call("calendar_event", { event: "measure-kitchen" }))
  expect((mine["structuredContent"] as { summary: string }).summary).toBe("measure the kitchen")
  expect(refusal(await call("calendar_event", { event: "joiner-visit" }))).toBe(SAID.asked)
  expect(one.google.current().map((question) => question.choices.map((choice) => choice.value)))
    .toEqual([["ALLOW_ONCE", "ALLOW_OWNER_ALWAYS", "ALLOW_TOOL_ALWAYS", "DENY_ONCE"]])
})

test("searching finds by words, and an empty search is refused by the schema with no call", async () => {
  const { one, call } = await caller()
  const found = reply(await call("calendar_search", { text: "worktop" }))
  expect((found["structuredContent"] as { events: Array<{ id: string }> }).events.map((event) => event.id)).toEqual(["worktop-quote"])
  expect(Result.isFailure(await call("calendar_search", { text: "   " }))).toBe(true)
  expect(Result.isFailure(await call("calendar_search", { text: "worktop", max: 51 }))).toBe(true)
  expect(one.fake.calls()).toEqual({ search_events: 1 })
})

test("arguments outside the subset, or of the wrong shape, are refused by the schema with no call", async () => {
  const { one, call } = await caller()
  for (const wrong of [
    { start: "2026-08-12T10:00:00Z" },
    { start: "tomorrow" },
    { max: 0 },
    { order: "random" },
    { eventType: ["BIRTHDAY"] },
  ]) {
    expect(Result.isFailure(await call("calendar_events", wrong)), JSON.stringify(wrong)).toBe(true)
  }
  expect(Result.isFailure(await call("calendar_event", {}))).toBe(true)
  expect(one.fake.calls()).toEqual({})
})

test("no account, or the calendar permission missing: a refusal in words, and no call", async () => {
  const { one, call } = await caller()
  one.signOut()
  expect(refusal(await call("calendar_events"))).toBe(SAID.noAccount)
  const narrow = await caller({ scopes: ["https://www.googleapis.com/auth/calendar.calendarlist.readonly"] })
  expect(refusal(await narrow.call("calendar_events"))).toBe(notGranted("Calendar"))
  expect(one.fake.calls()).toEqual({})
  expect(narrow.one.fake.calls()).toEqual({})
})
