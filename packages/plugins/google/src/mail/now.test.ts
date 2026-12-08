/**
 * NOW'S MAIL LIST, against the fake Google's mailbox over a real socket. The
 * mailbox starts with two unread inbox threads from inside (`t-quote`,
 * `t-plans`); a sender on `example.org` is outside, and reading their mail
 * asks. What each test holds is the list's lines, the questions waiting and
 * the fake's exact call counts.
 */

import { afterEach, expect, test } from "bun:test"
import type { AttentionSource } from "@olai/plugin-api/services"
import { Effect, Exit, Scope } from "effect"

import { ADDRESS } from "../appliance/testlib/fixtures.ts"
import type { FakeMessage } from "../appliance/testlib/fake-gmail.ts"
import { makeHeld } from "../connection.ts"
import { session, type Session, until } from "../google.testlib.ts"
import { nowLists, traceOf, UNREAD } from "../now.ts"
import { TOLD } from "../questions.ts"
import { GOOGLE_UNCONNECTED } from "../wire.ts"
import { mail } from "./index.ts"
import { ACCEPTS } from "./mailbox.ts"
import { INBOX_PAGE, MAIL_PAGE, MAIL_SAID, mailHeld, mailLook, MORE_MAIL, NOW_MAIL, threadPage } from "./now.ts"
import { MODIFY } from "./tools.ts"

