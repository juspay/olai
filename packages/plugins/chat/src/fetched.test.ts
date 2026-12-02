/**
 * THE DOOR A FETCHED PROGRAM IS STARTED THROUGH, from inside the panel.
 *
 * Three claims, each written from a defect the review found:
 *
 *   - **every start goes through the door.** A conversation always did; the
 *     one-off question "what has this agent got stored here" did not — it
 *     started the row as the ROSTER had it, which for a fetched agent is
 *     whatever copy was held when the table was last read: never checked by
 *     this build after an upgrade, and leased by nobody while it runs.
 *   - **a copy is nobody's for no moment at all.** The lease used to be a lazy
 *     effect handed back beside the copy and taken a step later, with its
 *     release arranged a step after that; a newer copy landing in that gap
 *     moved the held root off the one about to be started
 *     (`website/docs/architecture/cordis.md`, "Arrange a resource's release in
 *     the same step that obtains it").
 *   - **the wait is not under the permit.** `binding` is what a person's next
 *     gesture queues on, and a download is minutes: held across one, picking
 *     another agent in this conversation waited for somebody else's download,
 *     and so did an engine table that moved.
 *
 * WHAT STANDS IN FOR THE FETCHER is this file's own `prepare`: the panel's
 * whole view of one (`../chat.ts`'s `PanelOptions.prepare`), with a scope to
 * lease into and a row to hand back. The fetcher's own side — which copy, the
 * record, the held root — is `olai-plugin-agent-distro`'s to bench.
 */

import { collector } from "@olai/log/testlib"
import { afterEach, beforeEach, expect, test } from "bun:test"
import { Deferred, Effect, Fiber, References } from "effect"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { QUEUES } from "@kolu/acp-client/testlib"
import type { HarnessStep } from "@olai/plugin-api/services"
import { FETCHER_OFF, fetcherLeftMidConversation, type Installed, type Standing } from "./agents/roster.ts"
import { seated } from "./agents/roster.testlib.ts"
import { makePanel, type PanelOptions, type Prepared } from "./chat.ts"
import { volatile } from "./memory.ts"
import type { ChatState } from "./wire/members.ts"

/** The agent a copy that ANSWERS turns out to be. */
const FIXTURE = join(import.meta.dirname, "fixtures", "doorbell-agent.ts")

/** A row as the roster has it for a fetched agent: the copy held when the
 *  table was last read. It does not run — which is the point of every case
 *  below that asserts the door was used, because a listing or a conversation
 *  that started THIS would fail. */
const held = (id: string): Installed => ({
  id,
  name: id,
  adapter: { command: join(tmpdir(), "olai-no-such-copy", "bin", id), args: [] },
  leg: QUEUES,
  prompt: { kind: "first-turn" },
  fetched: id,
})

/** ...and the copy the door hands back, which does. */
const answering = (id: string): Installed => ({ ...held(id), adapter: { command: process.execPath, args: [FIXTURE] } })

const run = <A, E>(effect: Effect.Effect<A, E>): Promise<A> =>
  Effect.runPromise(
    effect.pipe(
      Effect.provideService(References.MinimumLogLevel, "Info"),
      Effect.provide(collector().layer),
    ),
  )

const talkingId = (state: ChatState): string | null => state.talking?.kind === "agent" ? state.talking.id : null

const until = async (what: string, ready: () => boolean, ms = 8_000): Promise<void> => {
  const deadline = Date.now() + ms
  while (Date.now() < deadline) {
    if (ready()) return
    await run(Effect.sleep("20 millis"))
  }
  throw new Error(`waited ${ms}ms for ${what} and it never happened`)
}

let cwd = ""
const wasState = process.env["XDG_STATE_HOME"]

beforeEach(() => {
  cwd = mkdtempSync(join(tmpdir(), "olai-fetched-"))
  process.env["XDG_STATE_HOME"] = cwd
})

afterEach(() => {
  if (wasState === undefined) delete process.env["XDG_STATE_HOME"]
  else process.env["XDG_STATE_HOME"] = wasState
  rmSync(cwd, { recursive: true, force: true })
})

/**
 * A DOOR THIS FILE OWNS — what each case hands the panel as its fetcher.
 *
 * `answer` is asked for each start; the lease is taken on the scope the panel
 * ran the call in, so `leased` is exactly the set of starts whose scope is
 * still open. That set is the whole assertion in the lease cases: a conversation
 * running with nothing in it is a copy Nix may collect.
 */
const door = (
  answer: (id: string, progress: (step: HarnessStep) => void) => Effect.Effect<Prepared, string>,
) => {
  const asked: Array<string> = []
  const leased = new Set<number>()
  let starts = 0
  const prepare: NonNullable<PanelOptions["prepare"]> = (id, progress) =>
    Effect.gen(function*() {
      asked.push(id)
      const start = ++starts
      yield* Effect.acquireRelease(
        Effect.sync(() => leased.add(start)),
        () => Effect.sync(() => leased.delete(start)),
      )
      return yield* answer(id, progress)
    })
  return { prepare, asked, leased }
}

