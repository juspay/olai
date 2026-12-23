/**
 * THE KEYSTONE, AT THE LAYER THAT IMPLEMENTS IT — a real chat, over a real
 * subprocess, with a real record on a real disk.
 *
 * The pieces already had suites: what the record holds across a restart
 * (`./sessions.test.ts`), what the words are (`./teaching.test.ts`), and which
 * row becomes a door's line (`./heard.test.ts`). What none of them could see is
 * the RULE, which lives nowhere but `./chat.ts`'s send path — the gate on
 * `taught`, the gate on the row's delivery mark, and the turn boundary the
 * heard line is taken at. Nothing anywhere built `make` with
 * `Options.overheard` and `Options.agentAt`, so an inverted gate or a moved
 * publish would have greened the whole tree.
 *
 * The FIXTURE is what makes it assertable from outside: it says back the prompt
 * it was given (`./fixtures/teaching-agent.ts`), so a case reads what the agent
 * actually received rather than trusting the panel's own notice — which is
 * built from the same value and would be one half of the pair vouching for the
 * other. Both are asserted, separately, for that reason.
 *
 * WHICH NODE AGENT A CONVERSATION IS is the VAULT's answer since the human's
 * ruling of 2026-09-02 (`@olai/format`'s `agents.ts`), and it reaches this
 * package as a thunk the composition root fills. So the cases below arrange it
 * by saying what the set says — including the one thing only a property can do,
 * which is move under an open panel.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { Effect } from "effect"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { Change } from "@kolu/acp-harness"
import { MemoryFailure } from "@kolu/acp-client"
import type { Leg } from "@kolu/acp/engine"
import type { NodeAgent } from "@olai/format"
import type { ChatEntry, ChatState } from "olai-plugin-chat/wire"
import { QUEUES } from "@kolu/acp-client/testlib"
import type { Installed } from "./agents/roster.ts"
import { seated } from "./agents/roster.testlib.ts"
import { makePanel as makeChat, type Panel } from "./chat.ts"
import { volatile } from "./memory.ts"
import { type LocalHarness, localHarness } from "./local.testlib.ts"
import { forLocalState as sessionsIn, type Sessions } from "./sessions.ts"
import { lines, REMINDING, teachingFor } from "./teaching.ts"

const FIXTURE = join(import.meta.dirname, "fixtures", "teaching-agent.ts")

/** The node agent every case here is about — the vault's own row, which is
 *  what `Options.agentAt` answers with (`@olai/format`'s {@link NodeAgent}). */
const SPACES: NodeAgent = {
  kind: "node",
  id: "spaces",
  file: "lanes.olai",
  title: "Xyne Spaces — the org OS",
  engine: "opencode",
  session: "sess-1",
  memory: 14,
}

/** A leg that advertises steering, so the queue and steer arms are reachable.
 *  `taken` reads the fixture's `{outcome}`: `injected` was taken, anything
 *  else came back for the prompt path. */
const STEERS: Leg = {
  ...QUEUES,
  steering: {
    method: "_session/steering",
    meta: undefined,
    timeout: "30 seconds",
    taken: (answered) =>
      typeof answered === "object" && answered !== null && "outcome" in answered &&
      answered.outcome === "injected",
    advertised: () => true,
  },
}

const ROW: Installed = {
  id: "opencode",
  name: "opencode",
  adapter: { command: process.execPath, args: [FIXTURE] },
  leg: STEERS,
  prompt: { kind: "first-turn" },
}

let cwd = ""
let local: LocalHarness

/** THE VAULT, as this case's set answers it — mutable, because the one thing a
 *  property can do that a fixture list cannot is move while a panel is open. */
let claimed: ReadonlyArray<NodeAgent> = []

beforeEach(() => {
  cwd = mkdtempSync(join(tmpdir(), "olai-teaching-"))
  local = localHarness()
  claimed = [SPACES]
})

afterEach(() => {
  rmSync(cwd, { recursive: true, force: true })
})

/** What olai has written down about this directory's conversations — where the
 *  two facts it overhears land. Empty before it has overheard anything, which
 *  is a file that is not there at all. */
