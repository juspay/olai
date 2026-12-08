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
import type { NowList } from "../now.ts"
import { type Google, type Met, metAgain, type Refused } from "../questions.ts"
import { arrivalsOf, messagesOf, newestOf } from "./arrivals.ts"
import { mail } from "./index.ts"
import { ACCEPTS } from "./mailbox.ts"
import { capped, wholeThread } from "./tools.ts"

/** The olai tool name Now's own calls go under, so its question is its own. */
export const NOW_MAIL = "google_now_mail"
/** How many unread threads the list holds. */
export const MAIL_PAGE = 20
/** The list's last line when Google holds more unread mail than that. */
export const MORE_MAIL = "More unread mail is in Gmail"
/** Gmail's page of the inbox's unread mail, which the list's last line opens.
 *  It names no account: the connection can change under one registration. */
export const INBOX_PAGE = "https://mail.google.com/mail/#search/in%3Ainbox+is%3Aunread"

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
  /** The question the inbox search last met. */
  readonly searched: Met
}

export const mailHeld = (): MailHeld => ({ texts: new Map(), asked: null, stopped: false, searched: { question: null } })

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
  readonly google: Pick<Google, "call" | "fate" | "leave">
  /** This connection's own, made on first use. */
  readonly held: () => MailHeld
  readonly address: () => string | undefined
}) =>
(_day: string): Effect.Effect<AttentionReading, Refused> =>
  Effect.gen(function*() {
    const { google } = deps
    const mine = deps.held()
    const ask = (name: string, args: Readonly<Record<string, unknown>>) =>
      google.call({ tool: NOW_MAIL, look: NOW_MAIL, host: mail.host, name, arguments: args, accepts: ACCEPTS.read, service: mail.label })
    /** ONE READ OF A THREAD'S TEXT, one after another, and what it leaves:
     *  the text kept, Now's question, or asking ended. Answers whether the
     *  look reads on. A refusal of the call itself is that thread's alone,
     *  except after a choice, where it is **Don't allow**. */
    const read = (thread: string, chosen: boolean) =>
      Effect.map(Effect.result(ask("get_thread", wholeThread(thread))), (answer): boolean => {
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

    const found = yield* metAgain(google, NOW_MAIL, mine.searched)(ask("search_threads", { query: "in:inbox is:unread", pageSize: MAIL_PAGE }))
    const threads = [...arrivalsOf(found)].sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAIL_PAGE)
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
      if (fate === "waiting") {
        reading = false
      } else if (fate === "chosen") {
        reading = yield* read(asked.thread, true)
        // Carried, or refused: Now's wait on this question is over unless the
        // read met it again, still waiting on a conversation's own call.
        if (mine.asked === asked) mine.asked = null
        if (mine.asked?.id !== asked.id) google.leave(NOW_MAIL, asked.id)
      } else {
        mine.asked = null
        google.leave(NOW_MAIL, asked.id)
        if (fate === "dismissed") {
          mine.stopped = true
          reading = false
        }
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

/** NOW'S MAIL LIST, as `../now.ts` takes a list: its name, heading, order,
 *  the page its last line opens, and the look over this connection's own. */
export const mailList = (deps: {
  readonly google: Pick<Google, "call" | "fate" | "leave">
  readonly held: Held
  readonly address: () => string | undefined
}): NowList => ({
  list: "mail",
  said: mail.label,
  order: 30,
  href: INBOX_PAGE,
  asks: NOW_MAIL,
  look: mailLook({ google: deps.google, held: () => deps.held.get("now.mail.held", mailHeld), address: deps.address }),
})
