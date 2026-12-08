/**
 * NOW'S MAIL LIST — the newest unread threads in the inbox, one line each, and
 * the start of each one's newest message for the agent that sorts the page.
 *
 * One look is one `search_threads` (`in:inbox is:unread`, {@link MAIL_PAGE} a
 * page; a page that holds no thread but names the next is followed, at most
 * {@link MAIL_PAGES} pages), then a `get_thread` of each thread whose text is
 * not held yet, one after another, with the arguments an agent's
 * `google_mail_thread` sends. A thread's text is kept by thread and its newest
 * date, and read again only when that date moves. A thread with no text held
 * carries Google's short preview instead.
 *
 * THE ANSWER IS READ AS GOOGLE'S PAGE PROMISES IT (`./arrivals.ts`). What
 * cannot be read is said, never dropped: an answer that is not that page makes
 * the list one `notice` line, threads olai cannot read are counted in one, a
 * look that stops with no mail read while Google names a next page says so in
 * one, and mail Google's filters left out is counted in a quiet one
 * ({@link MAIL_SAID}). Unreadable threads, an answer that is not the page and
 * keys the page does not name are one WARN, said again only after a look that
 * reads cleanly, in the names and counts `../named.ts` allows.
 *
 * GOOGLE'S QUESTION, ONE AT A TIME, asked under the tool name
 * {@link NOW_MAIL}, which is also the look's name to the questions
 * (`../questions.ts`, `Asking.look`), so what became of it is learned, never
 * guessed:
 *
 *   - a read Google asks about ends the look's reading of text: the question
 *     waits on the Google line, and that thread shows its preview;
 *   - while it waits unanswered, no text is read at all;
 *   - once it is answered, that thread is read first, carrying the choice,
 *     unless a conversation was told to repeat that call: then the look waits
 *     for that conversation's call to carry it;
 *   - carried by somebody else's call, Now goes on reading;
 *   - **Don't allow** (a refusal of that call after Now carried a choice), or
 *     the question dismissed, ends asking for this connection: previews from
 *     then on;
 *   - the thread asked about leaving the inbox's unread mail (read in Gmail,
 *     say) ends Now's wait on it, and the question goes unless a conversation
 *     waits on it too;
 *   - a refusal of everything (no account, Google out of reach) ends only this
 *     look's reading of text.
 *
 * All of it is the connection's (`../connection.ts`), so Disconnect forgets the
 * texts and the question with the readings.
 */

import type { AttentionItem, AttentionReading } from "@olai/plugin-api/services"
import { Effect } from "effect"

import type { Held } from "../connection.ts"
import type { NowList, Trace } from "../now.ts"
import { choiceSaid } from "../named.ts"
import { type Google, type Met, metAgain, type Refused } from "../questions.ts"
import { messagesOf, newestOf, type SearchPage, searchPageOf } from "./arrivals.ts"
import { mail } from "./index.ts"
import { ACCEPTS } from "./mailbox.ts"
import { capped, wholeThread } from "./tools.ts"

/** The olai tool name Now's own calls go under, so its question is its own. */
export const NOW_MAIL = "google_now_mail"
/** How many unread threads the list holds. */
export const MAIL_PAGE = 20
/** How many search pages one look reads, when Google answers pages that hold
 *  no thread but name a next one. */
export const MAIL_PAGES = 5
/** The list's last line when Google holds more unread mail than that. */
export const MORE_MAIL = "More unread mail is in Gmail"
/** Gmail's page of the inbox's unread mail, which the list's last line opens.
 *  It names no account: the connection can change under one registration. */
export const INBOX_PAGE = "https://mail.google.com/mail/#search/in%3Ainbox+is%3Aunread"

/** WHAT THE LIST SAYS OF MAIL IT COULD NOT SHOW, counts only. */
export const MAIL_SAID = {
  /** Google's answer is not the page Google describes. */
  answer: "olai cannot read Google's answer about your unread mail: it is all in Gmail.",
  /** Threads in the answer with no id or no message. */
  threads: (count: number): string => `${count} unread ${count === 1 ? "mail" : "mails"} olai cannot read ${count === 1 ? "is" : "are"} in Gmail.`,
  /** Threads Google's own filters left out. */
  omitted: (count: number): string => `Google left out ${count} ${count === 1 ? "mail" : "mails"} its filters held back.`,
  /** The look stopped with no mail read while Google still named a next page. */
  unread: "There is unread mail in Gmail that olai did not read.",
} as const

/** A thread's text as read at its newest date; `null` when the newest message
 *  has no plain text, or Google refused that thread's read itself. */
interface Kept {
  readonly date: string | undefined
  readonly text: string | null
}

