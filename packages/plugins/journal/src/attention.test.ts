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
