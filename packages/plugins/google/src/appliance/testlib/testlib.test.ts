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

const signedIn = async (fake: FakeGoogle, scope = `openid email ${EVENTS}`): Promise<string> => {
  const code = codeOf(await authorize(fake, { scope }))
  return ((await (await exchange(fake, code)).json()) as Record<string, string>)["access_token"] ?? ""
}

const META = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientInfo": { name: "olai", version: "0.1.0" },
  "io.modelcontextprotocol/clientCapabilities": { elicitation: { form: {} } },
}

/** One tools/call; its `Mcp-Name` is the body's tool name unless `headers` says otherwise. */
const toolCall = (fake: FakeGoogle, token: string, over: { host?: string; headers?: Record<string, string | undefined>; params?: Record<string, unknown> } = {}) => {
  const params = { name: "list_calendars", arguments: {}, _meta: META, ...over.params }
  const headers: Record<string, string | undefined> = {
    authorization: `Bearer ${token}`, "content-type": "application/json",
    accept: "application/json, text/event-stream", "mcp-protocol-version": "2026-07-28",
    "mcp-method": "tools/call", "mcp-name": String(params.name), ...over.headers,
  }
  return fetch(`${fake.origin}/${over.host ?? "calendarmcp"}/mcp/v1`, {
    method: "POST",
    headers: Object.fromEntries(Object.entries(headers).filter((entry): entry is [string, string] => entry[1] !== undefined)),
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params }),
  })
}

test("the tool server answers a call made the way Google's page says, and counts it", async () => {
  const fake = await start()
  const token = await signedIn(fake, `openid email ${EVENTS} https://www.googleapis.com/auth/calendar.calendarlist.readonly`)
  const answered = await (await toolCall(fake, token)).json() as { result: { structuredContent: { calendars: unknown[] } } }
  expect(answered.result.structuredContent.calendars).toHaveLength(2)
  expect(fake.calls()).toEqual({ list_calendars: 1 })
})

test("the tool server records the choice each question was answered with", async () => {
  const fake = await start()
  const token = await signedIn(fake)
  const asked = await toolCall(fake, token, {
    params: {
      name: "create_event",
      arguments: {
        calendarId: "primary",
        summary: "order the worktop",
        startTime: "2026-08-12T10:00:00",
        endTime: "2026-08-12T10:30:00",
        attendees: ["bob@olai.example.com"],
      },
    },
  })
  const requestState = ((await asked.json()) as { result: { requestState: string } }).result.requestState
  await toolCall(fake, token, {
    params: {
      name: "create_event",
      arguments: {
        calendarId: "primary",
        summary: "order the worktop",
        startTime: "2026-08-12T10:00:00",
        endTime: "2026-08-12T10:30:00",
        attendees: ["bob@olai.example.com"],
      },
      requestState,
      inputResponses: { approval_choice: { action: "accept", content: { approval_choice: "ALLOW_ONCE" } } },
    },
  })
  expect(fake.answers()).toEqual([{ tool: "create_event", choice: "ALLOW_ONCE" }])
})

test("the tool server refuses a token it did not mint, and a token without the tool's permission", async () => {
  const fake = await start()
  expect((await toolCall(fake, "ya29.somebody-elses")).status).toBe(401)
  const token = await signedIn(fake)
  expect((await toolCall(fake, token)).status).toBe(403)
})

test("the tool server refuses a call missing the headers, the _meta or a known tool, in a JSON-RPC error", async () => {
  const fake = await start()
  const token = await signedIn(fake)
  const errorOf = async (answer: Response) => ((await answer.json()) as { error?: { message: string } }).error?.message ?? ""
  expect(await errorOf(await toolCall(fake, token, { headers: { "mcp-protocol-version": "2025-06-18" } }))).toContain("MCP-Protocol-Version")
  expect(await errorOf(await toolCall(fake, token, { headers: { accept: "application/json" } }))).toContain("Accept")
  expect(await errorOf(await toolCall(fake, token, { params: { name: "list_events", _meta: {} } }))).toContain("_meta")
  expect(await errorOf(await toolCall(fake, token, { params: { name: "send_message" } }))).toContain("unknown tool")
})

