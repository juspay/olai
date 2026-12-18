import { expect, test } from "bun:test"
import type { AskChoice, AskField } from "@kolu/acp/wire"
import { heldWhole, lastTwoTurns, sayLine, sayMeaning } from "./say-line.ts"

test("the box holds one set of choices whole, and not one whose options carry previews", () => {
  const choice = (value: string, preview: string | null): AskChoice => ({ value, label: value, hint: null, preview })
  const own: AskField = { key: "question_0_custom", label: "Other", hint: null, kind: "text", choices: [], required: false, attachedTo: "question_0" }
  const field = (choices: ReadonlyArray<AskChoice>): AskField =>
    ({ key: "question_0", label: null, hint: null, kind: "choice", choices, required: false, attachedTo: null })
  const question = (choices: ReadonlyArray<AskChoice>) => ({ fields: [field(choices), own], link: null, outcome: null })
  const plain = [choice("oak", null), choice("birch", null)]
  expect(heldWhole(question(plain))).toEqual({ field: field(plain), own })
  // ONE PREVIEW IS ENOUGH: a press on any option in the box would be made
  // without what the agent wrote to show what it means.
  expect(heldWhole(question([choice("oak", "  | drawer |"), choice("birch", null)]))).toBeNull()
})

test("the line above Enter has seven meanings, from how the chat stands and what its agent said", () => {
  const nothing = { queues: false, steers: false } as const
  const queues = { queues: true, steers: false } as const
  const steers = { queues: false, steers: true } as const
  const ends = { ...nothing, midTurn: "ends" } as const
  expect(sayMeaning("idle", queues)).toBe("idle")
  expect(sayMeaning("waking", null)).toBe("idle")
  expect(sayMeaning("needs-you", ends)).toBe("asking")
  expect(sayMeaning("asleep", queues)).toBe("asleep")
  expect(sayMeaning("gone", queues)).toBe("asleep")
  expect(sayMeaning(undefined, null)).toBe("asleep")
  // KEPT only where this agent advertised a queue; TAKEN only where a busy
  // send will be steered — which an advertised queue rules out.
  expect(sayMeaning("working", queues)).toBe("kept")
  expect(sayMeaning("working", { queues: true, steers: true })).toBe("kept")
  expect(sayMeaning("working", steers)).toBe("taken")
  // THE PLUGIN'S WORD says only what the handshake cannot, and never over it.
  expect(sayMeaning("working", ends)).toBe("ends")
  expect(sayMeaning("working", { ...queues, midTurn: "ends" })).toBe("kept")
  expect(sayMeaning("working", { ...steers, midTurn: "ends" })).toBe("taken")
  // NOTHING SAID, by the agent or its plugin — or a conversation not held yet.
  expect(sayMeaning("working", nothing)).toBe("unsaid")
  expect(sayMeaning("working", null)).toBe("unsaid")
})

test("every line names the chat, the working ones name the agent, and two cannot be missed", () => {
  const said = (meaning: Parameters<typeof sayLine>[0]) => {
    const line = sayLine(meaning, "Garden beds", "Codex")
    return { text: `${line.before}${line.chat}${line.after}`, loud: line.loud }
  }
  expect(said("idle")).toEqual({ text: "Enter sends this to Garden beds.", loud: false })
  expect(said("asking")).toEqual({ text: "Garden beds is waiting on your answer.", loud: false })
  expect(said("kept")).toEqual({ text: "Garden beds is working. Codex keeps your message and answers it when this turn is over.", loud: false })
  expect(said("taken")).toEqual({ text: "Garden beds is working. Your message goes into what Codex is doing now.", loud: false })
  expect(said("ends")).toEqual({ text: "Garden beds is working. Codex stops what it is doing and answers this instead.", loud: true })
  expect(said("unsaid")).toEqual({ text: "Garden beds is working. Codex has not said what it does with a message while it works.", loud: true })
  expect(said("asleep")).toEqual({ text: "Garden beds is asleep. Enter wakes it and sends this.", loud: false })
})

test("the last two turns start at the person's second-to-last message, and say whether anything is older", () => {
  const kinds: Record<string, string> = { u1: "user", a1: "agent", u2: "user", t2: "tool", a2: "agent", u3: "user", a3: "agent" }
  const kindOf = (key: string) => kinds[key]
  expect(lastTwoTurns(["u1", "a1", "u2", "t2", "a2", "u3", "a3"], kindOf, 0)).toEqual({ keys: ["u2", "t2", "a2", "u3", "a3"], earlier: true })
  expect(lastTwoTurns(["u2", "a2", "u3", "a3"], kindOf, 0)).toEqual({ keys: ["u2", "a2", "u3", "a3"], earlier: false })
  expect(lastTwoTurns(["u2", "a2", "u3", "a3"], kindOf, 40)).toEqual({ keys: ["u2", "a2", "u3", "a3"], earlier: true })
  expect(lastTwoTurns(["u3", "a3"], kindOf, 0)).toEqual({ keys: ["u3", "a3"], earlier: false })
  // SPOKEN ROWS ONLY, for a face that draws words: the tool call goes, and
  // the turns still start at the second-to-last message.
  expect(lastTwoTurns(["u1", "a1", "u2", "t2", "a2", "u3", "a3"], kindOf, 0, true)).toEqual({ keys: ["u2", "a2", "u3", "a3"], earlier: true })
  const toolFirst = (key: string) => key === "t0" ? "tool" : kinds[key]
  expect(lastTwoTurns(["t0", "u3", "a3"], toolFirst, 0, true)).toEqual({ keys: ["u3", "a3"], earlier: false })
})
