/**
 * THE JOINTLESS ADDRESS'S TWO PURE FUNCTIONS: one for what a request means
 * there, one for what an answer says there.
 *
 * The address is the same MCP server as `/mcp` — same roster, same bearer
 * rules, same owner — reached through a tool-name spelling with no underscore
 * in the tool half (`@olai/plugin-api/tool-names`). Everything else in a frame
 * crosses untouched, so this file is the whole of the difference.
 */

import { jointed, jointless } from "@olai/plugin-api/tool-names"

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** What a request becomes on the jointless address: the frame to dispatch, or
 *  the name to refuse. A name this address cannot read is refused here rather
 *  than passed on, because passing it on is a call of a tool it does not name. */
export type JointlessRequest =
  | { readonly forward: unknown }
  | { readonly refused: { readonly id: unknown; readonly name: string } }

/**
 * A `tools/call` name is the jointed spelling of a tool olai serves
 * (`markdownRead` is `markdown_read`); a name holding `_`, or anything else
 * {@link jointed} refuses, is nobody's and nothing is dispatched. Every other
 * method crosses as it arrived.
 */
export const jointlessRequest = (message: unknown): JointlessRequest => {
  if (!record(message) || message["method"] !== "tools/call") return { forward: message }
  const params = message["params"]
  if (!record(params)) return { forward: message }
  const name = params["name"]
  if (typeof name !== "string") return { forward: message }
  const tool = jointed(name)
  return tool === null
    ? { refused: { id: message["id"] ?? null, name } }
    : { forward: { ...message, params: { ...params, name: tool } } }
}

/**
 * The answer to a `tools/list` request, under jointless names. A tool with no
 * such spelling is LEFT OUT rather than listed under a name this address cannot
 * call back. Every other reply crosses untouched — an error, a notification's
 * `null`, and a reply to another method that happens to carry a `tools` list.
 */
export const jointlessReply = (reply: unknown, request: unknown): unknown => {
  if (!record(request) || request["method"] !== "tools/list") return reply
  if (!record(reply) || !record(reply["result"])) return reply
  const result = reply["result"]
  const tools = result["tools"]
  if (!Array.isArray(tools)) return reply
  return {
    ...reply,
    result: {
      ...result,
      tools: tools.flatMap((tool) => {
        if (!record(tool) || typeof tool["name"] !== "string") return []
        const name = jointless(tool["name"])
        return name === null ? [] : [{ ...tool, name }]
      }),
    },
  }
}
