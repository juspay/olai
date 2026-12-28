/**
 * The chat's lifecycle lines: spawn, open, prompt, turn end/fail, exit — at
 * the right level, with agent + session, never the prompt's text. The agent's
 * stderr is DEBUG until a turn fails, when the same lines land at WARN.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { Clock, Deferred, Effect, Fiber, References } from "effect"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { collector, findSaid, type Logged } from "@olai/log/testlib"
import { UsageFailure } from "@olai/format"
import type { Change } from "@kolu/acp-harness"
import type { ChatEntry } from "olai-plugin-chat/wire"

import { type Agent, type AgentEvent, make } from "@kolu/acp-client"
import type { Leg } from "@kolu/acp/engine"
import { QUEUES } from "@kolu/acp-client/testlib"
import type { Installed } from "./agents/roster.ts"
import { seated } from "./agents/roster.testlib.ts"
import { makePanel as makeChat } from "./chat.ts"
import { volatile } from "./memory.ts"
import type { Memory } from "@kolu/acp-client"

const FIXTURE = join(import.meta.dirname, "fixtures", "lifecycle-agent.ts")

const REMEMBERS_NOTHING: Memory = {
  recall: Effect.succeed(null),
  remember: () => Effect.void,
}

let cwd = ""
const wasState = process.env["XDG_STATE_HOME"]

beforeEach(() => {
  cwd = mkdtempSync(join(tmpdir(), "olai-lifecycle-"))
  process.env["XDG_STATE_HOME"] = cwd
})

afterEach(() => {
  if (wasState === undefined) delete process.env["XDG_STATE_HOME"]
  else process.env["XDG_STATE_HOME"] = wasState
  rmSync(cwd, { recursive: true, force: true })
})

type Run = <A, E>(effect: Effect.Effect<A, E>) => Promise<A>

/** NO PROBES, said by omitting them (`@kolu/acp-client`'s `agent.ts`'s `Options.probes`).
 *  These tests are about the journal, and an agent with an empty list asks this
 *  machine nothing on the way into a session. It used to be said by emptying
 *  `PATH` and unsetting a daemon's socket variable in a `beforeEach` — a test
 *  reaching into the process to silence a dependency it could not name. */

/** One turn of plain words, in the BLOCKS a prompt is made of
 *  (`@kolu/acp-client`'s `Agent.prompt`) — every case here sends text and
 *  nothing else, and spelling the block at each of them would be the same
 *  wrapper fifteen times. */
const words = (text: string) => [{ type: "text" as const, text }]
const options = () => ({
  id: "opencode" as const,
  leg: QUEUES,
  command: process.execPath,
  args: [FIXTURE],
  cwd,
  tools: () => [],
  memory: REMEMBERS_NOTHING,
  onEvent: () => {},
})

/** Run `body` against one agent, with a collecting logger at `minimum`. */
const withAgent = async (
  minimum: "Debug" | "Info",
  body: (
    agent: Agent,
    run: Run,
    said: ReadonlyArray<Logged>,
  ) => Promise<void>,
): Promise<ReadonlyArray<Logged>> => {
  const { layer, said } = collector()
  const run: Run = (effect) =>
    Effect.runPromise(
      effect.pipe(
        Effect.provideService(References.MinimumLogLevel, minimum),
        Effect.provide(layer),
      ),
    )
  const agent = await run(make(options()))
  try {
    await body(agent, run, said)
  } finally {
    await run(agent.stop)
    // The emitter forks; exit lands on another fiber. Under the full suite
    // a fixed sleep was losing the race, so wait for the line itself.
    const deadline = Date.now() + 2_000
    while (Date.now() < deadline && findSaid(said, "chat agent exited") === undefined) {
      await Effect.runPromise(Effect.sleep("20 millis"))
    }
  }
  return said
}

