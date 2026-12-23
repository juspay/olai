import type { WriteRequest } from "@olai/format"
import { expect, test } from "bun:test"
import { Effect } from "effect"

import type { Instruction } from "./instructions.ts"
import { type Door, makeSwitches } from "./switching.ts"
import { parseWhen } from "./when.ts"

const NOW = Date.parse("2026-08-12T09:00:00Z")
const BINS: Instruction = {
  id: "bins", title: "Put the bins out", file: "house.olai", said: "every week on monday at 07:00",
  rule: parseWhen("every week on monday at 07:00"), on: undefined, ran: undefined, chat: null, keeps: undefined, first: undefined, runs: [],
}

/** One press's world: a door that records what it was told and answers a
 *  refusal when asked to, a writer that records what was written, and one
 *  list of both in the order they happened. */
const world = (options: { readonly instruction?: Instruction | undefined; readonly chatOn?: boolean; readonly refusal?: string | null; readonly engines?: ReadonlyArray<string> } = {}) => {
  const happened: Array<string> = []
  const opened: Array<Parameters<Door["open"]>[0]> = []
  const written: Array<WriteRequest> = []
  const door: Door = {
    engines: () => (options.engines ?? ["claude", "codex"]).map((id) => ({ id, name: id })),
    open: (input) => Effect.sync(() => {
      happened.push("open")
      opened.push(input)
      return { refusal: options.refusal ?? null }
    }),
  }
  const switches = makeSwitches({
    machine: "kitchen-laptop",
    now: () => NOW,
    keeps: "standing",
    door: () => (options.chatOn ?? true) ? door : undefined,
    instruction: (id) => {
      const instruction = "instruction" in options ? options.instruction : BINS
      return instruction?.id === id ? instruction : undefined
    },
    write: (request) => Effect.sync(() => {
      happened.push("write")
      written.push(request)
      return null
    }),
  })
  return { switches, happened, opened, written }
}

const run = <A,>(effect: Effect.Effect<A>): Promise<A> => Effect.runPromise(effect)

test("turning on a row with no chat opens its read-only chat first, then writes this computer and now", async () => {
  const { switches, happened, opened, written } = world()
  expect(await run(switches.turnOn("bins", "codex"))).toBeNull()
  expect(happened).toEqual(["open", "write"])
  expect(opened[0]).toMatchObject({ about: { kind: "node", id: "bins" }, engine: "codex", readOnly: { keeps: "standing" } })
  expect(opened[0]!.say).toBe(
    "Standing instruction switched on: “Put the bins out”, every week on monday at 07:00, on kitchen-laptop. From olai's standing instructions. " +
    "Tell the person who is here, in two or three sentences, what you will do at each run and anything in the instruction that reading alone cannot do.",
  )
  expect(opened[0]!.teach).toEqual([
    "From olai's standing instructions. Nobody is watching this turn.",
    "Read row `bins` with outlines_read and do what its title and note say.",
    "You can read this directory and change nothing. Ask nothing: nobody is here to answer.",
    "Finish by calling standing_report once: run, did (one sentence), why (one sentence), report (what the person should read).",
  ])
  expect(written).toHaveLength(1)
  const request = written[0]
  if (request?.op !== "update") throw new Error(`expected one update, got ${JSON.stringify(request)}`)
  expect(request.props?.["standing-on"]).toBe("kitchen-laptop")
  expect(Date.parse(request.props?.["standing-ran"] ?? "")).toBe(NOW)
})

test("a press naming no agent opens the chat on the first this computer offers", async () => {
  const { switches, opened } = world()
  await run(switches.turnOn("bins", ""))
  expect(opened[0]!.engine).toBe("claude")
})

test("a refusal from the chat is the press's answer, and nothing is written", async () => {
  const { switches, happened } = world({ refusal: "Claude Code is not installed on this computer." })
  expect(await run(switches.turnOn("bins", "claude"))).toBe("Claude Code is not installed on this computer.")
  expect(happened).toEqual(["open"])
})

test("a row whose chat is not standing's own is refused, and nothing is opened or written", async () => {
  for (const instruction of [
    { ...BINS, chat: { engine: "claude", session: "s1" } },
    { ...BINS, chat: { engine: "claude", session: "s1" }, keeps: "now reads lists" },
  ]) {
    const { switches, happened } = world({ instruction })
    expect(await run(switches.turnOn("bins", "claude"))).toBe(
      "“Put the bins out” already has a chat of its own, which can change your notes; put the instruction on a row of its own.",
    )
    expect(happened).toEqual([])
  }
})

test("a row that already has standing's own chat is switched on again without a second chat", async () => {
  const { switches, happened } = world({ instruction: { ...BINS, chat: { engine: "claude", session: "s1" }, keeps: "standing", on: "study-desktop" } })
  expect(await run(switches.turnOn("bins", "claude"))).toBeNull()
  expect(happened).toEqual(["write"])
})

test("chat off, a rule olai does not know, or a row that is no instruction is refused in words, writing nothing", async () => {
  const off = world({ chatOn: false })
  expect(await run(off.switches.turnOn("bins", "claude"))).toBe("Chat is off, so nothing can run; switch it on in Plugins.")
  const unknown = world({ instruction: { ...BINS, said: "every fortnight", rule: undefined } })
  const said = await run(unknown.switches.turnOn("bins", "claude"))
  for (const rule of ["every day at 08:00", "every weekday at 08:00", "every week on monday at 08:00", "every month on day 1 at 08:00"]) expect(said).toContain(rule)
  const none = world({ instruction: undefined })
  expect(await run(none.switches.turnOn("bins", "claude"))).toBe("That row is not a standing instruction.")
  expect([...off.happened, ...unknown.happened, ...none.happened]).toEqual([])
})

test("pause removes this computer from the row", async () => {
  const { switches, written } = world({ instruction: { ...BINS, on: "kitchen-laptop" } })
  expect(await run(switches.pause("bins"))).toBeNull()
  expect(written).toEqual([{ op: "update", id: "bins", props: { "standing-on": null } }])
})
