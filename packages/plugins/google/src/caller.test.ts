import { expect, test } from "bun:test"

import { answerOf, callBody, callHeaders, CLIENT_INFO, contentOf, PROTOCOL_VERSION, sentenceOf } from "./caller.ts"

const QUESTION = {
  resultType: "input_required",
  inputRequests: {
    approval_choice: {
      method: "elicitation/create",
      params: {
        mode: "form",
        message: "**order the worktop**  \n2026-08-12 · 10:00",
        requestedSchema: {
          type: "object",
          properties: {
            approval_choice: { type: "string", title: "Allow olai to use create_event?", enum: ["ALLOW_ONCE", "DENY_ONCE"], enumNames: ["Allow once", "Don't allow"] },
          },
        },
      },
    },
  },
  requestState: "{\"elicitationId\":\"e-1\"}",
}

test("a call is one JSON-RPC tools/call with the headers and _meta Google's page asks for", () => {
  expect(callHeaders("ya29.t")).toEqual({
    authorization: "Bearer ya29.t",
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "mcp-protocol-version": PROTOCOL_VERSION,
  })
  expect(JSON.parse(callBody({ id: 7, name: "list_events", arguments: { calendarId: "primary" } }))).toEqual({
    jsonrpc: "2.0",
    id: 7,
    method: "tools/call",
    params: {
      name: "list_events",
      arguments: { calendarId: "primary" },
      _meta: {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientInfo": CLIENT_INFO,
        "io.modelcontextprotocol/clientCapabilities": { elicitation: { form: {} } },
      },
    },
  })
})

test("a repeat carries requestState and inputResponses directly in params, not in _meta", () => {
  const params = JSON.parse(callBody({ id: 8, name: "create_event", arguments: { summary: "x" }, answer: { requestState: "s", choice: "ALLOW_ONCE" } })).params
  expect(params.requestState).toBe("s")
  expect(params.inputResponses).toEqual({ approval_choice: { action: "accept", content: { approval_choice: "ALLOW_ONCE" } } })
  expect(params._meta.requestState).toBeUndefined()
})

test("a JSON answer and the same answer as one server-sent event read alike", () => {
  const message = { jsonrpc: "2.0", id: 1, result: { resultType: "complete", content: [{ type: "text", text: "{}" }], structuredContent: { events: [] } } }
  const json = answerOf({ status: 200, type: "application/json", body: JSON.stringify(message) })
  const sse = answerOf({ status: 200, type: "text/event-stream", body: `event: message\nid: 1\ndata: ${JSON.stringify(message)}\n\n` })
  expect(json).toEqual({ kind: "complete", result: message.result })
  expect(sse).toEqual(json)
})

test("a question is read into Google's message, question, paired choices and state", () => {
  expect(answerOf({ status: 200, type: "application/json", body: JSON.stringify({ jsonrpc: "2.0", id: 1, result: QUESTION }) })).toEqual({
    kind: "question",
    asked: {
      message: "**order the worktop**  \n2026-08-12 · 10:00",
      question: "Allow olai to use create_event?",
      choices: [{ value: "ALLOW_ONCE", label: "Allow once" }, { value: "DENY_ONCE", label: "Don't allow" }],
      requestState: "{\"elicitationId\":\"e-1\"}",
    },
  })
})

test("a 401 is an expired token; a JSON-RPC error is an error; anything else is refused in words", () => {
  expect(answerOf({ status: 401, type: "application/json", body: "{}" })).toEqual({ kind: "expired" })
  expect(answerOf({ status: 200, type: "application/json", body: JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32602, message: "retry without inputResponses" } }) }))
    .toEqual({ kind: "error", reason: "retry without inputResponses" })
  expect(answerOf({ status: 403, type: "application/json", body: JSON.stringify({ error: { code: 403, message: "insufficient scopes" } }) }))
    .toEqual({ kind: "refused", reason: "Google answered HTTP 403: insufficient scopes" })
  expect(answerOf({ status: 200, type: "text/html", body: "<html>" }).kind).toBe("refused")
  expect(answerOf({ status: 200, type: "application/json", body: JSON.stringify({ jsonrpc: "2.0", id: 1, result: { resultType: "input_required" } }) }).kind).toBe("refused")
})

test("a refusal's sentence is the text content Google sent", () => {
  expect(sentenceOf({ isError: true, content: [{ type: "text", text: "Action canceled. The user declined the confirmation request." }] }))
    .toBe("Action canceled. The user declined the confirmation request.")
  expect(sentenceOf({ isError: true })).toBe("Google refused the call and gave no reason")
})

test("Google's answer is read once: the structured object, else the JSON in the text, else the text", () => {
  const text = (said: string) => ({ resultType: "complete", content: [{ type: "text", text: said }] })
  expect(contentOf({ ...text('{"events":[1]}'), structuredContent: { events: [2] } })).toEqual({ events: [2] })
  expect(contentOf(text('{"events":[1]}'))).toEqual({ events: [1] })
  expect(contentOf(text("Event deleted."))).toEqual({ text: "Event deleted." })
  expect(contentOf(text("[1, 2]"))).toEqual({ text: "[1, 2]" })
})
