/**
 * THE FAKE'S TOOL-SERVER HALF — one `POST` of `tools/call` answered the way
 * Google's "Configure MCP form elicitation" page says, and refused in a
 * sentence wherever that page says Google refuses:
 *
 *   - a bearer token this fake did not mint, or one past its life: HTTP 401;
 *   - a token whose permissions include none the tool accepts: HTTP 403;
 *   - a missing `Content-Type`, `Accept` or `MCP-Protocol-Version`, a body that
 *     is not JSON-RPC `tools/call`, a `_meta` without the protocol version,
 *     the client's name or the form elicitation capability, an unknown tool:
 *     a JSON-RPC error naming what was wrong.
 *
 * A tool that asks first answers `input_required` with a Markdown message, a
 * question and parallel `enum`/`enumNames` lists, and an opaque
 * `requestState` bound to the exact name and arguments. The repeat carries the
 * state and the choice: a state bound to other arguments is ignored and a new
 * question asked; a state that has lapsed is a JSON-RPC error saying to call
 * again without it; **Don't allow** is a `complete` result with `isError` and
 * Google's sentence; an always-allow is remembered and skips later questions
 * it covers. A destructive call offers only **Allow once** and **Don't allow**.
 */

import { createHash, randomUUID } from "node:crypto"

import { isRecord } from "../../json.ts"
import type { Minted } from "./fake-google.ts"

/** What a tool does once it runs: an output, or an error sentence. */
export type Outcome = { readonly output: unknown } | { readonly error: string }

/** What a tool would ask before it runs, and whom an always-allow would cover. */
export interface Ask {
  readonly message: string
  /** Words for the question: `for these recipients`. */
  readonly verb: string
  readonly destructive?: boolean
  readonly audience?: ReadonlyArray<string>
  readonly resource?: string
  readonly owner?: string
}

export interface Plan {
  readonly ask?: Ask
  readonly run: () => Outcome
}

export type ToolTable = Readonly<Record<string, {
  readonly accepts: ReadonlyArray<string>
  readonly plan: (args: Record<string, unknown>) => Plan
}>>

const PROTOCOL_VERSION = "2026-07-28"

/** A metadata header's value as the body would say it: `=?base64?…?=` decoded. */
const decodedHeader = (value: string | null): string | undefined => {
  if (value === null) return undefined
  const sentinel = /^=\?base64\?(.*)\?=$/.exec(value)
  return sentinel === null ? value : Buffer.from(sentinel[1] ?? "", "base64").toString("utf8")
}
const DENIED = "Action canceled. The user declined the confirmation request."

const LABELS: Readonly<Record<string, string>> = {
  ALLOW_ONCE: "Allow once",
  ALLOW_AUDIENCE_ALWAYS: "Always allow for these recipients",
  ALLOW_RESOURCE_ALWAYS: "Always allow for this event",
  ALLOW_OWNER_ALWAYS: "Always allow for this owner",
  ALLOW_TOOL_ALWAYS: "Always allow this tool",
  DENY_ONCE: "Don't allow",
}

const sorted = (value: unknown): string =>
  JSON.stringify(value, (_key, held: unknown) =>
    isRecord(held) ? Object.fromEntries(Object.entries(held).sort(([a], [b]) => (a < b ? -1 : 1))) : held)

const bindingOf = (name: string, args: unknown): string => createHash("sha256").update(`${name}\n${sorted(args)}`).digest("hex")

export interface ToolServerOptions {
  /** Answer as one server-sent event instead of JSON. */
  readonly sse: () => boolean
  /** Offer the always-allow choices where Google would. */
  readonly persistent: () => boolean
  /** Answer with the JSON in the text part only, no `structuredContent`. */
  readonly textOnly: () => boolean
  /** Tool servers (by host label) whose MCP API the client's project has not enabled. */
  readonly disabled: () => ReadonlyArray<string>
  /** Tool servers (by host label) answering every call with this HTTP failure, such as 503 or 429. */
  readonly failing: () => Readonly<Record<string, number>>
}

/** The API a tool server's host label is, by the name Google's console gives it. */
const API_NAMES: Readonly<Record<string, string>> = {
  calendarmcp: "Calendar MCP API",
  gmailmcp: "Gmail MCP API",
  drivemcp: "Drive MCP API",
  docsmcp: "Docs MCP API",
}