const record = (): ReadonlyArray<Record<string, unknown>> => {
  const section = local.read(cwd, "heard")
  return Array.isArray(section?.["heard"])
    ? section["heard"] as ReadonlyArray<Record<string, unknown>>
    : []
}

/** ... and one conversation's row of it. */
const overheardIn = (session: string): Record<string, unknown> | undefined =>
  record().find((row) => row["session"] === session)

const run = <A, E>(effect: Effect.Effect<A, E>): Promise<A> => Effect.runPromise(effect)
const settle = (ms = 250) => Effect.runPromise(Effect.sleep(`${ms} millis`))
const until = async (ready: () => boolean): Promise<void> => {
  const deadline = Date.now() + 8_000
  while (Date.now() < deadline) {
    if (ready()) return
    await settle(20)
  }
  throw new Error("the conversation did not reach the expected state")
}

interface Seat {
  readonly chat: Panel
  /** Every row the chat published, in order — a test's transcript. */
  readonly rows: () => ReadonlyArray<ChatEntry>
  /** Every frame the server published, in the order it published them. */
  readonly frames: () => ReadonlyArray<Change<ChatEntry>>
  readonly state: () => ChatState
}

/**
 * A chat over the fixture agent, opened and ready.
 *
 * `agentAt` is the composition root's own shape (`@olai/server`'s `agents.ts`):
 * the PAIR is looked up against what the set says, so a conversation no
 * property names answers `null` and nothing is taught.
 */
const withChat = async (
  body: (seat: Seat) => Promise<void>,
  remindEvery?: number,
  wrapSessions?: (sessions: Sessions) => Sessions,
): Promise<void> => {
  const entries = new Map<string, ChatEntry>()
  const frames: Array<Change<ChatEntry>> = []
  let published: ChatState | null = null
  const sessions = await run(sessionsIn(local.forDirectory(cwd)))
  const chat = await run(makeChat({
    roster: () => [seated(ROW)],
    cwd,
    tools: () => null,
    memory: volatile(),
    overheard: wrapSessions === undefined ? sessions : wrapSessions(sessions),
    ...(remindEvery === undefined ? {} : { remindEvery }),
    agentAt: (to) =>
      claimed.find((one) => one.engine === to.agent && one.session === to.session) ?? null,
    onState: (next) => {
      published = next
    },
    // The transcript this suite reads is the one the SERVER publishes, folded
    // exactly as the wire's collection folds it — whole rows by key, removes,
    // and the appends a streaming answer is made of. Reading `chat.entries()`
    // instead would be asking the transcript about itself; this is what a panel
    // would have drawn.
    onTranscript: (change) => {
      frames.push(change)
      for (const entry of change.upserts) entries.set(entry.id, entry)
      for (const key of change.removes) entries.delete(key)
      for (const piece of change.appends) {
        const row = entries.get(piece.of)
        if (row !== undefined) entries.set(piece.of, { ...row, text: row.text + piece.text })
      }
    },
  }))
  try {
    await run(chat.start)
    const deadline = Date.now() + 8_000
    while (Date.now() < deadline && chat.state().session === null) await settle(20)
    expect(chat.state().session?.id).toBe("sess-1")
    await body({
      chat,
      rows: () => [...entries.values()],
      frames: () => frames,
      state: () => published ?? chat.state(),
    })
  } finally {
    await run(chat.stop)
    await settle(40)
  }
}

/** Every notice a person can read — the visible half of the contract, and what
 *  "exactly once" is counted over. It rides the message's user row and is
 *  hidden while the row carries a delivery mark. */
const notices = (seat: Seat): ReadonlyArray<string> =>
  seat.rows().flatMap((row) =>
    row.kind === "user" && row.delivery === undefined && row.notice !== undefined
      ? [row.notice]
      : [])

/** ... and what the AGENT was handed, which is the other half and the one the
 *  notice must not be allowed to vouch for. */
const heard = (seat: Seat): ReadonlyArray<string> =>
  seat.rows().filter((row) => row.kind === "agent").map((row) => row.text)

