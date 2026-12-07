/**
 * THE SIGN-IN, AS SHAPES — every address, every form body, and the parse of
 * every answer, with no I/O anywhere in the file.
 *
 * Copied from `olai-plugin-mail`'s own and made general: the permissions asked
 * for and the name of the variable that moves the endpoints are inputs, so the
 * same file serves every Google service this plugin carries. Mail keeps its own
 * copy until it folds in here.
 *
 * The flow is the authorization code with PKCE for a Web application client
 * with a secret, `access_type=offline` with `prompt=consent`. The address the
 * line shows is the `email` claim of the ID token in the token answer; that
 * token comes straight from Google's token endpoint over TLS with the client
 * secret, which is the case Google's OpenID Connect page says needs no
 * signature check, so {@link emailOf} only decodes it.
 *
 * ## The endpoints, and the one variable that moves them — LOOPBACK ONLY
 *
 * Unset means Google. Set, which only the test harness does, every Google
 * address (sign-in and tool servers alike) is one loopback origin. The POSTs it
 * redirects carry the client secret, the refresh token and bearer tokens, so an
 * origin that is not loopback is refused in a sentence rather than honoured.
 */

import { createHash, randomBytes } from "node:crypto"

/** The addresses the sign-in and the calls spend. */
export interface Endpoints {
  readonly authorize: string
  readonly token: string
  readonly revoke: string
  /** A service's tool server, from its host label (`calendarmcp`). */
  readonly tools: (host: string) => string
  /** A Google API's own origin, from its host label (`gmail`): the one direct
   *  API call, saving a mail attachment, goes there. */
  readonly api: (host: string) => string
}

/** Google's own. */
export const GOOGLE: Endpoints = {
  authorize: "https://accounts.google.com/o/oauth2/v2/auth",
  token: "https://oauth2.googleapis.com/token",
  revoke: "https://oauth2.googleapis.com/revoke",
  tools: (host) => `https://${host}.googleapis.com/mcp/v1`,
  api: (host) => `https://${host}.googleapis.com`,
}

/** The same addresses on one origin, for the harness's fake. */
export const endpointsAt = (origin: string): Endpoints => ({
  authorize: `${origin}/o/oauth2/v2/auth`,
  token: `${origin}/token`,
  revoke: `${origin}/revoke`,
  tools: (host) => `${origin}/${host}/mcp/v1`,
  api: (host) => `${origin}/${host}`,
})

/** What this serve talks to, decided once at activation. A refusal rather
 *  than a thrown error, because the line has to be able to say it. */
export type Google =
  | { readonly kind: "endpoints"; readonly endpoints: Endpoints }
  | { readonly kind: "refused"; readonly reason: string }

/** What a serve that named somewhere other than loopback is told. */
export const loopbackOnly = (variable: string): string =>
  `${variable} may only name a loopback origin: this serve sends its OAuth client secret and its Google tokens to whatever origin it names, so a deployment may not set it.`

const isLoopback = (hostname: string): boolean =>
  hostname === "127.0.0.1" || hostname === "localhost" || hostname === "[::1]" || hostname === "::1"

export const googleOf = (named: string | undefined, variable: string): Google => {
  const value = named?.trim() ?? ""
  if (value === "") return { kind: "endpoints", endpoints: GOOGLE }
  const parsed = URL.canParse(value) ? new URL(value) : null
  if (parsed === null || parsed.protocol !== "http:" || !isLoopback(parsed.hostname) || parsed.pathname !== "/" || parsed.search !== "" || parsed.hash !== "") {
    return { kind: "refused", reason: loopbackOnly(variable) }
  }
  return { kind: "endpoints", endpoints: endpointsAt(parsed.origin) }
}

/** `base64url` without padding (RFC 7636 §A). */
export const base64url = (bytes: Uint8Array): string =>
  Buffer.from(bytes).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")

/** A verifier from thirty-two bytes: 43 base64url characters (RFC 7636 §4.1). */
export const verifierOf = (bytes: Uint8Array): string => base64url(bytes)

/** `BASE64URL(SHA256(ASCII(verifier)))` — RFC 7636 §4.2. */
export const challengeOf = (verifier: string): string =>
  base64url(new Uint8Array(createHash("sha256").update(verifier, "ascii").digest()))

export const newVerifier = (): string => verifierOf(randomBytes(32))

/** The `state`: random, single-use, checked against the pending connect. */
export const newState = (): string => base64url(randomBytes(16))

/**
 * THE AUTHORIZATION ADDRESS. `access_type=offline` and `prompt=consent`
 * together are what make Google hand back a refresh token on every connect;
 * `scope` is the sign-in's own two plus every service's permissions.
 */
export const authorizationUrl = (
  endpoints: Endpoints,
  input: {
    readonly client: string
    readonly redirect: string
    readonly state: string
    readonly challenge: string
    readonly scopes: ReadonlyArray<string>
  },
): string => {
  const query = new URLSearchParams({
    client_id: input.client,
    redirect_uri: input.redirect,
    response_type: "code",
    scope: input.scopes.join(" "),
    access_type: "offline",
    prompt: "consent",
    state: input.state,
    code_challenge: input.challenge,
    code_challenge_method: "S256",
  })
  return `${endpoints.authorize}?${query.toString()}`
}

/** What the callback carries: the code and the state, or Google's refusal.
 *  Parsed rather than trusted, because a bookmark or a stale tab lands here too. */
