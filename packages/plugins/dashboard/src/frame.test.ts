import { expect, test } from "bun:test"
import { CATALOGUE } from "@olai/widgets"

import { alsoSaid, frameOf } from "./frame.ts"
import { NOTHING_READ, type Now } from "./wire.ts"

const NOW: Now = {
  ...NOTHING_READ,
  read: true,
  agent: { engine: "claude", name: "Claude Code" },
  sources: [
    { plugin: "chat", key: "chat", said: "Chats", items: [
      { id: "kitchen", label: "kitchen", href: "/house.olai#kitchen", held: true },
      { id: "budget", label: "budget", href: "/house.olai#budget", held: true },
      { id: "plan", label: "plan" },
    ] },
    { plugin: "journal", key: "journal", said: "Agenda", href: "/house.olai", items: [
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

const counted = (now: Now, today = "2026-08-12", parted?: (key: string) => boolean) =>
  frameOf(now, CATALOGUE, today, parted)!.counts.map((one) => [one.said, one.answers, one.waiting, one.fresh])

test("with no agent picked there is no frame, whatever dashboard is stored: the page lists plainly", () => {
  expect(frameOf({ ...NOW, agent: null, sorted: null }, CATALOGUE, "2026-08-12")).toBeNull()
  expect(frameOf({ ...NOW, agent: null }, CATALOGUE, "2026-08-12")).toBeNull()
})

test("an answer left out is counted, a known line waits, an unknown line is new, and a coming-up line is in no count", () => {
  const frame = frameOf(NOW, CATALOGUE, "2026-08-12")!
  expect(frame.shown.map((one) => one.kind)).toEqual(["list"])
  // The joiner is on a later day, so it is neither new nor waiting.
  expect(counted(NOW)).toEqual([["Chats", 1, 1, 0], ["Agenda", 0, 1, 1]])
  // On its own day the same line is new like any other.
  expect(counted(NOW, "2026-08-20")).toEqual([["Chats", 1, 1, 0], ["Agenda", 0, 1, 2]])
})

test("the answers' line opens the one chat, else the list, else nothing", () => {
  const answers = (now: Now) => frameOf(now, CATALOGUE, "2026-08-12")!.counts[0]!.answersHref
  expect(answers(NOW)).toBe("/house.olai#budget")
  const two: Now = { ...NOW, sorted: { ...NOW.sorted!, widgets: [] } }
  expect(frameOf(two, CATALOGUE, "2026-08-12")!.counts[0]!.answers).toBe(2)
  expect(answers(two)).toBeUndefined()
  const listed: Now = { ...two, sources: [{ ...two.sources[0]!, href: "/chats" }, two.sources[1]!] }
  expect(answers(listed)).toBe("/chats")
})

test("with an agent picked and nothing sorted yet, or a first sort that failed, every list is counted and no line is drawn", () => {
  const first: Now = { ...NOW, sorted: null, failed: { at: "2026-08-12T09:00:00Z", said: "The agent finished without sending a widget olai could show." } }
  const frame = frameOf(first, CATALOGUE, "2026-08-12")!
  expect(frame.shown).toEqual([])
  expect(counted(first)).toEqual([["Chats", 2, 0, 1], ["Agenda", 0, 0, 3]])
})

test("a list with a part of its own is in no count", () => {
  expect(counted(NOW, "2026-08-12", (key) => key === "journal")).toEqual([["Chats", 1, 1, 0]])
})

test("nothing but a widget carries a line's words", () => {
  const frame = frameOf(NOW, CATALOGUE, "2026-08-12")!
  const outside = JSON.stringify(frame.counts)
  for (const label of ["budget", "plan", "measure the alcove", "call the electrician", "the joiner starts"]) {
    expect(outside).not.toContain(`"${label}"`)
  }
})

test("a line dealt with leaves its widget, and a widget left empty is gone", () => {
  const dealt: Now = { ...NOW, sources: NOW.sources.map((source) => ({ ...source, items: source.items.filter((line) => line.id !== "kitchen" && line.id !== "worktop") })) }
  expect(frameOf(dealt, CATALOGUE, "2026-08-12")!.shown).toEqual([])
})

test("a list's Also waiting words", () => {
  expect([alsoSaid({ waiting: 17, fresh: 0 }), alsoSaid({ waiting: 17, fresh: 3 }), alsoSaid({ waiting: 0, fresh: 3 })])
    .toEqual(["17 waiting", "17 waiting, 3 new", "3 new"])
})
