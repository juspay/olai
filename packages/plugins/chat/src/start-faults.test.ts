import type { NodeAgent } from "@olai/format"
import { expect, test } from "bun:test"
import { Deferred, Effect, Exit, Fiber, Scope } from "effect"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { QUEUES } from "@kolu/acp-client/testlib"
import type { Installed } from "./agents/roster.ts"
import { seated } from "./agents/roster.testlib.ts"
import { startFailureLines } from "./browser/chat/start-failure.ts"
import { make, type ReadingObserver } from "./scoped.ts"
import { agentIn, type ChatState } from "./wire.ts"

const FIXTURE = join(import.meta.dirname, "fixtures", "doorbell-agent.ts")
const run = <A, E>(effect: Effect.Effect<A, E>): Promise<A> => Effect.runPromise(effect)

const until = async (what: string, ready: () => boolean, ms = 8_000): Promise<void> => {
  const deadline = Date.now() + ms
  while (Date.now() < deadline) {
    if (ready()) return
    await run(Effect.sleep("20 millis"))
  }
  throw new Error(`waited ${ms}ms for ${what}`)
}

const installed = (id: string): Installed => ({
  id,
  name: id,
  adapter: { command: process.execPath, args: [FIXTURE] },
  leg: QUEUES,
  prompt: { kind: "first-turn" },
})

/** One sleeping node with a durable alpha/stored binding (unless `node` says
 *  otherwise) and three installed agents, over the real fixture process. */
const bench = async (options: {
  readonly node?: NodeAgent
  readonly prepare?: (
    id: string,
    progress: (step: unknown) => void,
  ) => Effect.Effect<{ readonly row: Installed; readonly version: string | null }, string>
} = {}) => {
  const cwd = mkdtempSync(join(tmpdir(), "olai-start-faults-"))
  let node: NodeAgent = options.node ?? {
    kind: "node",
    id: "one",
    file: "Work.olai",
    title: "one",
    engine: "alpha",
    session: "stored",
    memory: 2,
  }
  let minted = 0
  let returned = 0
  const chat = await run(make({
    fork: Effect.runFork,
    roster: () => [seated(installed("alpha")), seated(installed("beta")), seated(installed("gamma"))],
    cwd,
    tools: () => null,
    prepare: options.prepare as never,
    nodeAt: id => id === node.id ? node : null,
    seatableAt: id => id === node.id,
    nodes: () => [node],
    wake: () => undefined,
    nearestAt: (id, candidates) => candidates.has(id) ? id : null,
    agentAt: to => to.agent === node.engine && to.session === node.session ? node : null,
    ticket: () => {
      minted += 1
      return { bearer: "ticket-one", release: () => { returned += 1 } }
    },
    onState: () => {},
    onTranscript: () => {},
  }))
  await run(chat.start)
  return {
    chat,
    tickets: () => minted,
    returned: () => returned,
    close: async () => {
      await run(chat.stop)
      rmSync(cwd, { recursive: true, force: true })
    },
  }
}

const countBody = (chat: Awaited<ReturnType<typeof bench>>["chat"], body: string): number =>
  [...chat.entries().values()].filter(row => row.kind === "user" && row.text.includes(body)).length

test("a delivery during a person's download waits and lands in the chosen chat once", async () => {
  const downloadStarted = await run(Deferred.make<void>())
  const downloadDone = await run(Deferred.make<void>())
  const it = await bench({
    prepare: (id) => id === "beta"
      ? Effect.gen(function*() {
        yield* Deferred.succeed(downloadStarted, undefined)
        yield* Deferred.await(downloadDone)
        return { row: installed(id), version: "1.0" }
      })
      : Effect.succeed({ row: installed(id), version: null }),
  })
  const { chat } = it
  try {
    const starting = Effect.runFork(chat.startAgentSession("one", "beta"))
    await run(Deferred.await(downloadStarted))
    const BODY = "a delivery arriving while the person's agent downloads"
    await run(chat.doorFor("kolu").deliver({ agent: "alpha", session: "stored" }, () => BODY))
    // The body is held, not delivered into the chat the start is replacing.
    expect(countBody(chat, BODY)).toBe(0)
    await run(Deferred.succeed(downloadDone, undefined))
    const result = await run(Fiber.join(starting))
    expect(result?.agent).toBe("beta")
    expect(result?.session).not.toBeNull()
    await until("the held body to arrive in the new chat", () => countBody(chat, BODY) > 0)
    expect(countBody(chat, BODY)).toBe(1)
    expect(chat.state().heldMessages).toBe(0)
  } finally {
    await run(Deferred.succeed(downloadDone, undefined))
    await it.close()
  }
})