const LAW = teachingFor(SPACES)[1] as string
const CONTRACT = teachingFor(SPACES).join("\n")

describe("an agent-associated session is taught, once", () => {
  test("the first message carries the contract — to the AGENT and into the transcript", async () => {
    await withChat(async (seat) => {
      await run(seat.chat.send("what is blocking the connector?", [], []))
      await settle()

      // What the agent was actually given: the person's words, then olai's
      // lines under them, which is the seam every annotation rides.
      const [said] = heard(seat)
      expect(said).toContain("what is blocking the connector?")
      expect(said).toContain("This conversation is the node agent for “Xyne Spaces — the org OS”")
      expect(said).toContain(LAW)

      // ... and the same value, verbatim, where a person can read it — in
      // the row's FIRST frame, which arrives BEFORE the agent's first answer
      // frame: the notice is handed to the conversation with the message, so
      // no disk speed and no later frame is raced here.
      expect(notices(seat)).toEqual([CONTRACT])
      const messageFrames = seat.frames()
        .flatMap((change) => change.upserts)
        .filter((row) => row.kind === "user" && row.text === "what is blocking the connector?")
      expect(messageFrames[0]?.kind === "user" ? messageFrames[0].notice : undefined).toBe(CONTRACT)
      const frames = seat.frames()
      const noticedAt = frames.findIndex((change) =>
        change.upserts.some((row) => row.kind === "user" && row.notice === CONTRACT))
      const answeredAt = frames.findIndex((change) =>
        change.upserts.some((row) => row.kind === "agent"))
      expect(noticedAt).toBeGreaterThanOrEqual(0)
      expect(answeredAt).toBeGreaterThan(noticedAt)
      expect(seat.rows().filter((row) => row.kind === "notice")).toEqual([])

      // ... and it is written down, so the next boot does not say it again.
      expect(overheardIn("sess-1")?.["taught"]).toBe(true)
    })
  }, 20_000)

  test("a failed mark write still draws what rode with the message, and the next message says it again", async () => {
    const readOnly = (sessions: Sessions): Sessions => ({
      ...sessions,
      took: () => Effect.fail(new MemoryFailure({ why: "read-only" })),
    })
    await withChat(async (seat) => {
      await run(seat.chat.send("first", [], []))
      await until(() => seat.state().status === "idle")
      expect(notices(seat)).toEqual([CONTRACT])
      expect(overheardIn("sess-1")?.["taught"]).toBeUndefined()

      await run(seat.chat.send("second", [], []))
      await until(() => seat.state().status === "idle")
      expect(notices(seat)).toEqual([CONTRACT, CONTRACT])
      const [one, two] = heard(seat)
      expect(one).toContain("[olai]")
      expect(two).toContain("[olai]")
      expect(overheardIn("sess-1")?.["taught"]).toBeUndefined()
    }, undefined, readOnly)
  }, 20_000)

  test("a refused steer writes no mark and its row still carries the notice", async () => {
    await withChat(async (seat) => {
      claimed = []
      await run(seat.chat.send("hold", [], []))
      claimed = [SPACES]
      await run(seat.chat.send("refuse-steer", [], [], true))

      const row = seat.rows().find((one) => one.kind === "user" && one.text === "refuse-steer")
      expect(row?.kind === "user" ? row.delivery : undefined).toBe("refused")
      expect(row?.kind === "user" ? row.notice : undefined).toBe(CONTRACT)
      expect(overheardIn("sess-1")?.["taught"]).toBeUndefined()
      expect(overheardIn("sess-1")?.["taken"]).toBeUndefined()
    })
  }, 20_000)

  test("a message refused after its turn was stopped writes no mark and its row still carries the notice", async () => {
    await withChat(async (seat) => {
      claimed = []
      await run(seat.chat.send("hold", [], []))
      await run(seat.chat.cancel)
      claimed = [SPACES]
      await run(seat.chat.send("no-turn", [], [], true))

      const row = seat.rows().find((one) => one.kind === "user" && one.text === "no-turn")
      expect(row?.kind === "user" ? row.delivery : undefined).toBe("refused")
      expect(row?.kind === "user" ? row.notice : undefined).toBe(CONTRACT)
      expect(overheardIn("sess-1")?.["taught"]).toBeUndefined()
      expect(overheardIn("sess-1")?.["taken"]).toBeUndefined()
    })
  }, 20_000)

  test("a message sent behind olai's own turn arrives with its notice, and is marked while it waits", async () => {
    await withChat(async (seat) => {
      claimed = []
      await run(seat.chat.send("hold", [], [], false, [], "kolu"))
      claimed = [SPACES]
      await run(seat.chat.send("behind", [], []))

      const waiting = seat.rows().find((one) => one.kind === "user" && one.text === "behind")
      expect(waiting?.kind === "user" ? waiting.queued : undefined).toBe(true)
      expect(waiting?.kind === "user" ? waiting.notice : undefined).toBe(CONTRACT)
      expect(notices(seat)).toEqual([CONTRACT])
      const firstFrame = seat.frames()
        .flatMap((change) => change.upserts)
        .find((row) => row.kind === "user" && row.text === "behind")
      expect(firstFrame?.kind === "user" ? firstFrame.notice : undefined).toBe(CONTRACT)
      // The honest limit: its row is accepted so the mark is written even
      // though the turn is only waiting behind olai's own.
      expect(overheardIn("sess-1")?.["taught"]).toBe(true)
      expect(overheardIn("sess-1")?.["taken"]).toBe(1)

      writeFileSync(join(cwd, "release-held-turn"), "")
      await until(() => heard(seat).some((text) => text.includes("behind")))
      const landed = seat.rows().find((one) => one.kind === "user" && one.text === "behind")
      expect(landed?.kind === "user" ? landed.queued : undefined).toBeUndefined()
      expect(landed?.kind === "user" ? landed.notice : undefined).toBe(CONTRACT)
    })
  }, 20_000)

  test("the second message says nothing — the rule this whole record exists for", async () => {
    await withChat(async (seat) => {
      await run(seat.chat.send("first", [], []))
      await settle()
      await run(seat.chat.send("second", [], []))
      await settle()

      expect(notices(seat)).toHaveLength(1)
      const [, second] = heard(seat)
      expect(second).toContain("second")
      expect(second).not.toContain("[olai]")
    })
  }, 20_000)

  test("two sends in the one tick are taught ONCE — the first send writes its mark before its permit lets the second in", async () => {
    // The same tick is the ordinary reach for the box. Each send reads
    // `teaching()` and writes its mark under the opening permit, and the mark
    // is awaited before that permit is released, so the second send reads
    // `taught` in the mirror rather than both carrying the contract.
    await withChat(async (seat) => {
      await Promise.all([
        run(seat.chat.send("one", [], [])),
        run(seat.chat.send("two", [], [])),
      ])
      await settle()

      expect(notices(seat)).toEqual([CONTRACT])
      const [one, two] = heard(seat)
      expect(one).toContain("[olai]")
      expect(two).not.toContain("[olai]")
      expect(overheardIn("sess-1")?.["taught"]).toBe(true)
    })
  }, 30_000)

  test("a session ALREADY marked in the record is never taught at all", async () => {
    const kept = await run(sessionsIn(local.forDirectory(cwd)))
    await run(kept.took({ agent: "opencode", session: "sess-1" }, true))
    await withChat(async (seat) => {
      await run(seat.chat.send("hello", [], []))
      await settle()
      expect(notices(seat)).toEqual([])
      expect(heard(seat)[0]).not.toContain("[olai]")
    })
  }, 20_000)

  test("a FRESH session is untaught — the mark is per session, not per node", async () => {
    await withChat(async (seat) => {
      await run(seat.chat.send("first", [], []))
      await settle()
      expect(notices(seat)).toHaveLength(1)

      await run(seat.chat.newSession("opencode"))
      const deadline = Date.now() + 8_000
      while (Date.now() < deadline && seat.chat.state().session?.id !== "sess-2") await settle(20)
      expect(seat.chat.state().session?.id).toBe("sess-2")

      // The property re-pointed at the new conversation, which is what the
      // `•••` verb writes. If the mark were per NODE this would inherit the
      // first session's — exactly the failure the transcript-is-not-memory rule
      // exists to prevent.
      claimed = [{ ...SPACES, session: "sess-2" }]

      // The new conversation emptied the transcript, so this is its own first
      // notice rather than the last one still standing.
      await run(seat.chat.send("first again", [], []))
      await settle()
      expect(notices(seat)).toHaveLength(1)
      expect(heard(seat)[0]).toContain("[olai]")
      expect(record().map((row) => row["session"])).toEqual(["sess-1", "sess-2"])
      expect(record().every((row) => row["taught"] === true)).toBe(true)
    })
  }, 20_000)

  test("a conversation NO node claims is taught nothing, and nothing is written", async () => {
    // The property names another conversation entirely — which is every
    // conversation in olai but the bound ones.
    claimed = [{ ...SPACES, session: "somebody-else" }]
    await withChat(async (seat) => {
      await run(seat.chat.send("hello", [], []))
      await settle()
      expect(notices(seat)).toEqual([])
      expect(overheardIn("sess-1")?.["taught"]).toBeUndefined()
      expect(overheardIn("sess-1")?.["taken"]).toBeUndefined()
    })
  }, 20_000)

  test("a node the SET no longer declares teaches nothing — a property on a trashed row", async () => {
    // What a composition root answers once the vault has stopped declaring the
    // node: telling an agent its memory is a record that is not there is worse
    // than telling it nothing.
    claimed = []
    await withChat(async (seat) => {
      await run(seat.chat.send("hello", [], []))
      await settle()
      expect(notices(seat)).toEqual([])
      expect(overheardIn("sess-1")?.["taught"]).toBeUndefined()
    })
  }, 20_000)
})