describe("chat lifecycle lines", () => {
  test("a successful turn logs spawn, opened, prompt sent, turn ended, exit — never the text", async () => {
    const secret = "do not put this in the journal"
    const said = await withAgent("Info", async (agent, run) => {
      await run(agent.boot)
      await run(agent.prompt(words(secret)))
    })

    const spawned = findSaid(said, "chat agent ready")
    expect(spawned?.level).toBe("Info")
    expect(spawned?.annotations.agent).toBe("opencode")
    expect(spawned?.annotations.command).toBeUndefined()
    expect(spawned?.annotations.args).toBeUndefined()

    const opened = findSaid(said, "conversation opened")
    expect(opened?.level).toBe("Info")
    expect(opened?.annotations.agent).toBe("opencode")
    expect(opened?.annotations.session).toBe("sess-1")
    expect(opened?.annotations.how).toBe("new")

    const sent = findSaid(said, "prompt sent")
    expect(sent?.level).toBe("Info")
    expect(sent?.annotations.agent).toBe("opencode")
    expect(sent?.annotations.session).toBe("sess-1")
    expect(sent?.annotations.bytes).toBe(secret.length)
    expect(sent?.message).not.toContain(secret)
    expect(JSON.stringify(sent?.annotations)).not.toContain(secret)

    const ended = findSaid(said, "turn ended")
    expect(ended?.level).toBe("Info")
    expect(ended?.annotations.stopReason).toBe("end_turn")
    expect(String(ended?.annotations.duration)).toMatch(/^\d+ms$/)
    expect(ended?.annotations.session).toBe("sess-1")

    const exited = findSaid(said, "chat agent exited")
    expect(exited?.level).toBe("Info")
    expect(exited?.annotations.agent).toBe("opencode")
    expect(exited?.annotations.pid).toBeNumber()

    expect(exited?.annotations.reason).toBe("stopped by app")
    expect(exited?.annotations.expected).toBe(true)
    expect(exited?.annotations.session).toBe("sess-1")
    expect(exited?.annotations.pid).toBe(spawned?.annotations.pid)
    expect(findSaid(said, "lifecycle-agent: started")).toBeUndefined()
  }, 15_000)

  test("log-level: debug (the collector's Debug) shows the agent's stderr", async () => {
    const said = await withAgent("Debug", async (agent, run) => {
      await run(agent.boot)
      await Effect.runPromise(Effect.sleep("40 millis"))
    })

    const stderr = findSaid(said, "lifecycle-agent: started")
    const command = findSaid(said, "chat agent command")
    expect(command?.annotations.command).toBe(process.execPath)
    expect(String(command?.annotations.args)).toContain("lifecycle-agent.ts")
    expect(stderr?.level).toBe("Debug")
    expect(stderr?.annotations.agent).toBe("opencode")
  }, 15_000)

  test("a failed turn is WARN with the error verbatim, and the agent's stderr with it", async () => {
    const said = await withAgent("Info", async (agent, run) => {
      await run(agent.boot)
      const outcome = await run(Effect.result(agent.prompt(words("fail"))))
      expect(outcome._tag).toBe("Failure")
      await Effect.runPromise(Effect.sleep("40 millis"))
    })

    const failed = findSaid(said, "turn failed")
    expect(failed?.level).toBe("Warn")
    expect(failed?.annotations.agent).toBe("opencode")
    expect(failed?.annotations.session).toBe("sess-1")
    expect(String(failed?.annotations.error)).toContain("the model said no")
    expect(JSON.stringify(failed?.annotations)).not.toContain(`"fail"`)

    const stderr = findSaid(said, "lifecycle-agent: json-rpc boom")
    expect(stderr?.level).toBe("Warn")
    expect(stderr?.annotations.agent).toBe("opencode")
    expect(stderr?.annotations.session).toBe("sess-1")
    // Spawn-time stderr stays DEBUG, so it is off at info.
    expect(findSaid(said, "lifecycle-agent: started")).toBeUndefined()
  }, 15_000)

  test("bytes is UTF-8, not UTF-16 code units", async () => {
    const text = "café"
    expect(text.length).toBe(4)
    expect(Buffer.byteLength(text)).toBe(5)
    const said = await withAgent("Info", async (agent, run) => {
      await run(agent.boot)
      await run(agent.prompt(words(text)))
    })
    expect(findSaid(said, "prompt sent")?.annotations.bytes).toBe(5)
    expect(JSON.stringify(findSaid(said, "prompt sent")?.annotations)).not.toContain("café")
  }, 15_000)

  test("a failed turn still dumps stderr after the 32KB cap has bitten", async () => {
    const said = await withAgent("Info", async (agent, run) => {
      await run(agent.boot)
      await run(agent.prompt(words("pad")))
      const outcome = await run(Effect.result(agent.prompt(words("fail"))))
      expect(outcome._tag).toBe("Failure")
      await Effect.runPromise(Effect.sleep("40 millis"))
    })
    const stderr = findSaid(said, "lifecycle-agent: json-rpc boom")
    expect(stderr?.level).toBe("Warn")
    expect(stderr?.annotations.session).toBe("sess-1")
  }, 15_000)

  test("a crash while a session is open logs the exit code", async () => {
    const said = await withAgent("Info", async (agent, run, lines) => {
      await run(agent.boot)
      await run(Effect.result(agent.prompt(words("crash"))))
      // Wait HERE, before stop() nulls the session the exit handler reads.
      const deadline = Date.now() + 2_000
      while (Date.now() < deadline && findSaid(lines, "chat agent exited") === undefined) {
        await Effect.runPromise(Effect.sleep("20 millis"))
      }
    })
    const exited = findSaid(said, "chat agent exited")
    expect(exited?.level).toBe("Info")
    expect(exited?.annotations.code).toBe(7)
    expect(exited?.annotations.expected).toBe(false)
    expect(exited?.annotations.reason).toBe("process exited")
    expect(exited?.annotations.session).toBe("sess-1")
    expect(exited?.annotations.agent).toBe("opencode")
  }, 15_000)
})

