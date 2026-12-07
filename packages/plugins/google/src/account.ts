/**
 * THE ACCOUNT'S STATE MACHINE — the three arms, every edge between them, the
 * access token in memory, and the one fiber that keeps it live.
 *
 * First written for the old Gmail-only Mail plugin, and made general here.
 * What it no longer has is a program to hand the token to: the token stays in this closure, and
 * the calls to Google's tool servers ask for it ({@link AccountMachine.bearer}).
 * The address comes from the sign-in itself (the ID token's `email`), so a
 * connect makes no call beyond the token exchange.
 *
 * ## The three arms
 *
 *   - `absent`: no account. Its `reason`, when it has one, names the two
 *     credential variables an operator still has to set.
 *   - `connected`: a record, and a live access token. `missing` lists any
 *     permission Google did not grant, which the line says with Reconnect.
 *   - `fault`: a VERDICT (`retrying: false`: Google refused the grant, or the
 *     endpoint variable is not loopback) or a WAIT (`retrying: true`: Google
 *     could not be reached or answered 5xx; the record is kept and the machine
 *     retries on a doubling backoff).
 *
 * ## The refresh fiber
 *
 * One, forked onto the activation's scope by `./server.ts`. Its only input is
 * a queue of deadlines: every arm that has a next moment to try offers one, a
 * verdict offers `undefined` to park it, and a deadline with a later one
 * queued behind it is stale and skipped. Connecting, refreshing and idling call
 * no tool server: only the token endpoint.
 */

import type { Clock, Refusal } from "@olai/plugin-api/services"
import { Effect, Queue, Semaphore } from "effect"

import { CREDENTIALS } from "./doors.ts"
import type { Memory, MemoryRecord } from "./local.ts"
import {
  type Answer,
  authorizationUrl,
  challengeOf,
  type Endpoints,
  exchangeRequest,
  FORM_CONTENT_TYPE,
  type Google,
  missingOf,
  newState,
  newVerifier,
  refreshRequest,
  type Request,
  revokeRequest,
  tokenAnswer,
  type Tokens,
} from "./oauth.ts"
import { type Poster, sent } from "./post.ts"
import { type Account, GOOGLE_UNCONNECTED, GoogleRefusal, REDIRECT_PATH, SIGN_IN_SCOPES } from "./wire.ts"

/** How long before expiry the refresh wakes. */
export const LEAD_MS = 5 * 60 * 1000

/** The floor under any refresh gap, so a token that lives shorter than the
 *  lead cannot be refreshed in a loop. */
export const MINIMUM_GAP_MS = 5 * 1000

/** Retry backoff for a failure that is the world rather than a verdict. */
export const RETRY_MS = 30 * 1000
export const RETRY_CAP_MS = 10 * 60 * 1000

/** How long a `state` stays good for. */
export const PENDING_MS = 10 * 60 * 1000

/** The live token as an interval: when it was issued and when it dies. */
export interface TokenLife {
  readonly from: number
  readonly until: number
}

export const lifeOf = (input: { readonly now: number; readonly expiresIn: number }): TokenLife => ({
  from: input.now,
  until: input.now + input.expiresIn * 1000,
})

/**
 * WHEN TO REFRESH such a token: the lead before it dies, but never before half
 * its own life nor sooner than {@link MINIMUM_GAP_MS}, so a short-lived token
 * is not refreshed in a tight loop.
 */
export const refreshDue = (life: TokenLife): number =>
  Math.max(life.until - LEAD_MS, life.from + (life.until - life.from) / 2, life.from + MINIMUM_GAP_MS)

export interface AccountInputs {
  readonly clock: Clock
  readonly client: string | undefined
  readonly secret: string | undefined
  readonly google: Google
  /** Each switched-on service's permissions, asked for after
   *  {@link SIGN_IN_SCOPES} and checked against what Google granted. */
  readonly permissions: ReadonlyArray<{ readonly service: string; readonly scope: string }>
  /** The words of the services switched on (`mail`), for the faces that belong to one. */
  readonly services?: ReadonlyArray<string>
  readonly memory: Memory
  readonly post: Poster
  readonly paint: (account: Account) => void
  readonly warn: (line: string) => void
}

