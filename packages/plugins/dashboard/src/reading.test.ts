import { expect, test } from "bun:test"
import { Deferred, Effect, Fiber } from "effect"

import { readSources } from "./reading.ts"

test("sources keep the door's order, whichever answers first", async () => {
  const days: Array<string> = []
  await Effect.runPromise(Effect.gen(function*() {
    const chatsGo = yield* Deferred.make<void>()
    const entries = [
      { plugin: "chat", said: "Chats", order: 10, read: (day: string) => Effect.gen(function*() {
        yield* Deferred.await(chatsGo)
        days.push(day)
        return { items: [{ id: "c", label: "cabinets" }] }
      }) },
      { plugin: "journal", said: "Agenda", order: 20, read: (day: string) => Effect.sync(() => {
        days.push(day)
        return { items: [{ id: "a", label: "order the worktop" }] }
      }) },
    ]
    const reading = yield* Effect.forkChild(readSources(entries, "2026-08-12"))
    yield* Deferred.succeed(chatsGo, undefined)
    const sources = yield* Fiber.join(reading)
    expect(sources.map((source) => source.said)).toEqual(["Chats", "Agenda"])
  }))
  expect(days).toEqual(["2026-08-12", "2026-08-12"])
})
