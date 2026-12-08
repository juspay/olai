/**
 * THE CALLS TO GOOGLE, AND GOOGLE'S QUESTIONS ANSWERED BY OLAI.
 *
 * Every call to Google passes through {@link Google.call}: an agent's tool
 * call, and the looks olai makes by itself, which are the alert on new mail
 * (`./mail/alert.ts`) and, with the `now` setting on, Now's Mail and Calendar
 * lists (`./now.ts`). Connecting, refreshing and idling make none.
 *
 * ## Google's question
 *
 * Google may answer a call with a question for the person (`resultType:
 * "input_required"`) instead of running it. Nobody is shown that question:
 * olai sends the same call again at once with Google's `requestState` and the
 * first of {@link ALLOWS} that Google offers, and each answer is one INFO line
 * in Google's names only, never a word of the question. A question offering
 * neither allow refuses the call in a sentence, and so does a second question
 * in reply to olai's answer. Nothing of a question is kept.
 *
 * ## Google refusing a service
 *
 * A 403 from a tool server (an MCP API the client's project has not enabled, a
 * quota) or from a Google API is about the service, not the call. It is kept
 * by server, in Google's own words, and published for the Google line, until a
 * call to that server is answered or the connection changes. Any other HTTP
 * failure (a 503, a 429, a malformed request) is that call's alone and leaves
 * nothing behind. Either way the call is refused with Google's words.
 *
 * ## Tokens
 *
 * The access token comes from the account machine. An answer of HTTP 401 is
 * one refresh and one repeat; a second 401 is a refusal.
 */

import { Effect, Semaphore } from "effect"

import type { AccountMachine } from "./account.ts"
import { answerOf, callRequest, contentOf, rejectedSaid, type Answer, type Choice, sentenceOf } from "./caller.ts"
import type { Google as Endpoints } from "./oauth.ts"
import { DEADLINE, DOWNLOAD, type Poster, sent, type Unreached } from "./post.ts"

import type { Account, ServerRefusal } from "./wire.ts"

/** How many calls to Google run at once; the rest wait their turn. */
export const CONCURRENT_CALLS = 4

/** What a call returns: Google's answer, read once ({@link contentOf}). */
export type Result = Readonly<Record<string, unknown>>

/** One tool call, as the tool hands it over. */
export interface Asking {
  /** The tool server's host label: `calendarmcp`. */
  readonly host: string
  /** Google's tool name: `create_event`. */
  readonly name: string
  readonly arguments: Readonly<Record<string, unknown>>
  /** The permissions Google's page says the tool accepts, any one of them. */
  readonly accepts: ReadonlyArray<string>
  /** The words the refusal uses for the service: `Calendar`. */
  readonly service: string
  /** A FILE'S BYTES: the request has {@link DOWNLOAD}, not thirty seconds, and
   *  running out of it is {@link SAID.slow}. */
  readonly download?: true
}

export const SAID = {
  noAccount: "No Google account is connected. The person connects one on the Google line in olai's Plugins panel.",
  /** Google asked, and offered neither choice olai answers with. */
  noAllow: "Google asked the person to confirm this call and offered no choice olai can answer with, so the call has not run.",
  /** Google asked again after olai answered. */
  askedAgain: "Google asked again after olai answered its question, so the call has not run.",
  expired: "Google did not accept olai's sign-in for this call. The person presses Reconnect on the Google line in olai's Plugins panel.",
  slow: "The file took longer than five minutes to arrive from Google, so olai stopped and saved nothing.",
} as const

/** A request with no whole answer, said: a download past its five minutes took
 *  too long, and anything else could not reach Google. */
const unreachedSaid = (unreached: Unreached, download: true | undefined): string =>
  unreached.late && download ? SAID.slow : `Google could not be reached: ${unreached.reason}`

/** WHY NO CALL CAN BE MADE, from the account's own reading, so a tool says what
 *  the Google line says: no account, a sign-in Google stopped accepting (its
 *  own reason, and Reconnect), or a wait while olai tries again by itself. */