describe("... and told, once, what the row that opened it wants it to know", () => {
  /** The sentences a plugin builder hands over, on the one seam they may ride
   *  ({@link ./teaching.ts}'s `lines`, which is what this row's provision
   *  behind core's `conversations` key spells them with before a send). */
  const PREAMBLE = lines([
    "You are building the plugin in plugins/timer.",
    "Write server.ts first, then browser.tsx.",
  ])

  test("the preamble rides the first message, UNDER the contract and in the same notice", async () => {
    await withChat(async (seat) => {
      await run(seat.chat.send("make a start", [], [], false, PREAMBLE))
      await settle()

      const [said] = heard(seat)
      expect(said).toContain("make a start")
      // The law the conversation IS, then the job it was opened for — and the
      // person's own words above both, which is what the seam is for.
      expect(said).toContain(LAW)
      expect(said).toContain(PREAMBLE[0] as string)
      expect(said?.indexOf(LAW)).toBeLessThan(said?.indexOf(PREAMBLE[0] as string) ?? -1)

      // ONE notice, carrying both — because they are one telling, written down
      // under one mark.
      expect(notices(seat)).toEqual([[...teachingFor(SPACES), ...PREAMBLE].join("\n")])
      expect(overheardIn("sess-1")?.["taught"]).toBe(true)
    })
  }, 20_000)

  test("and NEVER twice — a caller that passes it again says nothing again", async () => {
    // The rule this door inherits rather than re-implements: the preamble goes
    // where the contract goes, so the mark that stops a session being taught
    // twice stops this too. A reopened conversation is a taught conversation,
    // and a caller holding the lines cannot talk its way past that.
    await withChat(async (seat) => {
      await run(seat.chat.send("make a start", [], [], false, PREAMBLE))
      await settle()
      await run(seat.chat.send("carry on", [], [], false, PREAMBLE))
      await settle()

      expect(notices(seat)).toHaveLength(1)
      const [, second] = heard(seat)
      expect(second).toContain("carry on")
      expect(second).not.toContain("[olai]")
    })
  }, 20_000)

  test("a conversation no node claims hears neither the contract nor the preamble", async () => {
    // The preamble is a node agent's briefing: nothing is taught for a
    // conversation the set does not declare, so nothing rides with it either.
    claimed = []
    await withChat(async (seat) => {
      await run(seat.chat.send("make a start", [], [], false, PREAMBLE))
      await settle()
      expect(notices(seat)).toEqual([])
      expect(heard(seat)[0]).not.toContain("[olai]")
    })
  }, 20_000)
})