/** What the list holds for one connection. */
export interface MailHeld {
  readonly texts: Map<string, Kept>
  /** Now's own question waiting on the Google line, and the thread it is about. */
  asked: { readonly id: string; readonly thread: string } | null
  /** Asking ended for this connection: no text is read any more. */
  stopped: boolean
  /** The question the inbox search last met. */
  readonly searched: Met
  /** The last warning of an answer olai could not read, until a look reads cleanly. */
  warned: string | null
}

export const mailHeld = (): MailHeld => ({ texts: new Map(), asked: null, stopped: false, searched: { question: null }, warned: null })

/** Gmail's own page of a thread, under the connected address. */
export const threadPage = (address: string | undefined, thread: string): string =>
  `https://mail.google.com/mail/u/${encodeURIComponent(address ?? "0")}/#inbox/${encodeURIComponent(thread)}`

/** The newest message's plain text, or `null`. */
const textOf = (thread: Readonly<Record<string, unknown>>): string | null => {
  const messages = messagesOf(thread)
  const text = (newestOf(messages) ?? messages.at(-1))?.["plaintextBody"]
  return typeof text === "string" && text.trim() !== "" ? capped(text) : null
}

export const mailLook = (deps: {
  readonly google: Pick<Google, "call" | "fate" | "chosen" | "leave">
  /** This connection's own, made on first use. */
  readonly held: () => MailHeld
  readonly address: () => string | undefined
  /** Says one line in the service's log, at WARN. */
  readonly warn: (line: string) => void
}) =>
(_day: string, trace: Trace): Effect.Effect<AttentionReading, Refused> =>
  Effect.gen(function*() {
    const { google } = deps
    const mine = deps.held()
    const ask = (name: string, args: Readonly<Record<string, unknown>>) =>
      trace.call(name, google.call({ tool: NOW_MAIL, look: NOW_MAIL, host: mail.host, name, arguments: args, accepts: ACCEPTS.read, service: mail.label }))
    /** Leave Now's question about a thread, and say so. */
    const leave = (id: string): void => {
      google.leave(NOW_MAIL, id)
      trace.question("left its question")
    }
    /** Asking ends for this connection, and is said. */
    const stop = (): void => {
      mine.stopped = true
      trace.question("ended asking")
    }
    /** An answer olai could not read, said once while it stays the same. */
    const warnOnce = (said: string | null): void => {
      if (said !== null && said !== mine.warned) deps.warn(said)
      mine.warned = said
    }
    /** ONE READ OF A THREAD'S TEXT, one after another, and what it leaves:
     *  the text kept, Now's question, or asking ended. Answers whether the
     *  look reads on. A refusal of the call itself is that thread's alone,
     *  except after a choice, where it is **Don't allow**. */
    const read = (thread: string, chosen: boolean) =>
      Effect.map(Effect.result(ask("get_thread", wholeThread(thread))), (answer): boolean => {
        const date = dateOf.get(thread)
        if (answer._tag === "Success") {
          const text = textOf(answer.success)
          trace.tally("texts", text === null ? "no plain text" : "read")
          if (dateOf.has(thread)) mine.texts.set(thread, { date, text })
          return true
        }
        if (answer.failure.question !== undefined) {
          mine.asked = { id: answer.failure.question, thread }
          return false
        }
        if (answer.failure.about !== "call") return false
        if (chosen) {
          stop()
          return false
        }
        if (dateOf.has(thread)) mine.texts.set(thread, { date, text: null })
        return true
      })

    // THE SEARCH, page by page while a page holds no thread but names the
    // next, as Google's page asks, and at most MAIL_PAGES of them.
    const search = (pageToken?: string) =>
      ask("search_threads", { query: "in:inbox is:unread", pageSize: MAIL_PAGE, ...(pageToken === undefined ? {} : { pageToken }) })
    /** One page, read and counted. */
    const counted = (content: Readonly<Record<string, unknown>>): SearchPage => {
      const one = searchPageOf(content)
      trace.count("pages")
      trace.keys(one.keys)
      for (const [reason, count] of Object.entries(one.omitted)) trace.tally("omitted", reason, count)
      return one
    }
    let page = counted(yield* metAgain(google, NOW_MAIL, mine.searched, trace.question)(search()))
    let omitted = Object.values(page.omitted).reduce((sum, one) => sum + one, 0)
    for (let pages = 1; page.expected && page.threads === 0 && page.next !== undefined && pages < MAIL_PAGES; pages++) {
      page = counted(yield* search(page.next))
      omitted += Object.values(page.omitted).reduce((sum, one) => sum + one, 0)
    }
    if (page.next !== undefined) trace.count("next page left unread")
    if (!page.expected) {
      warnOnce(`google: Now's Mail list could not read Google's answer to its inbox search: its keys are [${page.keys.join(", ")}], not the page Google describes`)
      return { items: [{ id: "unreadable", label: MAIL_SAID.answer, tone: "notice" }] }
    }
    const lacking = Object.entries(page.unreadable)
    const unreadable = lacking.reduce((sum, [, count]) => sum + count, 0)
    // WHAT COULD NOT BE READ, in counts and the names `../named.ts` allows.
    const unread = [
      ...(unreadable === 0 ? [] : [`${unreadable} of ${page.threads} threads it could not read, lacking ${lacking.map(([what, count]) => `${what} ${count}`).join(", ")}; their keys [${page.unreadableKeys.join(", ")}]`]),
      ...(page.unknown === 0 ? [] : [`${page.unknown} ${page.unknown === 1 ? "key" : "keys"} Google's page does not name`]),
    ]
    warnOnce(unread.length === 0 ? null : `google: Now's Mail list could not read all of Google's answer to its inbox search: ${unread.join("; ")}; the answer's keys [${page.keys.join(", ")}]`)
    trace.count("threads", page.threads)
    for (const [what, count] of lacking) trace.tally("dropped", what, count)
    const threads = [...page.found].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).slice(0, MAIL_PAGE)
    trace.count("lines", threads.length)
    const dateOf = new Map(threads.map((one) => [one.id, one.date]))
    for (const id of mine.texts.keys()) if (!dateOf.has(id)) mine.texts.delete(id)

    /** Whether the look may go on reading text. */
    let reading = !mine.stopped
    // NOW'S QUESTION, by what became of it: its thread gone from the list,
    // Now stops waiting; still unanswered, nothing is read; answered, its
    // thread goes first; carried by another's call, reading goes on;
    // dismissed, asking ends.
    const asked = mine.asked
    if (reading && asked !== null) {
      const fate = dateOf.has(asked.thread) ? google.fate(asked.id) : "gone"
      trace.question(`learned its question is ${fate}${fate === "chosen" ? ` (${choiceSaid(google.chosen(asked.id) ?? "")})` : ""}`)
      if (fate === "waiting") {
        reading = false
      } else if (fate === "chosen") {
        reading = yield* read(asked.thread, true)
        // Carried, or refused: Now's wait on this question is over unless the
        // read met it again, still waiting on a conversation's own call.
        if (mine.asked === asked) mine.asked = null
        if (mine.asked?.id !== asked.id) leave(asked.id)
      } else {
        mine.asked = null
        leave(asked.id)
        if (fate === "dismissed") {
          stop()
          reading = false
        }
      }
    }
    for (const thread of threads) {
      if (!reading) break
      const kept = mine.texts.get(thread.id)
      if (kept === undefined || kept.date !== thread.date) reading = yield* read(thread.id, false)
      else trace.tally("texts", "held")
    }

    const address = deps.address()
    const items = threads.map((thread): AttentionItem => {
      const kept = mine.texts.get(thread.id)
      const body = (kept !== undefined && kept.date === thread.date ? kept.text : null) ?? (thread.snippet === "" ? undefined : thread.snippet)
      return {
        id: thread.id,
        label: thread.subject === "" ? "(no subject)" : thread.subject,
        ...(thread.sender === "" ? {} : { detail: thread.sender }),
        ...(thread.date === undefined || thread.date === "" ? {} : { at: thread.date }),
        href: threadPage(address, thread.id),
        ...(body === undefined ? {} : { body }),
      }
    })
    // WHAT COULD NOT BE SHOWN, said in counts above the mail it could, and
    // mail Google still holds when the look stopped before reading any.
    const said: ReadonlyArray<AttentionItem> = [
      ...(unreadable === 0 ? [] : [{ id: "unreadable", label: MAIL_SAID.threads(unreadable), tone: "notice" as const }]),
      ...(threads.length === 0 && page.next !== undefined ? [{ id: "not-read", label: MAIL_SAID.unread, tone: "notice" as const }] : []),
      ...(omitted === 0 ? [] : [{ id: "omitted", label: MAIL_SAID.omitted(omitted), tone: "quiet" as const }]),
    ]
    return { items: [...said, ...items], ...(page.next === undefined || threads.length === 0 ? {} : { rest: MORE_MAIL }) }
  })

/** NOW'S MAIL LIST, as `../now.ts` takes a list: its name, heading, order,
 *  the page its last line opens, and the look over this connection's own. */
export const mailList = (deps: {
  readonly google: Pick<Google, "call" | "fate" | "chosen" | "leave">
  readonly held: Held
  readonly address: () => string | undefined
  readonly warn: (line: string) => void
}): NowList => ({
  list: "mail",
  said: mail.label,
  order: 30,
  href: INBOX_PAGE,
  asks: NOW_MAIL,
  look: mailLook({ google: deps.google, held: () => deps.held.get("now.mail.held", mailHeld), address: deps.address, warn: deps.warn }),
})
