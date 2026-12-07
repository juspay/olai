import { expect, test } from "bun:test"
import { Effect } from "effect"

import { openMemory, recordOf } from "./local.ts"
import { doorOver } from "./local.testlib.ts"

const RECORD = { refreshToken: "1//rt", address: "alice@olai.example.com", scope: "openid email", connectedAt: "2026-08-12T09:00:00.000Z", mark: null, markSeen: [] }

test("a record needs only its refresh token; the rest reads as null", () => {
  expect(recordOf(RECORD)).toEqual(RECORD)
  expect(recordOf({ refreshToken: "1//rt" })).toEqual({ refreshToken: "1//rt", address: null, scope: null, connectedAt: "", mark: null, markSeen: [] })
  expect(recordOf({ refreshToken: "  " })).toBeUndefined()
  expect(recordOf({ address: "alice@olai.example.com" })).toBeUndefined()
  expect(recordOf(null)).toBeUndefined()
})

test("a stranger's object warns once and reads as no account; core's own does not warn", () => {
  const warned: string[] = []
  const stranger = Effect.runSync(openMemory(doorOver({ token: "x" }).door, (line) => warned.push(line)))
  expect(stranger.current()).toBeUndefined()
  expect(warned).toHaveLength(1)
  Effect.runSync(openMemory(doorOver({ cwd: "/home/alice/notes" }).door, (line) => warned.push(line)))
  Effect.runSync(openMemory(doorOver(null).door, (line) => warned.push(line)))
  expect(warned).toHaveLength(1)
})

test("remember writes the whole record, and forget writes an empty one", async () => {
  const held = doorOver(null)
  const memory = Effect.runSync(openMemory(held.door, () => undefined))
  await Effect.runPromise(memory.remember(RECORD))
  expect(held.now()).toEqual(RECORD)
  expect(memory.current()).toEqual(RECORD)
  await Effect.runPromise(memory.forget())
  expect(held.now()).toEqual({})
  expect(memory.current()).toBeUndefined()
})

test("the alert's mark is kept on disk for its connection, carried over a refresh, and dropped by a new connection", async () => {
  const held = doorOver(null)
  const memory = Effect.runSync(openMemory(held.door, () => undefined))
  await Effect.runPromise(memory.remember(RECORD))
  await Effect.runPromise(memory.mark(RECORD.connectedAt, "2026-08-12T10:00:00Z"))
  await Effect.runPromise(memory.mark("another connection", "2026-08-12T11:00:00Z"))
  await Effect.runPromise(memory.remember({ ...RECORD, scope: "openid email more", mark: undefined }))
  expect(held.now()).toMatchObject({ scope: "openid email more", mark: "2026-08-12T10:00:00Z" })
  const reopened = Effect.runSync(openMemory(held.door, () => undefined))
  expect(reopened.current()?.mark).toBe("2026-08-12T10:00:00Z")
  await Effect.runPromise(reopened.remember({ ...RECORD, connectedAt: "2026-08-13T09:00:00.000Z" }))
  expect(held.now()).toMatchObject({ mark: null })
})