describe("a message that queues behind a running turn", () => {
  // THE ROW rather than the LOG, which is where this claim went with the
  // turns: the conversation (`@kolu/acp-harness`) is what sends a prompt
  // alongside a running turn and what writes the line about it, and what this
  // package is still the authority on is the half a PERSON reads — the row
  // saying the agent has these words and has not started on them.
  test("marks the row the agent has not started on", async () => {
    const { layer, said } = collector()
    const run = <A, E>(effect: Effect.Effect<A, E>): Promise<A> =>
      Effect.runPromise(
        effect.pipe(
          Effect.provideService(References.MinimumLogLevel, "Info"),
          Effect.provide(layer),
        ),
      )

    const row: Installed = {
      id: "opencode",
      name: "opencode",
      adapter: { command: process.execPath, args: [FIXTURE] },
      leg: QUEUES,
      prompt: { kind: "first-turn" },
    }
    const chat = await run(
      makeChat({
        roster: () => [seated(row)],
        cwd,
        tools: () => null,
        memory: volatile(),
        onState: () => {},
        onTranscript: () => {},
      }),
    )
    let queued: ReadonlyArray<string> = []
    /** Whether the SECOND of the two rows is the marked one — the claim the
     *  texts cannot make here, since both prompts are the one word the fixture
     *  holds open. */
    let behind = false
    try {
      await run(chat.start)
      const deadline = Date.now() + 8_000
      while (Date.now() < deadline && chat.state().session === null) {
        await Effect.runPromise(Effect.sleep("20 millis"))
      }
      expect(chat.state().session?.id).toBe("sess-1")

      await run(chat.send("queue-wait", [], []))
      await run(chat.send("queue-wait", [], []))
      // READ INSIDE THE WINDOW, which is what the mark is about: the fixture
      // answers each prompt 250ms after it arrives, so this is while the first
      // turn is still running and nothing has started on the second. A mark
      // read after that turn ENDED would be a row going on claiming to be next
      // — the half the conversation now takes off again
      // (`@kolu/acp-harness`) — so a turn held open is the only way to see the
      // half it puts on.
      await Effect.runPromise(Effect.sleep("100 millis"))
      const mine = [...chat.entries().values()].filter((entry) => entry.kind === "user")
      behind = mine.length === 2 && mine[1]?.queued === true
      queued = mine
        .filter((entry) => entry.queued === true)
        .map((entry) => entry.text)
    } finally {
      await run(chat.stop)
      await Effect.runPromise(Effect.sleep("40 millis"))
    }

    expect(queued).toEqual(["queue-wait"])
    expect(behind).toBe(true)
  }, 15_000)

  /**
   * ... AND THE INTERRUPTION STAYS ON OFFER.
   *
   * The pinned adapter answers a steer into a session that has held a queued
   * prompt, so nothing withdraws the gesture when a message goes out alongside
   * a running turn. Older adapters left such a turn unanswered for ever, and
   * the harness carried a latch for it; `@kolu/acp-claude`'s
   * `adapter/patches/README.md` has the measurements that retired it.
   */
  test("... and the interruption stays on offer", async () => {
    // The leg advertises steering, which is the only thing that draws the control.
    const leg: Leg = {
      ...QUEUES,
      steering: {
        method: "_session/steering",
        meta: undefined,
        timeout: "30 seconds",
        taken: () => true,
        advertised: () => true,
      },
    }
    const row: Installed = {
      id: "opencode",
      name: "opencode",
      adapter: { command: process.execPath, args: [FIXTURE] },
      leg,
      prompt: { kind: "first-turn" },
    }
    const chat = await Effect.runPromise(makeChat({
      roster: () => [seated(row)],
      cwd,
      tools: () => null,
      memory: volatile(),
      onState: () => {},
      onTranscript: () => {},
    }))
    /** The agent's own row on the cell, or `null` while the panel is asking. */
    const talking = () => {
      const who = chat.state().talking
      return who !== null && who.kind === "agent" ? who : null
    }
    try {
      await Effect.runPromise(chat.start)
      const deadline = Date.now() + 8_000
      while (Date.now() < deadline && talking()?.steers !== true) {
        await Effect.runPromise(Effect.sleep("20 millis"))
      }
      expect(talking()?.steers).toBe(true)

      await Effect.runPromise(chat.send("queue-wait", [], []))
      await Effect.runPromise(chat.send("hi", [], []))
      // Still there, with a message waiting behind the turn.
      expect(talking()?.steers).toBe(true)
    } finally {
      await Effect.runPromise(chat.stop)
      await Effect.runPromise(Effect.sleep("40 millis"))
    }
  }, 15_000)
})

