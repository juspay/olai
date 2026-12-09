#!/usr/bin/env bun
/**
 * A tiny ACP agent for the doorbell and scoped-scheduler tests: initialize,
 * session/new, session/load, session/prompt, session/cancel.
 *
 * Two things it does that `lifecycle-agent.ts` does not, and both are what the
 * delivery arms are asserted through:
 *
 *   - **a FRESH session id per `session/new`** (`sess-1`, `sess-2`, …), so a
 *     test can hold a body for a conversation that does not exist yet and then
 *     open it. One id for every open makes "the conversation nobody is in" and
 *     "the conversation on screen" the same string.
 *   - **`session/cancel` answers every prompt in flight** with `cancelled`, so a
 *     turn boundary a person PRODUCED is reachable — which is the arm that says
 *     a cancel does not swallow what a doorbell was holding.
 *
 * Prompt text:
 *   wait:<ms> — end_turn after that many milliseconds, so a turn can be held
 *               open for as long as a test needs to deliver into it
 *   fail — the prompt answers with an error, so the turn FAILS rather than
 *               ending, the arm a panel's state has to clear its mark on
 *   anything else — end_turn immediately
 *
 * `--refuse-load` makes `session/load` answer with an error instead of opening,
 * the shape an agent has when it will not resume a conversation — which is the
 * one case a boot's own reopen has to drop rather than retry.
 *
 * `--hold-load` makes it never answer, so a test can see that `chat.start` does
 * not wait for a boot's reopen and that a stop interrupts one.
 */

import { listen, respond, unknownMethod, write } from "./jsonrpc.testlib.ts"

let minted = 0
/** The prompts this agent has been asked and not yet answered, with the timer
 *  that would answer them — a cancel takes both. */
const running = new Map<unknown, ReturnType<typeof setTimeout> | null>()

process.stderr.write("doorbell-agent: started\n")

listen<{
  readonly id?: unknown
  readonly method?: string
  readonly params?: {
    readonly sessionId?: string
    readonly prompt?: ReadonlyArray<{ readonly text?: string }>
  }
}>(message => {
  switch (message.method) {
    case "initialize":
      respond(message.id, { protocolVersion: 1, agentCapabilities: { loadSession: true } })
      return
    case "session/new":
      respond(message.id, { sessionId: `sess-${++minted}` })
      return
    case "session/load":
      if (process.argv.includes("--hold-load")) {
        // A LOAD THAT NEVER ANSWERS, for the shutdown test: the boot's reopen
        // must not make `chat.start` wait for this, and a stop must interrupt
        // it rather than wait out a real agent's two-minute deadline.
        setTimeout(() => respond(message.id, { sessionId: message.params?.sessionId }), 600_000)
        return
      }
      if (process.argv.includes("--refuse-load")) {
        write({
          jsonrpc: "2.0",
          id: message.id,
          error: { code: -32603, message: "no such conversation: refused on purpose" },
        })
        return
      }
      respond(message.id, { sessionId: message.params?.sessionId })
      return
    case "session/cancel": {
      for (const [id, timer] of running) {
        if (timer !== null) clearTimeout(timer)
        respond(id, { stopReason: "cancelled" })
      }
      running.clear()
      return
    }
    case "session/prompt": {
      const text = message.params?.prompt?.[0]?.text ?? ""
      if (text === "fail") {
        write({ jsonrpc: "2.0", id: message.id, error: { code: -32603, message: "failed on purpose" } })
        return
      }
      const held = /^wait:(\d+)$/.exec(text)
      if (held !== null) {
        const id = message.id
        running.set(
          id,
          setTimeout(() => {
            running.delete(id)
            respond(id, { stopReason: "end_turn" })
          }, Number(held[1])),
        )
        return
      }
      respond(message.id, { stopReason: "end_turn" })
      return
    }
    default:
      unknownMethod(message)
  }
})