const opened: Session[] = []
const scopes: Scope.Closeable[] = []
afterEach(async () => {
  await Promise.all(scopes.splice(0).map((scope) => Effect.runPromise(Scope.close(scope, Exit.void))))
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

const DAY = "2026-08-12"

const connect = async () => {
  const one = await session({ scopes: [MODIFY] })
  opened.push(one)
  return one
}

/** The list's look over one mailbox, holding what one connection holds. */
const bench = async () => {
  const one = await connect()
  const held = mailHeld()
  const warned: string[] = []
  const look = mailLook({ google: one.google, held: () => held, address: () => ADDRESS, warn: (line) => { warned.push(line) } })
  return { one, held, warned, look: () => Effect.runPromise(look(DAY, traceOf("Mail", () => undefined).trace)) }
}

/** An unread thread arriving in the inbox. */
const arrive = (one: Session, id: string, sender: string, date: string, over: Partial<FakeMessage> = {}) =>
  one.fake.gmail.add({
    id,
    labelIds: ["INBOX", "UNREAD"],
    messages: [{ id: `m-${id}`, subject: `about ${id}`, sender, toRecipients: [ADDRESS], date, plaintextBody: `The whole text of ${id}.`, attachments: [], ...over }],
  })

test("one line per unread inbox thread, newest first, with its subject, sender, date, link and text", async () => {
  const b = await bench()
  const reading = await b.look()
  expect(reading).toEqual({
    items: [
      { id: "t-quote", label: "worktop quote", detail: "bob@olai.example.com", at: "2026-08-12T08:15:00Z", href: threadPage(ADDRESS, "t-quote"), body: "The quote for the worktop is attached." },
      { id: "t-plans", label: "kitchen plans", detail: "carol@olai.example.com", at: "2026-08-11T09:30:00Z", href: threadPage(ADDRESS, "t-plans"), body: "Plans attached; see cabinets.md for the widths." },
    ],
  })
  expect(threadPage(ADDRESS, "t-quote")).toBe("https://mail.google.com/mail/u/alice%40olai.example.com/#inbox/t-quote")
  expect(b.one.fake.calls()).toEqual({ search_threads: 1, get_thread: 2 })
})

test("a twenty-first unread thread is left out, the rest are newest first, and the last line says more is in Gmail", async () => {
  const b = await bench()
  for (let n = 0; n < 19; n++) arrive(b.one, `t-n${n}`, "bob@olai.example.com", `2026-08-12T10:${String(n).padStart(2, "0")}:00Z`)
  const reading = await b.look()
  // Twenty-one are unread; this fake's page holds the first twenty it has, so
  // the newest arrival is the one Google left for the next page.
  expect(reading.items).toHaveLength(MAIL_PAGE)
  expect(reading.items.map((one) => one.id)).not.toContain("t-n18")
  const dates = reading.items.map((one) => one.at!)
  expect(dates).toEqual([...dates].sort().reverse())
  expect(reading.items[0]!.id).toBe("t-n17")
  expect(reading.rest).toBe(MORE_MAIL)
  expect(b.one.fake.calls()).toEqual({ search_threads: 1, get_thread: MAIL_PAGE })
})

test("a thread's text is read once, and again when its newest date moves", async () => {
  const b = await bench()
  await b.look()
  await b.look()
  expect(b.one.fake.calls()).toEqual({ search_threads: 2, get_thread: 2 })
  const quote = b.one.fake.gmail.threads().find((one) => one.id === "t-quote")!
  quote.messages.unshift({ id: "m-quote-2", subject: "worktop quote", sender: "bob@olai.example.com", toRecipients: [ADDRESS], date: "2026-08-12T11:00:00Z", plaintextBody: "The price went down.", attachments: [] })
  const reading = await b.look()
  expect(b.one.fake.calls()).toEqual({ search_threads: 3, get_thread: 3 })
  expect(reading.items[0]).toMatchObject({ id: "t-quote", at: "2026-08-12T11:00:00Z", body: "The price went down." })
})

test("a newest message with no plain text carries Google's preview", async () => {
  const b = await bench()
  arrive(b.one, "t-photo", "bob@olai.example.com", "2026-08-12T10:00:00Z", { plaintextBody: "", htmlBody: "<img src=cid:1>", snippet: "A photo of the splashback" })
  const reading = await b.look()
  expect(reading.items[0]).toMatchObject({ id: "t-photo", body: "A photo of the splashback" })
})

test("a sender from outside leaves one question under Now's own name; its line carries the preview, and no text is read while it waits", async () => {
  const b = await bench()
  arrive(b.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z", { plaintextBody: "Can we fit the worktop on the twelfth? The van is booked.", snippet: "Can we fit the worktop" })
  const first = await b.look()
  expect(b.one.google.current().map((one) => one.tool)).toEqual([NOW_MAIL])
  expect(first.items.map((one) => [one.id, one.body])).toEqual([
    ["t-fitter", "Can we fit the worktop"],
    ["t-quote", "The quote for the worktop is attached."],
    ["t-plans", "Plans attached; see cabinets.md for the widths."],
  ])
  // The read of the outside mail asked; the two after it were not read at
  // all, and carry their previews, which this fake makes their whole text.
  expect(b.one.fake.calls()).toEqual({ search_threads: 1, get_thread: 1 })
  arrive(b.one, "t-tiler", "tiler@example.org", "2026-08-12T10:30:00Z")
  await b.look()
  expect(b.one.fake.calls()).toEqual({ search_threads: 2, get_thread: 1 })
  expect(b.one.google.current()).toHaveLength(1)
})

test("Always allow for that sender hands over that mail's text first, and the next sender from outside is asked", async () => {
  const b = await bench()
  arrive(b.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z", { plaintextBody: "Can we fit the worktop on the twelfth? The van is booked for the morning.", snippet: "Can we fit the worktop" })
  arrive(b.one, "t-tiler", "tiler@example.org", "2026-08-12T09:45:00Z", { snippet: "Tiles are in" })
  await b.look()
  const [question] = b.one.google.current()
  await Effect.runPromise(b.one.google.answer(question!.id, "ALLOW_OWNER_ALWAYS"))
  const reading = await b.look()
  expect(reading.items.slice(0, 2).map((one) => [one.id, one.body])).toEqual([
    ["t-fitter", "Can we fit the worktop on the twelfth? The van is booked for the morning."],
    ["t-tiler", "Tiles are in"],
  ])
  const waiting = b.one.google.current()
  expect(waiting.map((one) => one.tool)).toEqual([NOW_MAIL])
  expect(waiting[0]!.id).not.toBe(question!.id)
  expect(waiting[0]!.message).toContain("tiler@example.org")
  expect(b.one.fake.calls()).toEqual({ search_threads: 2, get_thread: 3 })
})

test("Don't allow ends asking for this connection: previews from then on, and no question comes back", async () => {
  const b = await bench()
  arrive(b.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z", { snippet: "Can we fit the worktop" })
  arrive(b.one, "t-tiler", "tiler@example.org", "2026-08-12T09:45:00Z", { snippet: "Tiles are in" })
  await b.look()
  await Effect.runPromise(b.one.google.answer(b.one.google.current()[0]!.id, "DENY_ONCE"))
  const reading = await b.look()
  expect(b.one.google.current()).toEqual([])
  expect(reading.items.slice(0, 2).map((one) => one.body)).toEqual(["Can we fit the worktop", "Tiles are in"])
  expect(b.one.fake.calls()).toEqual({ search_threads: 2, get_thread: 2 })
  arrive(b.one, "t-fresh", "bob@olai.example.com", "2026-08-12T11:00:00Z", { snippet: "Fresh" })
  await b.look()
  expect(b.one.google.current()).toEqual([])
  expect(b.one.fake.calls()).toEqual({ search_threads: 3, get_thread: 2 })
})

test("the question dismissed ends asking too", async () => {
  const b = await bench()
  arrive(b.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
  await b.look()
  await Effect.runPromise(b.one.google.dismiss(b.one.google.current()[0]!.id))
  await b.look()
  await b.look()
  expect(b.held.stopped).toBe(true)
  expect(b.one.google.current()).toEqual([])
  expect(b.one.fake.calls()).toEqual({ search_threads: 3, get_thread: 1 })
})

/** A conversation's agent reading a thread with `google_mail_thread`: the same
 *  call to Google Now's look makes. */
const KITCHEN = { about: { kind: "node", id: "kitchen" } } as const
const agentReads = (one: Session, thread: string) =>
  Effect.runPromise(Effect.result(one.google.call({
    tool: "google_mail_thread", host: mail.host, name: "get_thread", arguments: { threadId: thread, messageFormat: "FULL_CONTENT" },
    accepts: ACCEPTS.read, service: mail.label, caller: KITCHEN,
  })))

test("an agent stopped by Now's question, then carrying the answer, does not end Now's asking", async () => {
  const b = await bench()
  arrive(b.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
  await b.look()
  const [question] = b.one.google.current()
  expect((await agentReads(b.one, "t-fitter"))._tag).toBe("Failure")
  await Effect.runPromise(b.one.google.answer(question!.id, "ALLOW_ONCE"))
  // The conversation is told about its own tool, never Now's.
  expect(b.one.told.map((one) => one.text)).toEqual([TOLD.answered(question!.id, "google_mail_thread", "Allow once")])
  expect((await agentReads(b.one, "t-fitter"))._tag).toBe("Success")
  arrive(b.one, "t-tiler", "tiler@example.org", "2026-08-12T11:00:00Z")
  await b.look()
  expect(b.held.stopped).toBe(false)
  const waiting = b.one.google.current()
  expect(waiting.map((one) => one.tool)).toEqual([NOW_MAIL])
  expect(waiting[0]!.message).toContain("tiler@example.org")
})

test("Now never spends an answer a conversation was told to carry: the agent's repeat goes through, asked once", async () => {
  const b = await bench()
  arrive(b.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z", { plaintextBody: "The van is booked." })
  const first = await agentReads(b.one, "t-fitter")
  expect(first._tag === "Failure" && first.failure.question !== undefined).toBe(true)
  await b.look()
  const [question] = b.one.google.current()
  expect(b.one.google.current()).toHaveLength(1)
  await Effect.runPromise(b.one.google.answer(question!.id, "ALLOW_ONCE"))
  await b.look()
  // Now did not carry it: the answer still waits for the agent's own call.
  expect(b.one.google.current().map((one) => [one.id, one.chosen])).toEqual([[question!.id, "ALLOW_ONCE"]])
  expect(b.one.fake.calls()["get_thread"]).toBe(1)
  expect((await agentReads(b.one, "t-fitter"))._tag).toBe("Success")
  expect(b.one.fake.calls()["get_thread"]).toBe(2)
  await b.look()
  expect(b.held.stopped).toBe(false)
})

test("a mail read in Gmail while Now's question about it waits: the question goes, and the next mail's text is read", async () => {
  const b = await bench()
  arrive(b.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
  await b.look()
  expect(b.one.google.current()).toHaveLength(1)
  b.one.fake.gmail.threads().find((one) => one.id === "t-fitter")!.labelIds = ["INBOX"]
  arrive(b.one, "t-oak", "bob@olai.example.com", "2026-08-12T11:00:00Z", { plaintextBody: "The oak samples came." })
  const reading = await b.look()
  expect(b.one.google.current()).toEqual([])
  expect(reading.items.find((one) => one.id === "t-oak")?.body).toBe("The oak samples came.")
  expect(b.one.fake.calls()).toEqual({ search_threads: 2, get_thread: 4 })
})

test("a mail read in Gmail leaves the question standing while a conversation still waits on it", async () => {
  const b = await bench()
  arrive(b.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
  await b.look()
  await agentReads(b.one, "t-fitter")
  b.one.fake.gmail.threads().find((one) => one.id === "t-fitter")!.labelIds = ["INBOX"]
  await b.look()
  expect(b.one.google.current()).toHaveLength(1)
})

test("Always allow this tool: the next look reads every outside mail's text, and no question waits", async () => {
  const b = await bench()
  arrive(b.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z", { plaintextBody: "The van is booked." })
  arrive(b.one, "t-tiler", "tiler@example.org", "2026-08-12T09:45:00Z", { plaintextBody: "The tiles are in." })
  await b.look()
  const [question] = b.one.google.current()
  expect(question!.choices.map((one) => one.value)).toContain("ALLOW_TOOL_ALWAYS")
  await Effect.runPromise(b.one.google.answer(question!.id, "ALLOW_TOOL_ALWAYS"))
  const reading = await b.look()
  expect(b.one.google.current()).toEqual([])
  expect(reading.items.slice(0, 2).map((one) => [one.id, one.body])).toEqual([["t-fitter", "The van is booked."], ["t-tiler", "The tiles are in."]])
  expect(b.held.stopped).toBe(false)
})

/** The list as Now reads it, over a mailbox that may be swapped for another
 *  connection's. */
const onNow = async (first: Session) => {
  let one = first
  let present = true
  const held = makeHeld()
  const sources: AttentionSource[] = []
  let changes = 0
  let looks = 0
  let at = Date.parse("2026-08-12T09:00:00Z")
  const scope = Effect.runSync(Scope.make())
  scopes.push(scope)
  const google = {
    call: (asking: Parameters<Session["google"]["call"]>[0]) => one.google.call(asking),
    fate: (id: string) => one.google.fate(id),
    chosen: (id: string) => one.google.chosen(id),
    leave: (look: string, id: string) => one.google.leave(look, id),
  }
  const look = mailLook({ google, held: () => held.get("now.mail.held", mailHeld), address: () => ADDRESS, warn: () => undefined })
  const lists = await Effect.runPromise(nowLists({
    attention: { register: (source) => Effect.sync(() => {
      sources.push(source)
      return { changed: Effect.sync(() => { changes++ }) }
    }) },
    clock: { now: () => new Date(at).toISOString() },
    pollMs: 120_000,
    held,
    account: () => present ? { ...GOOGLE_UNCONNECTED, status: "connected", address: ADDRESS } : GOOGLE_UNCONNECTED,
    warn: () => undefined,
    info: () => undefined,
    lists: [{ list: "mail", said: "Mail", order: 30, href: INBOX_PAGE, asks: NOW_MAIL, look: (day, trace) => Effect.ensuring(look(day, trace), Effect.sync(() => { looks++ })) }],
  }).pipe(Scope.provide(scope)))
  // AS THE SERVER JOINS THEM: a question answered wakes the list at once.
  const joined = (session: Session) => session.onReady((asks) => { Effect.runFork(lists.ready(asks)) })
  joined(first)
  return {
    read: () => Effect.runSync(sources[0]!.read(DAY)),
    changes: () => changes,
    looks: () => looks,
    pass: (ms: number) => { at += ms },
    absent: () => { present = false },
    /** What the list holds for this connection. */
    mail: () => held.get("now.mail.held", mailHeld),
    /** A new connection: another mailbox, what the old one held forgotten. */
    reconnect: (next: Session) => {
      one = next
      joined(next)
      held.forget()
      return Effect.runPromise(lists.changed)
    },
  }
}

/** Ten turns of the loop with nothing to wait for: a look that was going to
 *  start has started. */
const settled = async () => {
  for (let n = 0; n < 10; n++) await Effect.runPromise(until(() => true))
}

test("the inbox search answered Always allow this tool: Now looks once more at once, and Mail holds the mail", async () => {
  const one = await connect()
  one.fake.gmail.askOnEverySearch()
  const now = await onNow(one)
  now.read()
  await Effect.runPromise(until(() => now.changes() === 1))
  const [question] = one.google.current()
  await Effect.runPromise(one.google.answer(question!.id, "ALLOW_TOOL_ALWAYS"))
  await Effect.runPromise(until(() => now.changes() === 2))
  expect(now.read().items.map((item) => item.id)).toEqual(["t-quote", "t-plans"])
  await settled()
  expect(now.looks()).toBe(2)
  expect(one.google.current()).toEqual([])
  expect(one.fake.calls()).toEqual({ search_threads: 2, get_thread: 2 })
})

test("one mail asked, always allowed for its sender: Now looks once more at once, reads that mail's text and asks about the next sender from outside", async () => {
  const one = await connect()
  arrive(one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z", { plaintextBody: "The van is booked." })
  arrive(one, "t-tiler", "tiler@example.org", "2026-08-12T09:45:00Z", { plaintextBody: "The tiles are in." })
  const now = await onNow(one)
  now.read()
  await Effect.runPromise(until(() => now.changes() === 1))
  const [question] = one.google.current()
  expect(question!.message).toContain("joiner@example.org")
  await Effect.runPromise(one.google.answer(question!.id, "ALLOW_OWNER_ALWAYS"))
  await Effect.runPromise(until(() => now.looks() === 2 && one.google.current()[0]?.id !== question!.id))
  // Google's preview of so short a text is the text itself, so the reading
  // need not move: what was read is what the list holds.
  expect(now.mail().texts.get("t-fitter")?.text).toBe("The van is booked.")
  expect(now.read().items.find((item) => item.id === "t-fitter")?.body).toBe("The van is booked.")
  const waiting = one.google.current()
  expect(waiting).toHaveLength(1)
  expect(waiting[0]!.message).toContain("tiler@example.org")
  await settled()
  expect(now.looks()).toBe(2)
  expect(one.fake.calls()).toEqual({ search_threads: 2, get_thread: 3 })
})

test("Don't allow: Now looks once more at once, asking ends, no question is left, and nothing looks after it", async () => {
  const one = await connect()
  arrive(one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
  const now = await onNow(one)
  now.read()
  await Effect.runPromise(until(() => now.changes() === 1))
  await Effect.runPromise(one.google.answer(one.google.current()[0]!.id, "DENY_ONCE"))
  await Effect.runPromise(until(() => now.looks() === 2))
  await settled()
  expect(now.mail().stopped).toBe(true)
  expect(one.google.current()).toEqual([])
  expect(now.looks()).toBe(2)
  expect(one.fake.calls()).toEqual({ search_threads: 2, get_thread: 2 })
})

test("a question only an agent's call waits on, answered, starts no look", async () => {
  const one = await connect()
  arrive(one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
  one.fake.gmail.threads().find((thread) => thread.id === "t-fitter")!.labelIds = ["INBOX"]
  const now = await onNow(one)
  now.read()
  await Effect.runPromise(until(() => now.changes() === 1))
  expect((await agentReads(one, "t-fitter"))._tag).toBe("Failure")
  await Effect.runPromise(one.google.answer(one.google.current()[0]!.id, "ALLOW_ONCE"))
  await settled()
  expect(one.readied).toEqual([])
  expect(now.looks()).toBe(1)
  expect(one.fake.calls()).toEqual({ search_threads: 1, get_thread: 3 })
})

test("a question an agent's call and Now both wait on: the answer starts no look; the agent's repeat carries it, and Now looks at once after it", async () => {
  const one = await connect()
  arrive(one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
  expect((await agentReads(one, "t-fitter"))._tag).toBe("Failure")
  const now = await onNow(one)
  now.read()
  await Effect.runPromise(until(() => now.looks() === 1))
  const [question] = one.google.current()
  await Effect.runPromise(one.google.answer(question!.id, "ALLOW_ONCE"))
  await settled()
  expect(now.looks()).toBe(1)
  expect(one.google.current().map((waiting) => [waiting.id, waiting.chosen])).toEqual([[question!.id, "ALLOW_ONCE"]])
  expect((await agentReads(one, "t-fitter"))._tag).toBe("Success")
  await Effect.runPromise(until(() => now.looks() === 2))
  await settled()
  expect(now.looks()).toBe(2)
  expect(one.readied).toEqual([NOW_MAIL])
  expect(one.fake.calls()).toEqual({ search_threads: 2, get_thread: 3 })
})

test("Google asking about the inbox search itself: Mail is one line saying to answer on the Google line", async () => {
  const one = await connect()
  one.fake.gmail.askOnEverySearch()
  const now = await onNow(one)
  now.read()
  await Effect.runPromise(until(() => now.changes() === 1))
  expect(now.read()).toEqual({ items: [{ id: "unread", label: UNREAD.answer("mail"), tone: "notice" }] })
  expect(one.google.current().map((question) => question.tool)).toEqual([NOW_MAIL])
  expect(one.fake.calls()).toEqual({ search_threads: 1 })
})

test("the inbox search's question, once dismissed, is left by the next look and leaves no record", async () => {
  const b = await bench()
  b.one.fake.gmail.askOnEverySearch()
  await expect(b.look()).rejects.toBeDefined()
  const dismissed = b.held.searched.question!
  await Effect.runPromise(b.one.google.dismiss(dismissed))
  expect(b.one.google.fate(dismissed)).toBe("dismissed")
  await expect(b.look()).rejects.toBeDefined()
  expect(b.held.searched.question).not.toBe(dismissed)
  expect(b.one.google.fate(dismissed)).toBe("gone")
})

test("Google out of reach keeps the last reading on Now", async () => {
  const one = await connect()
  const now = await onNow(one)
  now.read()
  await Effect.runPromise(until(() => now.changes() === 1))
  const before = now.read()
  expect(before.items.map((item) => item.id)).toEqual(["t-quote", "t-plans"])
  one.fake.rewrite({ email: ADDRESS, failing: { gmailmcp: 503 } })
  now.pass(120_000)
  now.read()
  await Effect.runPromise(until(() => now.looks() === 2))
  for (let n = 0; n < 10; n++) await Effect.runPromise(until(() => true))
  expect(now.read()).toEqual(before)
  expect(now.changes()).toBe(1)
})

test("with no account Now's read calls nothing", async () => {
  const one = await connect()
  const now = await onNow(one)
  now.absent()
  expect(now.read()).toEqual({ items: [] })
  for (let n = 0; n < 10; n++) await Effect.runPromise(until(() => true))
  expect(one.fake.calls()).toEqual({})
})

test("a new connection's first reading holds nothing of the old one", async () => {
  const first = await connect()
  const now = await onNow(first)
  now.read()
  await Effect.runPromise(until(() => now.changes() === 1))
  expect(now.read().items.map((item) => item.id)).toEqual(["t-quote", "t-plans"])
  const second = await connect()
  second.fake.gmail.threads().find((one) => one.id === "t-quote")!.labelIds = ["INBOX"]
  arrive(second, "t-tiles", "dave@olai.example.com", "2026-08-12T10:00:00Z")
  await now.reconnect(second)
  expect(now.read()).toEqual({ items: [] })
  await Effect.runPromise(until(() => now.changes() === 3))
  expect(now.read().items.map((item) => [item.id, item.body])).toEqual([
    ["t-tiles", "The whole text of t-tiles."],
    ["t-plans", "Plans attached; see cabinets.md for the widths."],
  ])
  expect(second.fake.calls()).toEqual({ search_threads: 1, get_thread: 2 })
})

// ── the search's answer, read as Google's page promises it ──────────────

/** Every string anywhere in `value`: what no warning and no line may hold. */
const stringsIn = (value: unknown): ReadonlyArray<string> =>
  typeof value === "string" ? [value]
  : Array.isArray(value) ? value.flatMap(stringsIn)
  : typeof value === "object" && value !== null ? Object.values(value).flatMap(stringsIn)
  : []

/** None of the answers' own words is in the warnings or in the list's lines. */
const sayNothingOf = (answers: ReadonlyArray<unknown>, warned: ReadonlyArray<string>, labels: ReadonlyArray<string>) => {
  for (const said of stringsIn(answers)) {
    for (const line of [...warned, ...labels]) expect(line).not.toContain(said)
  }
}

/** A message in a search answer, with invented words that must stay out of any warning. */
const message = (over: Readonly<Record<string, unknown>> = {}) => ({
  id: "m-hidden-1", subject: "hidden subject words", sender: "hidden.sender@example.org", snippet: "hidden preview words", ...over,
})

test("an empty answer, {}, is no mail and no fault", async () => {
  const b = await bench()
  b.one.fake.gmail.answerSearchesWith({}, { resultCountEstimate: "0" })
  expect(await b.look()).toEqual({ items: [] })
  expect(await b.look()).toEqual({ items: [] })
  expect(b.warned).toEqual([])
})

test("a thread with an id and a message is a line: the latest dated message, else the last, and no time without a date", async () => {
  const b = await bench()
  const answer = {
    threads: [
      { id: "t-dated", messages: [message({ date: "2026-08-11T09:00:00Z", subject: "the dated one" }), message({ subject: "after it, undated" })] },
      { id: "t-undated", messages: [message({ subject: "first, undated" }), message({ subject: "last, undated" })] },
    ],
  }
  b.one.fake.gmail.answerSearchesWith(answer)
  const reading = await b.look()
  expect(reading.items.map((item) => [item.id, item.label, item.at])).toEqual([
    ["t-dated", "the dated one", "2026-08-11T09:00:00Z"],
    ["t-undated", "last, undated", undefined],
  ])
  expect(b.warned).toEqual([])
})

test("pages that hold no thread but name the next are followed, and at most five in one look", async () => {
  const b = await bench()
  b.one.fake.gmail.answerSearchesWith({ nextPageToken: "page-2" }, { threads: [], nextPageToken: "page-3" })
  expect((await b.look()).items.map((item) => item.id)).toEqual(["t-quote", "t-plans"])
  expect(b.one.fake.calls()["search_threads"]).toBe(3)
  b.one.fake.gmail.answerSearchesWith(...Array.from({ length: 6 }, (_, at) => ({ nextPageToken: `page-${at + 2}` })))
  // Five empty pages and a sixth still named: Mail says unread mail is in
  // Gmail that olai did not read, never an empty list the page draws nothing of.
  expect(await b.look()).toEqual({ items: [{ id: "not-read", label: MAIL_SAID.unread, tone: "notice" }] })
  expect(b.one.fake.calls()["search_threads"]).toBe(8)
  expect(b.warned).toEqual([])
})

test("mail Google's filters left out is one quiet line saying how many", async () => {
  const b = await bench()
  const answer = { threads: [], omittedContent: { omittedReasonCounts: [{ reason: "SPAM", omittedCount: 2 }, { reason: "SUSPICIOUS_SENDER", omittedCount: 1 }] } }
  b.one.fake.gmail.answerSearchesWith(answer)
  expect(await b.look()).toEqual({ items: [{ id: "omitted", label: MAIL_SAID.omitted(3), tone: "quiet" }] })
  expect(b.warned).toEqual([])
})

test("threads olai cannot read are one notice line saying how many, beside the lines it could, and one warning in key names and counts", async () => {
  const b = await bench()
  const answer = {
    threads: [
      "a thread that is hidden prose",
      { messages: [message()], viewUrl: "https://mail.example.org/hidden-view" },
      { id: "t-hidden-empty", messages: [] },
      { id: "t-readable", messages: [message({ date: "2026-08-11T09:00:00Z", subject: "a readable subject" })] },
    ],
    nextPageToken: "hidden-token",
    resultCountEstimate: "4096",
  }
  b.one.fake.gmail.answerSearchesWith(answer)
  const reading = await b.look()
  expect(reading.items.map((item) => [item.id, item.tone])).toEqual([["unreadable", "notice"], ["t-readable", undefined]])
  expect(reading.items[0]!.label).toBe(MAIL_SAID.threads(3))
  expect(b.warned).toEqual([
    "google: Now's Mail list could not read all of Google's answer to its inbox search: 3 of 4 threads it could not read, lacking object 1, id 1, messages 1; their keys [messages, viewUrl, id]; the answer's keys [threads, nextPageToken, resultCountEstimate]",
  ])
  sayNothingOf([answer].map((one) => ({ ...one, threads: one.threads.slice(0, 3) })), b.warned, reading.items.slice(0, 1).map((item) => item.label))
})

test("an answer that is not the page Google describes makes Mail one notice line, whatever it holds", async () => {
  const b = await bench()
  const answers = ["Here are the hidden threads, in prose.", { threads: "hidden-not-a-list" }, { hiddenKey: "hidden-value", nextPageToken: "hidden-token" }]
  b.one.fake.gmail.answerSearchesWith(...answers)
  for (const keys of ["text", "threads", "nextPageToken, 1 other key holding a text"]) {
    expect(await b.look()).toEqual({ items: [{ id: "unreadable", label: MAIL_SAID.answer, tone: "notice" }] })
    expect(b.warned.at(-1)).toBe(`google: Now's Mail list could not read Google's answer to its inbox search: its keys are [${keys}], not the page Google describes`)
  }
  expect(b.warned).toHaveLength(3)
  sayNothingOf(answers, b.warned, [MAIL_SAID.answer])
})

test("a key Google's page does not name beside a readable threads list hides no mail: the mail is read, and the key is one warning, unnamed", async () => {
  const b = await bench()
  const answer = { threads: [{ id: "t-read", messages: [message({ date: "2026-08-11T09:00:00Z", subject: "read despite the key" })] }], hiddenNewField: { hidden: "hidden-value" } }
  b.one.fake.gmail.answerSearchesWith(answer)
  expect((await b.look()).items.map((item) => [item.id, item.label])).toEqual([["t-read", "read despite the key"]])
  expect(b.warned).toEqual([
    "google: Now's Mail list could not read all of Google's answer to its inbox search: 1 key Google's page does not name; the answer's keys [threads, 1 other key holding an object]",
  ])
  sayNothingOf([answer, "hiddenNewField", "hidden"], b.warned, [])
})

test("the warning is said once while the answer stays the same, and again after a look that reads cleanly", async () => {
  const b = await bench()
  const broken = { threads: [{ messages: [message()] }] }
  b.one.fake.gmail.answerSearchesWith(broken, broken)
  await b.look()
  await b.look()
  expect(b.warned).toHaveLength(1)
  await b.look()
  expect(b.warned).toHaveLength(1)
  b.one.fake.gmail.answerSearchesWith(broken)
  await b.look()
  expect(b.warned).toHaveLength(2)
  sayNothingOf([broken], b.warned, [])
})