export const unusable = (account: Account): string => {
  const why = account.reason === null ? "" : ` (${account.reason})`
  if (account.status === "absent") return SAID.noAccount
  if (account.status === "fault" && !account.retrying) {
    return `Google stopped accepting olai's sign-in${why}. The person presses Reconnect on the Google line in olai's Plugins panel.`
  }
  return `Google cannot be reached right now${why}, and olai is trying again by itself. Make the same call again in a while.`
}

/** The sentence for a permission Google did not grant. */
export const notGranted = (service: string): string =>
  `Google did not grant olai the permission ${service} needs. The person presses Reconnect on the Google line in olai's Plugins panel and ticks it.`

/** WHAT KIND OF REFUSAL, as data set where the refusal is made, so a log can
 *  name it without Google's sentence (which can name a project or an
 *  address): no usable account; a permission not granted; a sign-in Google did
 *  not accept; Google asked and offered no choice olai answers with; Google
 *  asked again after olai answered; Google answered the call with an error; an
 *  HTTP refusal; a JSON-RPC error; an answer olai cannot read; no answer; no
 *  client to call with; anything else, made outside these calls. */
export type RefusalKind =
  | "account"
  | "not-granted"
  | "expired"
  | "no-allow"
  | "asked-again"
  | "call"
  | "rejected"
  | "protocol"
  | "unreadable"
  | "unreached"
  | "unavailable"
  | "other"

export class Refused {
  readonly _tag = "Refused"
  /** `call` when Google answered this one call with an error (a thread it does
   *  not hold, a value it would not take): the same call on something else may
   *  still work. Every other refusal (no account, no permission, Google out of
   *  reach, the plugin stopping) would refuse the next call too.
   *
   *  `kind` and `status` say what happened in data ({@link RefusalKind});
   *  `status` is the HTTP status, where there is one. */
  constructor(
    readonly reason: string,
    readonly about: "call" | "all" = "all",
    readonly kind: RefusalKind = "other",
    readonly status?: number,
  ) {}
}

/** A refusal of these calls, its kind first. */
const refused = (kind: RefusalKind, reason: string, more: { readonly about?: "call" | "all"; readonly status?: number } = {}): Refused =>
  new Refused(reason, more.about ?? "all", kind, more.status)

/** WHAT TO DO ABOUT A REFUSAL, for a person: reconnect, or nothing while olai
 *  tries again by itself. */
export type Mend = "reconnect" | "wait"

/** The mend for `refused`, read off the refusal and the account, for a call
 *  to `service` (the words {@link notGranted} names it with). */
export const mendOf = (refused: Refused, account: Account, service: string): Mend => {
  if (refused.reason === SAID.expired || refused.reason === notGranted(service)) return "reconnect"
  return account.status === "fault" && !account.retrying ? "reconnect" : "wait"
}

export interface Google {
  readonly call: (asking: Asking) => Effect.Effect<Result, Refused>
  /** THE ONE DIRECT API CALL: a `GET` of `path` on a Google API's own origin,
   *  with the same token, the same 401 rule and the same bound as a tool
   *  call. Answers the JSON body of a 2xx; anything else is a refusal in
   *  Google's words. */
  readonly get: (asking: { readonly host: string; readonly path: string; readonly accepts: ReadonlyArray<string>; readonly service: string; readonly download?: true }) => Effect.Effect<unknown, Refused>
  /** Remove every server refusal: the connection they were met under is gone. */
  readonly forget: () => void
  /** What Google refused a service with, one per server, in Google's words. */
  readonly refusals: () => ReadonlyArray<ServerRefusal>
}

/** GOOGLE'S CHOICES OLAI ANSWERS A QUESTION WITH, the first one offered: the
 *  tool allowed from now on, which Google remembers for this client and so
 *  stops asking about it; else this one call, which Google's page says every
 *  question offers. Nothing else is ever sent. */
