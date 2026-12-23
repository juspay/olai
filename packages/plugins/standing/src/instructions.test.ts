import { readingOf, setOf } from "@olai/format/testlib"
import { expect, test } from "bun:test"

import { instructionsIn, ownChat } from "./instructions.ts"

const rec = (id: string, title: string, fields: Record<string, string> = {}, extra: Record<string, unknown> = {}): string =>
  JSON.stringify({ id, ord: "a0", title, ...extra, ...(Object.keys(fields).length === 0 ? {} : { custom: fields }) })

const read = (files: Record<string, string>) => instructionsIn(readingOf(setOf(files)))

test("a row with standing-when is an instruction, with its rule, switch, cursor and chat", () => {
  const [one, ...rest] = read({
    "house.olai": [
      rec("bins", "Put the bins out", {
        "standing-when": "every week on Mon at 7",
        "standing-on": "kitchen-laptop",
        "standing-ran": "2026-08-10T07:00:00+00:00",
        "chat-agent-session": "claude:s-bins",
        "chat-read-only": "standing",
      }),
      rec("plain", "Water the plants"),
    ].join("\n"),
  })
  expect(rest).toEqual([])
  expect(one).toMatchObject({
    id: "bins", title: "Put the bins out", file: "house.olai", said: "every week on Mon at 7",
    rule: { every: "week", weekday: 0, at: { hour: 7, minute: 0 } },
    on: "kitchen-laptop", ran: Date.parse("2026-08-10T07:00:00Z"),
    chat: { engine: "claude", session: "s-bins" }, keeps: "standing", runs: [],
  })
  expect(ownChat(one!, "standing")).toBe(true)
})

test("a rule olai does not know is still an instruction; an unreadable cursor and an empty switch read as none", () => {
  const [one] = read({
    "house.olai": rec("bins", "Put the bins out", { "standing-when": "every fortnight", "standing-ran": "last tuesday", "standing-on": " " }),
  })
  expect(one).toMatchObject({ said: "every fortnight", rule: undefined, ran: undefined, on: undefined, chat: null })
})

test("a chat that is not standing's own read-only one is told apart", () => {
  const [ordinary, other] = read({
    "house.olai": [
      rec("a", "Ordinary chat", { "standing-when": "every day at 8", "chat-agent-session": "claude:s1" }),
      rec("b", "Another plugin's", { "standing-when": "every day at 8", "chat-agent-session": "claude:s2", "chat-read-only": "now reads lists" }),
    ].join("\n"),
  })
  expect(ownChat(ordinary!, "standing")).toBe(false)
  expect(ownChat(other!, "standing")).toBe(false)
})

test("run rows are the children carrying standing-run, newest first, and other children are not runs", () => {
  const [one] = read({
    "house.olai": [
      rec("bins", "Put the bins out", { "standing-when": "every day at 8" }),
      rec("r3", "Failed: ended without a report", { "standing-run": "failed" }, { parent: "bins", ord: "a1" }),
      rec("r2", "Bins are out", { "standing-run": "done" }, { parent: "bins", ord: "a2" }),
      rec("note", "Remember the recycling", {}, { parent: "bins", ord: "a3" }),
      rec("r1", "Odd", { "standing-run": "maybe" }, { parent: "bins", ord: "a4" }),
    ].join("\n"),
  })
  expect(one!.runs).toEqual([{ id: "r3", state: "failed" }, { id: "r2", state: "done" }])
  expect(one!.first).toBe("r3")
})

test("an instruction in the Trash or in _olai/ is none", () => {
  expect(read({
    "_olai/Trash.olai": rec("gone", "Old", { "standing-when": "every day at 8" }),
    "_olai/Now.olai": rec("own", "Olai's", { "standing-when": "every day at 8" }),
  })).toEqual([])
})
