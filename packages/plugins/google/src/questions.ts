/**
 * THE CALLS, AND GOOGLE'S QUESTIONS WAITING FOR THE PERSON.
 *
 * Every call to Google passes through {@link Google.call}: an agent's tool
 * call, and the looks olai makes by itself, which are the alert on new mail
 * (`./mail/alert.ts`) and, with the `now` setting on, Now's Mail and Calendar
 * lists (`./now.ts`). Connecting, refreshing and idling make none.
 *
 * ## A question
 *
 * When Google answers a call with a question (`resultType: "input_required"`),
 * the tool refuses with one sentence, and the question waits here: the tool
 * name, the arguments and Google's `requestState` stay on the server, and the
 * browser is shown only an id, the tool, Google's message, Google's question,
 * the choices offered and the choice made ({@link Question}).
 *
 * A QUESTION BELONGS TO ONE CALL TO GOOGLE: the tool server, Google's tool
 * name and the arguments (Google binds its state to exactly those). A
 * different call never removes it, so two threads sent to Trash are two
 * questions, each answered on its own. A choice is stored with its question
 * and sends nothing to Google. The same call again carries it to Google and
 * removes the question, so a write happens once, on the agent's own call, and
 * never twice; before a choice, the same call is told it still waits. If
 * Google asks again about a call that already waits, the newer state replaces
 * the older. **Withdraw** clears a stored choice; **Dismiss** removes the
 * question and sends nothing. A lapsed or refused state is answered by calling
 * again without it, which shows Google's new question. olai's tool name is
 * kept only for the person to read on the line.
 *
 * A LOOK OF OLAI'S OWN that waits on a question is told when it may carry it
 * (`ready`): once the person answers a question no conversation was told to
 * carry, or once the conversation's call that carried it has been made.
 *
 * A QUESTION ONLY LOOKS WAIT ON OFFERS NO ALLOW ONCE ({@link offeredOf}): a
 * look is repeated, so an answer for one call would be asked for again at the
 * next look. It offers Google's always-allow choices and **Don't allow**, with
 * olai's sentence saying why. Once a conversation's call waits on it too, it
 * offers all of Google's choices: that call carries the answer.
 *
 * At most {@link MAX_QUESTIONS} wait at once; past that a call that would add
 * one is refused in a sentence. All of it is memory: it goes when the plugin
 * stops.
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

import { randomUUID } from "node:crypto"

import { Effect, Semaphore } from "effect"

import type { AccountMachine } from "./account.ts"
import { choiceSaid, namesOf } from "./named.ts"
import { answerOf, callRequest, contentOf, rejectedSaid, type Answer, type Choice, sentenceOf } from "./caller.ts"
import type { Google as Endpoints } from "./oauth.ts"
import { DEADLINE, DOWNLOAD, type Poster, sent, type Unreached } from "./post.ts"
import { type AgentItem, itemKey } from "@olai/format"
import type { CalledFrom } from "@olai/ops"

import type { Account, Question, ServerRefusal } from "./wire.ts"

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
  /** A FILE'S BYTES: the request has {@link DOWNLOAD}, not thirty seconds, and
   *  running out of it is {@link SAID.slow}. */
  readonly download?: true
  /** The conversation the agent's call came from, told when the person answers
   *  Google's question about it; absent or `null` for a call from none (the
   *  loopback door, the mail alert's own look, Now's lists). */
  readonly caller?: CalledFrom | null
  /** OLAI'S OWN LOOK this call is part of, such as Now's Mail list
   *  (`google_now_mail`), for a call no conversation made. A look is never
   *  told to repeat a call, never carries a choice a conversation was told to
   *  repeat, and learns what became of its question from {@link Google.fate}
   *  rather than from the question's absence. */
  readonly look?: string
}

/** The sentences a call can be refused with, so tests and faces read one spelling. */
/** A call Google asks about, newly or still: where the question is, and that the agent stops. */
const ASKING = "Google is asking the person to confirm this call; it has not run. The question is shown under this call and on the Google line. Stop here and end your turn"
const STILL = "Google's question about this call is still waiting for the person; the call has not run. It is shown under this call and on the Google line. Stop here and end your turn"
/** What comes next: the agent calls again by itself, or a conversation is told (`TOLD`). */
const AGAIN = "; once they have answered, make the same call again with the same arguments."
const WILL_TELL = ": olai will tell you in this conversation, naming this answer's `question`, once they have answered."

