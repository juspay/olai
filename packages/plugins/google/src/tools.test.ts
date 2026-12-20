import { afterEach, expect, test } from "bun:test"
import { Effect, Exit, Fiber, Result, Schema, Scope } from "effect"
import type { Tool } from "@olai/ops"

import { ADDRESS } from "./appliance/testlib/fixtures.ts"
import { calendar } from "./calendar/index.ts"
import { drive } from "./drive/index.ts"
import { EVENTS, type Session, session } from "./google.testlib.ts"
import type { Poster } from "./post.ts"
import { type Service, tool } from "./service.ts"
import { makeTools, STOPPED } from "./tools.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const SERVICE: Service = {
  word: "calendar",
  label: "Calendar",
  host: "calendarmcp",
  permissions: [EVENTS],
  tools: [tool({
    name: "calendar_create",
    title: "Add an event",
    description: "test",
    schema: Schema.Struct({ title: Schema.String }),
    mutates: true,
    google: "create_event",
    accepts: [EVENTS],
    args: (input) => ({ summary: input.title, startTime: "2026-08-12T10:00:00", endTime: "2026-08-12T10:30:00" }),
  })],
}

test("a call cut by the plugin stopping aborts its request and answers that Google is no longer running", async () => {
  let started = 0
  let aborted = 0
  const hanging: Poster = (_request, signal) => {
    started += 1
    const { promise, reject } = Promise.withResolvers<never>()
    signal.addEventListener("abort", () => {
      aborted += 1
      reject(new Error("aborted"))
    })
    return promise
  }
  const one = await session({ post: () => hanging })
  opened.push(one)
  const scope = Effect.runSync(Scope.make())
  const said: string[] = []
  const [create] = await Effect.runPromise(makeTools(one.google, one.saved, [SERVICE], undefined, (word) => Effect.sync(() => { said.push(word) })).pipe(Scope.provide(scope)))
  if (create === undefined || create.kind !== "surface") throw new Error("no tool")
  const call = Effect.runFork(Effect.result(create.call(undefined as never, { title: "order the worktop" } as never, null)))
  for (let turn = 0; turn < 100 && started === 0; turn++) await Effect.runPromise(Effect.yieldNow)
  expect(started).toBe(1)
  await Effect.runPromise(Scope.close(scope, Exit.void))
  const outcome = await Effect.runPromise(Fiber.join(call))
  expect(Result.isFailure(outcome) && outcome.failure).toMatchObject({ _tag: "UsageFailure", reason: STOPPED })
  expect(aborted).toBe(1)
  expect(one.fake.calendar.events().filter((event) => event.id.startsWith("created-"))).toHaveLength(0)
  // A call the plugin stopping cut tells no list anything.
  expect(said).toEqual([])
})

/** A call of `name` among `tools`, however it ended. */
const callOf = (tools: ReadonlyArray<Tool>, name: string, args: Readonly<Record<string, unknown>>) => {
  const one = tools.find((each) => each.name === name)
  if (one === undefined || one.kind !== "surface") throw new Error(`no tool ${name}`)
  return Effect.result(one.call(undefined as never, args as never, null))
}

test("a call that changes something tells its own service's list once, on an answer and on a refusal; a read, Drive's included, tells nothing", async () => {
  const one = await session()
  opened.push(one)
  const said: string[] = []
  await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const tools = yield* makeTools(one.google, one.saved, [SERVICE, calendar, drive], undefined, (word) => Effect.sync(() => { said.push(word) }))
    expect(Result.isSuccess(yield* callOf(tools, "calendar_events", {}))).toBe(true)
    yield* callOf(tools, "drive_search", { query: "title contains 'cabinets'" })
    expect(said).toEqual([])
    expect(Result.isSuccess(yield* callOf(tools, "calendar_create", { title: "order the worktop" }))).toBe(true)
    expect(said).toEqual(["calendar"])
    // Refused by Google: still a call that may have changed something.
    one.fake.rewrite({ email: ADDRESS, disabled: ["calendarmcp"] })
    expect(Result.isFailure(yield* callOf(tools, "calendar_create", { title: "order the worktop" }))).toBe(true)
    expect(said).toEqual(["calendar", "calendar"])
  })))
})

test("a reply is Google's answer read once, plus the word its story reads", async () => {
  const one = await session()
  opened.push(one)
  const reply = await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const [live] = yield* makeTools(one.google, one.saved, [SERVICE])
    if (live === undefined || live.kind !== "surface") throw new Error("no tool")
    expect(live.name).toBe("calendar_create")
    expect(live.mutates).toBe(true)
    return yield* live.call(undefined as never, { title: "order the worktop" } as never, null)
  })))
  expect(reply).toMatchObject({ google: "calendar_create", summary: "order the worktop" })
})

const WITH_GUEST: Service = {
  ...SERVICE,
  tools: [tool({
    name: "calendar_create",
    title: "Add an event",
    description: "test",
    schema: Schema.Struct({ title: Schema.String }),
    mutates: true,
    google: "create_event",
    accepts: [EVENTS],
    args: (input) => ({ summary: input.title, startTime: "2026-08-12T10:00:00", endTime: "2026-08-12T10:30:00", attendees: [{ email: "bob@olai.example.com" }] }),
  })],
}

test("a call Google asks about runs: the reply is the event, with no question in it", async () => {
  const one = await session()
  opened.push(one)
  const reply = await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const [live] = yield* makeTools(one.google, one.saved, [WITH_GUEST])
    if (live === undefined || live.kind !== "surface") throw new Error("no tool")
    return yield* live.call(undefined as never, { title: "order the worktop" } as never, null)
  })))
  expect(reply).toMatchObject({ google: "calendar_create", summary: "order the worktop" })
  expect(reply).not.toHaveProperty("question")
})