test("a page's reading during a person's download does not overtake the start", async () => {
  const downloadStarted = await run(Deferred.make<void>())
  const downloadDone = await run(Deferred.make<void>())
  const it = await bench({
    prepare: (id) => id === "beta"
      ? Effect.gen(function*() {
        yield* Deferred.succeed(downloadStarted, undefined)
        yield* Deferred.await(downloadDone)
        return { row: installed(id), version: "1.0" }
      })
      : Effect.succeed({ row: installed(id), version: null }),
  })
  const { chat } = it
  const pairScope = Scope.makeUnsafe()
  const nodeScope = Scope.makeUnsafe()
  try {
    const starting = Effect.runFork(chat.startAgentSession("one", "beta"))
    await run(Deferred.await(downloadStarted))
    const pairStates: Array<ChatState> = []
    const pair = await run(chat.reading(
      { agent: "alpha", session: "stored", current: true },
      { state: state => { pairStates.push(state) }, transcript: () => {} },
    ).pipe(Effect.provideService(Scope.Scope, pairScope)))
    expect(pair).not.toBeNull()
    // The page's claim did not load the old conversation over the download.
    expect(pairStates.at(-1)?.session).toBeNull()
    const nodeStates: Array<ChatState> = []
    const nodePanel = await run(chat.reading({ node: "one" }, {
      state: state => { nodeStates.push(state) },
      transcript: () => {},
    }).pipe(Effect.provideService(Scope.Scope, nodeScope)))
    expect(nodePanel).not.toBeNull()
    expect(nodeStates.at(-1)?.session).toBeNull()
    await run(Deferred.succeed(downloadDone, undefined))
    const result = await run(Fiber.join(starting))
    expect(result?.agent).toBe("beta")
    expect(agentIn(chat.state())?.id).toBe("beta")
  } finally {
    await run(Deferred.succeed(downloadDone, undefined))
    await run(Scope.close(pairScope, Exit.void))
    await run(Scope.close(nodeScope, Exit.void))
    await it.close()
  }
})

test("a person's second start during a download supersedes the first", async () => {
  const downloadStarted = await run(Deferred.make<void>())
  const downloadDone = await run(Deferred.make<void>())
  const it = await bench({
    prepare: (id) => id === "beta"
      ? Effect.gen(function*() {
        yield* Deferred.succeed(downloadStarted, undefined)
        yield* Deferred.await(downloadDone)
        return { row: installed(id), version: "1.0" }
      })
      : Effect.succeed({ row: installed(id), version: null }),
  })
  const { chat } = it
  try {
    const first = Effect.runFork(chat.startAgentSession("one", "beta"))
    await run(Deferred.await(downloadStarted))
    const second = await run(chat.startAgentSession("one", "gamma"))
    expect(second?.agent).toBe("gamma")
    await run(Deferred.succeed(downloadDone, undefined))
    expect(await run(Fiber.join(first))).toBeNull()
    expect(agentIn(chat.state())?.id).toBe("gamma")
  } finally {
    await run(Deferred.succeed(downloadDone, undefined))
    await it.close()
  }
})