export type Callback =
  | { readonly kind: "code"; readonly code: string; readonly state: string }
  | { readonly kind: "refused"; readonly reason: string }

export const parseCallback = (url: string): Callback => {
  const query = new URL(url, "http://localhost").searchParams
  const refused = query.get("error")
  if (refused !== null && refused !== "") {
    const detail = query.get("error_description")
    return { kind: "refused", reason: detail === null || detail === "" ? refused : `${refused}: ${detail}` }
  }
  const code = query.get("code")
  const state = query.get("state")
  if (code === null || code === "" || state === null || state === "") {
    return { kind: "refused", reason: "the callback carried no authorization code" }
  }
  return { kind: "code", code, state }
}

/** One form POST to the token or revoke endpoint. */
export interface Request {
  readonly url: string
  readonly body: string
}

export const FORM_CONTENT_TYPE = "application/x-www-form-urlencoded"

const composed = (url: string, fields: Record<string, string>): Request => ({
  url,
  body: new URLSearchParams(fields).toString(),
})

/** The code-for-tokens exchange, with the client secret and the PKCE verifier. */
export const exchangeRequest = (
  endpoints: Endpoints,
  input: {
    readonly client: string
    readonly secret: string
    readonly code: string
    readonly redirect: string
    readonly verifier: string
  },
): Request =>
  composed(endpoints.token, {
    grant_type: "authorization_code",
    client_id: input.client,
    client_secret: input.secret,
    code: input.code,
    redirect_uri: input.redirect,
    code_verifier: input.verifier,
  })

/** The refresh: no redirect and no verifier, because no browser is involved. */
export const refreshRequest = (
  endpoints: Endpoints,
  input: { readonly client: string; readonly secret: string; readonly refreshToken: string },
): Request =>
  composed(endpoints.token, {
    grant_type: "refresh_token",
    client_id: input.client,
    client_secret: input.secret,
    refresh_token: input.refreshToken,
  })

/** The disconnect: revoking the refresh token revokes every access token minted from it. */
export const revokeRequest = (endpoints: Endpoints, refreshToken: string): Request =>
  composed(endpoints.revoke, { token: refreshToken })

export interface Tokens {
  readonly accessToken: string
  /** `null` means keep the one already held: Google rotates only sometimes. */
  readonly refreshToken: string | null
  /** Seconds, defaulting to an hour when absent. */
  readonly expiresIn: number
  /** The permissions granted, space-separated, as Google answered them. */
  readonly scope: string | null
  /** The ID token's `email` claim, when the answer carried one. */
  readonly email: string | null
}

/**
 * THE `email` CLAIM OF AN ID TOKEN, or `null`. A JWT is three base64url parts;
 * the middle one is the JSON payload. No signature is checked: this token came
 * straight from Google's token endpoint (see the file header).
 */
export const emailOf = (idToken: unknown): string | null => {
  if (typeof idToken !== "string") return null
  const payload = idToken.split(".")[1]
  if (payload === undefined || payload === "") return null
  try {
    const claims: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))
    const email = typeof claims === "object" && claims !== null ? (claims as Record<string, unknown>)["email"] : undefined
    return typeof email === "string" && email !== "" ? email : null
  } catch {
    return null
  }
}

/**
 * WHAT THE TOKEN ENDPOINT ANSWERED. `retry` says which refusals are worth
 * waiting out: a word from a 4xx is a verdict on the grant, while a transport
 * failure, a 5xx or a body that is not JSON is the world being briefly broken.
 */
export type Answer =
  | { readonly ok: true; readonly tokens: Tokens }
  | { readonly ok: false; readonly error: string; readonly description: string | null; readonly retry: boolean }

const word = (value: unknown, fallback: string): string => typeof value === "string" && value !== "" ? value : fallback

export const tokenAnswer = (status: number, body: string): Answer => {
  let said: unknown
  try {
    said = JSON.parse(body)
  } catch {
    return { ok: false, error: `HTTP ${status}`, description: body.trim().slice(0, 200) || null, retry: true }
  }
  const record = (typeof said === "object" && said !== null ? said : {}) as Record<string, unknown>
  const failure = record["error"]
  if (status >= 400 || typeof failure === "string") {
    return {
      ok: false,
      error: word(failure, `HTTP ${status}`),
      description: typeof record["error_description"] === "string" ? record["error_description"] : null,
      retry: !(status >= 400 && status < 500 && typeof failure === "string"),
    }
  }
  const access = record["access_token"]
  if (typeof access !== "string" || access === "") {
    return { ok: false, error: "no-access-token", description: `the token endpoint answered ${status} without an access token`, retry: true }
  }
  const expires = record["expires_in"]
  return {
    ok: true,
    tokens: {
      accessToken: access,
      refreshToken: typeof record["refresh_token"] === "string" && record["refresh_token"] !== "" ? record["refresh_token"] : null,
      expiresIn: typeof expires === "number" && Number.isFinite(expires) ? expires : 3600,
      scope: typeof record["scope"] === "string" && record["scope"] !== "" ? record["scope"] : null,
      email: emailOf(record["id_token"]),
    },
  }
}

/** The permissions in `wanted` that `granted` (space-separated) does not hold. */
export const missingOf = (wanted: ReadonlyArray<string>, granted: string): ReadonlyArray<string> => {
  const held = new Set(granted.split(/\s+/).filter(Boolean))
  return wanted.filter((scope) => !held.has(scope))
}
