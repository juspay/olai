/**
 * WHAT THE LOG SAYS OF NOW'S LOOKS — over the fake Google, with Mail and
 * Calendar as the server joins them. Each look leaves one line when it ends,
 * a question's events are said as they happen, and nothing the log holds is a
 * word Google gave: the last test sweeps every line every test saw against
 * every string of every answer, question and refusal sentence, and the
 * account's address.
 */

import { afterEach, expect, test } from "bun:test"
import type { AttentionSource } from "@olai/plugin-api/services"
import { Effect, Result, Scope } from "effect"

import { ADDRESS } from "./appliance/testlib/fixtures.ts"
import { CALENDAR_LIST, EVENTS } from "./calendar/index.ts"
import { calendarList } from "./calendar/now.ts"
import { makeHeld } from "./connection.ts"
import { session, type Session, until } from "./google.testlib.ts"
import { mail } from "./mail/index.ts"
import { ACCEPTS } from "./mail/mailbox.ts"
import { mailList } from "./mail/now.ts"
import { MODIFY, wholeThread } from "./mail/tools.ts"
import { nowLists } from "./now.ts"
import { fetchPost, type Poster } from "./post.ts"
import { type Google, MAX_QUESTIONS } from "./questions.ts"
import { GOOGLE_UNCONNECTED } from "./wire.ts"

const DAY = "2026-08-12"
const POLL = 120_000

const opened: Session[] = []
afterEach(async () => {
  await Promise.all(opened.splice(0).map((one) => one.stop()))
})

/** Every line every test saw, and every word Google gave them, for the sweep. */
const LOGGED: string[] = []
const GIVEN: unknown[] = [ADDRESS]

/** A look's line with its times taken out. */
const timeless = (line: string): string => line.replace(/\d+ms/g, "Nms")

/** Mail and Calendar over one fake Google, as the server joins them, saying
 *  every log line into `logged`. `chosen` stands in for the stored choice, as
 *  an answer Google's page does not show might give it. */
const watch = async (over: Parameters<typeof session>[0] & { readonly chosen?: (id: string) => string | null } = {}) => {
  const { chosen, ...asked } = over
  const one = await session({ scopes: [MODIFY, EVENTS, CALENDAR_LIST], ...asked })
  opened.push(one)
  const logged: string[] = []
  const say = (line: string) => {
    logged.push(line)
    LOGGED.push(line)
  }
  const google: Pick<Google, "call" | "fate" | "chosen" | "leave"> = {
    call: (asking) =>
      one.google.call(asking).pipe(
        Effect.tap((answer) => Effect.sync(() => { GIVEN.push(answer) })),
        Effect.tapError((refusal) =>
          Effect.sync(() => { GIVEN.push(refusal.reason, one.google.current().map((question) => [question.id, question.message, question.question])) })
        ),
      ),
    fate: (id) => one.google.fate(id),
    chosen: (id) => chosen === undefined ? one.google.chosen(id) : one.google.chosen(id) === null ? null : chosen(id),
    leave: (look, id) => one.google.leave(look, id),
  }
  let at = Date.parse("2026-08-12T09:00:00Z")
  const sources: AttentionSource[] = []
  const held = makeHeld()
  const lists = await Effect.runPromise(nowLists({
    attention: { register: (source) => Effect.sync(() => {
      sources.push(source)
      return { changed: Effect.void }
    }) },
    clock: { now: () => new Date(at).toISOString() },
    pollMs: POLL,
    held,
    account: () => ({ ...GOOGLE_UNCONNECTED, status: "connected", address: ADDRESS }),
    warn: say,
    info: say,
    lists: [mailList({ google, held, address: () => ADDRESS, warn: say }), calendarList({ google, held })],
  }).pipe(Scope.provide(one.scope)))
  one.onReady((asks) => { Effect.runFork(lists.ready(asks)) })
  const ended = () => logged.filter((line) => / look (read|refused \S+(?: \d+)?|died) in /.test(line)).length
  const read = () => {
    for (const source of sources) Effect.runSync(source.read(DAY))
  }
  /** Both lists read; done once both looks ended. */
  const look = async () => {
    const before = ended()
    read()
    await Effect.runPromise(until(() => ended() === before + 2))
  }
  return {
    one,
    logged,
    read,
    look,
    /** Both lists read a poll after the last look. */
    again: () => {
      at += POLL
      return look()
    },
    /** The lines about one list's looks, times taken out. */
    of: (said: string) => logged.filter((line) => line.startsWith(`google: Now's ${said} look `)).map(timeless),
  }
}

