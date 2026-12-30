/**
 * A GOOGLE THAT IS NOT GOOGLE — every Google address the plugin spends, on one
 * loopback origin, for the harness's `OLAI_GOOGLE_ENDPOINT`.
 *
 * A real HTTP server on a real socket, because a stubbed `fetch` would test the
 * plugin against this file's idea of HTTP. It listens on a port the server
 * picks, in the caller's own process.
 *
 * ## The sign-in half, and what it refuses
 *
 * The consent screen consents at once (there is no person in a scenario), but
 * not to anything: a request without `access_type=offline`, `prompt=consent`,
 * an S256 challenge, or a scope holding `openid` and `email` is a 400 naming
 * what was missing. The token endpoint checks the code was this fake's and
 * unspent, the verifier hashes to the challenge (computed here, not with the
 * plugin's own function), and the client and redirect are the ones that
 * authorized it. Its answer carries an ID token whose `email` is the fixture's
 * account, and the scope granted: what was asked, less what the fixture
 * withholds. A refresh answers a fresh access token and no refresh token,
 * Google's shape when it is not rotating one.
 *
 * ## What it records
 *
 * Every request verbatim, every access token minted, every token revoked.
 *
 * ## The fixture is live
 *
 * `rewrite` replaces what the next request is answered with; a spawned serve
 * cannot be handed a second origin, so this is how a scenario moves Google's
 * answer mid-flow. What was recorded and granted stays.
 */

import { createHash } from "node:crypto"

import { googleFixture } from "./fixtures.ts"
import { type FakeCalendar, makeCalendar } from "./fake-calendar.ts"
import { type FakeDocs, makeDocs } from "./fake-docs.ts"
import { type FakeDrive, makeDrive } from "./fake-drive.ts"
import { type FakeGmail, makeGmail } from "./fake-gmail.ts"
import { makeToolServer } from "./fake-mcp.ts"

const AUTHORIZE_PATH = "/o/oauth2/v2/auth"
const TOKEN_PATH = "/token"
const REVOKE_PATH = "/revoke"

const challengeOf = (verifier: string): string =>
  createHash("sha256").update(verifier, "ascii").digest("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")

/** A fixture: the account, the arm the refresh takes, and what the token answer is made of. */
export interface FakeGoogleInput {
  /** The account this consent screen consents as, and the ID token's `email`. */
  readonly email: string
  /** `"invalid_grant"` makes every refresh fail as Google fails a revoked grant. */
  readonly refresh?: "ok" | "invalid_grant"
  /** Permissions the person did not tick: asked for, and not granted. */
  readonly withhold?: ReadonlyArray<string>
  /** Tool servers (by host label, `calendarmcp`) whose MCP API the client's project has not enabled. */
  readonly disabled?: ReadonlyArray<string>
  /** Tool servers (by host label) answering every call with this HTTP failure, such as 503 or 429. */
  readonly failing?: Readonly<Record<string, number>>
  /** Tool servers answer as one server-sent event instead of JSON. */
  readonly sse?: boolean
  /** `false`: no always-allow choice is offered, as under an administrator's rule. */
  readonly persistent?: boolean
  /** Results carry their answer only as JSON in the text part, with no structured object. */
  readonly textOnly?: boolean
}

/** One request this fake was handed, kept verbatim. */
export interface GoogleRequest {
  readonly method: string
  readonly path: string
  readonly query: string
  readonly headers: Readonly<Record<string, string>>
  readonly body: string
}

/** An access token this fake minted: what it may do, and until when. */
export interface Minted {
  readonly scope: ReadonlyArray<string>
  /** Epoch milliseconds. */
  readonly until: number
}