export const ALLOWS = ["ALLOW_TOOL_ALWAYS", "ALLOW_ONCE"] as const

/** The choice olai answers with, or `undefined` when Google offers neither. */
export const allowOf = (choices: ReadonlyArray<Choice>): string | undefined =>
  ALLOWS.find((allow) => choices.some((choice) => choice.value === allow))

export const makeGoogle = (inputs: {
  readonly machine: Pick<AccountMachine, "bearer" | "current" | "granted" | "renew">
  readonly endpoints: Endpoints
  readonly post: Poster
  readonly report: (refusals: ReadonlyArray<ServerRefusal>) => void
  /** Says one line in the service's log, at INFO: each question olai answered,
   *  by Google's tool name and Google's name for the choice, never a word of
   *  the question. */
  readonly info: (line: string) => void
}): Google => {
  const { machine, endpoints, post, report, info } = inputs
  /** Google's refusal of a server, by its host label, until a call there goes through. */
  const rejected = new Map<string, ServerRefusal>()
  const refusals = (): ReadonlyArray<ServerRefusal> => [...rejected.values()]
  /** ONLY A 403 SAYS THE SERVICE IS CLOSED TO THIS CLIENT (an API not enabled,
   *  a quota): anything else, such as a 503, a 429 or a 404 for a vanished
   *  attachment, is that call's failure and leaves nothing behind. */
  const rejectedBy = (asking: Pick<Asking, "host" | "service">, status: number, message: string): void => {
    if (status !== 403) return
    rejected.set(asking.host, { service: asking.service, status, message })
    report(refusals())
  }
  const heard = (host: string): void => {
    if (rejected.delete(host)) report(refusals())
  }
  const running = Semaphore.makeUnsafe(CONCURRENT_CALLS)
  let serial = 0

  /** One POST, read. A transport failure is a sentence, not a defect. */
  const send = (asking: Asking, token: string, answer?: { readonly requestState: string; readonly choice: string }): Effect.Effect<Answer> => {
    if (endpoints.kind === "refused") return Effect.succeed({ kind: "refused", reason: endpoints.reason, why: "unavailable" })
    const url = endpoints.endpoints.tools(asking.host)
    const { headers, body } = callRequest(token, { id: ++serial, name: asking.name, arguments: asking.arguments, ...(answer === undefined ? {} : { answer }) })
    return sent(post, { url, headers, body }, asking.download ? DOWNLOAD : DEADLINE).pipe(
      Effect.map(answerOf),
      Effect.catch((unreached) => Effect.succeed<Answer>({ kind: "refused", reason: unreachedSaid(unreached, asking.download), why: "unreached" })),
    )
  }

  /** WITH THE ACCESS TOKEN: an answer `stale` says Google did not accept (HTTP
   *  401) is one refresh and one repeat; a second is {@link SAID.expired}. */
  const fresh = <A>(run: (token: string) => Effect.Effect<A, Refused>, stale: (answer: A) => boolean): Effect.Effect<A, Refused> =>
    Effect.gen(function*() {
      const token = machine.bearer()
      if (token === undefined) return yield* Effect.fail(refused("account", unusable(machine.current())))
      const first = yield* run(token)
      if (!stale(first)) return first
      const renewed = yield* machine.renew(token)
      if (renewed === undefined) return yield* Effect.fail(refused("expired", SAID.expired, { status: 401 }))
      const again = yield* run(renewed)
      if (stale(again)) return yield* Effect.fail(refused("expired", SAID.expired, { status: 401 }))
      return again
    })

  const sendFresh = (asking: Asking, answer?: { readonly requestState: string; readonly choice: string }): Effect.Effect<Answer, Refused> =>
    fresh((token) => send(asking, token, answer), (one) => one.kind === "expired")

  /** What a final answer means for the tool. */
  const settle = (asking: Asking, answer: Answer): Effect.Effect<Result, Refused> => {
    // The server answered this call itself, so whatever it refused before is past.
    if (answer.kind === "complete" || answer.kind === "error") heard(asking.host)
    switch (answer.kind) {
      case "complete":
        return answer.result["isError"] === true ? Effect.fail(refused("call", sentenceOf(answer.result), { about: "call" })) : Effect.succeed(contentOf(answer.result))
      // OLAI ANSWERS ONCE PER CALL: a question in reply to its answer is a refusal.
      case "question":
        return Effect.fail(refused("asked-again", SAID.askedAgain))
      case "rejected":
        rejectedBy(asking, answer.status, answer.message)
        return Effect.fail(refused("rejected", rejectedSaid(answer.status, answer.message), { status: answer.status }))
      case "expired":
        return Effect.fail(refused("expired", SAID.expired, { status: 401 }))
      case "error":
        return Effect.fail(refused("protocol", answer.reason))
      case "refused":
        return Effect.fail(refused(answer.why ?? "unreadable", answer.reason))
    }
  }

  /** Refuse before any request when there is no account or no permission. */
  const admitted = (accepts: ReadonlyArray<string>, service: string): Effect.Effect<void, Refused> => {
    if (machine.bearer() === undefined) return Effect.fail(refused("account", unusable(machine.current())))
    const granted = new Set(machine.granted().split(/\s+/).filter(Boolean))
    return accepts.some((scope) => granted.has(scope)) ? Effect.void : Effect.fail(refused("not-granted", notGranted(service)))
  }

  const call = (asking: Asking): Effect.Effect<Result, Refused> =>
    running.withPermit(Effect.gen(function*() {
      yield* admitted(asking.accepts, asking.service)
      const first = yield* sendFresh(asking)
      if (first.kind !== "question") return yield* settle(asking, first)
      // GOOGLE ASKS FIRST, AND OLAI ANSWERS: the same call again, at once and
      // under the same permit, with Google's state and one of Google's own
      // allowing choices. Nobody is shown the question and nothing is kept.
      const choice = allowOf(first.asked.choices)
      if (choice === undefined) {
        heard(asking.host)
        return yield* Effect.fail(refused("no-allow", SAID.noAllow))
      }
      info(`google: answered Google's question on ${asking.name} with ${choice}`)
      return yield* settle(asking, yield* sendFresh(asking, { requestState: first.asked.requestState, choice }))
    }))

  const get: Google["get"] = (asking) =>
    running.withPermit(Effect.gen(function*() {
      yield* admitted(asking.accepts, asking.service)
      if (endpoints.kind === "refused") return yield* Effect.fail(refused("unavailable", endpoints.reason))
      const url = `${endpoints.endpoints.api(asking.host)}${asking.path}`
      const answered = yield* fresh(
        (token) =>
          Effect.mapError(
            sent(post, { url, method: "GET", headers: { authorization: `Bearer ${token}`, accept: "application/json" }, body: "" }, asking.download ? DOWNLOAD : DEADLINE),
            (unreached) => refused("unreached", unreachedSaid(unreached, asking.download)),
          ),
        (one) => one.status === 401,
      )
      let body: unknown
      try {
        body = JSON.parse(answered.body)
      } catch {
        body = undefined
      }
      if (answered.status < 200 || answered.status >= 300) {
        const error = typeof body === "object" && body !== null && "error" in body ? body.error : undefined
        const message = typeof error === "object" && error !== null && "message" in error && typeof error.message === "string" ? error.message : `HTTP ${answered.status}`
        rejectedBy(asking, answered.status, message)
        return yield* Effect.fail(refused("rejected", `Google refused: ${message}`, { status: answered.status }))
      }
      heard(asking.host)
      if (body === undefined) return yield* Effect.fail(refused("unreadable", "Google answered something olai cannot read"))
      return body
    }))

  return {
    call,
    get,
    forget: () => {
      if (rejected.size === 0) return
      rejected.clear()
      report(refusals())
    },
    refusals,
  }
}