test("the tool server refuses a call without Mcp-Method or Mcp-Name as Google does: 400, Header mismatch", async () => {
  const fake = await start()
  const token = await signedIn(fake, `openid email ${EVENTS} https://www.googleapis.com/auth/calendar.calendarlist.readonly`)
  const MISMATCH = { error: { code: -32020, message: "Header mismatch" }, id: 1, jsonrpc: "2.0" }
  for (const headers of [{ "mcp-method": undefined }, { "mcp-name": undefined }, { "mcp-method": undefined, "mcp-name": undefined }, { "mcp-method": "tools/list" }]) {
    const answer = await toolCall(fake, token, { headers })
    expect(answer.status).toBe(400)
    expect(await answer.json()).toEqual(MISMATCH)
  }
  expect(fake.calls()).toEqual({ list_calendars: 4 })
})

test("the tool server refuses an Mcp-Name that differs from the body's tool, and reads one sent in the base64 sentinel", async () => {
  const fake = await start()
  const token = await signedIn(fake, `openid email ${EVENTS} https://www.googleapis.com/auth/calendar.calendarlist.readonly`)
  const differs = await toolCall(fake, token, { headers: { "mcp-name": "list_events" } })
  expect(differs.status).toBe(400)
  expect(await differs.json()).toEqual({ error: { code: -32020, message: "Header mismatch" }, id: 1, jsonrpc: "2.0" })
  const encoded = await toolCall(fake, token, { headers: { "mcp-name": `=?base64?${Buffer.from("list_calendars").toString("base64")}?=` } })
  expect(encoded.status).toBe(200)
})

test("a streaming fixture answers as one server-sent event", async () => {
  const fake = await start({ email: ADDRESS, sse: true })
  const token = await signedIn(fake)
  const answer = await toolCall(fake, token, { params: { name: "get_event", arguments: { eventId: "measure-kitchen" } } })
  expect(answer.headers.get("content-type")).toContain("text/event-stream")
  expect(await answer.text()).toMatch(/^event: message\ndata: \{.*"summary":"measure the kitchen"/s)
})

test("the fake's mail label tools make nested parents, recolour, label one message, and refuse Gmail's own labels", async () => {
  const fake = await start()
  const token = await signedIn(fake, "openid email https://www.googleapis.com/auth/gmail.labels https://www.googleapis.com/auth/gmail.messages")
  const mail = async (name: string, args: Record<string, unknown>) => {
    const answer = await toolCall(fake, token, { host: "gmailmcp", params: { name, arguments: args } })
    return (await answer.json()) as { result: { structuredContent?: Record<string, unknown>; isError?: boolean; content: Array<{ text: string }> } }
  }
  const listed = await mail("list_labels", {})
  expect((listed.result.structuredContent?.["labels"] as ReadonlyArray<unknown>).length).toBe(9)

  const created = await mail("create_label", { displayName: "Projects/Alpha" })
  expect(created.result.structuredContent).toMatchObject({ name: "Projects/Alpha", labelType: "USER" })
  expect(fake.gmail.labels().map((label) => label.name)).toEqual(["INBOX", "UNREAD", "STARRED", "IMPORTANT", "TRASH", "SENT", "DRAFT", "waiting", "kitchen", "Projects", "Projects/Alpha"])
  const duplicate = await mail("create_label", { displayName: "projects/alpha" })
  expect(duplicate.result.isError).toBe(true)
  expect(duplicate.result.content[0]?.text).toBe("A label named projects/alpha already exists.")

  const system = await mail("update_label", { labelId: "INBOX", displayName: "the inbox" })
  expect([system.result.isError, system.result.content[0]?.text]).toEqual([true, "Cannot update the system label INBOX."])
  const held = await mail("update_label", { labelId: "Label_1", displayName: "paid", colorPreset: "LABEL_COLOR_PRESET_RED" })
  expect(held.result.structuredContent).toMatchObject({ labelId: "Label_1", name: "paid", colorPreset: "LABEL_COLOR_PRESET_RED" })
  const again = await mail("list_labels", {})
  expect((again.result.structuredContent?.["labels"] as ReadonlyArray<{ name: string; colorPreset?: string }>).find((label) => label.name === "paid")?.colorPreset)
    .toBe("LABEL_COLOR_PRESET_RED")

  const labelled = await mail("update_message_labels", { messageId: "m-quote", addLabelIds: ["Label_1"] })
  expect(labelled.result.structuredContent).toEqual({ messageId: "m-quote", labelIds: ["INBOX", "UNREAD", "Label_1"] })
  const unknown = await mail("update_message_labels", { messageId: "m-quote", addLabelIds: ["Label_99"] })
  expect([unknown.result.isError, unknown.result.content[0]?.text]).toEqual([true, "Invalid label: Label_99"])

  const other = await start()
  expect(other.gmail.labels().map((label) => label.name)).not.toContain("Projects/Alpha")
})
