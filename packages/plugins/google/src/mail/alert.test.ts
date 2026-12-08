/**
 * THE MAIL ALERT'S CHECK, against the fake Google's mailbox over a real
 * socket, with a conversation list and a delivery door standing in for chat's.
 * What each test holds is what was delivered, the mark on disk, or the fake's
 * call counts. The loop's period runs on the test clock.
 */

import { afterEach, expect, test } from "bun:test"
import { Effect, Fiber } from "effect"
import { TestClock } from "effect/testing"

import { ADDRESS } from "../appliance/testlib/fixtures.ts"
import type { ToolTable } from "../appliance/testlib/fake-mcp.ts"
import { session, type Session } from "../google.testlib.ts"
import { openMemory } from "../local.ts"
import { doorOver } from "../local.testlib.ts"
import { ALERT, alertLoop, digest, makeAlert, NO_ACCOUNT } from "./alert.ts"
import type { Arrival } from "./arrivals.ts"
import { MODIFY } from "./tools.ts"

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const CONNECTED = "2026-08-12T07:00:00.000Z"
const record = { refreshToken: "1//rt", address: ADDRESS, scope: "openid email", connectedAt: CONNECTED }

/** One alert over one mailbox: `on` is whether the conversation has the switch on. */
const bench = async (over: { readonly stored?: boolean; readonly door?: ReturnType<typeof doorOver>; readonly textOnly?: boolean } = {}) => {
  const one = await session({ scopes: [MODIFY], fixture: { textOnly: over.textOnly === true } })
  opened.push(one)
  const door = over.door ?? doorOver(over.stored === false ? null : record)
  const memory = Effect.runSync(openMemory(door.door, () => undefined))
  const said: Array<() => string | null> = []
  let on = true
  const bind = { agent: "claude", session: "kitchen", pick: true, current: () => on }
  const alert = makeAlert({
    google: one.google,
    memory,
    signedIn: () => true,
    deliveries: {
      scopes: () => on ? [bind] : [],
      deliver: (_to, say) => Effect.sync(() => {
        said.push(say)
      }),
    },
    clock: { now: () => "2026-08-12T09:14:00.000Z" },
    warn: () => undefined,
  })
  const check = () => Effect.runPromise(alert.check)
  return { one, door, memory, said, check, alert, switchTo: (value: boolean) => { on = value } }
}

const arrive = (one: Session, id: string, subject: string, date: string) =>
  one.fake.gmail.add({ id, labelIds: ["INBOX", "UNREAD"], messages: [{ id: `m-${id}`, subject, sender: "bob@olai.example.com", toRecipients: [ADDRESS], date, plaintextBody: `${subject}, in short`, attachments: [] }] })

test("the first check only sets the mark; new mail then makes one digest and moves the mark", async () => {
  const b = await bench()
  await b.check()
  expect(b.said).toEqual([])
  expect(b.memory.current()?.mark).toBe("2026-08-12T08:15:00Z")
  arrive(b.one, "t-oak", "oak samples", "2026-08-12T09:00:00Z")
  await b.check()
  expect(b.said).toHaveLength(1)
  expect(b.said[0]!()).toBe([
    `New mail in ${ADDRESS} — 1 thread since 09:14 UTC.`,
    "- bob@olai.example.com · oak samples · 2026-08-12T09:00:00Z · t-oak (unread)",
    "  oak samples, in short",
    "Written by olai's Google mail alert, not by a person.",
  ].join("\n"))
  expect(b.memory.current()?.mark).toBe("2026-08-12T09:00:00Z")
  await b.check()
  expect(b.said).toHaveLength(1)
  expect(b.one.fake.calls()).toEqual({ search_threads: 3 })
})

test("a conversation still busy gets one digest of everything new, and the earlier words are withdrawn", async () => {
  const b = await bench()
  await b.check()
  arrive(b.one, "t-oak", "oak samples", "2026-08-12T09:00:00Z")
  await b.check()
  arrive(b.one, "t-tiles", "tiles", "2026-08-12T09:05:00Z")
  await b.check()
  expect(b.said).toHaveLength(2)
  const latest = b.said[1]!() ?? ""
  expect(latest).toContain("2 threads since")
  expect(latest).toContain("t-oak (unread)")
  expect(latest).toContain("t-tiles (unread)")
  expect(b.said[0]!()).toBeNull()
})

