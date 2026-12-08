/**
 * A SEARCH'S THREADS, AS OLAI READS THEM — each at its newest message: who
 * sent it, its subject, when, Google's short preview and whether it is
 * unread. The alert on new mail (`./alert.ts`) and Now's Mail list
 * (`./now.ts`) read a `search_threads` answer this one way, and a thread's
 * newest message ({@link newestOf}) the same way.
 */

import { isRecord } from "../json.ts"

export interface Arrival {
  readonly id: string
  readonly sender: string
  readonly subject: string
  readonly date: string
  readonly snippet: string
  readonly unread: boolean
}

/** A thread's messages as Google answers them. */
export const messagesOf = (thread: Readonly<Record<string, unknown>>): ReadonlyArray<Readonly<Record<string, unknown>>> =>
  (Array.isArray(thread["messages"]) ? thread["messages"] : []).filter(isRecord)

/** The newest of `messages` that carries a date, or `undefined`. */
export const newestOf = (messages: ReadonlyArray<Readonly<Record<string, unknown>>>): Readonly<Record<string, unknown>> | undefined =>
  messages.filter((one) => typeof one["date"] === "string").sort((a, b) => String(b["date"]).localeCompare(String(a["date"])))[0]

/** The threads of one search, each at its newest message's time. */
export const arrivalsOf = (content: Readonly<Record<string, unknown>>): ReadonlyArray<Arrival> => {
  const threads = Array.isArray(content["threads"]) ? content["threads"].filter(isRecord) : []
  return threads.flatMap((thread) => {
    const newest = newestOf(messagesOf(thread))
    if (typeof thread["id"] !== "string" || newest === undefined) return []
    const text = (key: string) => typeof newest[key] === "string" ? newest[key] : ""
    const labels = Array.isArray(newest["labelIds"]) ? newest["labelIds"] : []
    return [{ id: thread["id"], sender: text("sender"), subject: text("subject"), date: text("date"), snippet: text("snippet"), unread: labels.includes("UNREAD") }]
  })
}
