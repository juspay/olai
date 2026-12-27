/**
 * Adapter fixtures shared by the leg bench and the executable e2e fake.
 *
 * The shapes are pi-acp 0.0.36's, read from source at `v0.0.36`
 * (`src/acp/session.ts`), not recorded: a call that is not `bash` is announced
 * with the TOOL'S NAME as its title — the bridge registers olai's tools as
 * `<server>_<tool>` — under the model provider's own call id, and it completes
 * with pi's tool result as `rawOutput` and its text as one content block,
 * `failed` when the result says `isError`.
 */
import type { ToolCall, ToolCallContent } from "@agentclientprotocol/sdk"
/** Structural CallToolResult subset used by these text-only fixtures. */
export interface CallToolResult {
  readonly content: { type: "text"; text: string }[]
  readonly structuredContent?: Record<string, unknown>
  readonly isError?: boolean
}
export const announced = (server: string, tool: string, args: unknown): Partial<ToolCall> => {
  return { title: `${server}_${tool}`, kind: "other", rawInput: args }
}
/** The completion of one bridged call: what the bridge handed pi (`wire.mjs`:
 *  the text, `details` for the structured half, `isError` for a failure) is
 *  what pi-acp forwards as `rawOutput`. */
export const wrapped = (result: CallToolResult): { status: "completed" | "failed"; rawOutput: unknown; content?: ToolCallContent[] } => {
  const content = [{ type: "text" as const, text: result.content.map(part => part.text).join("\n") }]
  return {
    status: result.isError === true ? "failed" : "completed",
    rawOutput: {
      content,
      ...(result.structuredContent === undefined ? {} : { details: result.structuredContent }),
      ...(result.isError === true ? { isError: true } : {}),
    },
    content: content.map(content => ({ type: "content", content })),
  }
}
