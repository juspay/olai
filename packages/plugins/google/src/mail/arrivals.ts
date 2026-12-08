/**
 * A SEARCH'S THREADS, AS OLAI READS THEM — each at its newest message: who
 * sent it, its subject, when, Google's short preview and whether it is
 * unread. The alert on new mail (`./alert.ts`) and Now's Mail list
 * (`./now.ts`) read a `search_threads` answer this one way, and a thread's
 * newest message ({@link newestOf}) the same way.
 *
 * READ AS GOOGLE'S PAGE PROMISES IT (`search_threads` in the Gmail MCP
 * reference), and no stricter: the answer holds at most `threads`,
 * `nextPageToken`, `resultCountEstimate` and `omittedContent`, and `{}` is no
 * mail. A thread is a line when it has an `id` and at least one message; the
 * page marks no field of a message as always there, so a line without a
 * `date` has no time. A page may hold no thread while `nextPageToken` is set.
 * `omittedContent` counts what Google's own filters left out, by reason.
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

/** A thread as a line: an {@link Arrival} whose time may be missing. */
export type Found = Omit<Arrival, "date"> & { readonly date: string | undefined }

/** The keys Google's page gives a search answer. */
const PAGE_KEYS: Readonly<Record<string, true>> = { threads: true, nextPageToken: true, resultCountEstimate: true, omittedContent: true }

/** ONE SEARCH ANSWER, AS OLAI READ IT: key names and counts beside the lines,
 *  none of the answer's own words but the lines themselves. */
export interface SearchPage {
  /** The answer's key names, as Google gave them. */
  readonly keys: ReadonlyArray<string>
  /** `false` when the answer is not the page Google promises: a key it does
   *  not name (such as the `text` a prose answer is read as), or `threads`
   *  that is no list. */
  readonly expected: boolean
  /** How many threads the answer held, readable or not. */
  readonly threads: number
  /** The threads olai can show, newest message first in each. */
  readonly found: ReadonlyArray<Found>
  /** The threads olai cannot show, by what they lack: `object` (not one),
   *  `id`, `messages`. */
  readonly unreadable: Readonly<Record<string, number>>
  /** The key names the unreadable threads carry. */
  readonly unreadableKeys: ReadonlyArray<string>
  /** How many threads Google's own filters left out, by Google's reason name. */
  readonly omitted: Readonly<Record<string, number>>
  /** The next page's token, when Google says there is one. */
  readonly next: string | undefined
}

/** A thread's messages as Google answers them. */
export const messagesOf = (thread: Readonly<Record<string, unknown>>): ReadonlyArray<Readonly<Record<string, unknown>>> =>
  (Array.isArray(thread["messages"]) ? thread["messages"] : []).filter(isRecord)

/** The newest of `messages` that carries a date, or `undefined`. */
export const newestOf = (messages: ReadonlyArray<Readonly<Record<string, unknown>>>): Readonly<Record<string, unknown>> | undefined =>
  messages.filter((one) => typeof one["date"] === "string").sort((a, b) => String(b["date"]).localeCompare(String(a["date"])))[0]

/** Add one to `what` in a count by name. */
const counted = (count: Record<string, number>, what: string, by = 1): void => {
  count[what] = (count[what] ?? 0) + by
}

/** Google's counts of what its filters left out, by reason. */
const omittedOf = (summary: unknown): Readonly<Record<string, number>> => {
  const counts: Record<string, number> = {}
  const reasons = isRecord(summary) && Array.isArray(summary["omittedReasonCounts"]) ? summary["omittedReasonCounts"] : []
  for (const one of reasons) {
    if (!isRecord(one) || typeof one["omittedCount"] !== "number") continue
    counted(counts, typeof one["reason"] === "string" ? one["reason"] : "OMISSION_REASON_UNSPECIFIED", one["omittedCount"])
  }
  return counts
}

/** One search answer, read. */
export const searchPageOf = (content: Readonly<Record<string, unknown>>): SearchPage => {
  const keys = Object.keys(content)
  const listed = content["threads"]
  const threads: ReadonlyArray<unknown> = Array.isArray(listed) ? listed : []
  const unreadable: Record<string, number> = {}
  const unreadableKeys = new Set<string>()
  const found = threads.flatMap((thread): ReadonlyArray<Found> => {
    if (!isRecord(thread)) {
      counted(unreadable, "object")
      return []
    }
    const messages = messagesOf(thread)
    const lacks = typeof thread["id"] !== "string" ? "id" : messages.length === 0 ? "messages" : undefined
    if (lacks !== undefined) {
      counted(unreadable, lacks)
      for (const key of Object.keys(thread)) unreadableKeys.add(key)
      return []
    }
    const newest = newestOf(messages) ?? messages.at(-1)!
    const text = (key: string) => typeof newest[key] === "string" ? newest[key] : ""
    const labels = Array.isArray(newest["labelIds"]) ? newest["labelIds"] : []
    return [{
      id: thread["id"] as string,
      sender: text("sender"),
      subject: text("subject"),
      date: typeof newest["date"] === "string" ? newest["date"] : undefined,
      snippet: text("snippet"),
      unread: labels.includes("UNREAD"),
    }]
  })
  return {
    keys,
    expected: keys.every((key) => Object.hasOwn(PAGE_KEYS, key)) && (listed === undefined || Array.isArray(listed)),
    threads: threads.length,
    found,
    unreadable,
    unreadableKeys: [...unreadableKeys].sort(),
    omitted: omittedOf(content["omittedContent"]),
    next: typeof content["nextPageToken"] === "string" && content["nextPageToken"] !== "" ? content["nextPageToken"] : undefined,
  }
}

/** The threads of one search with a dated message, each at its newest dated
 *  message: the alert's reading, which counts new mail by its time. */
export const arrivalsOf = (content: Readonly<Record<string, unknown>>): ReadonlyArray<Arrival> =>
  searchPageOf(content).found.flatMap((one) => one.date === undefined ? [] : [{ ...one, date: one.date }])