test("startup durations measure separate operations and include tool probes in opening", async () => {
  let now = 1_000_000_000n
  const advance = (ms: number) => { now += BigInt(ms) * 1_000_000n }
  const native = Effect.runSync(Effect.service(Clock.Clock))
  const clock: Clock.Clock = {
    currentTimeMillisUnsafe: () => native.currentTimeMillisUnsafe(),
    currentTimeMillis: native.currentTimeMillis,
    currentTimeNanosUnsafe: () => native.currentTimeNanosUnsafe(),
    currentTimeNanos: native.currentTimeNanos,
    sleep: duration => native.sleep(duration),
    monotonicTimeNanosUnsafe: () => now,
    monotonicTimeNanos: Effect.sync(() => now),
  }
  const { layer, said } = collector()
  const run: Run = (effect) => Effect.runPromise(effect.pipe(
    Effect.provideService(Clock.Clock, clock),
    Effect.provideService(References.MinimumLogLevel, "Debug"),
    Effect.provide(layer),
  ))
  const agent = await run(make({
    ...options(),
    probes: () => Effect.succeed([{
      name: "slow-tool",
      ask: Effect.sync(() => {
        advance(50)
        return { server: null, missing: null }
      }),
    }]),
    onEvent: event => {
      if (event._tag === "advertised") advance(30)
      if (event._tag === "opening") advance(40)
    },
  }))
  try {
    await run(agent.boot)
    advance(10_000) // Idle time between opens must not enter the next duration.
    await run(agent.loadSession("stored-session"))
    const ready = said.filter(line => line.message.includes("chat agent ready"))
    expect(ready).toHaveLength(1)
    expect(ready[0]?.annotations.duration).toBe("30ms")
    const opened = said.filter(line => line.message.includes("conversation opened"))
    expect(opened.map(line => [line.annotations.how, line.annotations.duration]))
      .toEqual([["new", "90ms"], ["loaded", "90ms"]])
    const probes = said.filter(line => line.message.includes("slow-tool is not running"))
    expect(probes.map(line => [line.level, line.annotations.duration]))
      .toEqual([["Debug", "50ms"], ["Debug", "50ms"]])
  } finally {
    await run(agent.stop)
  }
}, 15_000)

test("actual MCP reports update the roster and warn once, fenced to this session", async () => {
  const { layer, said } = collector()
  const run: Run = (effect) => Effect.runPromise(effect.pipe(Effect.provide(layer)))
  const rosters: unknown[] = []
  let reportsRead = 0
  const agent = await run(make({
    ...options(),
    leg: { ...QUEUES, serversInUpdate: (update) => {
      if ((update as { toolCallId?: string }).toolCallId !== "mcp_startup.optional") return null
      reportsRead++
      return [{ name: "optional", attached: false, said: "connection refused" },
        { name: "agent-owned", attached: false, said: "must not create a row" }]
    } },
    probes: () => Effect.succeed([{ name: "optional", ask: Effect.succeed({
      server: { name: "optional", command: "/optional", args: [], env: {} }, missing: null,
    }) }]),
    onEvent: (event) => { if (event._tag === "servers") rosters.push(event.servers) },
  }))
  try {
    await run(agent.boot)
    await run(agent.prompt(words("mcp-report")))
    const deadline = Date.now() + 2000
    while (!findSaid(said, "MCP server connection problem") && Date.now() < deadline) {
      await run(Effect.sleep("10 millis"))
    }
    expect(reportsRead).toBe(2) // The other session never reaches the leg.
    expect(rosters).toHaveLength(2) // Handed, then failed; duplicate report changes nothing.
    expect(rosters[1]).toEqual([{ name: "optional", where: "/optional",
      standing: "unattached", said: "connection refused" }])
    const warnings = said.filter((line) => line.message.includes("MCP server connection problem"))
    expect(warnings).toHaveLength(1)
    // THE AGENT'S OWN WORD, carried whole and unwrapped
    // (`@kolu/acp/wire`'s `Server`). The sentence a person reads around it is
    // the panel's (`browser/chat/Missing.tsx`'s `reasonOf`), not the client's.
    expect(warnings[0]).toMatchObject({ level: "Warn", annotations: {
      agent: "opencode", session: "sess-1", server: "optional",
      reason: "connection refused",
    } })
  } finally { await run(agent.stop) }
})