export const makeToolServer = (servers: Readonly<Record<string, ToolTable>>, tokens: ReadonlyMap<string, Minted>, options: ToolServerOptions) => {
  const counts: Record<string, number> = {}
  const pending = new Map<string, { binding: string; lapsed: boolean }>()
  const always = new Set<string>()
  const answered: Array<{ readonly tool: string; readonly choice: string }> = []
  let expireNext = 0

  const json = (status: number, body: unknown): Response => Response.json(body, { status })
  const rpcError = (id: unknown, code: number, message: string): Response =>
    json(200, { jsonrpc: "2.0", id: id ?? null, error: { code, message: `fake-google: ${message}` } })
  const answer = (id: unknown, result: unknown): Response => {
    const message = { jsonrpc: "2.0", id, result }
    return options.sse()
      ? new Response(`event: message\ndata: ${JSON.stringify(message)}\n\n`, { status: 200, headers: { "content-type": "text/event-stream" } })
      : json(200, message)
  }
  const complete = (outcome: Outcome) =>
    "error" in outcome
      ? { resultType: "complete", isError: true, content: [{ type: "text", text: outcome.error }] }
      : {
        resultType: "complete",
        content: [{ type: "text", text: JSON.stringify(outcome.output) }],
        ...(options.textOnly() ? {} : { structuredContent: outcome.output }),
      }

  /** The always-allow keys a call would be covered by. */
  const coveredBy = (name: string, ask: Ask): ReadonlyArray<string> => [
    `tool:${name}`,
    ...(ask.audience === undefined ? [] : [`audience:${name}:${[...ask.audience].sort().join(",")}`]),
    ...(ask.resource === undefined ? [] : [`resource:${name}:${ask.resource}`]),
    ...(ask.owner === undefined ? [] : [`owner:${name}:${ask.owner}`]),
  ]

  const choicesFor = (ask: Ask): ReadonlyArray<string> =>
    ask.destructive === true || !options.persistent()
      ? ["ALLOW_ONCE", "DENY_ONCE"]
      : [
        "ALLOW_ONCE",
        ...(ask.audience === undefined ? [] : ["ALLOW_AUDIENCE_ALWAYS"]),
        ...(ask.resource === undefined ? [] : ["ALLOW_RESOURCE_ALWAYS"]),
        ...(ask.owner === undefined ? [] : ["ALLOW_OWNER_ALWAYS"]),
        "ALLOW_TOOL_ALWAYS",
        "DENY_ONCE",
      ]

  const question = (id: unknown, name: string, args: unknown, ask: Ask, client: string): Response => {
    const elicitationId = randomUUID()
    pending.set(elicitationId, { binding: bindingOf(name, args), lapsed: false })
    const choices = choicesFor(ask)
    return answer(id, {
      resultType: "input_required",
      inputRequests: {
        approval_choice: {
          method: "elicitation/create",
          params: {
            mode: "form",
            message: ask.message,
            requestedSchema: {
              type: "object",
              required: ["approval_choice"],
              properties: {
                approval_choice: {
                  type: "string",
                  title: `Allow ${client} to use ${name} ${ask.verb}?`,
                  enum: choices,
                  enumNames: choices.map((choice) => LABELS[choice] ?? choice),
                },
              },
            },
          },
        },
      },
      requestState: JSON.stringify({ elicitationId, requestBinding: bindingOf(name, args) }),
    })
  }

  const handle = (request: { readonly method: string; readonly headers: Headers }, body: string, host: string): Response => {
    if (request.method !== "POST") return json(405, { error: { code: 405, message: "fake-google: a tool server answers POST alone" } })
    const table = servers[host]
    if (table === undefined) return json(404, { error: { code: 404, message: `fake-google: no tool server for ${host}` } })
    const bearer = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1]
    const minted = bearer === undefined ? undefined : tokens.get(bearer)
    let said: unknown
    try {
      said = JSON.parse(body)
    } catch {
      return json(400, { error: { code: 400, message: "fake-google: the body is not JSON" } })
    }
    const id = isRecord(said) ? said["id"] : undefined
    const params = isRecord(said) && isRecord(said["params"]) ? said["params"] : undefined
    const name = typeof params?.["name"] === "string" ? params["name"] : undefined
    if (name !== undefined) counts[name] = (counts[name] ?? 0) + 1
    if (minted === undefined || minted.until <= Date.now()) {
      return json(401, { error: { code: 401, message: "fake-google: the access token is missing, unknown or expired" } })
    }
    if (expireNext > 0) {
      expireNext -= 1
      return json(401, { error: { code: 401, message: "fake-google: this fixture expires the token for this call" } })
    }
    if (!(request.headers.get("content-type") ?? "").includes("application/json")) return rpcError(id, -32600, "Content-Type must be application/json")
    const accept = request.headers.get("accept") ?? ""
    if (!accept.includes("application/json") || !accept.includes("text/event-stream")) return rpcError(id, -32600, "Accept must name application/json and text/event-stream")
    if (request.headers.get("mcp-protocol-version") !== PROTOCOL_VERSION) return rpcError(id, -32600, `MCP-Protocol-Version must be ${PROTOCOL_VERSION}`)
    // THE REQUEST METADATA HEADERS mirror the body (MCP 2026-07-28, Streamable
    // HTTP): `Mcp-Method` is `method`, and `Mcp-Name` is `params.name` for a
    // tools/call, decoded first when sent as `=?base64?…?=`. Missing or
    // different, Google answers 400 with JSON-RPC error -32020.
    const method = isRecord(said) ? said["method"] : undefined
    const named = decodedHeader(request.headers.get("mcp-name"))
    if (request.headers.get("mcp-method") !== method || (method === "tools/call" && (named === undefined || named !== name))) {
      return json(400, { error: { code: -32020, message: "Header mismatch" }, id: id ?? null, jsonrpc: "2.0" })
    }
    // AN API THE PROJECT HAS NOT ENABLED: Google refuses every call to it, in
    // its own words, naming the API and where to enable it. The project is invented.
    const failing = options.failing()[host]
    if (failing !== undefined) {
      return json(failing, { error: { code: failing, message: failing === 429 ? "Resource has been exhausted (e.g. check quota)." : "The service is currently unavailable." } })
    }
    if (options.disabled().includes(host)) {
      const api = API_NAMES[host] ?? host
      return json(403, {
        error: {
          code: 403,
          message: `${api} has not been used in project olai-example before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/${host}.googleapis.com/overview?project=olai-example then retry.`,
          status: "PERMISSION_DENIED",
        },
      })
    }
    if (!isRecord(said) || said["jsonrpc"] !== "2.0" || said["method"] !== "tools/call" || params === undefined) return rpcError(id, -32600, "this server answers one JSON-RPC tools/call")
    const meta = params["_meta"]
    const capabilities = isRecord(meta) ? meta["io.modelcontextprotocol/clientCapabilities"] : undefined
    const elicitation = isRecord(capabilities) ? capabilities["elicitation"] : undefined
    const info = isRecord(meta) ? meta["io.modelcontextprotocol/clientInfo"] : undefined
    if (!isRecord(meta) || meta["io.modelcontextprotocol/protocolVersion"] !== PROTOCOL_VERSION || !isRecord(info) || typeof info["name"] !== "string" || !isRecord(elicitation) || !isRecord(elicitation["form"])) {
      return rpcError(id, -32602, "params._meta must carry the protocol version, the client's name and the form elicitation capability")
    }
    const tool = name === undefined ? undefined : table[name]
    if (tool === undefined || name === undefined) return rpcError(id, -32602, `unknown tool ${String(name)}`)
    if (!tool.accepts.some((scope) => minted.scope.includes(scope))) {
      return json(403, { error: { code: 403, message: `fake-google: the token does not carry a permission ${name} accepts` } })
    }
    const args = isRecord(params["arguments"]) ? params["arguments"] : {}
    const plan = tool.plan(args)
    if (plan.ask === undefined || coveredBy(name, plan.ask).some((key) => always.has(key))) return answer(id, complete(plan.run()))
    const state = params["requestState"]
    if (typeof state !== "string") return question(id, name, args, plan.ask, info["name"])
    let parsed: unknown
    try {
      parsed = JSON.parse(state)
    } catch {
      return rpcError(id, -32602, "requestState is malformed: retry without inputResponses")
    }
    const elicitationId = isRecord(parsed) ? parsed["elicitationId"] : undefined
    const held = typeof elicitationId === "string" ? pending.get(elicitationId) : undefined
    if (held === undefined || held.lapsed) return rpcError(id, -32602, "the confirmation request expired or is not valid: retry without inputResponses")
    pending.delete(elicitationId as string)
    // BOUND TO OTHER ARGUMENTS: the approval is ignored and a new question asked.
    if (held.binding !== bindingOf(name, args)) return question(id, name, args, plan.ask, info["name"])
    const responses = params["inputResponses"]
    const response = isRecord(responses) ? responses["approval_choice"] : undefined
    const content = isRecord(response) ? response["content"] : undefined
    const choice = isRecord(response) && response["action"] === "accept" && isRecord(content) ? content["approval_choice"] : "DENY_ONCE"
    if (typeof choice !== "string" || !choicesFor(plan.ask).includes(choice)) return rpcError(id, -32602, `${String(choice)} was not offered`)
    answered.push({ tool: name, choice })
    if (choice === "DENY_ONCE") return answer(id, complete({ error: DENIED }))
    if (choice === "ALLOW_TOOL_ALWAYS") always.add(`tool:${name}`)
    if (choice === "ALLOW_AUDIENCE_ALWAYS" || choice === "ALLOW_RESOURCE_ALWAYS" || choice === "ALLOW_OWNER_ALWAYS") {
      for (const key of coveredBy(name, plan.ask).slice(1)) always.add(key)
    }
    return answer(id, complete(plan.run()))
  }

  return {
    handle,
    /** Calls received by Google's tool name, refused ones included. */
    calls: (): Readonly<Record<string, number>> => ({ ...counts }),
    /** Every choice a question was answered with, in order, by Google's tool name. */
    answers: (): ReadonlyArray<{ readonly tool: string; readonly choice: string }> => [...answered],
    /** Every question still waiting lapses, as one does after seven days. */
    lapse: (): void => {
      for (const held of pending.values()) held.lapsed = true
    },
    /** Answer the next `n` calls with HTTP 401, as for an expired token. */
    expire: (n: number): void => {
      expireNext = n
    },
    /** Spend one of those 401s on a request outside the tool servers. */
    takeExpiry: (): boolean => {
      if (expireNext === 0) return false
      expireNext -= 1
      return true
    },
  }
}
