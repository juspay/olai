/**
 * DOES THIS AGENT ANSWER — the last check a fetched copy passes before a
 * conversation opens on it (`olai-plugin-agent-distro`'s `ensure` runs it,
 * through the `answers` this package hands over).
 *
 * The adapter the engine's own probe built for that copy is started the way a
 * conversation would start it, sent ACP's `initialize`, and stopped. It is
 * never sent `session/new`: measured with no sign-in and no network, OpenCode,
 * Antigravity CLI and the Pi and Codex adapters refuse it, and Oh My Pi answers
 * it by storing a new conversation, which on a signed-in machine would be a
 * real one nobody asked for. `initialize` is answered by every one of them, so
 * it is what a copy that runs is held to.
 */

import type { Adapter } from "@kolu/acp/engine"

/** How long an agent may take to answer `initialize`. Measured under 1.2 s for
 *  every fetched agent; a launcher that first resolves its profiles can take
 *  longer on a cold machine. */
const ANSWER_TIMEOUT_MS = 60_000

/**
 * Start `adapter` in `cwd`, with `env` under the adapter's own, and wait for
 * its answer to `initialize`. Resolves when it answered; rejects with a
 * sentence when it did not.
 */
export const answersInitialize = async (
  adapter: Adapter,
  env: Record<string, string | undefined>,
  cwd: string,
  signal: AbortSignal,
): Promise<void> => {
  const merged: Record<string, string> = {}
  for (const [key, value] of Object.entries({ ...env, ...adapter.env })) {
    if (value !== undefined && !(adapter.unset ?? []).includes(key)) merged[key] = value
  }
  const deadline = AbortSignal.timeout(ANSWER_TIMEOUT_MS)
  const child = Bun.spawn([adapter.command, ...adapter.args], {
    cwd,
    env: merged,
    stdin: "pipe",
    stdout: "pipe",
    stderr: "pipe",
    signal: AbortSignal.any([signal, deadline]),
  })
  const stderr = new Response(child.stderr).text()
  try {
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: 1, clientCapabilities: {} } })}\n`,
    )
    child.stdin.flush()
    const decoder = new TextDecoder()
    const reader = child.stdout.getReader()
    let buffered = ""
    for (let read = await reader.read(); !read.done; read = await reader.read()) {
      buffered += decoder.decode(read.value, { stream: true })
      for (let end = buffered.indexOf("\n"); end !== -1; end = buffered.indexOf("\n")) {
        const line = buffered.slice(0, end)
        buffered = buffered.slice(end + 1)
        let message: unknown
        try {
          message = JSON.parse(line)
        } catch {
          continue
        }
        if (typeof message !== "object" || message === null || !("id" in message) || message.id !== 1) continue
        // A request FROM the agent may reuse our id; only a message without a
        // method is an answer.
        if ("method" in message) continue
        if ("error" in message) throw new Error(`it refused \`initialize\`: ${JSON.stringify(message.error)}`)
        return
      }
    }
    const said = (await stderr).trim().split("\n").at(-1) ?? ""
    throw new Error(
      `it exited (${await child.exited}) before answering \`initialize\`${said === "" ? "" : `: ${said}`}`,
    )
  } catch (cause) {
    if (deadline.aborted) throw new Error(`it did not answer \`initialize\` within ${ANSWER_TIMEOUT_MS / 1000} seconds`)
    throw cause
  } finally {
    child.kill("SIGKILL")
  }
}
