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
 * `sessions` brings the process up, shakes hands, and opens nothing
 * (`@kolu/acp-client`'s `listing`).
 *
 * ## WHAT A COPY IS HELD TO: THE HANDSHAKE, AND NOTHING AFTER IT
 *
 * `sessions` asks `session/list` once the handshake is over, where the agent
 * advertised a list. That answer decides nothing here: Codex and Antigravity
 * CLI refuse it with `Authentication required` on a machine that is not
 * signed in to them, and signing in happens in a conversation — a copy held
 * to that answer could never be started to sign in with. So the verdict is
 * read where the client reports the handshake itself, its `advertised`
 * event, and a failure counts only when it comes before that: then the copy
 * did not answer, and the sentence names the request that failed, in the
 * client's own words.
 *
 * ## WHERE IT RUNS
 *
 * In the directory the fetcher names (`@olai/plugin-api`'s
 * `HarnessAsk.answers`): one of olai's own that carries no profile, never the
 * served directory. What this decides is whether the copy answers, and a
 * launcher reads the profile of the directory it starts in.
 */

import * as AcpAgent from "@kolu/acp-client"
import type { Adapter, Leg } from "@kolu/acp/engine"
import { Deferred, Effect, Exit } from "effect"

import { volatile } from "../memory.ts"

/** How long an agent may take to answer, in seconds. Measured under 1.2 s for
 *  every fetched agent; a launcher that first resolves its profiles can take
 *  longer on a cold machine. */
const ANSWER_SECONDS = 60

/** ...as the sentence a person reads when it runs out. */
const TOO_SLOW = `it did not finish its handshake within ${ANSWER_SECONDS} seconds`

/** WHAT TO START, as the engine's own probe answered for this copy: the row a
 *  conversation would spawn, the leg that reads what comes back, and the
 *  directory to start it in. */
export interface Checked {
  /** The engine plugin's own word, which is what the client annotates its log
   *  lines with — the same id a conversation runs under. */
  readonly id: string
  readonly leg: Leg
  readonly adapter: Adapter
  /** The directory the fetcher names for its checks: olai's own, with no
   *  profile in it. Never the served directory. */
  readonly cwd: string
}

/**
 * Start `one`'s copy the way a conversation would, wait for its handshake, and
 * stop it. Succeeds when it shook hands; fails with a sentence a person reads,
 * naming the request that failed.
 */
export const answersHandshake = (one: Checked): Effect.Effect<void, string> =>
  Effect.gen(function*() {
    const shook = yield* Deferred.make<void>()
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
      // THE VERDICT: the client's own report that the handshake answered.
      onEvent: (event) => {
        if (event._tag === "advertised") Deferred.doneUnsafe(shook, Exit.void)
      },
    })
    const bringUp = agent.sessions.pipe(
      Effect.asVoid,
      // A FAILURE AFTER THE HANDSHAKE decides nothing (see the header); one
      // before it is the copy not answering, said in the client's words, which
      // name the request (`` `initialize` failed: … ``).
      Effect.catch((gone) =>
        Deferred.isDone(shook).pipe(
          Effect.flatMap((answered) =>
            answered
              ? Effect.void
              : Effect.fail(gone.gone === "refused" ? `it refused: ${gone.why}` : `it did not answer: ${gone.why}`)
          ),
        )
      ),
    )
    return yield* Effect.ensuring(
      Effect.raceFirst(Deferred.await(shook), bringUp).pipe(
        Effect.timeoutOrElse({ duration: `${ANSWER_SECONDS} seconds`, orElse: () => Effect.fail(TOO_SLOW) }),
      ),
      // STOPPED WHICHEVER WAY IT WENT, interruption included — by the client,
      // which is the only end that knows what going away means for a
      // subprocess, a connection and whatever the adapter itself started.
      agent.stop,
    )
  })