export interface AccountMachine {
  /** Arm a connect: mint a state and a PKCE verifier, answer the address. */
  readonly begin: (origin: string) => Effect.Effect<{ readonly url: string }, GoogleRefusal>
  /** Spend the callback: exchange the code and publish `connected`. Answers
   *  the address, which is what the landing page says. */
  readonly complete: (callback: { readonly code: string; readonly state: string }) => Effect.Effect<{ readonly address: string }, GoogleRefusal>
  /** Revoke at Google (best effort), forget the record, publish `absent`. */
  readonly disconnect: () => Effect.Effect<void, GoogleRefusal>
  /** The first arm, run once at activation. */
  readonly boot: () => Effect.Effect<void>
  /** The reading this machine last published. */
  readonly current: () => Account
  /** The access token, while one is live, for the tool calls. */
  readonly bearer: () => string | undefined
  /** The permissions Google granted, space-separated. */
  readonly granted: () => string
  /** Refresh now because Google refused `stale`, unless another caller already
   *  replaced it; answers the token to repeat with, or `undefined`. */
  readonly renew: (stale: string) => Effect.Effect<string | undefined>
  /** The refresh fiber's body; the scope that forks it is what stops it. */
  readonly refresh: Effect.Effect<void>
}

/** Can this serve reach Google at all. `broken` is what no press fixes;
 *  `unarmed` is the operator's two variables. */
type Readiness =
  | { readonly kind: "every"; readonly endpoints: Endpoints }
  | { readonly kind: "broken"; readonly reason: string }
  | { readonly kind: "unarmed"; readonly reason: string }

interface Pending {
  readonly state: string
  readonly verifier: string
  readonly at: number
}

