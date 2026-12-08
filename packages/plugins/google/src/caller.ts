/**
 * ONE CALL TO A GOOGLE TOOL SERVER, AS SHAPES — the request and the parse of
 * the answer, with no I/O (Google's "Configure MCP form elicitation" page,
 * "Transport and stateless protocol requirements").
 *
 * A call is one JSON-RPC `POST` of `tools/call`, the only method olai sends a
 * tool server: the bearer token, the protocol version header, an `Accept`
 * naming both JSON and server-sent events, the request metadata headers, and
 * in `params._meta` the protocol version, olai's name and version, and the
 * form elicitation capability. There is no `initialize` and no session: every
 * request carries all of it.
 *
 * THE REQUEST METADATA HEADERS mirror the body (MCP 2026-07-28, Streamable
 * HTTP, "Request Metadata"): `Mcp-Method` is the body's `method`, and
 * `Mcp-Name` its `params.name`. Both are read off the one message they
 * describe, so they cannot disagree with it; Google answers a request without
 * them `400 Header mismatch`. A repeat that answers Google's question carries
 * `requestState` and `inputResponses` directly in `params`.
 *
 * The answer is JSON, or one server-sent event whose `data:` lines hold the
 * JSON-RPC message; {@link answerOf} reads both and sorts it into what the
 * caller does next.
 */

import { isRecord } from "./json.ts"

export const PROTOCOL_VERSION = "2026-07-28"

/** olai's own name and version, as `olai --version` says it. Google puts the
 *  name into its question ("Allow olai to use create_event…?"). */
export const CLIENT_INFO = { name: "olai", version: "0.1.0" } as const

/** The key Google's question and its answer travel under. */
export const APPROVAL = "approval_choice"

export interface Call {
  readonly id: number
  /** Google's own tool name, such as `list_events`. */
  readonly name: string
  readonly arguments: Readonly<Record<string, unknown>>
  /** The person's choice and the state Google bound it to, on a repeat. */
  readonly answer?: { readonly requestState: string; readonly choice: string }
}

/** A header value as the transport carries it: as written when it is visible
 *  ASCII with no edge spaces and not itself the sentinel, else the UTF-8 bytes
 *  in the `=?base64?…?=` sentinel. */
export const headerValue = (value: string): string =>
  /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/.test(value) && !(value.startsWith("=?base64?") && value.endsWith("?="))
    ? value
    : `=?base64?${Buffer.from(value, "utf8").toString("base64")}?=`

/** ONE CALL'S REQUEST: its body, and its headers with the metadata read off that body. */
export const callRequest = (token: string, call: Call): { readonly headers: Readonly<Record<string, string>>; readonly body: string } => {
  const message = {
    jsonrpc: "2.0",
    id: call.id,
    method: "tools/call",
    params: {
      name: call.name,
      arguments: call.arguments,
      ...(call.answer === undefined ? {} : {
        requestState: call.answer.requestState,
        inputResponses: { [APPROVAL]: { action: "accept", content: { [APPROVAL]: call.answer.choice } } },
      }),
      _meta: {
        "io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
        "io.modelcontextprotocol/clientInfo": CLIENT_INFO,
        "io.modelcontextprotocol/clientCapabilities": { elicitation: { form: {} } },
      },
    },
  }
  return {
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": PROTOCOL_VERSION,
      "mcp-method": message.method,
      "mcp-name": headerValue(message.params.name),
    },
    body: JSON.stringify(message),
  }
}

/** One of Google's choices: the identifier sent back, and Google's own words for it. */
export interface Choice {
  readonly value: string
  readonly label: string
}

/** Google's question, as it came. */
export interface Asked {
  readonly message: string
  readonly question: string
  readonly choices: ReadonlyArray<Choice>
  readonly requestState: string
}

/** WHAT THE ANSWER MEANS for the caller. */
export type Answer =
  /** A result, Google's own object as it came, `isError` and all. */
  | { readonly kind: "complete"; readonly result: Readonly<Record<string, unknown>> }
  /** Google asks the person first. */
  | { readonly kind: "question"; readonly asked: Asked }
  /** HTTP 401: the access token is missing, expired or not accepted. */
  | { readonly kind: "expired" }
  /** A JSON-RPC error, such as a lapsed or refused `requestState`. */
  | { readonly kind: "error"; readonly reason: string }
  /** An HTTP refusal other than 401: Google refused the tool server, not this
   *  one call (an API the project has not enabled, a quota, a malformed request). */
  | { readonly kind: "rejected"; readonly status: number; readonly message: string }
  /** Anything else: no answer (`unreached`), no client to call with
   *  (`unavailable`), or a body that is no JSON-RPC answer (no `why`). */
  | { readonly kind: "refused"; readonly reason: string; readonly why?: "unreached" | "unavailable" }

