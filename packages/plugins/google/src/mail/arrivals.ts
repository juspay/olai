/**
 * A SEARCH'S THREADS, AS OLAI READS THEM — each at its newest message: who
 * sent it, its subject, when, Google's short preview and whether it is
 * unread. The alert on new mail (`./alert.ts`) and Now's Mail list
 * (`./now.ts`) read a `search_threads` answer this one way.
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

/** The threads of one search, each at its newest message's time. */
export const arrivalsOf = (content: Readonly<Record<string, unknown>>): ReadonlyArray<Arrival> => {
  const threads = Array.isArray(content["threads"]) ? content["threads"].filter(isRecord) : []
  return threads.flatMap((thread) => {
    const messages = (Array.isArray(thread["messages"]) ? thread["messages"] : []).filter(isRecord)
    const dated = messages.filter((one) => typeof one["date"] === "string").sort((a, b) => String(b["date"]).localeCompare(String(a["date"])))
    const newest = dated[0]
    if (typeof thread["id"] !== "string" || newest === undefined) return []
    const text = (key: string) => typeof newest[key] === "string" ? newest[key] : ""
    const labels = Array.isArray(newest["labelIds"]) ? newest["labelIds"] : []
    return [{ id: thread["id"], sender: text("sender"), subject: text("subject"), date: text("date"), snippet: text("snippet"), unread: labels.includes("UNREAD") }]
  })
}
