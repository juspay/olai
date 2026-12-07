import { expect, test } from "bun:test"

import { agendaAttention } from "./attention.ts"

const row = (id: string, title: string, date: string) => ({ id, file: "house.olai", title, date, status: "todo" as const })

test("late rows come first with the alarm, today's after, each linking to its row", () => {
  const reading = agendaAttention({
    overdue: 1,
    today: 2,
    rows: [row("a1b2c3", "order the worktop", "2026-08-09"), row("d4", "book the electrician", "2026-08-12"), row("e5", "measure the alcove", "2026-08-12")],
  }, "2026-08-12")
  expect(reading.items).toEqual([
    { id: "a1b2c3", label: "order the worktop", detail: "3 days ago", href: "/#a1b2c3", at: "2026-08-09", tone: "alarm" },
    { id: "d4", label: "book the electrician", detail: "Today", href: "/#d4", at: "2026-08-12", tone: "quiet" },
    { id: "e5", label: "measure the alcove", detail: "Today", href: "/#e5", at: "2026-08-12", tone: "quiet" },
  ])
  expect(reading.rest).toBeUndefined()
})

test("more than five owed rows end with how many more are on the agenda", () => {
  const rows = Array.from({ length: 8 }, (_, n) => row(`r${n}`, `task ${n}`, "2026-08-12"))
  expect(agendaAttention({ overdue: 0, today: 8, rows }, "2026-08-12").rest).toBe("3 more on the agenda")
})

/**
 * WHAT IS COMING rides in after the owed rows, each with the day it is about
 * — which is the whole of how the page knows it is not due yet. No field says
 * "coming up": the day does.
 */
test("the days ahead come after the owed rows, each carrying its own day", () => {
  const reading = agendaAttention(
    { overdue: 1, today: 0, rows: [row("a1b2c3", "order the worktop", "2026-08-09")] },
    "2026-08-12",
    [row("f6", "the gas safety check", "2026-08-13"), row("g7", "collect the keys", "2026-08-19")],
  )
  expect(reading.items).toEqual([
    { id: "a1b2c3", label: "order the worktop", detail: "3 days ago", href: "/#a1b2c3", at: "2026-08-09", tone: "alarm" },
    { id: "f6", label: "the gas safety check", detail: "Tomorrow", href: "/#f6", at: "2026-08-13", tone: "quiet" },
    { id: "g7", label: "collect the keys", detail: "in 7 days", href: "/#g7", at: "2026-08-19", tone: "quiet" },
  ])
  // `rest` counts what is OWED and not drawn, which is nothing here: a row on
  // a day ahead is not something the sidebar's five-line list left behind.
  expect(reading.rest).toBeUndefined()
})

test("one cap over both halves: a directory owing fifty has no room left for next week", () => {
  const owed = Array.from({ length: 50 }, (_, n) => row(`r${n}`, `task ${n}`, "2026-08-09"))
  const reading = agendaAttention({ overdue: 50, today: 0, rows: owed }, "2026-08-12", [row("z", "later", "2026-08-20")])
  expect(reading.items).toHaveLength(50)
  expect(reading.items.at(-1)?.id).toBe("r49")
})
