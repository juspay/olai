import { expect, test } from "bun:test"
import { CATALOGUE } from "@olai/widgets"

import { frameOf } from "./frame.ts"
import { NOTHING_READ, type Now } from "./wire.ts"

const NOW: Now = {
  ...NOTHING_READ,
  read: true,
  sources: [
    { plugin: "chat", key: "chat", said: "Chats", items: [
      { id: "kitchen", label: "kitchen", held: true },
      { id: "budget", label: "budget", held: true },
      { id: "plan", label: "plan" },
    ] },
    { plugin: "journal", key: "journal", said: "Agenda", items: [
      { id: "worktop", label: "order the worktop", at: "2026-08-09" },
      { id: "alcove", label: "measure the alcove", at: "2026-08-12" },
      { id: "electrician", label: "call the electrician" },
      { id: "joiner", label: "the joiner starts", at: "2026-08-20" },
    ] },
  ],
  sorted: {
    widgets: [{ kind: "list", width: "full", data: { items: [{ id: "chat:kitchen" }, { id: "journal:worktop" }] } }],
    at: "2026-08-12T09:00:00Z",
    known: ["chat:kitchen", "chat:budget", "chat:plan", "journal:worktop", "journal:alcove"],
    count: 5,
  },
}

test("no dashboard, no frame", () => {
  expect(frameOf({ ...NOW, sorted: null }, CATALOGUE, "2026-08-12")).toBeNull()
})

test("held lines no widget shows are listed, new lines are new, Also waiting counts the rest", () => {
  const frame = frameOf(NOW, CATALOGUE, "2026-08-12")!
  expect(frame.shown.map((one) => one.kind)).toEqual(["list"])
  expect(frame.held.map((item) => item.id)).toEqual(["chat:budget"])
  // The joiner is on a later day, so it is neither new nor also waiting.
  expect(frame.fresh.map((item) => item.id)).toEqual(["journal:electrician"])
  expect(frame.also.map((one) => [one.source.said, one.count])).toEqual([["Chats", 1], ["Agenda", 1]])
})

test("a line the agent saw that is only coming up is counted nowhere", () => {
  const known = [...NOW.sorted!.known, "journal:joiner"]
  const frame = frameOf({ ...NOW, sorted: { ...NOW.sorted!, known } }, CATALOGUE, "2026-08-12")!
  expect(frame.fresh.map((item) => item.id)).toEqual(["journal:electrician"])
  expect(frame.also.map((one) => [one.source.said, one.count])).toEqual([["Chats", 1], ["Agenda", 1]])
})

test("the day it is drawn for decides: the same line on today is waiting", () => {
  const frame = frameOf(NOW, CATALOGUE, "2026-08-20")!
  expect(frame.fresh.map((item) => item.id)).toEqual(["journal:electrician", "journal:joiner"])
})

test("a line dealt with leaves its widget, and a widget left empty is gone", () => {
  const dealt: Now = { ...NOW, sources: NOW.sources.map((source) => ({ ...source, items: source.items.filter((line) => line.id !== "kitchen" && line.id !== "worktop") })) }
  expect(frameOf(dealt, CATALOGUE, "2026-08-12")!.shown).toEqual([])
})
