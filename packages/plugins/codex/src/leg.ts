/**
 * CODEX-ACP'S WIRE, read conservatively.
 *
 * The adapter exposes useful display titles for tool calls, but neither the
 * call id nor the `_meta` carried to olai exposes the stable programmatic tool
 * name/server pair. Display reads the MCP server/tool from rawInput. Those titles are not an approval boundary. Consequently a
 * Codex permission request is always left to the person: failing to recognise
 * a call may cost a click, while guessing could grant authority nobody gave.
 *
 */
import { namedExactly, type Leg, type Meta, type Reported } from "@kolu/acp/engine"

import { AIR } from "./activity.ts"

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

const fieldIn = (value: unknown, key: string): unknown => record(value)?.[key]

/** The extension is advertised at the initialize response's top-level meta. */
const steeringAdvertised = (initialized: unknown): boolean =>
  fieldIn(fieldIn(fieldIn(initialized, "_meta"), "steering"), "supported") === true

/** The opt-in olai sends with every steer: a steer that finds no turn leaves
 *  the message with olai, which sends it as its own prompt. */
const STEER_WHEN_IDLE = { steering: { idleBehavior: "promptRequired" } }

/**
 * Only `injected` put the message into the running turn. Under
 * {@link STEER_WHEN_IDLE} the adapter answers an idle steer with
 * `{outcome: "promptRequired", reason: "noRunningTurn"}` and never starts a
 * turn of its own (`startedNewTurn` is its answer to a client that did not opt
 * in).
 */
const steerTaken = (answered: unknown): boolean => fieldIn(answered, "outcome") === "injected"

/**
 * Only `promptRequired` says no turn was running, so olai sends the words as
 * an ordinary prompt. codex-acp keeps no queue, so `failed` and anything
 * unknown leave the words on their row, not sent: a prompt sent then could
 * land while the turn still runs.
 */
const steerNoTurn = (answered: unknown): boolean => fieldIn(answered, "outcome") === "promptRequired"

/** codex-acp reports an MCP server that failed, was cancelled, or was skipped
 * at startup as a failed tool call titled `mcp__<server>__startup` with id
 * `mcp_startup.<encodeURIComponent(server)>.<uuid>`. Match both; ordinary
 * failed tools are not evidence that their entire server disconnected. Keep
 * the adapter's reason. */
export const serversInUpdate = (update: unknown): ReadonlyArray<Reported> | null => {
  if (fieldIn(update, "sessionUpdate") !== "tool_call" || fieldIn(update, "status") !== "failed") return null
  const id = fieldIn(update, "toolCallId")
  const title = fieldIn(update, "title")
  const name = typeof title === "string" ? /^mcp__(.+)__startup$/s.exec(title)?.[1] : undefined
  if (name === undefined || typeof id !== "string") return null
  const prefix = `mcp_startup.${encodeURIComponent(name)}.`
  if (!id.startsWith(prefix) || id.length === prefix.length) return null
  const content = fieldIn(update, "content")
  const words = Array.isArray(content) ? content.flatMap((block) => {
    const inner = fieldIn(block, "content")
    const text = fieldIn(inner, "text")
    return fieldIn(block, "type") === "content" && fieldIn(inner, "type") === "text" && typeof text === "string"
      ? [text] : []
  }) : []
  return [{ name, attached: false, said: words.join("\n") || "MCP startup failed" }]
}

export const CODEX: Leg = {
  spelling: null,
  mcpCall: (frame, servers) => {
    const server = fieldIn(frame.rawInput, "server")
    const tool = fieldIn(frame.rawInput, "tool")
    return frame._meta?.["is_mcp_tool_call"] === true && typeof server === "string"
      && typeof tool === "string" && tool !== "" && servers.includes(server) ? [{ server, tool }] : []
  },
  replyIn,
  nativeActivity: AIR,
  serversInUpdate,
  toolNameIn: (_meta: Meta) => null,
  toolNameOf: () => null,
  allowedWithoutAsking: () => null,
  parentToolUse: () => null,
  spawned: () => null,
  backgroundTask: () => null,
  taskNotification: () => null,
  listedIn: () => null,
  prologueIn: () => null,
  // The orchestrator intentionally runs like `codex --yolo`: no approval
  // prompts and unrestricted filesystem/network access, on new and loaded sessions.
  bypassMode: "agent-full-access",
  bypassModeRequired: true,
  steering: {
    method: "_session/steering",
    meta: STEER_WHEN_IDLE,
    timeout: "30 seconds",
    taken: steerTaken,
    noTurn: steerNoTurn,
    advertised: steeringAdvertised,
  },
  // codex-acp advertises steering, not ordinary busy-turn prompt queueing.
  queues: () => false,
  rawMessages: null,
  terminalOutput: true,
  models: { config: "model", nameIn: namedExactly },
}

export function replyIn(rawOutput: unknown): Record<string, unknown> | undefined {
  return record(fieldIn(fieldIn(rawOutput, "result"), "structuredContent"))
}