export const SAID = {
  noAccount: "No Google account is connected. The person connects one on the Google line in olai's Plugins panel.",
  asked: `${ASKING}${AGAIN}`,
  waiting: `${STILL}${AGAIN}`,
  /** The same two, for a call from a conversation, which olai tells once the person answers. */
  askedWillTell: `${ASKING}${WILL_TELL}`,
  waitingWillTell: `${STILL}${WILL_TELL}`,
  tooMany: `${MAX_QUESTIONS} of Google's questions are already waiting for the person on the Google line in olai's Plugins panel. Ask them to answer those first.`,
  expired: "Google did not accept olai's sign-in for this call. The person presses Reconnect on the Google line in olai's Plugins panel.",
  slow: "The file took longer than five minutes to arrive from Google, so olai stopped and saved nothing.",
} as const

/** WHAT A CONVERSATION IS TOLD when the person settles Google's question about
 *  its call: the agent then makes the call again, or leaves it. */
export const TOLD = {
  answered: (id: string, tool: string, label: string): string =>
    `The person answered Google's question \`${id}\` about \`${tool}\`: ${label}. Make the same call again now, with the same arguments.`,
  dismissed: (id: string, tool: string): string =>
    `The person dismissed Google's question \`${id}\` about \`${tool}\`. The call did not run; do not repeat it unless they ask.`,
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
 *  not accept; Google asked, or its question still waits; too many questions;
 *  Google answered the call with an error; an HTTP refusal; a JSON-RPC error;
 *  an answer olai cannot read; no answer; no client to call with; anything
 *  else, made outside these calls. */
export type RefusalKind =
  | "account"
  | "not-granted"
  | "expired"
  | "asked"
  | "waiting"
  | "too-many"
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
   *  `question` is the id of Google's question that stopped the call: nothing
   *  failed, and the tool's reply says so (`./tools.ts`). A tool making several
   *  calls stops at it all the same. `kind` and `status` say what happened in
   *  data ({@link RefusalKind}); `status` is the HTTP status, where there is one. */
  constructor(
    readonly reason: string,
    readonly about: "call" | "all" = "all",
    readonly question?: string,
    readonly kind: RefusalKind = "other",
    readonly status?: number,
  ) {}
}

/** A refusal of these calls, its kind first. */
const refused = (kind: RefusalKind, reason: string, more: { readonly about?: "call" | "all"; readonly question?: string; readonly status?: number } = {}): Refused =>
  new Refused(reason, more.about ?? "all", more.question, kind, more.status)

/** WHAT TO DO ABOUT A REFUSAL, for a person: answer Google's question on the
 *  line, reconnect, or nothing while olai tries again by itself. */
export type Mend = "answer" | "reconnect" | "wait"

/** The mend for `refused`, read off the refusal and the account, for a call
 *  to `service` (the words {@link notGranted} names it with). */
export const mendOf = (refused: Refused, account: Account, service: string): Mend => {
  if (refused.question !== undefined) return "answer"
  if (refused.reason === SAID.expired || refused.reason === notGranted(service)) return "reconnect"
  return account.status === "fault" && !account.retrying ? "reconnect" : "wait"
}

/** WHAT BECAME OF A QUESTION a look waits on: still waiting, answered and not
 *  yet carried, carried by a call other than the look's own, dismissed, or
 *  gone some other way (the connection changed, Google asked again under a
 *  new id, the look left it). */
export type Fate = "waiting" | "chosen" | "carried" | "dismissed" | "gone"

interface Waiting {
  readonly id: string
  readonly asking: Asking
  /** The call to Google as one string — server, tool and arguments — to recognise it again. */
  readonly key: string
  readonly message: string
  readonly question: string
  readonly choices: ReadonlyArray<Choice>
  readonly requestState: string
  chosen: string | null
  /** The conversations whose calls this question stopped, one each, by item,
   *  with the olai tool each called. */
  readonly askers: Map<string, { readonly about: AgentItem; readonly tool: string }>
  /** olai's own looks waiting on it ({@link Asking.look}). */
  readonly lookers: Set<string>
}

/** Add the conversation or the look a call came from to those a question stopped. */
const stopped = (one: Pick<Waiting, "askers" | "lookers">, asking: Asking): void => {
  if (asking.caller != null) one.askers.set(itemKey(asking.caller.about), { about: asking.caller.about, tool: asking.tool })
  if (asking.look !== undefined) one.lookers.add(asking.look)
}