test("a digest lists fifty threads and counts the rest", () => {
  const rows: Arrival[] = Array.from({ length: 52 }, (_, at) => ({ id: `t-${at}`, sender: "bob@olai.example.com", subject: `s ${at}`, date: "d", snippet: "x", unread: false }))
  const said = digest(ADDRESS, "2026-08-12T09:14:00Z", rows).split("\n")
  expect(said.filter((one) => one.startsWith("- "))).toHaveLength(50)
  expect(said.at(-2)).toBe("2 more threads; use google_mail_inbox for the rest.")
})

test("with no conversation switched on there is no call at all, period after period", async () => {
  const b = await bench()
  b.switchTo(false)
  let checks = 0
  const counted = Effect.tap(b.alert.check, () => Effect.sync(() => { checks += 1 }))
  await Effect.runPromise(Effect.gen(function*() {
    const loop = yield* Effect.forkChild(alertLoop(counted, 1000))
    yield* TestClock.adjust(5000)
    yield* Fiber.interrupt(loop)
  }).pipe(Effect.provide(TestClock.layer())))
  expect(checks).toBe(5)
  expect(b.one.fake.calls()).toEqual({})
  expect(b.said).toEqual([])
})

test("a question from Google about the check waits on the line, and the check after the answer carries it", async () => {
  const b = await bench()
  const tools = b.one.fake.gmail.tools as Record<string, ToolTable[string]>
  const plain = tools["search_threads"]!
  tools["search_threads"] = { ...plain, plan: (args) => ({ ...plain.plan(args), ask: { message: "**the inbox**", verb: "to search your mail" } }) }
  await b.check()
  expect(b.one.google.current().map((question) => question.tool)).toEqual([ALERT])
  expect(b.memory.current()?.mark).toBeNull()
  await Effect.runPromise(b.one.google.answer(b.one.google.current()[0]!.id, "ALLOW_ONCE"))
  await b.check()
  expect(b.memory.current()?.mark).toBe("2026-08-12T08:15:00Z")
  expect(b.one.google.current()).toEqual([])
  expect(b.one.fake.calls()).toEqual({ search_threads: 2 })
})

test("the mark survives a restart: a new activation over the same record delivers what came since", async () => {
  const first = await bench()
  await first.check()
  const second = await bench({ door: first.door })
  arrive(second.one, "t-oak", "oak samples", "2026-08-12T09:00:00Z")
  await second.check()
  expect(second.said).toHaveLength(1)
  expect(second.said[0]!()).toContain("t-oak")
})

test("switching the last conversation off clears the mark, so switching on again never replays the gap", async () => {
  const b = await bench()
  await b.check()
  b.switchTo(false)
  await b.check()
  expect(b.memory.current()?.mark).toBeNull()
  arrive(b.one, "t-oak", "oak samples", "2026-08-12T09:00:00Z")
  b.switchTo(true)
  await b.check()
  expect(b.said).toEqual([])
  expect(b.memory.current()?.mark).toBe("2026-08-12T09:00:00Z")
})

test("with no account the conversation is told once, and Google is not called", async () => {
  const b = await bench({ stored: false })
  await b.check()
  await b.check()
  expect(b.said.map((say) => say())).toEqual([NO_ACCOUNT])
  expect(b.one.fake.calls()).toEqual({})
})

test("an answer carried only as text rings the same", async () => {
  const b = await bench({ textOnly: true })
  await b.check()
  expect(b.memory.current()?.mark).toBe("2026-08-12T08:15:00Z")
  arrive(b.one, "t-oak", "oak samples", "2026-08-12T09:00:00Z")
  await b.check()
  expect(b.said.map((say) => say())).toEqual([expect.stringContaining("t-oak (unread)")])
})

test("a mail in the same second as the newest seen is still announced, once", async () => {
  const b = await bench()
  await b.check()
  expect(b.memory.current()?.markSeen).toEqual(["t-quote"])
  arrive(b.one, "t-same", "same second", "2026-08-12T08:15:00Z")
  await b.check()
  expect(b.said.map((say) => say())).toEqual([expect.stringContaining("t-same (unread)")])
  expect(b.memory.current()).toMatchObject({ mark: "2026-08-12T08:15:00Z", markSeen: ["t-quote", "t-same"] })
  await b.check()
  expect(b.said).toHaveLength(1)
})
