/**
 * THE FAKE GOOGLE, HELD TO THE PAGES IT COPIES: it refuses what Google
 * refuses, so a regression in the plugin's own requests fails a scenario
 * instead of passing against a permissive stand-in.
 */

import { afterEach, expect, test } from "bun:test"
import { createHash } from "node:crypto"

import { type FakeGoogle, startFakeGoogleFor } from "./fake-google.ts"
import { ADDRESS } from "./fixtures.ts"

const EVENTS = "https://www.googleapis.com/auth/calendar.events"
const started: FakeGoogle[] = []
afterEach(async () => {
  await Promise.all(started.splice(0).map((fake) => fake.stop()))
})

const start = async (input: Parameters<typeof startFakeGoogleFor>[0] = { email: ADDRESS }) => {
  const fake = await startFakeGoogleFor(input)
  started.push(fake)
  return fake
}

const VERIFIER = "v".repeat(43)
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url")

const authorize = async (fake: FakeGoogle, over: Record<string, string> = {}) => {
  const query = new URLSearchParams({
    client_id: "cid", redirect_uri: "http://127.0.0.1:7714/_olai/google/oauth", response_type: "code",
    scope: `openid email ${EVENTS}`, access_type: "offline", prompt: "consent", state: "st",
    code_challenge: CHALLENGE, code_challenge_method: "S256", ...over,
  })
  return fetch(`${fake.origin}/o/oauth2/v2/auth?${query}`, { redirect: "manual" })
}

const exchange = (fake: FakeGoogle, code: string, over: Record<string, string> = {}) =>
  fetch(`${fake.origin}/token`, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code", code, client_id: "cid", client_secret: "sec",
      redirect_uri: "http://127.0.0.1:7714/_olai/google/oauth", code_verifier: VERIFIER, ...over,
    }),
  })

const codeOf = (answer: Response): string => new URL(answer.headers.get("location") ?? "").searchParams.get("code") ?? ""

test("the consent screen refuses a request missing what makes the flow safe or durable", async () => {
  const fake = await start()
  const wrongs: Array<Record<string, string>> = [{ access_type: "online" }, { prompt: "select_account" }, { code_challenge_method: "plain" }, { scope: EVENTS }]
  for (const wrong of wrongs) {
    const answer = await authorize(fake, wrong)
    expect(answer.status, JSON.stringify(wrong)).toBe(400)
  }
  const ok = await authorize(fake)
  expect(ok.status).toBe(302)
  expect(new URL(ok.headers.get("location") ?? "").searchParams.get("state")).toBe("st")
})

test("an exchange answers an ID token naming the account, and a code is spent once", async () => {
  const fake = await start()
  const code = codeOf(await authorize(fake))
  const answer = await (await exchange(fake, code)).json() as Record<string, string>
  expect(answer["scope"]).toBe(`openid email ${EVENTS}`)
  const claims = JSON.parse(Buffer.from(answer["id_token"]?.split(".")[1] ?? "", "base64url").toString())
  expect(claims.email).toBe(ADDRESS)
  expect((await exchange(fake, code)).status).toBe(400)
})

test("an exchange with the wrong verifier, client or redirect is refused", async () => {
  const fake = await start()
  const wrongs: Array<Record<string, string>> = [{ code_verifier: "w".repeat(43) }, { client_id: "other" }, { redirect_uri: "http://127.0.0.1:1/x" }, { client_secret: "" }]
  for (const wrong of wrongs) {
    const code = codeOf(await authorize(fake))
    expect((await exchange(fake, code, wrong)).status, JSON.stringify(wrong)).toBe(400)
  }
})

test("a withheld permission is not granted, and a refresh answers no refresh token", async () => {
  const fake = await start({ email: ADDRESS, withhold: [EVENTS] })
  const answer = await (await exchange(fake, codeOf(await authorize(fake)))).json() as Record<string, string>
  expect(answer["scope"]).toBe("openid email")
  const refreshed = await (await fetch(`${fake.origin}/token`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: answer["refresh_token"] ?? "", client_id: "cid", client_secret: "sec" }),
  })).json() as Record<string, unknown>
  expect(refreshed["refresh_token"]).toBeUndefined()
  expect(refreshed["scope"]).toBe("openid email")
  expect(fake.issued()).toHaveLength(2)
})

test("a fixture that refuses refreshes answers invalid_grant, and a revoke is recorded", async () => {
  const fake = await start({ email: ADDRESS, refresh: "invalid_grant" })
  const answer = await (await exchange(fake, codeOf(await authorize(fake)))).json() as Record<string, string>
  const refused = await fetch(`${fake.origin}/token`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: answer["refresh_token"] ?? "" }),
  })
  expect(refused.status).toBe(400)
  expect(((await refused.json()) as Record<string, unknown>)["error"]).toBe("invalid_grant")
  await fetch(`${fake.origin}/revoke`, { method: "POST", body: new URLSearchParams({ token: "1//x" }) })
  expect(fake.revoked()).toEqual(["1//x"])
})
