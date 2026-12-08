/**
 * A SIGNED-IN SESSION AGAINST THE FAKE GOOGLE, for the unit tests of the calls
 * and the tools: the fake is started, the sign-in is walked over HTTP the way
 * a browser and the plugin walk it, and the account machine is replaced by the
 * three readings the calls take from it (the token, the permissions granted,
 * a refresh). Everything else is the plugin's own code over a real socket.
 */

import { createHash } from "node:crypto"

import type { AgentItem } from "@olai/format"
import type { CalledFrom } from "@olai/ops"

import { Effect, Exit, Result, Schema, Scope } from "effect"

import { type FakeGoogle, type FakeGoogleInput, startFakeGoogleFor } from "./appliance/testlib/fake-google.ts"
import { ADDRESS } from "./appliance/testlib/fixtures.ts"
import { askedBefore, questionOf } from "./browser/story.ts"
import { CALENDAR_LIST, EVENTS } from "./calendar/index.ts"
import { DOOR } from "./doors.ts"
import { googleOf } from "./oauth.ts"
import { fetchPost, type Posted, type Poster } from "./post.ts"
import { type Google, makeGoogle } from "./questions.ts"
import { type Account, GOOGLE_UNCONNECTED, type Question, type ServerRefusal } from "./wire.ts"
import type { Service } from "./service.ts"
import { makeTools } from "./tools.ts"
import type { Held } from "./connection.ts"
import { type Saved, openSaved } from "./saved.ts"

export { CALENDAR_LIST, EVENTS } from "./calendar/index.ts"
const VERIFIER = "v".repeat(43)

export interface Session {
  readonly fake: FakeGoogle
  readonly google: Google
  /** Every publish of the questions, in order. */
  readonly painted: ReadonlyArray<ReadonlyArray<Question>>
  /** Every publish of Google's refusals of a server, in order. */
  readonly reported: ReadonlyArray<ReadonlyArray<ServerRefusal>>
  /** Every sentence said to a conversation, in order. */
  readonly told: ReadonlyArray<{ readonly about: AgentItem; readonly text: string }>
  /** Every look the questions said may carry its question, in order. */
  readonly readied: ReadonlyArray<string>
  /** Where `ready` goes as well, as the server hands it to Now's lists. */
  readonly onReady: (then: (look: string) => void) => void
  /** How many refreshes the calls asked for. */
  readonly renewals: () => number
  /** Forget the token, as a disconnect does. */
  readonly signOut: () => void
  /** Drop the token while the account stays: a grant Google withdrew
   *  (`retrying` false), or an outage olai is waiting out (`retrying` true). */
  readonly lose: (reason: string, retrying: boolean) => void
  /** The activation's directory of saved saved, removed by {@link Session.stop}. */
  readonly saved: Saved
  /** The scope standing for the plugin's activation. */
  readonly scope: Scope.Closeable
  /** Stop the plugin (close the scope) and the fake. */
  readonly stop: () => Promise<void>
}

export const session = async (over: {
  readonly fixture?: Partial<FakeGoogleInput>
  readonly scopes?: ReadonlyArray<string>
  readonly post?: (fake: FakeGoogle) => Poster
  /** The endpoint the calls are told to use, as `OLAI_GOOGLE_ENDPOINT` would
   *  name it; the fake's own by default. */
  readonly endpoint?: string
} = {}): Promise<Session> => {
  const fake = await startFakeGoogleFor({ email: ADDRESS, ...over.fixture })
  const scope = Effect.runSync(Scope.make())
  const saved = await Effect.runPromise(openSaved(undefined).pipe(Scope.provide(scope)))
  const redirect = "http://127.0.0.1:7714/_olai/google/oauth"
  const query = new URLSearchParams({
    client_id: "cid", redirect_uri: redirect, response_type: "code",
    scope: ["openid", "email", ...(over.scopes ?? [EVENTS, CALENDAR_LIST])].join(" "), access_type: "offline", prompt: "consent", state: "st",
    code_challenge: createHash("sha256").update(VERIFIER).digest("base64url"), code_challenge_method: "S256",
  })
  const consent = await fetch(`${fake.origin}/o/oauth2/v2/auth?${query}`, { redirect: "manual" })
  const code = new URL(consent.headers.get("location") ?? "").searchParams.get("code") ?? ""
  const tokens = await (await fetch(`${fake.origin}/token`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: "cid", client_secret: "sec", redirect_uri: redirect, code_verifier: VERIFIER }),
  })).json() as { access_token: string; refresh_token: string; scope: string }
  let token: string | undefined = tokens.access_token
  /** The account's reading, as the line shows it: connected while a token is held. */
  let reading: Account = { ...GOOGLE_UNCONNECTED, status: "connected", address: ADDRESS, scope: tokens.scope }
  let renewals = 0
  const painted: Array<ReadonlyArray<Question>> = []
  const reported: Array<ReadonlyArray<ServerRefusal>> = []
  const told: Array<{ readonly about: AgentItem; readonly text: string }> = []
  const readied: string[] = []
  let readyThen: (look: string) => void = () => undefined
  const google = makeGoogle({
    machine: {
      bearer: () => token,
      current: () => reading,
      granted: () => tokens.scope,
      renew: () =>
        Effect.promise(async () => {
          renewals += 1
          const fresh = await (await fetch(`${fake.origin}/token`, {
            method: "POST",
            body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: "cid", client_secret: "sec" }),
          })).json() as { access_token: string }
          token = fresh.access_token
          return token
        }),
    },
    endpoints: googleOf(over.endpoint ?? fake.origin, DOOR.endpoint),
    post: over.post?.(fake) ?? fetchPost,
    paint: (questions) => painted.push(questions),
    report: (refusals) => reported.push(refusals),
    tell: (about, text) => Effect.sync(() => void told.push({ about, text })),
    ready: (look) => {
      readied.push(look)
      readyThen(look)
    },
  })
  return {
    fake,
    google,
    painted,
    reported,
    told,
    readied,
    onReady: (then) => { readyThen = then },
    renewals: () => renewals,
    signOut: () => {
      token = undefined
      reading = GOOGLE_UNCONNECTED
    },
    lose: (reason, retrying) => {
      token = undefined
      reading = { ...reading, status: retrying ? reading.status : "fault", reason, retrying }
    },
    saved,
    scope,
    stop: async () => {
      await Effect.runPromise(Scope.close(scope, Exit.void))
      await fake.stop()
    },
  }
}

