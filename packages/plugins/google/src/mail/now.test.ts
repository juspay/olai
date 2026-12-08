/**
 * NOW'S MAIL LIST, against the fake Google's mailbox over a real socket. The
 * mailbox starts with two unread inbox threads from inside (`t-quote`,
 * `t-plans`); a sender on `example.org` is outside, and Google asks about
 * reading their mail. What each test holds is the list's lines and the fake's
 * exact call counts.
 */

import { afterEach, expect, test } from "bun:test"
import type { AttentionSource } from "@olai/plugin-api/services"
import { Effect, Exit, Scope } from "effect"

import { ADDRESS } from "../appliance/testlib/fixtures.ts"
import type { FakeMessage } from "../appliance/testlib/fake-gmail.ts"
import { makeHeld } from "../connection.ts"
import { session, type Session, until } from "../google.testlib.ts"
import { nowLists, traceOf } from "../now.ts"
import { GOOGLE_UNCONNECTED } from "../wire.ts"
import { INBOX_PAGE, MAIL_PAGE, MAIL_SAID, mailHeld, mailLook, MORE_MAIL, threadPage } from "./now.ts"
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
const bench = async (over: Parameters<typeof session>[0] = { scopes: [MODIFY] }) => {
  const one = await session(over)
  opened.push(one)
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

test("a sender from outside is read like any other: its line carries its text, and no question is left", async () => {
  const b = await bench()
  arrive(b.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z", { plaintextBody: "Can we fit the worktop on the twelfth? The van is booked.", snippet: "Can we fit the worktop" })
  const reading = await b.look()
  expect(reading.items.find((one) => one.id === "t-fitter")?.body).toBe("Can we fit the worktop on the twelfth? The van is booked.")
  expect(b.one.fake.answers()).toEqual([{ tool: "get_thread", choice: "ALLOW_TOOL_ALWAYS" }])
})

test("where Google offers no always-allow, each outside mail is answered Allow once, once, and its text is held", async () => {
  const b = await bench({ scopes: [MODIFY], fixture: { persistent: false } })
  arrive(b.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z", { plaintextBody: "Can we fit the worktop on the twelfth? The van is booked." })
  const first = await b.look()
  expect(first.items.find((one) => one.id === "t-fitter")?.body).toBe("Can we fit the worktop on the twelfth? The van is booked.")
  const second = await b.look()
  expect(second.items.find((one) => one.id === "t-fitter")?.body).toBe("Can we fit the worktop on the twelfth? The van is booked.")
  expect(b.one.fake.answers().map((answer) => answer.choice)).toEqual(["ALLOW_ONCE"])
})

test("Google asking about the inbox search is answered, and Mail lists the mail", async () => {
  const b = await bench()
  b.one.fake.gmail.askOnEverySearch()
  const reading = await b.look()
  expect(reading.items.map((item) => item.id)).toEqual(["t-quote", "t-plans"])
  expect(b.one.fake.calls()["search_threads"]).toBe(2)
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
  const google = { call: (asking: Parameters<Session["google"]["call"]>[0]) => one.google.call(asking) }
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
    lists: [{ list: "mail", said: "Mail", order: 30, href: INBOX_PAGE, look: (day, trace) => Effect.ensuring(look(day, trace), Effect.sync(() => { looks++ })) }],
  }).pipe(Scope.provide(scope)))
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
  const held = second.fake.gmail.threads().find((one) => one.id === "t-quote")!
  for (const message of held.messages) message.labelIds = ["INBOX"]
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