test("a call's frames carry the agent's own title and the leg's answer", async () => {
  const events: AgentEvent[] = []
  const agent = await Effect.runPromise(make({ ...options(),
    leg: { ...QUEUES, mcpCall: () => [{ server: "ours", tool: "read" }],
      replyIn: () => ({ answered: "and filed nowhere" }) },
    onEvent: event => events.push(event),
  }))
  try {
    await Effect.runPromise(agent.boot)
    await Effect.runPromise(agent.prompt(words("display-tool")))
    const frames = events.filter(event => event._tag === "tool")
    expect(frames.length).toBe(2)
    // THE AGENT'S OWN TITLE, on every frame: the client composes no card, so
    // a name olai gives a call is the panel's (`./read-call.ts`).
    expect(frames.map(frame => frame.title)).toEqual(["engine_tool", undefined])
    // ... and the call's ANSWER as the leg read it, whoever the call turns out
    // to be: that is the event's own field (`@kolu/acp-client`'s `tool` event's
    // `answer`), and what a product's reader is handed.
    expect(frames.at(-1)?.answer).toEqual({ answered: "and filed nowhere" })
  } finally { await Effect.runPromise(agent.stop) }
})

/**
 * A CALL OF OLAI'S OWN, AS THE PANEL DRAWS IT, when the leg recognises it only
 * on the frame that carries its input. The client remembers which server the
 * call was for, so the answer's frame is olai's too; the panel's reader names
 * the row, files its reply under the owning plugin and tells kolu it draws that
 * reply, so kolu's fold under the row is the arguments alone.
 */
test("a call of olai's reads olai's title, owner and reply, folding its arguments alone", async () => {
  const row: Installed = {
    id: "opencode",
    name: "opencode",
    adapter: { command: process.execPath, args: [FIXTURE] },
    leg: {
      ...QUEUES,
      mcpCall: frame => frame.rawInput !== undefined ? [{ server: "ours", tool: "read" }] : [],
      replyIn: raw => raw as Record<string, unknown>,
    },
    prompt: { kind: "first-turn" },
  }
  const { promise: settled, resolve } = Promise.withResolvers<ChatEntry>()
  const chat = await Effect.runPromise(makeChat({
    roster: () => [seated(row)],
    cwd,
    tools: () => null,
    memory: volatile(),
    advertised: (server, tool) => server === "ours" && tool === "read" ? { title: "Read a node", owner: "notes" } : null,
    onState: () => {},
    onTranscript: (change) => {
      const done = change.upserts.find((entry) => entry.kind === "tool" && entry.status === "completed")
      if (done !== undefined) resolve(done)
    },
  }))
  try {
    await Effect.runPromise(chat.start)
    await Effect.runPromise(chat.send("display-tool", [], []))
    expect(await settled).toMatchObject({
      kind: "tool",
      text: "Read a node",
      row: "notes",
      reply: { file: "one.olai", title: "one" },
      detail: JSON.stringify({ id: "one" }, null, 2),
    })
  } finally {
    await Effect.runPromise(chat.stop)
  }
}, 15_000)

/**
 * THE CALL AN AGENT'S OWN FORM TOOL MAKES, as the panel writes it down.
 *
 * The agent's built-in *ask the human* tool announces a tool call and then
 * elicits, so the conversation gets a card and the question it is about, one
 * above the other, saying the same thing twice — once in the adapter's own
 * spelling. Which tool that is, is the engine's own leg's answer
 * (`@kolu/acp`'s `Leg.asksThroughForm`); it reaches the frame through
 * `@kolu/acp-client` and the row through this panel's own reading, and the
 * browser draws the row nowhere (`browser/chat/lanes.ts`'s `asksInAForm`).
 *
 * It is a PANEL case because the carrying is the panel's: the flag lands on a
 * call olai does not own, which is the arm of the reading that mints nothing
 * else at all.
 */
