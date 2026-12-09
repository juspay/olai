/**
 * WHOSE TURN IT IS — the one fact a restricted conversation's door reads, at
 * the panel that is the only place it can be known.
 *
 * A turn is the person's only when a send from a browser opened it. A message a
 * plugin's doorbell delivered, and the first message a plugin's
 * `Conversations.open` sends, open turns of their own, and the door stays closed
 * for them. The fact is cleared however a turn ends — a cancel and a failure
 * included — because it is about a turn and not about a conversation.
 *
 * A PERSON'S MESSAGE SENT WHILE A TURN RUNS OPENS NO TURN OF ITS OWN: the agent
 * queues, steers or ends the turn as its own handshake says, and the turn that
 * answers the words was opened by whoever queued it. So the mark must not move,
 * for any of the three agents `../browser/chat/mid-turn.ts` names — which is what
 * makes "nothing changes until that turn has ended" true rather than hopeful.
 *
 * Driven through the real subprocess the way `./deliveries.test.ts` is, because
 * what is under test is which message opened a turn, and a fake panel would be
 * the answer rather than the question.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { UserEntry } from "olai-plugin-chat/wire"
import { Effect } from "effect"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { QUEUES } from "@kolu/acp-client/testlib"
import type { Leg } from "@kolu/acp/engine"
import type { Installed } from "./agents/roster.ts"
import { seated } from "./agents/roster.testlib.ts"
import { makePanel as makeChat, type Panel } from "./chat.ts"
import { volatile } from "./memory.ts"

const FIXTURE = join(import.meta.dirname, "fixtures", "doorbell-agent.ts")

/** A leg that advertises steering, so the three kinds `mid-turn.ts` names are
 *  all reachable: a queue (`QUEUES`), a steer (this one), and neither — which
 *  is the plugin's own word, below. */
const STEERS: Leg = {
  ...QUEUES,
  steering: {
    method: "_session/steering",
    meta: undefined,
    timeout: "30 seconds",
    taken: () => true,
    advertised: () => true,
  },
}

const row = (leg: Leg, midTurn?: "ends"): Installed => ({
  id: "opencode",
  name: "opencode",
  adapter: { command: process.execPath, args: [FIXTURE] },
  leg,
  prompt: { kind: "first-turn" },
  ...(midTurn === undefined ? {} : { midTurn }),
})

/** The three arms of a message sent while an agent works. */
const KEEPS = row(QUEUES)
const TAKES = row(STEERS)
const ENDS = row({ ...QUEUES, steering: null }, "ends")

const KOLU = "kolu"
const RANG = "olai · kolu · one terminal waiting · 14:32"

let cwd = ""
const wasState = process.env["XDG_STATE_HOME"]

beforeEach(() => {
  cwd = mkdtempSync(join(tmpdir(), "olai-person-"))
  process.env["XDG_STATE_HOME"] = cwd
})

afterEach(() => {
  if (wasState === undefined) delete process.env["XDG_STATE_HOME"]
  else process.env["XDG_STATE_HOME"] = wasState
  rmSync(cwd, { recursive: true, force: true })
})

const run = <A, E>(effect: Effect.Effect<A, E>): Promise<A> => Effect.runPromise(effect)

/** Poll until it is true, or give up loudly — the shape `./deliveries.test.ts`
 *  waits on a subprocess with. */
const until = async (what: string, ready: () => boolean, ms = 8_000): Promise<void> => {
  const deadline = Date.now() + ms
  while (Date.now() < deadline) {
    if (ready()) return
    await Effect.runPromise(Effect.sleep("20 millis"))
  }
  throw new Error(`waited ${ms}ms for ${what} and it never happened`)
}

const panel = async (installed: Installed = KEEPS): Promise<Panel> => {
  const chat = await run(makeChat({
    roster: () => [seated(installed)],
    cwd,
    tools: () => null,
    memory: volatile(),
    onState: () => {},
    onTranscript: () => {},
  }))
  await run(chat.start)
  await until("the conversation to open", () => chat.state().session !== null)
  return chat
}

const open = (chat: Panel) => ({ agent: "opencode", session: chat.state().session?.id ?? "" })

const closing = async (chat: Panel, body: () => Promise<void>): Promise<void> => {
  try {
    await body()
  } finally {
    await run(chat.stop)
    await Effect.runPromise(Effect.sleep("40 millis"))
  }
}

/** The machine-marked rows, in the transcript's order. */
const rung = (chat: Panel): ReadonlyArray<UserEntry> =>
  [...chat.entries().values()].flatMap((entry) =>
    entry.kind === "user" && entry.rang !== undefined ? [entry] : []
  )

describe("who opened the turn", () => {
  test("a person's own send opens the person's turn, and its end clears it", async () => {
    const chat = await panel()
    await closing(chat, async () => {
      await run(chat.send("wait:900", [], []))
      await until("the turn to be running", () => chat.state().status === "thinking")
      expect(chat.state().person).toBe(true)
      await run(chat.cancel)
      await until("the cancelled turn's end", () => chat.state().status !== "thinking")
      expect(chat.state().person).toBe(false)
    })
  }, 20_000)

  test("a plugin's message opens a turn that is not the person's", async () => {
    const chat = await panel()
    await closing(chat, async () => {
      await run(chat.doorFor(KOLU).deliver(open(chat), () => RANG))
      await until("the machine's row", () => rung(chat).length === 1)
      expect(rung(chat)[0]?.rang).toBe(KOLU)
      expect(chat.state().person).toBe(false)
    })
  }, 20_000)

  for (const [kind, installed] of [["keeps", KEEPS], ["takes", TAKES], ["ends", ENDS]] as const) {
    test(`a person's message while a plugin's turn runs marks nothing, for an agent that ${kind} it`, async () => {
      const chat = await panel(installed)
      await closing(chat, async () => {
        // The plugin's body holds the turn open long enough for a person to
        // write inside it.
        await run(chat.doorFor(KOLU).deliver(open(chat), () => "wait:2000"))
        await until("the plugin's turn", () => chat.state().status === "thinking")
        expect(chat.state().person).toBe(false)
        await run(chat.send("quick", [], []))
        // ...AND IT IS STILL NOT THE PERSON'S while the plugin's turn runs:
        // whatever the agent does with the words, it opened no turn.
        expect(chat.state().person).toBe(false)
      })
    }, 25_000)
  }

  test("a delivery held behind a person's turn opens its own turn, not the person's", async () => {
    const chat = await panel()
    await closing(chat, async () => {
      await run(chat.send("wait:900", [], []))
      await until("the person's turn", () => chat.state().status === "thinking" && chat.state().person)
      await run(chat.doorFor(KOLU).deliver(open(chat), () => RANG))
      // Held: no row yet, and the person's turn still owns the panel.
      expect(rung(chat)).toEqual([])
      expect(chat.state().person).toBe(true)
      await until("the boundary to let it in", () => rung(chat).length === 1)
      await until("the person's turn's end", () => chat.state().status !== "thinking")
      expect(chat.state().person).toBe(false)
    })
  }, 25_000)

  test("a failed turn clears the mark", async () => {
    const chat = await panel()
    await closing(chat, async () => {
      await run(chat.send("fail", [], []))
      await until("the person's turn", () => chat.state().status === "thinking" && chat.state().person)
      await until("the failed turn's end", () => chat.state().status !== "thinking" && !chat.state().person)
    })
  }, 20_000)
})
