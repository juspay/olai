import { expect, test } from "bun:test"

import {
  authorizationUrl,
  base64url,
  challengeOf,
  emailOf,
  endpointsAt,
  exchangeRequest,
  GOOGLE,
  googleOf,
  loopbackOnly,
  missingOf,
  parseCallback,
  refreshRequest,
  revokeRequest,
  tokenAnswer,
  verifierOf,
} from "./oauth.ts"

const VARIABLE = "OLAI_GOOGLE_ENDPOINT"
const jwt = (claims: Record<string, unknown>): string =>
  `${base64url(new TextEncoder().encode("{}"))}.${base64url(new TextEncoder().encode(JSON.stringify(claims)))}.`

test("S256 is RFC 7636's own worked example", () => {
  expect(challengeOf("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM")
  const verifier = verifierOf(new Uint8Array(32).fill(7))
  expect(verifier).toHaveLength(43)
  expect(verifier).toMatch(/^[A-Za-z0-9_-]+$/)
  expect(base64url(new Uint8Array([0xfb, 0xff]))).toBe("-_8")
})

test("the authorization address asks for offline access, consent, S256 and every permission", () => {
  const url = new URL(authorizationUrl(GOOGLE, {
    client: "cid.apps.googleusercontent.com",
    redirect: "https://olai.example.com/_olai/google/oauth",
    state: "st-1",
    challenge: "ch-1",
    scopes: ["openid", "email", "https://www.googleapis.com/auth/calendar.events"],
  }))
  expect(url.origin + url.pathname).toBe(GOOGLE.authorize)
  const query = Object.fromEntries(url.searchParams)
  expect(query).toEqual({
    client_id: "cid.apps.googleusercontent.com",
    redirect_uri: "https://olai.example.com/_olai/google/oauth",
    response_type: "code",
    scope: "openid email https://www.googleapis.com/auth/calendar.events",
    access_type: "offline",
    prompt: "consent",
    state: "st-1",
    code_challenge: "ch-1",
    code_challenge_method: "S256",
  })
})

test("the three form bodies carry exactly what the token and revoke endpoints take", () => {
  const exchange = exchangeRequest(GOOGLE, { client: "c", secret: "s", code: "k", redirect: "r", verifier: "v" })
  expect(exchange.url).toBe(GOOGLE.token)
  expect(Object.fromEntries(new URLSearchParams(exchange.body))).toEqual({
    grant_type: "authorization_code", client_id: "c", client_secret: "s", code: "k", redirect_uri: "r", code_verifier: "v",
  })
  const refresh = refreshRequest(GOOGLE, { client: "c", secret: "s", refreshToken: "1//rt" })
  expect(Object.fromEntries(new URLSearchParams(refresh.body))).toEqual({
    grant_type: "refresh_token", client_id: "c", client_secret: "s", refresh_token: "1//rt",
  })
  expect(revokeRequest(GOOGLE, "1//rt")).toEqual({ url: GOOGLE.revoke, body: "token=1%2F%2Frt" })
})

test("Google's addresses unless a loopback origin is named, and then all of them on it", () => {
  expect(googleOf(undefined, VARIABLE)).toEqual({ kind: "endpoints", endpoints: GOOGLE })
  expect(googleOf("  ", VARIABLE)).toEqual({ kind: "endpoints", endpoints: GOOGLE })
  expect(GOOGLE.tools("calendarmcp")).toBe("https://calendarmcp.googleapis.com/mcp/v1")
  const at = googleOf("http://127.0.0.1:7714", VARIABLE)
  expect(at.kind).toBe("endpoints")
  if (at.kind === "endpoints") {
    const local = endpointsAt("http://127.0.0.1:7714")
    expect([at.endpoints.authorize, at.endpoints.token, at.endpoints.revoke]).toEqual([local.authorize, local.token, local.revoke])
    expect(at.endpoints.token).toBe("http://127.0.0.1:7714/token")
    expect(at.endpoints.tools("calendarmcp")).toBe("http://127.0.0.1:7714/calendarmcp/mcp/v1")
  }
  for (const value of ["http://localhost:9", "http://[::1]:9"]) expect(googleOf(value, VARIABLE).kind).toBe("endpoints")
})

test("anything but a bare loopback origin is refused in a sentence naming the variable", () => {
  for (const value of ["https://olai.example.com", "http://127.0.0.1:9/path", "http://127.0.0.1:9/?x=1", "https://127.0.0.1:9", "not a url"]) {
    expect(googleOf(value, VARIABLE), value).toEqual({ kind: "refused", reason: loopbackOnly(VARIABLE) })
  }
  expect(loopbackOnly(VARIABLE)).toContain(VARIABLE)
})

test("a callback is a code and a state, or Google's refusal in its own words", () => {
  expect(parseCallback("/_olai/google/oauth?code=k&state=s")).toEqual({ kind: "code", code: "k", state: "s" })
  expect(parseCallback("/_olai/google/oauth?error=access_denied")).toEqual({ kind: "refused", reason: "access_denied" })
  expect(parseCallback("/_olai/google/oauth?error=access_denied&error_description=no")).toEqual({ kind: "refused", reason: "access_denied: no" })
  expect(parseCallback("/_olai/google/oauth?code=k").kind).toBe("refused")
  expect(parseCallback("/_olai/google/oauth").kind).toBe("refused")
})

test("a token answer carries the ID token's address and the permissions granted", () => {
  const answer = tokenAnswer(200, JSON.stringify({
    access_token: "at", refresh_token: "1//rt", expires_in: 3599, scope: "openid email",
    id_token: jwt({ email: "alice@olai.example.com", email_verified: true }),
  }))
  expect(answer).toEqual({ ok: true, tokens: { accessToken: "at", refreshToken: "1//rt", expiresIn: 3599, scope: "openid email", email: "alice@olai.example.com" } })
  // A refresh answer carries no refresh token and no ID token: keep what is held.
  expect(tokenAnswer(200, JSON.stringify({ access_token: "at2" }))).toEqual({
    ok: true, tokens: { accessToken: "at2", refreshToken: null, expiresIn: 3600, scope: null, email: null },
  })
})

test("a word from a 4xx is a verdict; a 5xx, a page that is not JSON or no token is a wait", () => {
  expect(tokenAnswer(400, JSON.stringify({ error: "invalid_grant", error_description: "revoked" })))
    .toEqual({ ok: false, error: "invalid_grant", description: "revoked", retry: false })
  expect(tokenAnswer(503, JSON.stringify({ error: "backend_error" }))).toMatchObject({ ok: false, retry: true })
  expect(tokenAnswer(502, "<html>bad gateway</html>")).toMatchObject({ ok: false, error: "HTTP 502", retry: true })
  expect(tokenAnswer(200, "{}")).toMatchObject({ ok: false, error: "no-access-token", retry: true })
})

test("an ID token's email is read off its payload, and anything else is no address", () => {
  expect(emailOf(jwt({ email: "alice@olai.example.com" }))).toBe("alice@olai.example.com")
  expect(emailOf(jwt({ sub: "1" }))).toBeNull()
  expect(emailOf("not-a-jwt")).toBeNull()
  expect(emailOf("a.!!!.c")).toBeNull()
  expect(emailOf(undefined)).toBeNull()
})

test("missing permissions are those asked for and not in the granted list", () => {
  expect(missingOf(["a", "b"], "openid b email")).toEqual(["a"])
  expect(missingOf(["a"], "a")).toEqual([])
  expect(missingOf(["a"], "")).toEqual(["a"])
})
