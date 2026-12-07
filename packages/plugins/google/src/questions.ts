/**
 * THE CALLS, AND GOOGLE'S QUESTIONS WAITING FOR THE PERSON.
 *
 * Every tool call passes through {@link Google.call}. A call happens only when
 * an agent calls a tool: connecting, refreshing and idling make none.
 *
 * ## A question
 *
 * When Google answers a call with a question (`resultType: "input_required"`),
 * the tool refuses with one sentence, and the question waits here: the tool
 * name, the arguments and Google's `requestState` stay on the server, and the
 * browser is shown only an id, the tool, Google's message, Google's question,
 * Google's choices and the choice made ({@link Question}).
 *
 * A choice is stored with its question and sends nothing to Google. The next
 * call with the same tool and the same arguments carries it to Google and
 * removes the question, so a write happens once, on the agent's own call, and
 * never twice. A call of the same tool with different arguments voids the
 * waiting question (Google binds its state to the exact arguments) and asks
 * afresh. **Withdraw** clears a stored choice. A lapsed or refused state is
 * answered by calling again without it, which shows Google's new question.
 *
 * At most {@link MAX_QUESTIONS} wait at once; past that a call that would add
 * one is refused in a sentence. All of it is memory: it goes when the plugin
 * stops.
 *
 * ## Tokens
 *
 * The access token comes from the account machine. An answer of HTTP 401 is
 * one refresh and one repeat; a second 401 is a refusal.
 */

import { Effect, Semaphore } from "effect"

import type { AccountMachine } from "./account.ts"
import { answerOf, callBody, callHeaders, contentOf, type Answer, type Choice, sentenceOf } from "./caller.ts"
import type { Google as Endpoints } from "./oauth.ts"
import { type Poster, sent } from "./post.ts"
import type { Account, Question } from "./wire.ts"

/** How many questions may wait at once. */
export const MAX_QUESTIONS = 20

/** How many calls to Google run at once; the rest wait their turn. */
export const CONCURRENT_CALLS = 4

/** What a call returns: Google's answer, read once ({@link contentOf}). */
export type Result = Readonly<Record<string, unknown>>

/** One tool call, as the tool hands it over. */
export interface Asking {
  /** olai's tool name, which the line shows: `google_calendar_create`. */
  readonly tool: string
  /** The tool server's host label: `calendarmcp`. */
  readonly host: string
  /** Google's tool name: `create_event`. */
  readonly name: string
  readonly arguments: Readonly<Record<string, unknown>>
  /** The permissions Google's page says the tool accepts, any one of them. */
  readonly accepts: ReadonlyArray<string>
  /** The words the refusal uses for the service: `Calendar`. */
  readonly service: string
}

/** The sentences a call can be refused with, so tests and faces read one spelling. */
export const SAID = {
  noAccount: "No Google account is connected. The person connects one on the Google line in olai's Plugins panel.",
  asked: "Google asked the person to confirm this call before it runs. They answer on the Google line in olai's Plugins panel; once they have, make the same call again with the same arguments.",
  waiting: "Google's question about this call is still waiting for the person on the Google line in olai's Plugins panel. Make the same call again once they have answered it.",
  tooMany: `${MAX_QUESTIONS} of Google's questions are already waiting for the person on the Google line in olai's Plugins panel. Ask them to answer those first.`,
  expired: "Google did not accept olai's sign-in for this call. The person presses Reconnect on the Google line in olai's Plugins panel.",
} as const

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

export class Refused {
  readonly _tag = "Refused"
  /** `call` when Google answered this one call with an error (a thread it does
   *  not hold, a value it would not take): the same call on something else may
   *  still work. Every other refusal (no account, no permission, Google out of
   *  reach, the plugin stopping) would refuse the next call too. */
  constructor(readonly reason: string, readonly about: "call" | "all" = "all") {}
}

interface Waiting {
  readonly id: string
  readonly asking: Asking
  /** The arguments as one string, to recognise the same call again. */
  readonly key: string
  readonly message: string
  readonly question: string
  readonly choices: ReadonlyArray<Choice>
  readonly requestState: string
  chosen: string | null
}

