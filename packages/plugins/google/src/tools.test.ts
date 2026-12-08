import { afterEach, expect, test } from "bun:test"
import { Effect, Exit, Fiber, Result, Schema, Scope } from "effect"

import { EVENTS, type Session, session } from "./google.testlib.ts"
import type { Poster } from "./post.ts"
import { type Service, tool } from "./service.ts"
import { SAID } from "./questions.ts"
import { ASKED, makeTools, STOPPED } from "./tools.ts"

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
  const [create] = await Effect.runPromise(makeTools(one.google, one.saved, [SERVICE]).pipe(Scope.provide(scope)))
  if (create === undefined || create.kind !== "surface") throw new Error("no tool")
  const call = Effect.runFork(Effect.result(create.call(undefined as never, { title: "order the worktop" } as never, null)))
  for (let turn = 0; turn < 100 && started === 0; turn++) await Effect.runPromise(Effect.yieldNow)
  expect(started).toBe(1)
  await Effect.runPromise(Scope.close(scope, Exit.void))
  const outcome = await Effect.runPromise(Fiber.join(call))
  expect(Result.isFailure(outcome) && outcome.failure).toMatchObject({ _tag: "UsageFailure", reason: STOPPED })
  expect(aborted).toBe(1)
  expect(one.fake.calendar.events().filter((event) => event.id.startsWith("created-"))).toHaveLength(0)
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

test("a call Google asks about is no failure: the reply names the question and tells the agent to stop; the same call again names the same question", async () => {
  const one = await session()
  opened.push(one)
  const [first, again] = await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const [live] = yield* makeTools(one.google, one.saved, [WITH_GUEST])
    if (live === undefined || live.kind !== "surface") throw new Error("no tool")
    const first = yield* live.call(undefined as never, { title: "order the worktop" } as never, null)
    const again = yield* live.call(undefined as never, { title: "order the worktop" } as never, null)
    return [first, again] as const
  })))
  const question = one.google.current()[0]?.id
  expect(question).toBeDefined()
  expect(first).toEqual({ google: ASKED, question, tool: "google_calendar_create", said: SAID.asked })
  expect(again).toEqual({ google: ASKED, question, tool: "google_calendar_create", said: SAID.waiting })
  expect(SAID.asked).toContain("Stop here and end your turn")
  expect(one.google.current()).toHaveLength(1)
  expect(one.fake.calendar.events().filter((event) => event.id.startsWith("created-"))).toHaveLength(0)
})

test("a call from a conversation is told olai will say there when the person has answered", async () => {
  const one = await session()
  opened.push(one)
  const reply = await Effect.runPromise(Effect.scoped(Effect.gen(function*() {
    const [live] = yield* makeTools(one.google, one.saved, [WITH_GUEST])
    if (live === undefined || live.kind !== "surface") throw new Error("no tool")
    return yield* live.call(undefined as never, { title: "order the worktop" } as never, { about: { kind: "node", id: "kitchen" } })
  })))
  expect(reply).toMatchObject({ google: ASKED, tool: "google_calendar_create", said: SAID.askedWillTell })
  expect(SAID.askedWillTell).toContain("olai will tell you in this conversation")
})
