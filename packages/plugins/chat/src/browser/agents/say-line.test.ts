import { expect, test } from "bun:test"
import { lastTwoTurns, sayLine, sayMeaning } from "./say-line.ts"

test("the line above Enter has seven meanings, from how the chat stands and what its agent declared", () => {
  expect(sayMeaning("idle", "kept")).toBe("idle")
  expect(sayMeaning("waking", undefined)).toBe("idle")
  expect(sayMeaning("needs-you", "ends")).toBe("asking")
  expect(sayMeaning("working", "kept")).toBe("kept")
  expect(sayMeaning("working", "taken")).toBe("taken")
  expect(sayMeaning("working", "ends")).toBe("ends")
  expect(sayMeaning("working", undefined)).toBe("unsaid")
  expect(sayMeaning("asleep", "kept")).toBe("asleep")
  expect(sayMeaning("gone", "kept")).toBe("asleep")
  expect(sayMeaning(undefined, undefined)).toBe("asleep")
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
})