export interface FakeGoogle {
  /** `http://127.0.0.1:<port>`: what goes in `OLAI_GOOGLE_ENDPOINT`. */
  readonly origin: string
  readonly rewrite: (next: FakeGoogleInput) => void
  readonly requests: () => ReadonlyArray<GoogleRequest>
  readonly revoked: () => ReadonlyArray<string>
  readonly issued: () => ReadonlyArray<string>
  /** Tool calls received, by Google's tool name, refused ones included. */
  readonly calls: () => Readonly<Record<string, number>>
  /** Every choice a question was answered with, in order, by Google's tool name. */
  readonly answers: () => ReadonlyArray<{ readonly tool: string; readonly choice: string }>
  /** The invented calendar as it stands. */
  readonly calendar: FakeCalendar
  /** The invented mailbox as it stands. */
  readonly gmail: FakeGmail
  /** The invented Drive as it stands. */
  readonly drive: FakeDrive
  /** The invented Drive's Google documents as they stand. */
  readonly docs: FakeDocs
  /** Every question still waiting lapses. */
  readonly lapse: () => void
  /** The next `n` tool calls are answered HTTP 401. */
  readonly expire: (n: number) => void
  /** The next inbox search waits, unanswered and uncounted, until
   *  {@link releaseSearch}: a gate the test opens, never a timer. */
  readonly holdNextSearch: () => void
  /** Whether a held search is waiting now. */
  readonly searchHeld: () => boolean
  /** The held search goes on and is answered from the mailbox as it is then. */
  readonly releaseSearch: () => void
  readonly stop: () => Promise<void>
}

/** What the harness holds: the same, moved by fixture NAME. */
export interface FakeGoogleByName extends Omit<FakeGoogle, "rewrite"> {
  readonly rewrite: (name: string) => void
}

interface Grant {
  readonly challenge: string
  readonly client: string
  readonly redirect: string
  readonly scope: ReadonlyArray<string>
  spent: boolean
}

/** Start the fake by fixture name: `@google:<name>`, resolved here. */
export const startFakeGoogle = async (name: string): Promise<FakeGoogleByName> => {
  const fake = await startFakeGoogleFor(googleFixture(name))
  return { ...fake, rewrite: (next) => fake.rewrite(googleFixture(next)) }
}

const unsignedJwt = (claims: Record<string, unknown>): string =>
  [{ alg: "none", typ: "JWT" }, claims].map((part) => Buffer.from(JSON.stringify(part)).toString("base64url")).join(".") + "."

