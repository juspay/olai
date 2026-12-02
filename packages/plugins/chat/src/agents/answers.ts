/**
 * DOES THIS AGENT ANSWER — the last check a fetched copy passes before a
 * conversation opens on it (`olai-plugin-agent-distro`'s `ensure` runs it,
 * through the `answers` this package hands over).
 *
 * ## OLAI'S OWN CLIENT, and that is the whole of this file
 *
 * The copy is started THROUGH `@kolu/acp-client` — the one client every
 * conversation and every stored-conversation listing is started through
 * (`../chat.ts`'s `probeFor`) — with the options a conversation is made with,
 * and stopped with the client's own stop. There used to be a second spelling
 * here: a `Bun.spawn`, a hand-written `initialize` frame, a reader that
 * matched the answer by id, and a `SIGKILL`. Everything in it that could drift
 * from what a conversation does — the environment merge, the capabilities
 * sent, the kill — did: a program the adapter itself started was never stopped,
 * because nothing but the client knows how one goes away.
 *
 * ## WHY {@link AcpAgent.Agent.sessions} IS THE VERB and `boot` is not
 *
 * The check never asks `session/new`, and that is a decision rather than an
 * omission: measured with no sign-in and no network, OpenCode, Antigravity CLI
 * and the Pi and Codex adapters refuse it, and Oh My Pi ANSWERS it by storing
 * a new conversation — which on a signed-in machine would be a real one nobody
 * asked for. `boot` opens one (`@kolu/acp-client`'s `bringUp`: the process,
 * then `openSession`), so the door here is the other one the client has:
 * `sessions` brings the process up, hands shakes, and opens nothing
 * (`@kolu/acp-client`'s `listing`) — the same verb the one-off listing of
 * stored conversations is the whole of, asked of a copy nobody is talking to.
 *
 * What a copy is therefore held to is the handshake every one of these agents
 * answers, plus — where the agent ADVERTISED that it keeps conversations — the
 * one request a listing would make of it, which every one of them answers out
 * of its own directory with no account anywhere. An agent that advertises no
 * session list is asked nothing more than the handshake.
 */

import * as AcpAgent from "@kolu/acp-client"
import type { Adapter, Leg } from "@kolu/acp/engine"
import { Effect } from "effect"

import { volatile } from "../memory.ts"

/** How long an agent may take to answer. Measured under 1.2 s for every
 *  fetched agent; a launcher that first resolves its profiles can take longer
 *  on a cold machine. */
const ANSWER_TIMEOUT = "60 seconds"

/** ...as the sentence a person reads when it runs out. */
const TOO_SLOW = "it did not answer `initialize` within 60 seconds"

/** WHAT TO START, as the engine's own probe answered for this copy: the row a
 *  conversation would spawn, the leg that reads what comes back, and the
 *  directory it is asked about. */
export interface Checked {
  /** The engine plugin's own word, which is what the client annotates its log
   *  lines with — the same id a conversation runs under. */
  readonly id: string
  readonly leg: Leg
  readonly adapter: Adapter
  /** The served directory, exactly as a conversation is started in it: a
   *  launcher that reads a profile reads this directory's. */
  readonly cwd: string
}

/**
 * Start `one`'s copy the way a conversation would, wait for it to answer, and
 * stop it. Succeeds when it answered; fails with a sentence a person reads.
 */
export const answersHandshake = (one: Checked): Effect.Effect<void, string> =>
  Effect.gen(function*() {
    const agent = yield* AcpAgent.make({
      id: one.id,
      leg: one.leg,
      command: one.adapter.command,
      args: one.adapter.args,
      env: one.adapter.env,
      // ... AND WHAT IT MUST NOT SEE, the same row's data read from the other
      // direction (`@kolu/acp/engine`'s `Adapter.unset`).
      unset: one.adapter.unset,
      cwd: one.cwd,
      // NOTHING IS OPENED HERE, so neither of these is ever read: the client
      // asks for the servers and the probes once per `session/new` and
      // `session/load`. Empty is the honest value rather than a copy of what a
      // conversation would hand over — olai's own tool server has no address
      // to give a process that will not enter a conversation.
      tools: () => [],
      // ...and for the same reason nothing durable is remembered: the note of
      // which conversation this directory was last in belongs to the panel
      // that was in one.
      memory: volatile(),
      onEvent: () => {},
    })
    return yield* Effect.ensuring(
      agent.sessions.pipe(
        Effect.asVoid,
        // WHAT THE CLIENT SAID, as the half-sentence the fetcher reads out
        // after "`<name> <version>` did not answer:".
        Effect.mapError((gone) =>
          gone.gone === "refused"
            ? `it refused \`initialize\`: ${gone.why}`
            : `it did not answer \`initialize\`: ${gone.why}`
        ),
        Effect.timeoutOrElse({ duration: ANSWER_TIMEOUT, orElse: () => Effect.fail(TOO_SLOW) }),
      ),
      // STOPPED WHICHEVER WAY IT WENT, interruption included — by the client,
      // which is the only end that knows what going away means for a
      // subprocess, a connection and whatever the adapter itself started.
      agent.stop,
    )
  })
