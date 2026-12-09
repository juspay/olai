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
 *   fail-once:wait:<ms> — the FIRST prompt answers with that error (a row to
 *   resend), and a second one is the ordinary held turn of `wait:<ms>`
 *               ending, the arm a panel's state has to clear its mark on
 *   anything else — end_turn immediately
 *
 * `--refuse-load` makes `session/load` answer with an error instead of opening,
 * the shape an agent has when it will not resume a conversation — which is the
 * one case a boot's own reopen has to drop rather than retry.
 *
 * `--queue` makes a prompt sent while another runs wait for that one to finish
 *   and then run, the way an agent that advertised a queue keeps a message:
 *   without it every prompt is answered at once, which is the steering arm.
 *
 * `--hold-load` makes it never answer, so a test can see that `chat.start` does
 * not wait for a boot's reopen and that a stop interrupts one.
 */

import { listen, respond, unknownMethod, write } from "./jsonrpc.testlib.ts"

let minted = 0
/** The prompts this agent has been asked and not yet answered, with the timer
 *  that would answer them — a cancel takes both. */
const running = new Map<unknown, ReturnType<typeof setTimeout> | null>()
/** The `fail-once:` prompts that have already failed, so a resend succeeds. */
const failedOnce = new Set<string>()
/** `--queue`: the prompts waiting their turn, and whether one is running. */
const queued: Array<{ readonly id: unknown; readonly text: string }> = []
let active = false

process.stderr.write("doorbell-agent: started\n")

/** The next queued prompt runs, now that nothing is. */
const drain = (): void => {
  if (!process.argv.includes("--queue") || active) return
  const next = queued.shift()
  if (next === undefined) return
  active = true
  ask(next.id, next.text)
}

const finished = (id: unknown): void => {
  active = false
  running.delete(id)
  drain()
}

/** ONE PROMPT, answered by the command it carries. */
const ask = (id: unknown, text: string): void => {
  if (text === "fail") {
    write({ jsonrpc: "2.0", id, error: { code: -32603, message: "failed on purpose" } })
    finished(id)
    return
  }
  const failsOnce = /^fail-once:wait:(\d+)$/.exec(text)
  if (failsOnce !== null && !failedOnce.has(text)) {
    failedOnce.add(text)
    write({ jsonrpc: "2.0", id, error: { code: -32603, message: "failed once on purpose" } })
    finished(id)
    return
  }
  const held = failsOnce !== null ? [text, failsOnce[1]] as const : /^wait:(\d+)$/.exec(text)
  if (held !== null) {
    running.set(
      id,
      setTimeout(() => {
        respond(id, { stopReason: "end_turn" })
        finished(id)
      }, Number(held[1])),
    )
    return
  }
  respond(id, { stopReason: "end_turn" })
  finished(id)
}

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
      for (const one of queued.splice(0)) respond(one.id, { stopReason: "cancelled" })
      active = false
      drain()
      return
    }
    case "session/prompt": {
      const text = message.params?.prompt?.[0]?.text ?? ""
      if (process.argv.includes("--queue") && active) {
        queued.push({ id: message.id, text })
        return
      }
      active = true
      ask(message.id, text)
      return
    }
    default:
      unknownMethod(message)
  }
})