test.each([true, false])("a call that asks through a form says so on the row, asking=%s", async (asks) => {
  const row: Installed = {
    id: "opencode",
    name: "opencode",
    adapter: { command: process.execPath, args: [FIXTURE] },
    // THE CALL ID IS THE NAME for this leg, which is the shape of the engines
    // that put it there (`@kolu/acp`'s `Leg.toolNameOf`) and all this fixture's
    // frame carries that a leg may read.
    leg: {
      ...QUEUES,
      toolNameOf: (id: string) => id,
      ...(asks ? { asksThroughForm: (name: string) => name === "display-1" } : {}),
    },
    prompt: { kind: "first-turn" },
  }
  const chat = await Effect.runPromise(makeChat({
    roster: () => [seated(row)],
    cwd,
    tools: () => null,
    memory: volatile(),
    onState: () => {},
    onTranscript: () => {},
  }))
  const calls = () =>
    [...chat.entries().values()].filter((entry) => entry.kind === "tool")
  try {
    await Effect.runPromise(chat.start)
    // A SEND DOES NOT WAIT FOR THE TURN — the row arrives on a frame the agent
    // sends afterwards, which is what every case here that reads one waits for.
    await Effect.runPromise(chat.send("display-tool", [], []))
    const deadline = Date.now() + 8_000
    while (Date.now() < deadline && calls().length === 0) {
      await Effect.runPromise(Effect.sleep("20 millis"))
    }
    expect(calls()).toHaveLength(1)
    expect(calls()[0]?.asksThroughForm).toBe(asks ? true : undefined)
  } finally {
    await Effect.runPromise(chat.stop)
  }
}, 15_000)

/**
 * AN OPEN GIVEN UP ON WITH NOBODY BOUND ENDS, and the panel goes on publishing.
 *
 * The caller that asked for the conversation went away while the agent was
 * still being started — a reader leaving is the ordinary way — and the agent
 * went with it (`@kolu/acp-harness`'s `abandonWhen`). Nothing will ever report
 * on that open again, so the panel says what is true without it: nobody is
 * bound and nothing is starting. And the hold it put on its rows while the
 * open ran comes off with it: a row minted afterwards reaches its readers.
 *
 * The probe holds the open where it is — a held Deferred, not a sleep — so the
 * interrupt lands inside the bring-up.
 */
test("an open given up on with nobody bound leaves the panel asking, and publishing", async () => {
  const row: Installed = {
    id: "opencode",
    name: "opencode",
    adapter: { command: process.execPath, args: [FIXTURE] },
    leg: QUEUES,
    prompt: { kind: "first-turn" },
  }
  let ask: Effect.Effect<void> = Effect.void
  const heard: Array<Change<ChatEntry>> = []
  const chat = await Effect.runPromise(makeChat({
    roster: () => [seated(row)],
    cwd,
    tools: () => null,
    memory: volatile(),
    probes: () => Effect.succeed([{
      name: "held",
      ask: Effect.suspend(() => ask).pipe(Effect.as({ server: null, missing: null })),
    }]),
    onState: () => {},
    onTranscript: (change) => { heard.push(change) },
  }))
  try {
    await Effect.runPromise(Effect.gen(function*() {
      const reached = yield* Deferred.make<void>()
      const release = yield* Deferred.make<void>()
      ask = Effect.gen(function*() {
        ask = Effect.void
        yield* Deferred.succeed(reached, undefined)
        yield* Deferred.await(release)
      })
      const open = yield* Effect.forkChild(chat.loadSession("opencode", "stored-session"), { startImmediately: true })
      yield* Deferred.await(reached)
      yield* Fiber.interrupt(open)
      yield* Deferred.succeed(release, undefined)
    }))
    expect(chat.state().status).toBe("idle")
    expect(chat.state().talking).toEqual({ kind: "asking" })
    expect(chat.state().session).toBe(null)

    const before = heard.length
    await Effect.runPromise(chat.recordRefusal("a_tool", new UsageFailure({ reason: "refused for the bench" })))
    expect(heard.slice(before).flatMap((change) => change.upserts).some((entry) => entry.kind === "refusal")).toBe(true)
  } finally {
    await Effect.runPromise(chat.stop)
  }
})