/** Google's choices a question only looks wait on may offer: its always-allow
 *  ones and its refusal, never an answer for one call. */
const REPEATABLE = namesOf("ALLOW_TOOL_ALWAYS", "ALLOW_RESOURCE_ALWAYS", "ALLOW_AUDIENCE_ALWAYS", "ALLOW_OWNER_ALWAYS", "DENY_ONCE")
/** olai's sentence under such a question. */
export const NARROWED = "Now looks again and again, so Allow once is not offered."

/** Whether only olai's own looks wait on a question, and no conversation's call. */
const looksOnly = (one: Pick<Waiting, "askers" | "lookers">): boolean => one.askers.size === 0 && one.lookers.size > 0

/** THE CHOICES A QUESTION OFFERS, in Google's order and words: all of
 *  Google's, or for a question only looks wait on, the repeatable ones. What
 *  the browser is shown and what an answer is checked against alike. */
const offeredOf = (one: Waiting): ReadonlyArray<Choice> =>
  looksOnly(one) ? one.choices.filter((choice) => Object.hasOwn(REPEATABLE, choice.value)) : one.choices

export interface Google {
  readonly call: (asking: Asking) => Effect.Effect<Result, Refused>
  /** THE ONE DIRECT API CALL: a `GET` of `path` on a Google API's own origin,
   *  with the same token, the same 401 rule and the same bound as a tool
   *  call. Answers the JSON body of a 2xx; anything else is a refusal in
   *  Google's words. */
  readonly get: (asking: { readonly host: string; readonly path: string; readonly accepts: ReadonlyArray<string>; readonly service: string; readonly download?: true }) => Effect.Effect<unknown, Refused>
  /** The person's choice, stored and not sent. */
  readonly answer: (id: string, choice: string) => Effect.Effect<void, Refused>
  /** Clear a stored choice. */
  readonly withdraw: (id: string) => Effect.Effect<void, Refused>
  /** Remove a question, sending nothing to Google. */
  readonly dismiss: (id: string) => Effect.Effect<void, Refused>
  /** Remove every question and every server refusal: the connection they were met under is gone. */
  readonly forget: () => void
  /** What the browser is shown. */
  readonly current: () => ReadonlyArray<Question>
  /** What Google refused a service with, one per server, in Google's words. */
  readonly refusals: () => ReadonlyArray<ServerRefusal>
  /** What became of question `id`, for a look that waits on it. */
  readonly fate: (id: string) => Fate
  /** The choice stored for question `id`, by Google's own name for it
   *  (`ALLOW_ONCE`), or `null` while none is. */
  readonly chosen: (id: string) => string | null
  /** The look `look` waits on question `id` no longer: the question goes when
   *  no conversation waits on it either. */
  readonly leave: (look: string, id: string) => void
}

/** WHAT A LOOK HOLDS OF ITS QUESTION ABOUT A CALL IT MAKES ON EVERY LOOK (a
 *  list's search, a week's events), one per connection. */
export interface Met {
  question: string | null
}

/** What a look learned of its question, in words with no id: its fate and,
 *  for one chosen whose choice is given, which choice ({@link choiceSaid}). */
export const fateSaid = (fate: Fate, choice?: string): string =>
  `learned its question is ${fate}${fate === "chosen" && choice !== undefined ? ` (${choiceSaid(choice)})` : ""}`
/** A look left its question. */
export const LEFT_SAID = "left its question"

/** A CALL A LOOK MAKES ON EVERY LOOK, which leaves the question it last met
 *  once that question is settled: carried, dismissed or gone. Without it, the
 *  record of how the question went ({@link Google.fate}) would stay until the
 *  connection changed. A question still on the line is left later. `heard`
 *  is told each fate learned and each question left, in words with no id. */
export const metAgain = (google: Pick<Google, "fate" | "chosen" | "leave">, look: string, met: Met, heard: (said: string) => void) =>
<A>(call: Effect.Effect<A, Refused>): Effect.Effect<A, Refused> => {
  const meeting = (next: string | null) =>
    Effect.sync(() => {
      const last = met.question
      if (last !== null && last !== next) {
        const fate = google.fate(last)
        heard(fateSaid(fate))
        if (fate === "waiting" || fate === "chosen") return
        google.leave(look, last)
        heard(LEFT_SAID)
      }
      met.question = next
    })
  // A choice stored for the question this call met goes out with it.
  const carrying = Effect.sync(() => {
    const chosen = met.question === null ? null : google.chosen(met.question)
    if (chosen !== null) heard(`carries the choice ${choiceSaid(chosen)}`)
  })
  return Effect.andThen(carrying, call.pipe(Effect.tap(() => meeting(null)), Effect.tapError((refused) => meeting(refused.question ?? null))))
}