const panelOn = async (
  roster: ReadonlyArray<Installed>,
  prepare: PanelOptions["prepare"],
) => {
  const states: Array<ChatState> = []
  // A FRESH ARRAY PER READING, as the server half's own walk of its map is: a
  // harness that shared one mutable list with the panel could not tell a live
  // reading from a frozen one (`./engines.test.ts` says how that was found).
  let table: ReadonlyArray<Standing> = roster.map(seated)
  const panel = await run(makePanel({
    roster: () => [...table],
    prepare,
    cwd,
    tools: () => null,
    memory: volatile(),
    onState: (state) => void states.push(state),
    onTranscript: () => {},
  }))
  return {
    panel,
    last: () => states[states.length - 1] ?? panel.state(),
    /** What the table now holds, and then the signal — the two things a
     *  plugin's release does, in that order. */
    switched: (to: ReadonlyArray<Standing>) => {
      table = to
      return run(panel.enginesMoved)
    },
  }
}

/**
 * ITEM 5, THE UPGRADE CASE: a copy this build has not checked is checked
 * through the door before anything is listed from it.
 *
 * The roster's row is the copy held from before the upgrade and it does not
 * run. A listing that started it — which is what this lane used to do — answers
 * with that agent unreachable; one that goes through the door starts the copy
 * the door checked and hands back a list.
 */
test("a listing starts the copy the door checked, not the one the roster held", async () => {
  const fetcher = door((id) => Effect.succeed({ row: answering(id), version: "2.0" }))
  const { panel } = await panelOn([held("opencode")], fetcher.prepare)
  try {
    const listed = await run(panel.sessions)
    expect(fetcher.asked).toEqual(["opencode"])
    expect(listed.unreachable).toEqual([])
    expect(listed.sessions).toEqual([])
    // ...AND THE LISTING'S SCOPE IS WHAT KEPT IT: the copy was leased while the
    // question was being asked and released when it had been answered, which
    // is the lifetime a one-off start is supposed to have.
    expect(fetcher.leased.size).toBe(0)
  } finally {
    await run(panel.stop)
  }
})

/** ...and the other half of the same rule: a held copy that cannot be made
 *  sure of is not listed FROM. The agent is named with the reason rather than
 *  dropped, because an agent missing from the list reads as a directory with
 *  no conversations in it. */
test("an agent whose held copy fails this build's check is not listed from", async () => {
  const why = "The opencode olai holds (opencode 1.0) did not answer this olai: it refused `initialize`."
  const fetcher = door(() => Effect.fail(why))
  const { panel } = await panelOn([held("opencode")], fetcher.prepare)
  try {
    const listed = await run(panel.sessions)
    expect(listed.sessions).toEqual([])
    expect(listed.unreachable.map((one) => one.agent)).toEqual(["opencode"])
    expect(listed.unreachable[0]?.why).toBe(why)
    expect(fetcher.leased.size).toBe(0)
  } finally {
    await run(panel.stop)
  }
})

/**
 * ITEM 6: the copy a conversation runs is leased for exactly as long as the
 * conversation, and the lease is arranged in the step that takes it.
 *
 * Three moments, because a lease is only ever wrong at a boundary: while the
 * conversation runs, when it is replaced by another agent, and when the panel
 * stops.
 */
test("a conversation's copy is leased while it runs and released with it", async () => {
  const fetcher = door((id) => Effect.succeed({ row: answering(id), version: "1.0" }))
  const { panel } = await panelOn([held("opencode"), held("codex")], fetcher.prepare)
  try {
    await run(panel.newSession("opencode"))
    expect(fetcher.leased.size).toBe(1)

    // THE AGENT SWITCHED: the outgoing conversation's lease goes with its
    // subprocess, and the incoming one has its own.
    await run(panel.newSession("codex"))
    expect(fetcher.asked).toEqual(["opencode", "codex"])
    expect(fetcher.leased.size).toBe(1)

    await run(panel.stop)
    expect(fetcher.leased.size).toBe(0)
  } finally {
    await run(panel.stop)
  }
})

/** ...and a bring-up that fails leaves none behind: the scope is closed by the
 *  step that made it, so a copy nothing is going to run is not held against
 *  collection forever. */
test("a bring-up that fails leaves no lease behind", async () => {
  const fetcher = door((id) => Effect.succeed({ row: held(id), version: "1.0" }))
  const { panel } = await panelOn([held("opencode")], fetcher.prepare)
  try {
    const refused = await run(Effect.result(panel.newSession("opencode")))
    expect(refused._tag).toBe("Failure")
    expect(fetcher.leased.size).toBe(0)
  } finally {
    await run(panel.stop)
  }
})

/**
 * ...and an open INTERRUPTED WHILE IT QUEUES keeps none either. Its copy is
 * made sure of and leased before any permit is taken, then waits behind the
 * bring-up already in flight; interrupted there, it never reached the step
 * that owns a lease, and the lease used to stay held for the life of the
 * process (review round 2, item 6).
 */