describe("... and reminded, every Nth message after", () => {
  /** Send these, one turn at a time, as a person would. */
  const say = async (seat: Seat, ...words: ReadonlyArray<string>): Promise<void> => {
    for (const one of words) {
      await run(seat.chat.send(one, [], []))
      await settle()
    }
  }

  test("the Nth message carries the reminder — to the agent and as a notice — and the ones around it do not", async () => {
    await withChat(async (seat) => {
      await say(seat, "one", "two", "three", "four")
      // The teaching is the first message, so the third is the Nth of three.
      expect(notices(seat)).toEqual([teachingFor(SPACES).join("\n"), REMINDING.join("\n")])
      const [one, two, three, four] = heard(seat)
      expect(one).toContain(LAW)
      expect(two).not.toContain("[olai]")
      expect(three).toContain(`three\n\n${REMINDING.join("\n")}`)
      expect(four).not.toContain("[olai]")
      // ... and the notice sits on the message it rode, not anywhere else.
      const rows = seat.rows()
      const third = rows.find((row) => row.kind === "user" && row.text === "three")
      expect(third?.kind === "user" ? third.notice : undefined).toBe(REMINDING.join("\n"))
      expect(overheardIn("sess-1")?.["taken"]).toBe(4)
    }, 3)
  }, 30_000)

  test("a restart neither resets the count nor counts a message twice", async () => {
    await withChat(async (seat) => {
      await say(seat, "one", "two")
      expect(notices(seat)).toHaveLength(1)
    }, 3)
    // THE REDEPLOY: a new record over the same file, and the next message is
    // the session's third.
    await withChat(async (seat) => {
      await say(seat, "three")
      expect(notices(seat)).toEqual([REMINDING.join("\n")])
      expect(heard(seat)[0]).toContain(REMINDING.join("\n"))
    }, 3)
  }, 30_000)

  test("`0` never reminds — and still counts, so turning it back on lands where it would have", async () => {
    await withChat(async (seat) => {
      await say(seat, "one", "two", "three")
      expect(notices(seat)).toEqual([teachingFor(SPACES).join("\n")])
      for (const said of heard(seat).slice(1)) expect(said).not.toContain("[olai]")
      expect(overheardIn("sess-1")?.["taken"]).toBe(3)
    }, 0)
  }, 30_000)
})