export interface Google {
  readonly call: (asking: Asking) => Effect.Effect<Result, Refused>
  /** THE ONE DIRECT API CALL: a `GET` of `path` on a Google API's own origin,
   *  with the same token, the same 401 rule and the same bound as a tool
   *  call. Answers the JSON body of a 2xx; anything else is a refusal in
   *  Google's words. */
  readonly get: (asking: { readonly host: string; readonly path: string; readonly accepts: ReadonlyArray<string>; readonly service: string }) => Effect.Effect<unknown, Refused>
  /** The person's choice, stored and not sent. */
  readonly answer: (id: string, choice: string) => Effect.Effect<void, Refused>
  /** Clear a stored choice. */
  readonly withdraw: (id: string) => Effect.Effect<void, Refused>
  /** What the browser is shown. */
  readonly current: () => ReadonlyArray<Question>
}

/** The same JSON whatever order the keys were written in. */
export const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, held: unknown) =>
    typeof held === "object" && held !== null && !Array.isArray(held)
      ? Object.fromEntries(Object.entries(held).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : held)

export const makeGoogle = (inputs: {
  readonly machine: Pick<AccountMachine, "bearer" | "current" | "granted" | "renew">
  readonly endpoints: Endpoints
  readonly post: Poster
  readonly paint: (questions: ReadonlyArray<Question>) => void
}): Google => {
  const { machine, endpoints, post, paint } = inputs
  const waiting: Waiting[] = []
  const running = Semaphore.makeUnsafe(CONCURRENT_CALLS)
  let serial = 0
  let minted = 0

  const shown = (): ReadonlyArray<Question> =>
    waiting.map((one) => ({
      id: one.id,
      tool: one.asking.tool,
      message: one.message,
      question: one.question,
      choices: one.choices.map((choice) => ({ ...choice })),
      chosen: one.chosen,
    }))

  const publish = (): void => paint(shown())

  const drop = (one: Waiting): void => {
    const at = waiting.indexOf(one)
    if (at >= 0) waiting.splice(at, 1)
  }

  /** One POST, read. A transport failure is a sentence, not a defect. */
  const send = (asking: Asking, token: string, answer?: { readonly requestState: string; readonly choice: string }): Effect.Effect<Answer> => {
    if (endpoints.kind === "refused") return Effect.succeed({ kind: "refused", reason: endpoints.reason })
    const url = endpoints.endpoints.tools(asking.host)
    const body = callBody({ id: ++serial, name: asking.name, arguments: asking.arguments, ...(answer === undefined ? {} : { answer }) })
    return sent(post, { url, headers: callHeaders(token), body }).pipe(
      Effect.map(answerOf),
      Effect.catch((unreached) => Effect.succeed<Answer>({ kind: "refused", reason: `Google could not be reached: ${unreached.reason}` })),
    )
  }

  /** Send, and on a 401 refresh once and repeat once. */
  const sendFresh = (asking: Asking, answer?: { readonly requestState: string; readonly choice: string }): Effect.Effect<Answer, Refused> =>
    Effect.gen(function*() {
      const token = machine.bearer()
      if (token === undefined) return yield* Effect.fail(new Refused(unusable(machine.current())))
      const first = yield* send(asking, token, answer)
      if (first.kind !== "expired") return first
      const renewed = yield* machine.renew(token)
      if (renewed === undefined) return yield* Effect.fail(new Refused(SAID.expired))
      const again = yield* send(asking, renewed, answer)
      if (again.kind === "expired") return yield* Effect.fail(new Refused(SAID.expired))
      return again
    })

  /** What a final answer means for the tool. */
  const settle = (asking: Asking, key: string, answer: Answer): Effect.Effect<Result, Refused> => {
    switch (answer.kind) {
      case "complete":
        return answer.result["isError"] === true ? Effect.fail(new Refused(sentenceOf(answer.result), "call")) : Effect.succeed(contentOf(answer.result))
      case "question": {
        if (waiting.length >= MAX_QUESTIONS) return Effect.fail(new Refused(SAID.tooMany))
        waiting.push({
          id: `q${++minted}`,
          asking,
          key,
          message: answer.asked.message,
          question: answer.asked.question,
          choices: answer.asked.choices,
          requestState: answer.asked.requestState,
          chosen: null,
        })
        publish()
        return Effect.fail(new Refused(SAID.asked))
      }
      case "expired":
        return Effect.fail(new Refused(SAID.expired))
      case "error":
      case "refused":
        return Effect.fail(new Refused(answer.reason))
    }
  }

  /** Refuse before any request when there is no account or no permission. */
  const admitted = (accepts: ReadonlyArray<string>, service: string): Effect.Effect<void, Refused> => {
    if (machine.bearer() === undefined) return Effect.fail(new Refused(unusable(machine.current())))
    const granted = new Set(machine.granted().split(/\s+/).filter(Boolean))
    return accepts.some((scope) => granted.has(scope)) ? Effect.void : Effect.fail(new Refused(notGranted(service)))
  }

  const call = (asking: Asking): Effect.Effect<Result, Refused> =>
    running.withPermit(Effect.gen(function*() {
      yield* admitted(asking.accepts, asking.service)
      const key = canonical(asking.arguments)
      const held = waiting.find((one) => one.asking.tool === asking.tool)
      if (held !== undefined && held.key === key) {
        if (held.chosen === null) return yield* Effect.fail(new Refused(SAID.waiting))
        // CARRIED, AND SPENT: the question leaves before the call goes out, so
        // two identical calls in flight cannot both carry the one answer.
        drop(held)
        publish()
        const carried = yield* sendFresh(asking, { requestState: held.requestState, choice: held.chosen })
        // A lapsed or refused state: call again without it, which shows Google's new question.
        const answer = carried.kind === "error" ? yield* sendFresh(asking) : carried
        return yield* settle(asking, key, answer)
      }
      if (held !== undefined) {
        // A CHANGED ARGUMENT VOIDS IT: Google bound the state to the old ones.
        drop(held)
        publish()
      }
      return yield* settle(asking, key, yield* sendFresh(asking))
    }))

  const get: Google["get"] = (asking) =>
    running.withPermit(Effect.gen(function*() {
      yield* admitted(asking.accepts, asking.service)
      if (endpoints.kind === "refused") return yield* Effect.fail(new Refused(endpoints.reason))
      const url = `${endpoints.endpoints.api(asking.host)}${asking.path}`
      const once = (token: string) =>
        Effect.mapError(
          sent(post, { url, method: "GET", headers: { authorization: `Bearer ${token}`, accept: "application/json" }, body: "" }),
          (unreached) => new Refused(`Google could not be reached: ${unreached.reason}`),
        )
      const token = machine.bearer() as string
      let answered = yield* once(token)
      if (answered.status === 401) {
        const renewed = yield* machine.renew(token)
        if (renewed === undefined) return yield* Effect.fail(new Refused(SAID.expired))
        answered = yield* once(renewed)
        if (answered.status === 401) return yield* Effect.fail(new Refused(SAID.expired))
      }
      let body: unknown
      try {
        body = JSON.parse(answered.body)
      } catch {
        body = undefined
      }
      if (answered.status < 200 || answered.status >= 300) {
        const error = typeof body === "object" && body !== null && "error" in body ? body.error : undefined
        const message = typeof error === "object" && error !== null && "message" in error && typeof error.message === "string" ? error.message : `HTTP ${answered.status}`
        return yield* Effect.fail(new Refused(`Google refused: ${message}`))
      }
      if (body === undefined) return yield* Effect.fail(new Refused("Google answered something olai cannot read"))
      return body
    }))

  const find = (id: string): Effect.Effect<Waiting, Refused> => {
    const one = waiting.find((held) => held.id === id)
    return one === undefined ? Effect.fail(new Refused("That question is no longer waiting.")) : Effect.succeed(one)
  }

  return {
    call,
    get,
    answer: (id, choice) =>
      Effect.flatMap(find(id), (one) => {
        if (!one.choices.some((offered) => offered.value === choice)) return Effect.fail(new Refused("Google did not offer that choice."))
        return Effect.sync(() => {
          one.chosen = choice
          publish()
        })
      }),
    withdraw: (id) =>
      Effect.flatMap(find(id), (one) =>
        Effect.sync(() => {
          one.chosen = null
          publish()
        })),
    current: shown,
  }
}