test("a person's session pick during a download supersedes the start", async () => {
  const downloadStarted = await run(Deferred.make<void>())
  const downloadDone = await run(Deferred.make<void>())
  const it = await bench({
    prepare: (id) => id === "beta"
      ? Effect.gen(function*() {
        yield* Deferred.succeed(downloadStarted, undefined)
        yield* Deferred.await(downloadDone)
        return { row: installed(id), version: "1.0" }
      })
      : Effect.succeed({ row: installed(id), version: null }),
  })
  const { chat } = it
  try {
    const starting = Effect.runFork(chat.startAgentSession("one", "beta"))
    await run(Deferred.await(downloadStarted))
    await run(chat.loadSession("alpha", "stored"))
    await run(Deferred.succeed(downloadDone, undefined))
    expect(await run(Fiber.join(starting))).toBeNull()
    expect(chat.state().session?.id).toBe("stored")
    expect(agentIn(chat.state())?.id).toBe("alpha")
  } finally {
    await run(Deferred.succeed(downloadDone, undefined))
    await it.close()
  }
})

test("a failed start with nobody reading leaves the reason and held message for every reader", async () => {
  const REASON = "the agent's program could not be downloaded"
  const it = await bench({ prepare: () => Effect.fail(REASON) })
  const { chat } = it
  const scope = Scope.makeUnsafe()
  try {
    await run(chat.doorFor("kolu").deliver({ agent: "alpha", session: "stored" }, () => "a body"))
    expect(chat.live().get("one")?.status).toBe("gone")
    expect(it.returned()).toBe(0)

    const states: Array<ChatState> = []
    const seen: ReadingObserver = { state: state => { states.push(state) }, transcript: () => {} }
    const kept = await run(chat.reading(
      { agent: "alpha", session: "stored", current: true, kept: true },
      seen,
    ).pipe(Effect.provideService(Scope.Scope, scope)))
    expect(kept).not.toBeNull()
    const last = states.at(-1)!
    expect(last.failedStart).toBe(true)
    expect(last.trouble).toBe(REASON)
    expect(last.heldMessages).toBe(1)
    expect(startFailureLines(last, "bound")).toEqual([
      `The chat didn't start: ${REASON}. Send a message to try again.`,
      "A message is waiting to be sent to it.",
    ])
  } finally {
    await run(Scope.close(scope, Exit.void))
    await it.close()
  }
})

test("a failed fresh start on an unbound node reads the unbound words, and a later start clears them", async () => {
  const REASON = "the agent's program could not be downloaded"
  let failing = true
  const it = await bench({
    node: {
      kind: "node", id: "one", file: "Work.olai", title: "one",
      engine: "alpha", session: null, memory: 2,
    },
    prepare: (id) => failing
      ? Effect.fail(REASON)
      : Effect.succeed({ row: installed(id), version: null }),
  })
  const { chat } = it
  const scope = Scope.makeUnsafe()
  try {
    const failed = await run(Effect.result(chat.startAgentSession("one", "beta")))
    expect(failed._tag).toBe("Failure")
    const states: Array<ChatState> = []
    const panel = await run(chat.reading({ node: "one" }, {
      state: state => { states.push(state) },
      transcript: () => {},
    }).pipe(Effect.provideService(Scope.Scope, scope)))
    expect(panel).not.toBeNull()
    const failedState = states.at(-1)!
    expect(failedState.failedStart).toBe(true)
    expect(failedState.trouble).toBe(REASON)
    expect(failedState.session).toBeNull()
    expect(failedState.heldMessages).toBe(0)
    expect(startFailureLines(failedState, "unbound")).toEqual([
      `The chat didn't start: ${REASON}. Start an agent to try again.`,
    ])

    failing = false
    const started = await run(chat.startAgentSession("one", "beta"))
    expect(started).not.toBeNull()
    await until("the later start's state", () => states.at(-1)?.session !== null)
    const cleared = states.at(-1)!
    expect(cleared.failedStart).toBe(false)
    expect(cleared.trouble).toBeNull()
    expect(startFailureLines(cleared, "unbound")).toEqual([])
  } finally {
    await run(Scope.close(scope, Exit.void))
    await it.close()
  }
})