/** ONE AGENT'S CALL, as the MCP face makes it: decode with the tool's own
 *  schema, then call. A schema refusal never reaches the tool. Each session is
 *  pushed onto `opened`, for the test file to stop. */
export const toolCaller = (services: ReadonlyArray<Service>, opened: Array<Session>) =>
  async (over: Parameters<typeof session>[0] & { readonly held?: Held } = {}) => {
    const one = await session(over)
    opened.push(one)
    const tools = await Effect.runPromise(makeTools(one.google, one.saved, services, over.held).pipe(Scope.provide(one.scope)))
    /** The call as an effect, for a test that runs it on its own clock. */
    const calling = (name: string, args: unknown = {}, caller: CalledFrom | null = null) =>
      Effect.result(Effect.gen(function*() {
        const found = tools.find((each) => each.name === name)
        if (found === undefined || found.kind !== "surface") throw new Error(`no tool ${name}`)
        const decoded = yield* Schema.decodeUnknownEffect(found.schema as unknown as Schema.Codec<unknown>)(args)
        return yield* found.call(undefined as never, decoded as never, caller)
      }))
    const call = (name: string, args: unknown = {}, caller: CalledFrom | null = null) => Effect.runPromise(calling(name, args, caller))
    return { one, call, calling, tools }
  }

/** A call's reply, or the test fails naming the refusal. */
export const reply = (outcome: Result.Result<unknown, unknown>): Record<string, unknown> => {
  if (Result.isFailure(outcome)) throw new Error(`refused: ${JSON.stringify(outcome.failure)}`)
  return outcome.success as Record<string, unknown>
}

/** What a call Google asked about tells the agent (`said`), or why it was no such call. */
export const asked = (outcome: Result.Result<unknown, unknown>): string => {
  if (Result.isFailure(outcome)) return `refused: ${refusal(outcome)}`
  const reply = outcome.success as Record<string, unknown>
  return askedBefore(reply) && questionOf(reply) !== null && typeof reply["said"] === "string" ? reply["said"] : `not asked: ${JSON.stringify(reply)}`
}

/** A call's refusal sentence, a schema's message, or `it succeeded`. */
export const refusal = (outcome: Result.Result<unknown, unknown>): string => {
  if (Result.isSuccess(outcome)) return "it succeeded"
  const failure = outcome.failure
  if (typeof failure === "object" && failure !== null && "reason" in failure) return String(failure.reason)
  return failure instanceof Error ? failure.message : String(failure)
}

/** A POST THAT HOLDS the requests `matches` picks, each until `release(n)`
 *  sends the n-th on to the fake; one never released is answered by nothing,
 *  and is recorded in `aborted` when its caller gives up on it. */
export const holding = (matches: (request: Posted) => boolean) => {
  const held: Array<() => void> = []
  const aborted: number[] = []
  const post: Poster = (request, signal) => {
    if (!matches(request)) return fetchPost(request, signal)
    const mine = held.length + 1
    return new Promise((resolve, reject) => {
      held.push(() => resolve(fetchPost(request, signal)))
      signal.addEventListener("abort", () => {
        aborted.push(mine)
        reject(new Error("aborted"))
      })
    })
  }
  return { post, held: () => held.length, release: (n: number) => held[n - 1]?.(), aborted }
}

/** Yield to the event loop until `ready` holds: a real socket's work done, with no time passing. */
export const until = (ready: () => boolean): Effect.Effect<void> =>
  Effect.gen(function*() {
    while (!ready()) yield* Effect.promise(() => new Promise<void>((resolve) => setImmediate(resolve)))
  })