/** One unread inbox thread from `sender`. */
const arrive = (one: Session, id: string, sender: string, date: string) =>
  one.fake.gmail.add({
    id,
    labelIds: ["INBOX", "UNREAD"],
    messages: [{ id: `m-${id}`, subject: `about ${id}`, sender, toRecipients: [ADDRESS], date, plaintextBody: `The whole text of ${id}.`, attachments: [] }],
  })

/** Ten turns of the loop with nothing to wait for. */
const settled = async () => {
  for (let n = 0; n < 10; n++) await Effect.runPromise(until(() => true))
}

test("a look that reads cleanly leaves one line: how it ended, its calls, its counts and the answer's key names", async () => {
  const w = await watch()
  await w.look()
  expect(w.logged.map(timeless)).toEqual([
    "google: Now's Mail look read in Nms; calls search_threads 1 (Nms), get_thread 2 (Nms); pages 1; threads 2; lines 2; texts read 2; keys [threads, resultCountEstimate]",
    "google: Now's Calendar look read in Nms; calls list_events 1 (Nms); events 4; lines 4; keys [summary, timeZone, events]",
  ])
  // A read inside poll starts no look, and logs nothing.
  w.read()
  await settled()
  expect(w.logged).toHaveLength(2)
})

test("a look that meets a question says so at once, and counts the call it refused", async () => {
  const w = await watch()
  arrive(w.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
  await w.look()
  expect(w.of("Mail")).toEqual([
    "google: Now's Mail look met Google's question on get_thread (asked)",
    "google: Now's Mail look read in Nms; calls search_threads 1 (Nms), get_thread 1 (Nms); pages 1; threads 3; lines 3; refused get_thread asked 1; keys [threads, resultCountEstimate]",
  ])
})

test("the question answered: the look learns the choice by Google's name, carries it and leaves the question", async () => {
  const w = await watch()
  arrive(w.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
  await w.look()
  await Effect.runPromise(w.one.google.answer(w.one.google.current()[0]!.id, "ALLOW_TOOL_ALWAYS"))
  await Effect.runPromise(until(() => w.of("Mail").length === 5))
  expect(w.of("Mail").slice(2)).toEqual([
    "google: Now's Mail look learned its question is chosen (ALLOW_TOOL_ALWAYS)",
    "google: Now's Mail look left its question",
    "google: Now's Mail look read in Nms; calls search_threads 1 (Nms), get_thread 3 (Nms); pages 1; threads 3; lines 3; texts read 3, held 1; keys [threads, resultCountEstimate]",
  ])
})

test("the question carried by an agent's call: the look learns it was carried and leaves it", async () => {
  const w = await watch()
  arrive(w.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
  /** The agent's own read of the thread; Google's answer, or the refusal's sentence, kept for the sweep. */
  const agent = async () => {
    const outcome = await Effect.runPromise(Effect.result(w.one.google.call({
      tool: "google_mail_thread", host: mail.host, name: "get_thread", arguments: wholeThread("t-fitter"),
      accepts: ACCEPTS.read, service: mail.label, caller: { about: { kind: "node", id: "kitchen" } },
    })))
    GIVEN.push(Result.isSuccess(outcome) ? outcome.success : outcome.failure.reason)
  }
  await agent()
  await w.look()
  await Effect.runPromise(w.one.google.answer(w.one.google.current()[0]!.id, "ALLOW_ONCE"))
  await agent()
  await Effect.runPromise(until(() => w.of("Mail").some((line) => line.includes("learned its question is carried"))))
  await Effect.runPromise(until(() => w.of("Mail").filter((line) => line.includes(" look read in ")).length === 2))
  expect(w.of("Mail")).toContain("google: Now's Mail look learned its question is carried")
  expect(w.of("Mail")).toContain("google: Now's Mail look left its question")
  expect(w.of("Mail")[0]).toBe("google: Now's Mail look met Google's question on get_thread (waiting)")
})

test("the question dismissed: the look learns it, leaves it and ends asking", async () => {
  const w = await watch()
  arrive(w.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
  await w.look()
  await Effect.runPromise(w.one.google.dismiss(w.one.google.current()[0]!.id))
  await w.again()
  expect(w.of("Mail").slice(2, 5)).toEqual([
    "google: Now's Mail look learned its question is dismissed",
    "google: Now's Mail look left its question",
    "google: Now's Mail look ended asking",
  ])
})

/** A post that answers every tool call with `status`, and everything else as Google would. */
const answering = (status: number): Poster => (request, signal) =>
  request.body.includes("tools/call") ? Promise.resolve({ status, type: "application/json", body: "{}" }) : fetchPost(request, signal)

/** A post that answers every tool call with `body`, status 200. */
const answeringWith = (body: string): Poster => (request, signal) =>
  request.body.includes("tools/call") ? Promise.resolve({ status: 200, type: "application/json", body }) : fetchPost(request, signal)

test("each refusal that ends a look is said by its kind and, where there is one, its HTTP status", async () => {
  const kinds: string[] = []
  const ending = async (w: Awaited<ReturnType<typeof watch>>) => {
    await w.look()
    kinds.push(...w.of("Mail").filter((line) => line.includes(" look refused ")).map((line) => line.replace(/^google: Now's Mail look (refused [^;]*?) in .*$/, "$1")))
  }
  const signedOut = await watch()
  signedOut.one.signOut()
  await ending(signedOut)
  await ending(await watch({ scopes: [EVENTS, CALENDAR_LIST] }))
  const disabled = await watch()
  disabled.one.fake.rewrite({ email: ADDRESS, disabled: ["gmailmcp"] })
  await ending(disabled)
  const down = await watch()
  down.one.fake.rewrite({ email: ADDRESS, failing: { gmailmcp: 503 } })
  await ending(down)
  await ending(await watch({ post: () => answering(401) }))
  await ending(await watch({ post: () => () => Promise.reject(new Error("no route to the pretend host")) }))
  await ending(await watch({ post: () => answeringWith(JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32602, message: "a hidden protocol sentence for hidden.sender@example.org" } })) }))
  await ending(await watch({ post: () => answeringWith("hidden words that are no JSON-RPC answer") }))
  await ending(await watch({ endpoint: "https://hidden.example.org/" }))
  // TWENTY QUESTIONS WAITING, each an agent's read of mail from outside: the
  // next one Google asks, the inbox search's, is one too many.
  const full = await watch()
  for (let n = 1; n <= MAX_QUESTIONS; n++) {
    arrive(full.one, `t-outside-${n}`, `sender-${n}@example.org`, "2026-08-12T10:00:00Z")
    const asked = await Effect.runPromise(Effect.result(full.one.google.call({
      tool: "google_mail_thread", host: mail.host, name: "get_thread", arguments: wholeThread(`t-outside-${n}`),
      accepts: ACCEPTS.read, service: mail.label, caller: { about: { kind: "node", id: `room-${n}` } },
    })))
    GIVEN.push(Result.isFailure(asked) ? asked.failure.reason : asked.success)
  }
  GIVEN.push(full.one.google.current().map((question) => [question.id, question.message, question.question]))
  expect(full.one.google.current()).toHaveLength(MAX_QUESTIONS)
  full.one.fake.gmail.askOnEverySearch()
  await ending(full)
  expect(kinds).toEqual([
    "refused account",
    "refused not-granted",
    "refused rejected 403",
    "refused rejected 503",
    "refused expired 401",
    "refused unreached",
    "refused protocol",
    "refused unreadable",
    "refused unavailable",
    "refused too-many",
  ])
})

// ── what a line may name: Google's page's keys, its reason names, a bare
// upper-case choice; everything else is counted, never printed ──────────

/** The lines about Mail, the WARN among them, times taken out. */
const mailLines = (w: Awaited<ReturnType<typeof watch>>) =>
  w.logged.filter((line) => line.startsWith("google: Now's Mail ")).map(timeless)

test("a search answer keyed by an address and a thread id: the keys are counted by what they hold, never named", async () => {
  const w = await watch()
  const answer = { "hidden.sender@example.org": { subject: "a hidden subject" }, "t-hidden-thread": ["hidden-value"] }
  w.one.fake.gmail.answerSearchesWith(answer)
  await w.look()
  expect(mailLines(w)).toEqual([
    "google: Now's Mail list could not read Google's answer to its inbox search: its keys are [1 other key holding an object, 1 other key holding a list], not the page Google describes",
    "google: Now's Mail look read in Nms; calls search_threads 1 (Nms); pages 1; keys [1 other key holding an object, 1 other key holding a list]",
  ])
})

test("a thread with no id keyed by a subject: its keys are said by Google's names and counts", async () => {
  const w = await watch()
  const answer = { threads: [{ "a hidden subject line": "hidden-value", messages: [{ subject: "hidden", date: "2026-08-12T08:00:00Z" }] }] }
  w.one.fake.gmail.answerSearchesWith(answer)
  await w.look()
  expect(mailLines(w)[0]).toBe(
    "google: Now's Mail list could not read all of Google's answer to its inbox search: 1 of 1 threads it could not read, lacking id 1; their keys [messages, 1 other key holding a text]; the answer's keys [threads]",
  )
})

test("a reason for left-out mail that is not one of Google's eight names is another reason", async () => {
  const w = await watch()
  w.one.fake.gmail.answerSearchesWith({
    threads: [],
    omittedContent: { omittedReasonCounts: [{ reason: "held back for hidden.sender@example.org", omittedCount: 2 }, { reason: "SPAM", omittedCount: 1 }] },
  })
  await w.look()
  expect(w.of("Mail")[0]).toBe("google: Now's Mail look read in Nms; calls search_threads 1 (Nms); pages 1; threads 0; lines 0; omitted another reason 2, SPAM 1; keys [threads, omittedContent]")
})

for (const odd of ["ALLOW_ONCE hidden.sender@example.org", "A19B2C3D4E5F6071"]) {
  test(`a choice that is not one of Google's six is another choice, for Mail's question and Calendar's: ${odd === "A19B2C3D4E5F6071" ? "an upper-case id" : "a name and an address"}`, async () => {
    GIVEN.push(odd)
    const w = await watch({ chosen: () => odd })
    arrive(w.one, "t-fitter", "joiner@example.org", "2026-08-12T10:00:00Z")
    w.one.fake.calendar.askOnEveryList()
    await w.look()
    for (const question of w.one.google.current()) await Effect.runPromise(w.one.google.answer(question.id, "ALLOW_TOOL_ALWAYS"))
    await Effect.runPromise(until(() => w.of("Mail").some((line) => line.includes("learned its question")) && w.of("Calendar").some((line) => line.includes("carries"))))
    expect(w.of("Mail")).toContain("google: Now's Mail look learned its question is chosen (another choice)")
    expect(w.of("Calendar")).toContain("google: Now's Calendar look carries the choice another choice")
  })
}

test("a calendar answer keyed by an address: the key is counted by what it holds, never named", async () => {
  const w = await watch()
  w.one.fake.calendar.answerListsWith({ "hidden.sender@example.org": ["hidden-value"], events: [] })
  await w.look()
  expect(w.of("Calendar")[0]).toBe("google: Now's Calendar look read in Nms; calls list_events 1 (Nms); events 0; lines 0; keys [events, 1 other key holding a list]")
})

test("a call Google answers with an error is counted by its kind, and the look reads on", async () => {
  const w = await watch()
  w.one.fake.gmail.answerSearchesWith({ threads: [{ id: "t-not-held", messages: [{ id: "m-not-held", subject: "not held anywhere", date: "2026-08-12T08:00:00Z" }] }] })
  await w.look()
  expect(w.of("Mail")[0]).toContain("; refused get_thread call 1; ")
  expect(w.of("Mail")[0]).toStartWith("google: Now's Mail look read in ")
})

test("threads that make no line are counted by what they lack, and mail Google left out by Google's reason", async () => {
  const w = await watch()
  w.one.fake.gmail.answerSearchesWith({
    threads: [{ messages: [{ subject: "a thread with no id" }] }, { id: "t-no-messages", messages: [] }, "a thread that is prose"],
    omittedContent: { omittedReasonCounts: [{ reason: "SPAM", omittedCount: 2 }] },
  })
  await w.look()
  expect(w.of("Mail")[0]).toBe(
    "google: Now's Mail look read in Nms; calls search_threads 1 (Nms); pages 1; threads 3; lines 0; omitted SPAM 2; dropped id 1, messages 1, object 1; keys [threads, omittedContent]",
  )
})

test("events that make no line are counted by what they lack", async () => {
  const w = await watch()
  w.one.fake.calendar.answerListsWith({
    events: [
      { summary: "an event with no id", start: { date: DAY } },
      { id: "e-no-start", summary: "an event with no start" },
      { id: "e-cancelled", status: "cancelled", summary: "a cancelled event", start: { date: DAY } },
      "an event that is prose",
      { id: "e-kept", summary: "the event kept", start: { date: DAY } },
    ],
  })
  await w.look()
  expect(w.of("Calendar")[0]).toBe(
    "google: Now's Calendar look read in Nms; calls list_events 1 (Nms); events 5; lines 1; dropped id 1, start 1, cancelled 1, object 1; keys [events]",
  )
})

/** Every string anywhere in `value`. */
const stringsIn = (value: unknown): ReadonlyArray<string> =>
  typeof value === "string" ? [value]
  : Array.isArray(value) ? value.flatMap(stringsIn)
  : typeof value === "object" && value !== null ? Object.values(value).flatMap(stringsIn)
  : []

/** Every key anywhere in `value`. */
const keysIn = (value: unknown): ReadonlyArray<string> =>
  Array.isArray(value) ? value.flatMap(keysIn)
  : typeof value === "object" && value !== null ? Object.entries(value).flatMap(([key, held]) => [key, ...keysIn(held)])
  : []

/** What the log may name although Google's answer holds it too: Google's
 *  names for why it left mail out, an event's `cancelled` status, and counts. */
const NAMED: Readonly<Record<string, true>> = { SPAM: true, cancelled: true }

/** The keys Google's pages name that a line may print (and `text`, olai's
 *  own); every other key, at any depth, is swept for. */
const PAGE_NAMES: Readonly<Record<string, true>> = Object.fromEntries([
  "threads", "nextPageToken", "resultCountEstimate", "omittedContent", "omittedReasonCounts", "reason", "omittedCount", "text",
  "id", "messages", "viewUrl", "messageCount",
  "summary", "description", "updated", "timeZone", "accessRole", "defaultReminders", "events", "start", "status",
].map((name) => [name, true]))

/** Whether `word` stands in `line` as a word of its own. */
const standsIn = (line: string, word: string): boolean =>
  new RegExp(`(^|[^A-Za-z0-9_])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^A-Za-z0-9_])`).test(line)

test("the sweep: no log line holds a word Google gave, a key its pages do not name, a question, a refusal's sentence or the account's address", () => {
  expect(LOGGED.length).toBeGreaterThan(20)
  const words = [...new Set(stringsIn(GIVEN))].filter((word) => word.trim() !== "" && !/^\d+$/.test(word) && !Object.hasOwn(NAMED, word))
  const keys = [...new Set(keysIn(GIVEN))].filter((key) => !Object.hasOwn(PAGE_NAMES, key) && !/^\d+$/.test(key))
  expect(words).toContain(ADDRESS)
  expect(keys).toContain("hidden.sender@example.org")
  expect(keys).toContain("a hidden subject line")
  for (const line of LOGGED) {
    for (const word of words) expect(line).not.toContain(word)
    for (const key of keys) expect(standsIn(line, key)).toBe(false)
  }
})