describe("what the panel and the door learn from it", () => {
  test("`bound` names the node the OPEN conversation belongs to, and follows a switch", async () => {
    await withChat(async (seat) => {
      expect(seat.state().bound).toBe("spaces")

      // A fresh conversation belongs to whoever claims IT — and the property
      // still names `sess-1`, so the panel belongs to nobody rather than
      // carrying the last conversation's node across.
      await run(seat.chat.newSession("opencode"))
      const deadline = Date.now() + 8_000
      while (Date.now() < deadline && seat.chat.state().session?.id !== "sess-2") await settle(20)
      expect(seat.state().bound).toBe(null)
    })
  }, 20_000)

  test("the door's line lands at the TURN BOUNDARY, with the row's own instant", async () => {
    await withChat(async (seat) => {
      expect(overheardIn("sess-1")?.["said"]).toBeUndefined()
      await run(seat.chat.send("what is blocking the connector?", [], []))
      await settle()

      const said = overheardIn("sess-1")?.["said"] as { text: string; at: string } | undefined
      // The fixture says back what it was given, so the agent's first line is
      // the person's own words — and the door's line is the AGENT's row.
      expect(said?.text).toContain("heard: what is blocking the connector?")
      // The instant is the ROW's, not the moment the turn ended: the row is in
      // the transcript with exactly that stamp on it.
      const row = seat.rows().find((one) => one.kind === "agent")
      expect(said?.at).toBe(row?.since as string)
    })
  }, 20_000)
})