test("an open interrupted while it queues behind another gives its copy back", async () => {
  const fetcher = door((id) => Effect.succeed({ row: answering(id), version: "1.0" }))
  const { panel } = await panelOn([held("codex"), held("opencode")], fetcher.prepare)
  try {
    const first = run(panel.newSession("codex"))
    await until("codex's door to have answered", () => fetcher.asked.includes("codex"))
    const second = Effect.runFork(panel.newSession("opencode").pipe(Effect.provide(collector().layer)))
    await until("opencode's door to have answered", () => fetcher.asked.includes("opencode"))
    expect(fetcher.leased.has(2)).toBe(true)
    await run(Fiber.interrupt(second))
    await first
    expect([...fetcher.leased]).toEqual([1])

    await run(panel.stop)
    expect(fetcher.leased.size).toBe(0)
  } finally {
    await run(panel.stop)
  }
})

/**
 * ITEM 7: the wait happens before the permit is taken.
 *
 * One start is held inside the door — a download that has not landed — and the
 * two things a person does next are served while it waits: the engine table
 * moving, and picking another agent in this conversation. Under the old
 * arrangement both queued on `binding`, which the stuck start was holding for
 * the whole of its download.
 */
test("a download in flight holds no permit: the table moves and a second agent opens at once", async () => {
  const landed = Effect.runSync(Deferred.make<void>())
  const fetcher = door((id, progress) =>
    id === "opencode"
      ? Effect.gen(function*() {
        progress({ kind: "downloading", detail: null })
        yield* Deferred.await(landed)
        return { row: answering(id), version: "1.0" }
      })
      : Effect.succeed({ row: answering(id), version: "1.0" })
  )
  const { panel, last } = await panelOn([held("opencode"), held("codex")], fetcher.prepare)
  try {
    const downloading = run(panel.newSession("opencode"))
    await until("the download to have started", () => fetcher.asked.includes("opencode"))
    expect(last().fetching?.id).toBe("opencode")

    // THE TABLE MOVING, which takes the same permit a bring-up does.
    await run(panel.enginesMoved)

    // ...AND THE SECOND AGENT, in this same conversation.
    await run(panel.newSession("codex"))
    expect(talkingId(last())).toBe("codex")

    // ...AND THE WORDS ABOUT THE DOWNLOAD ARE STILL ITS OWN: the second start
    // is over, and a start that is over may not take the line off one that is
    // still going — the panel draws one wait, and this is whose it is.
    expect(last().fetching?.id).toBe("opencode")

    // ...AND THE PICK MADE LAST STAYS PICKED: nothing about serving the second
    // pick cancelled the download, and when it lands it opens nothing — the
    // person changed their mind — and gives back the copy it made sure of.
    await run(Deferred.succeed(landed, undefined))
    await downloading
    expect(talkingId(panel.state())).toBe("codex")
    expect(panel.state().fetching).toBeNull()
    expect(fetcher.leased.has(1)).toBe(false)
  } finally {
    await run(Deferred.succeed(landed, undefined))
    await run(panel.stop)
  }
})

/**
 * WHICH PLUGIN WENT, in the sentence a person mid-conversation reads.
 *
 * Agent downloads leaving takes the PROGRAM, not the engine: the engine's own
 * row is still switched on, and its standing becomes `not-here` carrying
 * chat's `FETCHER_OFF` sentence. The panel said "OpenCode was switched off at
 * the plugins panel", which sent a person to switch on a row that was never
 * off.
 */
test("the fetcher leaving mid-conversation names the fetcher, not the engine", async () => {
  const fetcher = door((id) => Effect.succeed({ row: answering(id), version: "1.0" }))
  const { panel, last, switched } = await panelOn([held("opencode"), held("codex")], fetcher.prepare)
  try {
    await run(panel.newSession("opencode"))
    expect(talkingId(last())).toBe("opencode")

    // THE FETCHER GOES: the engine answers with chat's own sentence about the
    // plugin that holds its program, and its row is still a row.
    await switched([
      { id: "opencode", name: "opencode", standing: "not-here", missing: { name: "opencode", why: FETCHER_OFF, where: null } },
      seated(held("codex")),
    ])

    expect(last().status).toBe("gone")
    expect(last().trouble).toBe(fetcherLeftMidConversation("opencode"))
    expect(last().trouble).toContain("Agent downloads was switched off")
    // ...AND THE COPY IT WAS RUNNING IS RELEASED WITH THE CONVERSATION.
    expect(fetcher.leased.size).toBe(0)
  } finally {
    await run(panel.stop)
  }
})

/** ...and an ENGINE switched off still says so, which is the half the sentence
 *  above must not have taken: the row is gone from the table entirely, because
 *  its plugin's registration went with it. */
test("an engine switched off mid-conversation still names the engine", async () => {
  const fetcher = door((id) => Effect.succeed({ row: answering(id), version: "1.0" }))
  const { panel, last, switched } = await panelOn([held("opencode"), held("codex")], fetcher.prepare)
  try {
    await run(panel.newSession("opencode"))
    await switched([seated(held("codex"))])
    expect(last().status).toBe("gone")
    expect(last().trouble).toBe(
      "opencode was switched off at the plugins panel, so this conversation ended. "
        + "Turning it back on lets you start another.",
    )
  } finally {
    await run(panel.stop)
  }
})