/** The same JSON whatever order the keys were written in. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, held: unknown) =>
    typeof held === "object" && held !== null && !Array.isArray(held)
      ? Object.fromEntries(Object.entries(held).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : held)

/** ONE CALL TO GOOGLE, as one string: the server, Google's tool and the arguments. */
const callKey = (asking: Pick<Asking, "host" | "name" | "arguments">): string =>
  canonical([asking.host, asking.name, asking.arguments])

export const makeGoogle = (inputs: {
  readonly machine: Pick<AccountMachine, "bearer" | "current" | "granted" | "renew">
  readonly endpoints: Endpoints
  readonly post: Poster
  readonly paint: (questions: ReadonlyArray<Question>) => void
  readonly report: (refusals: ReadonlyArray<ServerRefusal>) => void
  /** Say `text` in the conversation seated on `about`; a conversation that is
   *  gone is an ordinary absence, not a failure. */
  readonly tell: (about: AgentItem, text: string) => Effect.Effect<void>
  /** THE LOOK `look` MAY CARRY ITS QUESTION NOW, said once, when it first can:
   *  the person answered a question no conversation was told to carry, or a
   *  conversation's call carried one the look waited on (said after that
   *  call). Never on Dismiss or Withdraw. Which look that is, and what it
   *  does, is the caller's: these questions name no list. */
  readonly ready: (look: string) => void
}): Google => {
  const { machine, endpoints, post, paint, report, tell, ready } = inputs
  /** Tell every conversation the question stopped, each about its own tool. */
  const told = (one: Waiting, text: (tool: string) => string): Effect.Effect<void> =>
    Effect.forEach([...one.askers.values()], (asker) => tell(asker.about, text(asker.tool)), { discard: true })
  const waiting: Waiting[] = []
  /** WHAT BECAME OF A QUESTION A LOOK WAITED ON, once it left `waiting` by a
   *  carry or a dismissal, until the look leaves it. */
  const outcomes = new Map<string, "carried" | "dismissed">()
  /** The question leaves: a look other than `by` that waited on it is told how. */
  const settled = (one: Waiting, how: "carried" | "dismissed", by?: string): void => {
    if ([...one.lookers].some((look) => look !== by)) outcomes.set(one.id, how)
  }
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

  const shown = (): ReadonlyArray<Question> =>
    waiting.map((one) => ({
      id: one.id,
      tool: one.asking.tool,
      message: one.message,
      question: one.question,
      choices: offeredOf(one).map((choice) => ({ ...choice })),
      ...(looksOnly(one) ? { narrowed: NARROWED } : {}),
      chosen: one.chosen,
    }))

  const publish = (): void => paint(shown())

  const drop = (one: Waiting): void => {
    const at = waiting.indexOf(one)
    if (at >= 0) waiting.splice(at, 1)
  }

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
  const settle = (asking: Asking, key: string, answer: Answer): Effect.Effect<Result, Refused> => {
    // The server answered this call itself, so whatever it refused before is past.
    if (answer.kind === "complete" || answer.kind === "question" || answer.kind === "error") heard(asking.host)
    switch (answer.kind) {
      case "complete":
        return answer.result["isError"] === true ? Effect.fail(refused("call", sentenceOf(answer.result), { about: "call" })) : Effect.succeed(contentOf(answer.result))
      case "question": {
        // ASKED AGAIN ABOUT A CALL THAT ALREADY WAITS: the newer state replaces
        // the older, and keeps the conversations and looks the older one stopped.
        const older = waiting.find((one) => one.key === key)
        if (older !== undefined) drop(older)
        const askers = new Map(older?.askers)
        const lookers = new Set(older?.lookers)
        stopped({ askers, lookers }, asking)
        if (waiting.length >= MAX_QUESTIONS) {
          publish()
          return Effect.fail(refused("too-many", SAID.tooMany))
        }
        // AN ID NO OTHER QUESTION EVER HAD: a reply stored under an old call
        // names its question by this id, and after a restart a counter would
        // hand the same id to another call's question.
        const id = `q-${randomUUID()}`
        waiting.push({
          id,
          asking,
          key,
          message: answer.asked.message,
          question: answer.asked.question,
          choices: answer.asked.choices,
          requestState: answer.asked.requestState,
          chosen: null,
          askers,
          lookers,
        })
        publish()
        return Effect.fail(refused("asked", asking.caller == null ? SAID.asked : SAID.askedWillTell, { question: id }))
      }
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
      const key = callKey(asking)
      const held = waiting.find((one) => one.key === key)
      if (held !== undefined) {
        // A LOOK NEVER CARRIES A CHOICE A CONVERSATION WAS TOLD TO REPEAT: that
        // conversation's own call carries it, and the look waits until then.
        if (held.chosen === null || (asking.look !== undefined && held.askers.size > 0)) {
          // A conversation's call joining a question only looks waited on
          // widens what it offers, so the browser is painted again.
          const narrowed = looksOnly(held)
          stopped(held, asking)
          if (looksOnly(held) !== narrowed) publish()
          return yield* Effect.fail(refused("waiting", asking.caller == null ? SAID.waiting : SAID.waitingWillTell, { question: held.id }))
        }
        // CARRIED, AND SPENT: the question leaves before the call goes out, so
        // two identical calls in flight cannot both carry the one answer.
        drop(held)
        settled(held, "carried", asking.look)
        publish()
        const choice = held.chosen
        const carrying = Effect.gen(function*() {
          const carried = yield* sendFresh(asking, { requestState: held.requestState, choice })
          // A lapsed or refused state: call again without it, which shows Google's new question.
          const answer = carried.kind === "error" ? yield* sendFresh(asking) : carried
          return yield* settle(asking, key, answer)
        })
        // A LOOK THAT WAITED FOR A CONVERSATION'S CALL may look again once
        // that call has been made.
        return yield* held.askers.size === 0
          ? carrying
          : Effect.ensuring(carrying, Effect.sync(() => { for (const look of held.lookers) ready(look) }))
      }
      return yield* settle(asking, key, yield* sendFresh(asking))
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

  const find = (id: string): Effect.Effect<Waiting, Refused> => {
    const one = waiting.find((held) => held.id === id)
    return one === undefined ? Effect.fail(new Refused("That question is no longer waiting.")) : Effect.succeed(one)
  }

  return {
    call,
    get,
    answer: (id, choice) =>
      Effect.flatMap(find(id), (one) => {
        const offered = offeredOf(one).find((each) => each.value === choice)
        if (offered === undefined) return Effect.fail(new Refused("Google did not offer that choice."))
        return Effect.andThen(
          Effect.sync(() => {
            const first = one.chosen === null
            one.chosen = choice
            publish()
            // With no conversation told to carry it, a look that waits on it
            // carries it itself, at once.
            if (first && one.askers.size === 0) for (const look of one.lookers) ready(look)
          }),
          told(one, (tool) => TOLD.answered(one.id, tool, offered.label)),
        )
      }),
    withdraw: (id) =>
      Effect.flatMap(find(id), (one) =>
        Effect.sync(() => {
          one.chosen = null
          publish()
        })),
    forget: () => {
      outcomes.clear()
      if (rejected.size > 0) {
        rejected.clear()
        report(refusals())
      }
      if (waiting.length === 0) return
      waiting.splice(0)
      publish()
    },
    dismiss: (id) =>
      Effect.flatMap(find(id), (one) =>
        Effect.andThen(
          Effect.sync(() => {
            drop(one)
            settled(one, "dismissed")
            publish()
          }),
          told(one, (tool) => TOLD.dismissed(one.id, tool)),
        )),
    fate: (id) => {
      const one = waiting.find((held) => held.id === id)
      if (one !== undefined) return one.chosen === null ? "waiting" : "chosen"
      return outcomes.get(id) ?? "gone"
    },
    chosen: (id) => waiting.find((held) => held.id === id)?.chosen ?? null,
    leave: (look, id) => {
      outcomes.delete(id)
      const one = waiting.find((held) => held.id === id)
      if (one === undefined || !one.lookers.delete(look) || one.lookers.size > 0 || one.askers.size > 0) return
      drop(one)
      publish()
    },
    current: shown,
    refusals,
  }
}