/** The same, for a fixture a test's own file wrote. */
export const startFakeGoogleFor = async (input: FakeGoogleInput): Promise<FakeGoogle> => {
  let fixture = input
  const rewrite = (next: FakeGoogleInput): void => {
    if (next.email.trim() === "") throw new Error("fake-google: a fixture with no email has no account to consent as")
    fixture = next
  }
  rewrite(input)
  let minted = 0
  const serial = (prefix: string): string => `${prefix}${++minted}`
  const granted = new Map<string, Grant>()
  /** Refresh token → the scope its grant carries. */
  const refreshes = new Map<string, ReadonlyArray<string>>()
  const tokens = new Map<string, Minted>()
  const requests: Array<GoogleRequest> = []
  const revoked: Array<string> = []
  const issued: Array<string> = []
  const calendar = makeCalendar()
  const gmail = makeGmail()
  const drive = makeDrive()
  const docs = makeDocs(drive)
  /** Calls of the one Gmail API route, counted beside the tool calls. */
  let attachmentGets = 0
  const toolServer = makeToolServer({ calendarmcp: calendar.tools, gmailmcp: gmail.tools, drivemcp: drive.drive, docsmcp: docs.tools }, tokens, {
    sse: () => fixture.sse === true,
    persistent: () => fixture.persistent !== false,
    textOnly: () => fixture.textOnly === true,
    disabled: () => fixture.disabled ?? [],
    failing: () => fixture.failing ?? {},
  })

  const refuses = (said: string): Response =>
    Response.json({ error: "invalid_request", error_description: `fake-google: the consent screen for ${fixture.email} ${said}` }, { status: 400 })

  const invalidGrant = (why: string): Response =>
    Response.json({ error: "invalid_grant", error_description: `fake-google: ${why}` }, { status: 400 })

  const consent = (url: URL): Response => {
    const query = url.searchParams
    const missing = ["client_id", "redirect_uri", "state", "code_challenge", "scope"].filter((key) => (query.get(key) ?? "") === "")
    if (missing.length > 0) return refuses(`was given an authorization request with no ${missing.join(", ")}`)
    if (query.get("response_type") !== "code") return refuses(`was given response_type=${query.get("response_type") ?? "(none)"}`)
    if (query.get("code_challenge_method") !== "S256") return refuses("was given a code_challenge_method that is not S256")
    if (query.get("access_type") !== "offline") return refuses("was not asked for offline access, so it would hand back no refresh token")
    if (query.get("prompt") !== "consent") return refuses("was not given prompt=consent, so a reconnect would get no refresh token")
    const asked = (query.get("scope") ?? "").split(" ").filter(Boolean)
    if (!asked.includes("openid") || !asked.includes("email")) return refuses("was not asked for openid and email, so it has no address to answer with")
    const redirect = query.get("redirect_uri") ?? ""
    const code = serial("olai-fake-code-")
    granted.set(code, {
      challenge: query.get("code_challenge") ?? "",
      client: query.get("client_id") ?? "",
      redirect,
      scope: asked.filter((scope) => !(fixture.withhold ?? []).includes(scope)),
      spent: false,
    })
    const carried = new URLSearchParams({ code, state: query.get("state") ?? "" })
    return new Response(null, { status: 302, headers: { location: `${redirect}${redirect.includes("?") ? "&" : "?"}${carried.toString()}` } })
  }

  const mint = (scope: ReadonlyArray<string>): { access: string; expires: number } => {
    const access = serial("ya29.olai-fake-")
    const expires = 3600
    tokens.set(access, { scope, until: Date.now() + expires * 1000 })
    issued.push(access)
    return { access, expires }
  }

  const token = (form: URLSearchParams): Response => {
    const grant = form.get("grant_type")
    if (grant === "authorization_code") {
      const code = form.get("code") ?? ""
      const held = granted.get(code)
      if (held === undefined) return invalidGrant("the authorization code is not one this fake minted")
      if (held.spent) return invalidGrant(`the authorization code ${code} has already been spent`)
      const verifier = form.get("code_verifier") ?? ""
      if (verifier === "" || challengeOf(verifier) !== held.challenge) return invalidGrant("the code_verifier does not hash to the code_challenge")
      if ((form.get("client_id") ?? "") !== held.client) return invalidGrant("client_id is not the one that authorized this code")
      if ((form.get("client_secret") ?? "") === "") return invalidGrant("no client_secret was sent, and a Web application client has one")
      if ((form.get("redirect_uri") ?? "") !== held.redirect) return invalidGrant("redirect_uri is not the one that authorized this code")
      held.spent = true
      const refresh = serial("1//olai-fake-")
      refreshes.set(refresh, held.scope)
      const { access, expires } = mint(held.scope)
      return Response.json({
        access_token: access,
        refresh_token: refresh,
        expires_in: expires,
        scope: held.scope.join(" "),
        token_type: "Bearer",
        id_token: unsignedJwt({ iss: "https://accounts.google.com", aud: held.client, sub: "10769150350006150715", email: fixture.email, email_verified: true }),
      })
    }
    if (grant === "refresh_token") {
      if (fixture.refresh === "invalid_grant") return invalidGrant("the refresh token is expired or revoked (this fixture says so)")
      const scope = refreshes.get(form.get("refresh_token") ?? "")
      if (scope === undefined) return invalidGrant("the refresh token is not one this fake handed out")
      const { access, expires } = mint(scope)
      return Response.json({ access_token: access, expires_in: expires, scope: scope.join(" "), token_type: "Bearer" })
    }
    return Response.json({ error: "unsupported_grant_type", error_description: `fake-google: grant_type=${grant ?? "(none)"} is not served` }, { status: 400 })
  }

  const revoke = (form: URLSearchParams): Response => {
    const value = form.get("token") ?? ""
    if (value === "") return Response.json({ error: "invalid_request", error_description: "fake-google: /revoke was handed no token" }, { status: 400 })
    revoked.push(value)
    refreshes.delete(value)
    return new Response("", { status: 200 })
  }

  const wrongMethod = (expected: string): Response =>
    Response.json({ error: "method_not_allowed", error_description: `fake-google: this endpoint answers ${expected} alone` }, { status: 405 })
  /** THE SEARCH HOLD: armed by `holdNextSearch`, then the waiting search's gate. */
  let holdArmed = false
  let held: PromiseWithResolvers<void> | undefined

  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const url = new URL(request.url)
      const body = request.method === "POST" ? await request.text() : ""
      requests.push({ method: request.method, path: url.pathname, query: url.search, headers: Object.fromEntries(request.headers), body })
      const form = new URLSearchParams(body)
      if (url.pathname === AUTHORIZE_PATH) return request.method === "GET" ? consent(url) : wrongMethod("GET")
      if (url.pathname === TOKEN_PATH) return request.method === "POST" ? token(form) : wrongMethod("POST")
      if (url.pathname === REVOKE_PATH) return request.method === "POST" ? revoke(form) : wrongMethod("POST")
      const attachmentRoute = /^\/gmail\/gmail\/v1\/users\/me\/messages\/([^/]+)\/attachments\/([^/]+)$/.exec(url.pathname)
      if (attachmentRoute !== null) {
        // GMAIL'S OWN API, checked as the tool servers are: a token this fake
        // minted, unexpired, carrying a permission the route accepts, and a
        // message and attachment it holds.
        attachmentGets += 1
        if (request.method !== "GET") return wrongMethod("GET")
        const bearer = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1]
        const minted = bearer === undefined ? undefined : tokens.get(bearer)
        if (minted === undefined || minted.until <= Date.now() || toolServer.takeExpiry()) return Response.json({ error: { code: 401, message: "Request had invalid authentication credentials." } }, { status: 401 })
        if (!gmail.attachmentScopes.some((scope) => minted.scope.includes(scope))) return Response.json({ error: { code: 403, message: "Request had insufficient authentication scopes." } }, { status: 403 })
        const found = gmail.attachment(decodeURIComponent(attachmentRoute[1]!), decodeURIComponent(attachmentRoute[2]!))
        return found === undefined ? Response.json({ error: { code: 404, message: "Requested entity was not found." } }, { status: 404 }) : Response.json(found)
      }
      const host = /^\/([a-z]+)\/mcp\/v1$/.exec(url.pathname)?.[1]
      if (host === "gmailmcp" && holdArmed && request.headers.get("mcp-name") === "search_threads") {
        holdArmed = false
        const gate = Promise.withResolvers<void>()
        held = gate
        await gate.promise
      }
      if (host !== undefined) return toolServer.handle(request, body, host)
      return Response.json({ error: "not_found", error_description: `fake-google: ${url.pathname} is not an address this fake serves` }, { status: 404 })
    },
  })

  return {
    origin: `http://127.0.0.1:${server.port}`,
    rewrite,
    requests: () => requests,
    revoked: () => revoked,
    issued: () => issued,
    calls: () => ({ ...toolServer.calls(), ...(attachmentGets === 0 ? {} : { "attachments.get": attachmentGets }) }),
    answers: toolServer.answers,
    gmail,
    drive,
    docs,
    calendar,
    lapse: toolServer.lapse,
    holdNextSearch: () => {
      holdArmed = true
    },
    searchHeld: () => held !== undefined,
    releaseSearch: () => {
      const gate = held
      held = undefined
      gate?.resolve()
    },
    expire: toolServer.expire,
    stop: async () => {
      await server.stop(true)
    },
  }
}
