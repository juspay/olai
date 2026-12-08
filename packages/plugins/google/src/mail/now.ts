/**
 * NOW'S MAIL LIST — the newest unread threads in the inbox, one line each, and
 * the start of each one's newest message for the agent that sorts the page.
 *
 * One look is one `search_threads` (`in:inbox is:unread`, {@link MAIL_PAGE} a
 * page), then a `get_thread` of each thread whose text is not held yet, one
 * after another, with the arguments an agent's `google_mail_thread` sends. A
 * thread's text is kept by thread and its newest date, and read again only
 * when that date moves. A thread with no text held carries Google's short
 * preview instead.
 *
 * GOOGLE'S QUESTION, ONE AT A TIME, asked under the tool name
 * {@link NOW_MAIL}:
 *
 *   - a read Google asks about ends the look's reading of text: the question
 *     waits on the Google line, and that thread shows its preview;
 *   - while it waits unanswered, no text is read at all;
 *   - once it is answered, that thread is read first, carrying the choice;
 *   - **Don't allow** (a refusal of that call after a choice), or the question
 *     dismissed, ends asking for this connection: previews from then on;
 *   - a refusal of everything (no account, Google out of reach) ends only this
 *     look's reading of text.
 *
 * All of it is the connection's (`../connection.ts`), so Disconnect forgets the
 * texts and the question with the readings.
 */

import type { AttentionItem, AttentionReading } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { isRecord } from "../json.ts"
import type { Google, Refused } from "../questions.ts"
import { arrivalsOf } from "./arrivals.ts"
import { mail } from "./index.ts"
import { ACCEPTS } from "./mailbox.ts"
import { capped } from "./tools.ts"

/** The olai tool name Now's own calls go under, so its question is its own. */
export const NOW_MAIL = "google_now_mail"
/** How many unread threads the list holds. */
export const MAIL_PAGE = 20
/** The list's last line when Google holds more unread mail than that. */
export const MORE_MAIL = "More unread mail is in Gmail"

/** A thread's text as read at its newest date; `null` when the newest message
 *  has no plain text, or Google refused that thread's read itself. */
interface Kept {
  readonly date: string
  readonly text: string | null
}

/** What the list holds for one connection. */
export interface MailHeld {
  readonly texts: Map<string, Kept>
  /** Now's own question waiting on the Google line, and the thread it is about. */
  asked: { readonly id: string; readonly thread: string } | null
  /** Asking ended for this connection: no text is read any more. */
  stopped: boolean
}

export const mailHeld = (): MailHeld => ({ texts: new Map(), asked: null, stopped: false })

/** Gmail's own page of a thread, under the connected address. */
export const threadPage = (address: string | undefined, thread: string): string =>
  `https://mail.google.com/mail/u/${encodeURIComponent(address ?? "0")}/#inbox/${encodeURIComponent(thread)}`

/** The newest message's plain text, or `null`. */
const textOf = (thread: Readonly<Record<string, unknown>>): string | null => {
  const messages = (Array.isArray(thread["messages"]) ? thread["messages"] : []).filter(isRecord)
  const newest = messages
    .filter((one) => typeof one["date"] === "string")
    .sort((a, b) => String(b["date"]).localeCompare(String(a["date"])))[0] ?? messages.at(-1)
  const text = newest?.["plaintextBody"]
  return typeof text === "string" && text.trim() !== "" ? capped(text) : null
}

export const mailLook = (deps: {
  readonly google: Pick<Google, "call" | "current">
  /** This connection's own, made on first use. */
  readonly held: () => MailHeld
  readonly address: () => string | undefined
}) =>
(_day: string): Effect.Effect<AttentionReading, Refused> =>
  Effect.gen(function*() {
    const { google } = deps
    const mine = deps.held()
    const ask = (name: string, args: Readonly<Record<string, unknown>>) =>
      google.call({ tool: NOW_MAIL, host: mail.host, name, arguments: args, accepts: ACCEPTS.read, service: mail.label })
    /** ONE READ OF A THREAD'S TEXT, one after another, and what it leaves:
     *  the text kept, Now's question, or asking ended. Answers whether the
     *  look reads on. A refusal of the call itself is that thread's alone,
     *  except after a choice, where it is **Don't allow**. */
    const read = (thread: string, chosen: boolean) =>
      Effect.map(Effect.result(ask("get_thread", { threadId: thread, messageFormat: "FULL_CONTENT" })), (answer): boolean => {
        const date = dateOf.get(thread)
        if (answer._tag === "Success") {
          if (date !== undefined) mine.texts.set(thread, { date, text: textOf(answer.success) })
          return true
        }
        if (answer.failure.question !== undefined) {
          mine.asked = { id: answer.failure.question, thread }
          return false
        }
        if (answer.failure.about !== "call") return false
        if (chosen) {
          mine.stopped = true
          return false
        }
        if (date !== undefined) mine.texts.set(thread, { date, text: null })
        return true
      })

    const found = yield* ask("search_threads", { query: "in:inbox is:unread", pageSize: MAIL_PAGE })
    const threads = [...arrivalsOf(found)].sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAIL_PAGE)
    const dateOf = new Map(threads.map((one) => [one.id, one.date]))
    for (const id of mine.texts.keys()) if (!dateOf.has(id)) mine.texts.delete(id)

    /** Whether the look may go on reading text. */
    let reading = !mine.stopped
    // NOW'S QUESTION: still unanswered, nothing is read; answered, its thread
    // goes first and carries the choice; gone unanswered, asking ends.
    const asked = mine.asked
    if (reading && asked !== null) {
      const question = google.current().find((one) => one.id === asked.id)
      if (question === undefined) {
        mine.asked = null
        mine.stopped = true
        reading = false
      } else if (question.chosen === null) {
        reading = false
      } else {
        mine.asked = null
        reading = yield* read(asked.thread, true)
      }
    }
    for (const thread of threads) {
      if (!reading) break
      if (mine.texts.get(thread.id)?.date !== thread.date) reading = yield* read(thread.id, false)
    }

    const address = deps.address()
    const items = threads.map((thread): AttentionItem => {
      const kept = mine.texts.get(thread.id)
      const body = (kept?.date === thread.date ? kept.text : null) ?? (thread.snippet === "" ? undefined : thread.snippet)
      return {
        id: thread.id,
        label: thread.subject === "" ? "(no subject)" : thread.subject,
        ...(thread.sender === "" ? {} : { detail: thread.sender }),
        ...(thread.date === "" ? {} : { at: thread.date }),
        href: threadPage(address, thread.id),
        ...(body === undefined ? {} : { body }),
      }
    })
    return { items, ...(typeof found["nextPageToken"] === "string" ? { rest: MORE_MAIL } : {}) }
  })