export const makeAccount = (inputs: AccountInputs): AccountMachine => {
  const { clock, google, memory, paint, post, warn, permissions } = inputs
  const client = inputs.client?.trim() ? inputs.client.trim() : undefined
  const secret = inputs.secret?.trim() ? inputs.secret.trim() : undefined

  /** The access token and its life, while there is one. */
  let token: { readonly value: string; readonly life: TokenLife } | undefined
  let backoff = RETRY_MS
  let pending: Pending | undefined
  let redirect = ""
  let shown: Account = GOOGLE_UNCONNECTED
  let arm: ((deadline: number | undefined) => void) | undefined
  /** One refresh at a time, whoever asks: the fiber or a call Google refused. */
  const refreshing = Semaphore.makeUnsafe(1)

  const now = (): number => Date.parse(clock.now())
  const scopes = [...new Set(permissions.map((one) => one.scope))]
  const asking = [...SIGN_IN_SCOPES, ...scopes]

  const ready = (): Readiness => {
    if (google.kind === "refused") return { kind: "broken", reason: google.reason }
    if (client === undefined || secret === undefined) {
      return {
        kind: "unarmed",
        reason: `${CREDENTIALS} are not set in this serve's environment, so Connect has nothing to sign in with`,
      }
    }
    return { kind: "every", endpoints: google.endpoints }
  }

  const account = (input: {
    readonly status: Account["status"]
    readonly reason: string | null
    readonly retrying?: boolean
    readonly address?: string | null
    readonly refreshedAt?: string | null
    readonly scope?: string | null
  }): Account => ({
    status: input.status,
    address: input.address ?? null,
    refreshedAt: input.refreshedAt ?? null,
    scope: input.scope ?? asking.join(" "),
    ...(() => {
      if (input.status !== "connected" || input.scope == null) return { missing: [], lacking: [] }
      const missing = missingOf(scopes, input.scope)
      const lacking = [...new Set(permissions.filter((one) => missing.includes(one.scope)).map((one) => one.service))]
      return { missing: [...missing], lacking }
    })(),
    redirect,
    reason: input.reason,
    retrying: input.retrying ?? false,
    canConnect: ready().kind === "every",
    services: [...(inputs.services ?? [])],
  })

  const publish = (next: Account): void => {
    shown = next
    paint(next)
  }

  /** PARK: the answer is a person's, so nothing retries until somebody acts. */
  const stops = (reason: string, address: string | null = null): void => {
    token = undefined
    arm?.(undefined)
    publish(account({ status: "fault", reason, address }))
  }

  /** WAIT: the record is still good. A token that is still live keeps the line
   *  connected, with the retry said beside it. */
  const retrying = (reason: string, address: string | null = null): void => {
    arm?.(now() + backoff)
    backoff = Math.min(backoff * 2, RETRY_CAP_MS)
    const usable = token !== undefined && token.life.until > now() && shown.status === "connected"
    publish(usable
      ? { ...shown, retrying: true, reason }
      : account({ status: "fault", reason, retrying: true, address }))
  }

  const idle = (): void => {
    const state = ready()
    if (state.kind === "broken") return stops(state.reason)
    arm?.(undefined)
    publish(account({ status: "absent", reason: state.kind === "unarmed" ? state.reason : null }))
  }

  /** A transport failure is an answer, not a defect: it lands on the same arm
   *  a 5xx does, under a word no Google error is. */
  const asked = (request: Request): Effect.Effect<{ readonly status: number; readonly body: string }> =>
    sent(post, { url: request.url, headers: { "content-type": FORM_CONTENT_TYPE }, body: request.body }).pipe(Effect.catch((unreached) =>
      Effect.succeed({ status: 0, type: "", body: JSON.stringify({ error: "unreachable", error_description: unreached.reason }) })
    ))

  const why = (answer: Answer & { readonly ok: false }): string =>
    answer.description === null ? answer.error : `${answer.error}: ${answer.description}`

  const asGoogle = <A>(work: Effect.Effect<A, Refusal>): Effect.Effect<A, GoogleRefusal> =>
    Effect.mapError(work, (refusal) => new GoogleRefusal({ reason: `this serve could not write its stored record: ${refusal._tag}` }))

  /** THE LAST STEP OF BOTH ROADS INTO `connected`: hold the token, keep the
   *  record, publish. */
  const settle = (record: MemoryRecord, tokens: Tokens): Effect.Effect<void> =>
    Effect.gen(function*() {
      const kept: MemoryRecord = {
        ...record,
        refreshToken: tokens.refreshToken ?? record.refreshToken,
        scope: tokens.scope ?? record.scope,
      }
      if (kept.refreshToken !== record.refreshToken || kept.scope !== record.scope) {
        yield* memory.remember(kept).pipe(
          Effect.catch((refusal: Refusal) => Effect.sync(() => {
            warn(`google: could not write the stored record: ${refusal._tag}`)
          })),
        )
      }
      token = { value: tokens.accessToken, life: lifeOf({ now: now(), expiresIn: tokens.expiresIn }) }
      arm?.(refreshDue(token.life))
      backoff = RETRY_MS
      publish(account({
        status: "connected",
        reason: null,
        address: kept.address,
        refreshedAt: clock.now(),
        scope: kept.scope,
      }))
    })

  /** Refresh, then {@link settle}. The road a boot, the fiber and a renew take. */
  const bringUp = (record: MemoryRecord): Effect.Effect<void> =>
    Effect.gen(function*() {
      const state = ready()
      if (state.kind !== "every") {
        stops(state.reason, record.address)
        return
      }
      const fetched = yield* asked(refreshRequest(state.endpoints, { client: client as string, secret: secret as string, refreshToken: record.refreshToken }))
      const answer = tokenAnswer(fetched.status, fetched.body)
      if (!answer.ok) {
        if (answer.retry) return retrying(why(answer), record.address)
        // A VERDICT: the grant is gone, and only a person pressing Reconnect
        // can replace it.
        return stops(why(answer), record.address)
      }
      yield* settle(record, answer.tokens)
    })

  return {
    begin: (origin) =>
      Effect.gen(function*() {
        const state = ready()
        if (state.kind !== "every") return yield* Effect.fail(new GoogleRefusal({ reason: state.reason }))
        const parsed = URL.canParse(origin) ? new URL(origin) : null
        // AN ORIGIN, not a page: the redirect Google is handed is this serve's
        // own origin plus one path.
        if (
          parsed === null || (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
          parsed.pathname !== "/" || parsed.search !== "" || parsed.hash !== "" || parsed.username !== "" || parsed.password !== ""
        ) {
          return yield* Effect.fail(new GoogleRefusal({ reason: `\`${origin}\` is not the origin of a page this serve is on` }))
        }
        redirect = `${parsed.origin}${REDIRECT_PATH}`
        pending = { state: newState(), verifier: newVerifier(), at: now() }
        publish({ ...shown, redirect })
        return {
          url: authorizationUrl(state.endpoints, {
            client: client as string,
            redirect,
            state: pending.state,
            challenge: challengeOf(pending.verifier),
            scopes: asking,
          }),
        }
      }),

    complete: (callback) =>
      Effect.gen(function*() {
        const armed = pending
        if (armed === undefined || armed.state !== callback.state) {
          // NOT SPENT: a callback this serve did not mint matched nothing, so
          // the connect a person is waiting on is still armed.
          return yield* Effect.fail(new GoogleRefusal({ reason: "this serve is not waiting for that sign-in: start Connect again" }))
        }
        // SPENT: a state is single-use, so a replay of the same address fails.
        pending = undefined
        if (now() - armed.at > PENDING_MS) {
          return yield* Effect.fail(new GoogleRefusal({ reason: "that sign-in took longer than ten minutes: start Connect again" }))
        }
        const state = ready()
        if (state.kind !== "every") return yield* Effect.fail(new GoogleRefusal({ reason: state.reason }))
        const fetched = yield* asked(exchangeRequest(state.endpoints, {
          client: client as string,
          secret: secret as string,
          code: callback.code,
          redirect,
          verifier: armed.verifier,
        }))
        const answer = tokenAnswer(fetched.status, fetched.body)
        if (!answer.ok) return yield* Effect.fail(new GoogleRefusal({ reason: why(answer) }))
        const { refreshToken, email } = answer.tokens
        if (refreshToken === null) {
          return yield* Effect.fail(new GoogleRefusal({
            reason: "Google answered without a refresh token, so the connection would end within the hour and was not kept",
          }))
        }
        if (email === null) {
          return yield* Effect.fail(new GoogleRefusal({
            reason: "Google answered without the account's address, so the connection was not kept",
          }))
        }
        const kept: MemoryRecord = { refreshToken, address: email, scope: answer.tokens.scope, connectedAt: clock.now() }
        yield* asGoogle(memory.remember(kept))
        yield* settle(kept, answer.tokens)
        return { address: email }
      }),

    disconnect: () =>
      Effect.gen(function*() {
        const held = memory.current()
        const state = ready()
        pending = undefined
        if (held !== undefined && state.kind === "every") {
          // BEST EFFORT, and said so: a revoke that could not be sent leaves a
          // grant this serve has already stopped using, and turning Disconnect
          // into an error would leave the token on disk.
          const fetched = yield* asked(revokeRequest(state.endpoints, held.refreshToken))
          if (fetched.status < 200 || fetched.status >= 300) {
            warn(`google: Google did not revoke the grant (HTTP ${fetched.status}); the token is forgotten here regardless`)
          }
        }
        yield* asGoogle(memory.forget())
        token = undefined
        redirect = ""
        idle()
      }),

    boot: () =>
      Effect.gen(function*() {
        const record = memory.current()
        if (record === undefined) return idle()
        yield* bringUp(record)
      }),

    current: () => shown,
    bearer: () => token !== undefined && token.life.until > now() && shown.status === "connected" ? token.value : undefined,
    granted: () => memory.current()?.scope ?? "",

    renew: (stale) =>
      refreshing.withPermit(Effect.gen(function*() {
        if (token !== undefined && token.value !== stale) return token.value
        const record = memory.current()
        if (record === undefined) return undefined
        yield* bringUp(record)
        return token?.value
      })),

    refresh: Effect.gen(function*() {
      const deadlines = yield* Queue.unbounded<number | undefined>()
      arm = (deadline) => {
        Queue.offerUnsafe(deadlines, deadline)
      }
      while (true) {
        const due = yield* Queue.take(deadlines)
        if (due === undefined) continue
        yield* Effect.sleep(Math.max(0, due - now()))
        // A deadline with a later one queued behind it is stale: the schedule
        // has moved on (a Reconnect, a verdict), so this attempt is skipped.
        if ((yield* Queue.size(deadlines)) > 0) continue
        const record = memory.current()
        if (record === undefined) continue
        yield* refreshing.withPermit(bringUp(record))
      }
    }),
  }
}
