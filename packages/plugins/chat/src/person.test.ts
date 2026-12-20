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
 * A MESSAGE THE PERSON SENT IS THE PERSON'S, and it gets a turn of its own:
 * while an update, a wake or a sleep is the turn at the agent, the conversation
 * holds the person's words back, unsent, until that turn has ended and this
 * panel has processed its end. So the steer an agent advertises never carries
 * them into olai's turn, the turn that answers them is the person's, and a
 * change asked for there is made — which is the ordering the door depends on.
 * The fact is per turn and not per conversation, so a second message behind the
 * first is the person's too, and a plugin's body beside either keeps its own
 * turn's answer closed.
 *
 * Driven through the real subprocess the way `./deliveries.test.ts` is, because
 * what is under test is which message opened a turn, and a fake panel would be
 * the answer rather than the question.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { ChatState, UserEntry } from "olai-plugin-chat/wire"
import { Effect } from "effect"
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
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

const row = (leg: Leg, midTurn?: "ends", queue = false, record = false): Installed => ({
  id: "opencode",
  name: "opencode",
  adapter: {
    command: process.execPath,
    args: [FIXTURE, ...(queue ? ["--queue"] : []), ...(record ? ["--record"] : [])],
  },
  leg,
  prompt: { kind: "first-turn" },
  ...(midTurn === undefined ? {} : { midTurn }),
})

/** The three arms of a message sent while an agent works. */
const KEEPS = row(QUEUES, undefined, true)
/** ... and `KEEPS` with the fixture's record on: what the tests that ask in
 *  what ORDER a message reached the agent run on (`--record`). */
const KEEPS_RECORDED = row(QUEUES, undefined, true, true)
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

