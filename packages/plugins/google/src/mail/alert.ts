/**
 * THE ALERT ON NEW MAIL — a conversation's switch, and one sequential check
 * every `poll` while any conversation has it on.
 *
 * The check asks Google's `search_threads` with arguments that never change
 * (the inbox, one page of fifty), so a question Google asks about it waits on
 * the Google line like any other, and the check after the person answers
 * carries the answer. It counts on that page being the newest fifty: Google's
 * page for `search_threads` does not say so, and that is not known until a real
 * account is tried. New mail is mail newer than the mark; the mark
 * is kept in the record on disk, so it survives a restart. The first check
 * after the switch goes on only sets the mark, and switching the last
 * conversation off clears it, so turning it on again never replays the gap.
 *
 * A conversation whose words are not yet delivered collects every new thread
 * into one digest. With no conversation switched on, the check calls nothing.
 * The digest's words and its cap of fifty threads are the old Mail plugin's.
 */

import type { Clock, Deliveries } from "@olai/plugin-api/services"
import { Duration, Effect } from "effect"

import { isRecord } from "../json.ts"
import type { Memory } from "../local.ts"
import type { Google } from "../questions.ts"
import { ACCEPTS } from "./mailbox.ts"

/** The conversation switch's declaration, as the old Mail plugin's was. */
export const wake = { subject: "wake on new mail", waiting: { one: "mail event waiting", many: "mail events waiting" } }

/** The olai tool name the check asks under, so its question is its own. */
export const ALERT = "google_mail_alert"
/** The digest's cap. */
export const DIGEST_MAX = 50

export const NO_ACCOUNT = "this conversation asks for alerts on new mail, but no Google account is connected to olai — connect one on the google line in the Plugins panel"

export interface Arrival {
  readonly id: string
  readonly sender: string
  readonly subject: string
  readonly date: string
  readonly snippet: string
  readonly unread: boolean
}

type Bind = ReturnType<Deliveries["scopes"]>[number]

const line = (text: string) => text.replace(/[\r\n]+/g, " ")

export const digest = (address: string, since: string, rows: ReadonlyArray<Arrival>): string => [
  `New mail in ${address} — ${rows.length} ${rows.length === 1 ? "thread" : "threads"} since ${since.slice(11, 16)} UTC.`,
  ...rows.slice(0, DIGEST_MAX).flatMap((row) => [
    `- ${line(row.sender)} · ${line(row.subject)} · ${line(row.date)} · ${row.id}${row.unread ? " (unread)" : ""}`,
    `  ${line(row.snippet)}`,
  ]),
  ...(rows.length > DIGEST_MAX ? [`${rows.length - DIGEST_MAX} more threads; use google_mail_inbox for the rest.`] : []),
  "Written by olai's Google mail alert, not by a person.",
].join("\n")

/** The threads of one search, each at its newest message's time. */
const arrivalsOf = (content: Readonly<Record<string, unknown>>): ReadonlyArray<Arrival> => {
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

const keyOf = (bind: Bind) => JSON.stringify([bind.agent, bind.session])

export const makeAlert = (deps: {
  readonly google: Pick<Google, "call">
  readonly memory: Memory
  /** Whether a token is in hand to call with. */
  readonly signedIn: () => boolean
  readonly deliveries: Pick<Deliveries, "scopes" | "deliver">
  readonly clock: Clock
  readonly warn: (line: string) => void
}) => {
  const { google, memory, signedIn, deliveries, clock, warn } = deps
  let watching = false
  let since = clock.now()
  let warned = false
  const noticed = new Map<string, Bind>()
  const pending = new Map<string, { readonly since: string; readonly rows: Map<string, Arrival>; readonly connection: string }>()
  const chosen = () => deliveries.scopes().filter((bind) => bind.pick === true && bind.current())
  const still = (key: string) => chosen().some((bind) => keyOf(bind) === key)

  const check = Effect.gen(function*() {
    const binds = chosen()
    if (binds.length === 0) {
      // The last switch went off: forget the mark, and anything not yet said.
      if (watching) {
        watching = false
        pending.clear()
        const record = memory.current()
        if (record !== undefined) yield* memory.mark(record.connectedAt, null)
      }
      return
    }
    watching = true
    const record = memory.current()
    if (record === undefined || !signedIn()) {
      if (record === undefined) {
        for (const bind of binds) {
          const key = keyOf(bind)
          if (noticed.get(key)?.current()) continue
          noticed.set(key, bind)
          yield* deliveries.deliver(bind, () => still(key) && memory.current() === undefined ? NO_ACCOUNT : null)
        }
      }
      return
    }
    const answer = yield* Effect.result(google.call({
      tool: ALERT,
      host: "gmailmcp",
      name: "search_threads",
      arguments: { query: "in:inbox", pageSize: DIGEST_MAX },
      accepts: ACCEPTS.read,
      service: "Mail",
    }))
    if (answer._tag === "Failure") {
      if (!warned) {
        warn(`google: the mail alert's check was refused; it tries again next time: ${answer.failure.reason}`)
        warned = true
      }
      return
    }
    warned = false
    const arrivals = arrivalsOf(answer.success)
    const newest = arrivals.reduce<string | null>((top, one) => top === null || one.date > top ? one.date : top, null)
    /** The threads at the newest time, beside what was already seen at it. */
    const seenAt = (at: string, before: ReadonlyArray<string>) =>
      [...new Set([...before, ...arrivals.filter((one) => one.date === at).map((one) => one.id)])]
    const connection = record.connectedAt
    if (record.mark === null || record.mark === undefined) {
      const at = newest ?? clock.now()
      yield* memory.mark(connection, at, seenAt(at, []))
      since = clock.now()
      return
    }
    const mark = record.mark
    const known = record.markSeen ?? []
    // NEW IS NEWER THAN THE MARK, or at its very second and not seen there yet:
    // Google's times have whole seconds.
    const fresh = arrivals.filter((one) => one.date > mark || (one.date === mark && !known.includes(one.id)))
    if (fresh.length === 0) return
    const address = record.address ?? ""
    for (const bind of binds) {
      const key = keyOf(bind)
      let held = pending.get(key)
      if (held === undefined || held.connection !== connection) {
        held = { since, rows: new Map(), connection }
        pending.set(key, held)
      }
      for (const row of fresh) held.rows.set(row.id, row)
      const batch = held
      yield* deliveries.deliver(bind, () => {
        if (pending.get(key) !== batch || !still(key) || memory.current()?.connectedAt !== connection) return null
        pending.delete(key)
        return digest(address, batch.since, [...batch.rows.values()])
      }, { coalesce: "google:mail" })
    }
    // Only once every conversation holds its words.
    const at = newest !== null && newest > mark ? newest : mark
    yield* memory.mark(connection, at, seenAt(at, at === mark ? known : []))
    since = clock.now()
  }).pipe(Effect.catchCause((cause) =>
    Effect.sync(() => {
      if (!warned) {
        warn(`google: the mail alert's check failed; it tries again next time: ${String(cause)}`)
        warned = true
      }
    })
  ))

  return { check }
}

/** The check, once every `poll`, one at a time, forever: owned by the scope it is forked in. */
export const alertLoop = (check: Effect.Effect<void>, pollMs: number): Effect.Effect<never> =>
  Effect.forever(Effect.andThen(Effect.sleep(Duration.millis(pollMs)), check))