/** The JSON-RPC message an event stream carries: the `data:` lines of its
 *  events, joined per event, the last one that parses as an answer. */
const fromEvents = (body: string): unknown => {
  let found: unknown
  for (const event of body.split(/\r?\n\r?\n/)) {
    const data = event.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).replace(/^ /, "")).join("\n")
    if (data === "") continue
    try {
      const parsed: unknown = JSON.parse(data)
      if (isRecord(parsed) && ("result" in parsed || "error" in parsed)) found = parsed
    } catch {
      // A data line that is not JSON is not an answer.
    }
  }
  return found
}

/** The question in an `input_required` result, or `undefined` when its shape
 *  is not the one Google's page shows. */
const askedOf = (result: Record<string, unknown>): Asked | undefined => {
  const requests = result["inputRequests"]
  const request = isRecord(requests) ? requests[APPROVAL] : undefined
  const params = isRecord(request) ? request["params"] : undefined
  const schema = isRecord(params) ? params["requestedSchema"] : undefined
  const properties = isRecord(schema) ? schema["properties"] : undefined
  const choice = isRecord(properties) ? properties[APPROVAL] : undefined
  const state = result["requestState"]
  if (!isRecord(params) || !isRecord(choice) || typeof state !== "string") return undefined
  const values = choice["enum"]
  const labels = choice["enumNames"]
  if (!Array.isArray(values) || !values.every((value) => typeof value === "string") || values.length === 0) return undefined
  return {
    message: typeof params["message"] === "string" ? params["message"] : "",
    question: typeof choice["title"] === "string" ? choice["title"] : "",
    choices: values.map((value, at) => ({
      value,
      label: Array.isArray(labels) && typeof labels[at] === "string" ? labels[at] : value,
    })),
    requestState: state,
  }
}

const summary = (body: string): string => body.trim().replace(/\s+/g, " ").slice(0, 200)

export const answerOf = (answered: { readonly status: number; readonly type: string; readonly body: string }): Answer => {
  if (answered.status === 401) return { kind: "expired" }
  const said = answered.type.includes("text/event-stream")
    ? fromEvents(answered.body)
    : (() => {
      try {
        return JSON.parse(answered.body) as unknown
      } catch {
        return undefined
      }
    })()
  if (answered.status < 200 || answered.status >= 300) {
    const error = isRecord(said) ? said["error"] : undefined
    const message = isRecord(error) && typeof error["message"] === "string" ? error["message"] : summary(answered.body)
    return { kind: "rejected", status: answered.status, message }
  }
  if (!isRecord(said)) return { kind: "refused", reason: `Google answered something olai cannot read: ${summary(answered.body)}` }
  const error = said["error"]
  if (isRecord(error)) {
    return { kind: "error", reason: typeof error["message"] === "string" ? error["message"] : `JSON-RPC error ${String(error["code"])}` }
  }
  const result = said["result"]
  if (!isRecord(result)) return { kind: "refused", reason: "Google's answer carried no result" }
  if (result["resultType"] === "input_required") {
    const asked = askedOf(result)
    return asked === undefined
      ? { kind: "refused", reason: "Google asked a question olai cannot read" }
      : { kind: "question", asked }
  }
  return { kind: "complete", result }
}

/** What a tool says for an HTTP refusal: the status, and Google's message. */
export const rejectedSaid = (status: number, message: string): string => `Google answered HTTP ${status}${message === "" ? "" : `: ${message}`}`

/** The text parts of a result, joined. */
const textOf = (result: Readonly<Record<string, unknown>>): string => {
  const content = result["content"]
  const texts = Array.isArray(content)
    ? content.flatMap((part) => isRecord(part) && part["type"] === "text" && typeof part["text"] === "string" ? [part["text"]] : [])
    : []
  return texts.join("\n")
}

/**
 * WHAT GOOGLE ANSWERED, READ ONCE — the one reader every tool, story and check
 * goes through. A tool result may carry its answer as a structured object
 * (`structuredContent`), as JSON in its text part, or both; Google's pages show
 * the answer's fields but not which. So: the structured object when it is
 * there, otherwise the JSON object in the text, otherwise the text itself as
 * `{ text }`. The agent is handed this, once.
 */
export const contentOf = (result: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> => {
  const structured = result["structuredContent"]
  if (isRecord(structured)) return structured
  const text = textOf(result)
  try {
    const parsed: unknown = JSON.parse(text)
    if (isRecord(parsed)) return parsed
  } catch {
    // Not JSON: the text is the answer.
  }
  return { text }
}

/** The sentence of a result Google marked `isError`, from its text content. */
export const sentenceOf = (result: Readonly<Record<string, unknown>>): string => {
  return textOf(result).replace(/\n/g, " ").trim() || "Google refused the call and gave no reason"
}