const panel = async (
  installed: Installed = KEEPS,
  onState: (state: ChatState) => void = () => {},
): Promise<Panel> => {
  const chat = await run(makeChat({
    roster: () => [seated(installed)],
    cwd,
    tools: () => null,
    memory: volatile(),
    onState,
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

/** WHAT THE AGENT READ AND ANSWERED, in the order it did — the fixture's own
 *  account (`./fixtures/doorbell-agent.ts`), which is the one place the order
 *  of two messages at the agent can be read. */
const recorded = (): ReadonlyArray<string> => {
  const at = join(cwd, "events.log")
  if (!existsSync(at)) return []
  return readFileSync(at, "utf8").trim().split("\n").filter((line) => line !== "")
}

/** The machine-marked rows, in the transcript's order. */
const rung = (chat: Panel): ReadonlyArray<UserEntry> =>
  [...chat.entries().values()].flatMap((entry) =>
    entry.kind === "user" && entry.rang !== undefined ? [entry] : []
  )

/** A row of the person's own, by what it says. */
const mineOf = (chat: Panel, text: string): UserEntry | undefined =>
  [...chat.entries().values()].find((entry): entry is UserEntry =>
    entry.kind === "user" && entry.text === text)

/** THE PAIR THE PAGE DRAWS ITS PROMISE FROM, as the panel publishes it. */
const pairOf = (chat: Panel): { readonly queues: boolean; readonly steers: boolean } | null => {
  const who = chat.state().talking
  return who?.kind === "agent" ? { queues: who.queues, steers: who.steers } : null
}

describe("who opened the turn", () => {
  test("a message sent behind a plugin's turn reaches the agent after that turn ends", async () => {
    const chat = await panel(KEEPS_RECORDED)
    await closing(chat, async () => {
      // A TURN THAT DOES NOT END BY ITSELF: the cancel is what ends it, and
      // the wait is longer than any test waits out.
      await run(chat.doorFor(KOLU).deliver(open(chat), () => "wait:600000"))
      await until("the plugin's turn", () => chat.state().status === "thinking")
      await run(chat.send("wait:200", [], []))
      await run(chat.cancel)
      // THE PERSON'S TURN IS THE ONE THE MESSAGE OPENS, and it is answered in
      // its own turn — after the update's end has reached this panel.
      await until(
        "the person's turn to end",
        () => chat.state().status !== "thinking" && recorded().length >= 5,
      )
      expect(recorded()).toEqual([
        "prompt wait:600000",
        "cancel",
        "answered wait:600000",
        "prompt wait:200",
        "answered wait:200",
      ])
    })
  }, 30_000)

  test("a send's turn is the person's from the first frame that says it is thinking", async () => {
    let chat: Panel | null = null
    let sending = false
    let sampled: boolean | null = null
    chat = await panel(KEEPS, (state) => {
      // THE FIRST FRAME OF THAT SEND, sampled where it is published rather
      // than after the send's promise comes back.
      if (!sending || sampled !== null || state.status !== "thinking") return
      sampled = chat?.personTurn() ?? null
    })
    await closing(chat, async () => {
      sending = true
      await run(chat!.send("wait:900", [], []))
      await until("the frame the send's turn opens in", () => sampled !== null)
      expect(sampled).toBe(true)
      await run(chat!.cancel)
    })
  }, 20_000)

  test("a person's own send opens the person's turn, and its end clears it", async () => {
    const chat = await panel()
    await closing(chat, async () => {
      await run(chat.send("wait:900", [], []))
      await until("the turn to be running", () => chat.state().status === "thinking")
      expect(chat.personTurn()).toBe(true)
      await run(chat.cancel)
      await until("the cancelled turn's end", () => chat.state().status !== "thinking")
      expect(chat.personTurn()).toBe(false)
    })
  }, 20_000)

  test("a plugin's message opens a turn that is not the person's", async () => {
    const chat = await panel()
    await closing(chat, async () => {
      await run(chat.doorFor(KOLU).deliver(open(chat), () => RANG))
      await until("the machine's row", () => rung(chat).length === 1)
      expect(rung(chat)[0]?.rang).toBe(KOLU)
      expect(chat.personTurn()).toBe(false)
    })
  }, 20_000)

  // THE THREE ARMS OF A BUSY SEND, and all three end the same way now: what the
  // agent advertises about a mid-turn message is not reached, because the words
  // never go to it while olai's turn runs.
  for (const [flavour, installed] of [["keeps", KEEPS], ["takes", TAKES], ["ends", ENDS]] as const) {
    test(`a message sent during a plugin's turn waits, and is answered in the person's turn (${flavour})`, async () => {
      const chat = await panel(installed)
      await closing(chat, async () => {
        await run(chat.doorFor(KOLU).deliver(open(chat), () => "wait:600000"))
        await until("the plugin's turn", () => chat.state().status === "thinking")
        await run(chat.send("wait:600", [], []))
        await until("the message's row", () => mineOf(chat, "wait:600") !== undefined)
        // WAITING, ON ITS OWN ROW, while the update's turn is the one running.
        expect(mineOf(chat, "wait:600")?.queued).toBe(true)
        expect(chat.personTurn()).toBe(false)
        // ... AND THE COMPOSER'S PROMISE IS OLAI'S, whatever the agent said:
        // the queue is this conversation's rather than the agent's.
        expect(pairOf(chat)).toEqual({ queues: true, steers: false })
        await run(chat.cancel)
        await until("the person's turn", () => chat.personTurn(), 12_000)
        // ... AND THE PAIR IS THE AGENT'S OWN AGAIN, on the frame that turn
        // opens in: it is the person's turn, so what the agent advertised is
        // what is projected — steering included, because waiting spent nothing.
        expect(pairOf(chat)).toEqual({ queues: true, steers: flavour === "takes" })
        await until("its end", () => !chat.personTurn() && chat.state().status !== "thinking")
      })
    }, 30_000)
  }

  test("a steer asked for during a plugin's turn waits for a turn of its own", async () => {
    const chat = await panel(TAKES)
    await closing(chat, async () => {
      await run(chat.doorFor(KOLU).deliver(open(chat), () => "wait:600000"))
      await until("the plugin's turn", () => chat.state().status === "thinking")
      // ASKED FOR, and still not taken: an update is olai working, and a person
      // may not pre-empt it. Steered words would never open a turn of their own.
      await run(chat.send("wait:600", [], [], true))
      await until("the message's row", () => mineOf(chat, "wait:600") !== undefined)
      expect(mineOf(chat, "wait:600")?.queued).toBe(true)
      await run(chat.cancel)
      await until("the person's turn", () => chat.personTurn(), 12_000)
      await until("its end", () => !chat.personTurn() && chat.state().status !== "thinking")
    })
  }, 30_000)

  test("two messages sent during a plugin's turn are answered in the order they were sent", async () => {
    const chat = await panel(KEEPS_RECORDED)
    await closing(chat, async () => {
      await run(chat.doorFor(KOLU).deliver(open(chat), () => "wait:600000"))
      await until("the plugin's turn", () => chat.state().status === "thinking")
      await run(chat.send("wait:200", [], []))
      await run(chat.send("wait:250", [], []))
      await until("both rows", () => mineOf(chat, "wait:200") !== undefined && mineOf(chat, "wait:250") !== undefined)
      expect(mineOf(chat, "wait:200")?.queued).toBe(true)
      expect(mineOf(chat, "wait:250")?.queued).toBe(true)
      await run(chat.cancel)
      await until("both to be answered", () => recorded().length >= 7)
      expect(recorded()).toEqual([
        "prompt wait:600000",
        "cancel",
        "answered wait:600000",
        "prompt wait:200",
        "answered wait:200",
        "prompt wait:250",
        "answered wait:250",
      ])
    })
  }, 35_000)

  test("a plugin's body delivered while a person's message waits runs after it", async () => {
    const chat = await panel(KEEPS_RECORDED)
    await closing(chat, async () => {
      await run(chat.doorFor(KOLU).deliver(open(chat), () => "wait:600000"))
      await until("the plugin's turn", () => chat.state().status === "thinking")
      await run(chat.send("wait:200", [], []))
      await until("the person's message to be waiting", () => mineOf(chat, "wait:200")?.queued === true)
      // A SECOND BODY, while the person's words wait: it is held, and the turn
      // the boundary gives it comes after theirs.
      await run(chat.doorFor(KOLU).deliver(open(chat), () => "wait:80"))
      await run(chat.cancel)
      await until("all three to be answered", () => recorded().length >= 7)
      expect(recorded()).toEqual([
        "prompt wait:600000",
        "cancel",
        "answered wait:600000",
        "prompt wait:200",
        "answered wait:200",
        "prompt wait:80",
        "answered wait:80",
      ])
    })
  }, 35_000)

  test("a second message of yours behind your first is the person's through both turns", async () => {
    const chat = await panel(KEEPS)
    await closing(chat, async () => {
      await run(chat.send("wait:600", [], []))
      await until("the first turn", () => chat.personTurn())
      await run(chat.send("wait:1200", [], []))
      // BOTH ARE THE PERSON'S: the second is queued behind the first, and the
      // mark the first's end takes away is the first's own.
      expect(chat.personTurn()).toBe(true)
      await until("both turns' end", () => !chat.personTurn() && chat.state().status !== "thinking", 12_000)
    })
  }, 30_000)

  test("a plugin's send through the panel is a rang row and not the person's turn", async () => {
    const chat = await panel()
    await closing(chat, async () => {
      await run(chat.send("wait:900", [], [], false, [], KOLU))
      await until("the plugin's turn", () => chat.state().status === "thinking")
      expect(rung(chat)[0]?.rang).toBe(KOLU)
      expect(chat.personTurn()).toBe(false)
      await until("its end", () => chat.state().status !== "thinking")
      expect(chat.personTurn()).toBe(false)
    })
  }, 30_000)

  test("a resent row of yours is the person's turn again", async () => {
    const chat = await panel()
    await closing(chat, async () => {
      await run(chat.send("fail-once:wait:900", [], []))
      const mine = () => [...chat.entries()].find(([, entry]) =>
        entry.kind === "user" && entry.text === "fail-once:wait:900")
      await until("the failed row", () => mine() !== undefined)
      await until("its failed end", () => chat.state().status !== "thinking")
      await run(chat.resend(mine()![0]))
      await until("the resent turn", () => chat.personTurn(), 8_000)
      await until("its end", () => !chat.personTurn() && chat.state().status !== "thinking")
    })
  }, 30_000)

  test("a delivery held behind a person's turn runs its own turn, and is not the person's while it does", async () => {
    const chat = await panel()
    await closing(chat, async () => {
      await run(chat.send("wait:900", [], []))
      await until("the person's turn", () => chat.state().status === "thinking" && chat.personTurn())
      await run(chat.doorFor(KOLU).deliver(open(chat), () => "wait:1500"))
      // Held: no row yet, and the person's turn still owns the panel.
      expect(rung(chat)).toEqual([])
      expect(chat.personTurn()).toBe(true)
      await until("the delivery's own turn", () => rung(chat).length === 1 && chat.state().status === "thinking", 12_000)
      // ITS TURN, not the person's, while the body holds it open.
      expect(chat.personTurn()).toBe(false)
      await until("the delivery's turn's end", () => chat.state().status !== "thinking", 12_000)
      expect(chat.personTurn()).toBe(false)
    })
  }, 35_000)

  test("a failed turn clears the mark", async () => {
    const chat = await panel()
    await closing(chat, async () => {
      await run(chat.send("fail", [], []))
      await until("the person's turn", () => chat.state().status === "thinking" && chat.personTurn())
      await until("the failed turn's end", () => chat.state().status !== "thinking" && !chat.personTurn())
    })
  }, 20_000)
})
