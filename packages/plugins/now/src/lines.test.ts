import { stampOf } from "@olai/format"
import { expect, test } from "bun:test"

import { openingOf, READ_CAP, sourceOf } from "./lines.ts"

const item = (n: number) => ({ id: `m${n}`, label: `letter ${n}`, detail: "Quote for the worktop" })
const LETTERS = { plugin: "letters", key: "letters", said: "Letters", href: "/letters" }

test("a source's first fifty items reach the page, in its order", () => {
  const source = sourceOf(LETTERS, { items: Array.from({ length: 73 }, (_, n) => item(n)) })
  expect(source.items.length).toBe(READ_CAP)
  expect(source.items[0]!.id).toBe("m0")
  expect(source.items.at(-1)!.id).toBe("m49")
})

test("a line keeps the words its source gave it", () => {
  const source = sourceOf(LETTERS, { items: [item(1)] })
  expect(source.items[0]).toEqual({ id: "m1", label: "letter 1", detail: "Quote for the worktop" })
})

test("a line's time is this machine's own: a day as written, an instant with its offset", () => {
  const timed = (at: string) => sourceOf(LETTERS, { items: [{ ...item(1), at }] }).items[0]!.at
  expect(timed("2026-08-12")).toBe("2026-08-12")
  // The page, the widget kit and the agent's message all read a time by its
  // first ten characters and its clock, so an instant arrives spelled the way
  // this machine would say it.
  expect(timed("2026-08-12T09:02:00Z")).toBe(stampOf(new Date("2026-08-12T09:02:00Z")))
  expect(timed("2026-08-19T14:00")).toBe(stampOf(new Date("2026-08-19T14:00")))
  // Text no date can be read from is a source's own words, kept as it came.
  expect(timed("the day the joiner starts")).toBe("the day the joiner starts")
})

test("a line keeps its body for the agent alone, as the plugin handed it", () => {
  const source = sourceOf(LETTERS, { items: [{ ...item(1), body: "The quote is attached." }] })
  expect(source.items[0]).toEqual({ id: "m1", label: "letter 1", detail: "Quote for the worktop", body: "The quote is attached." })
})

test("a line keeps a link only where the page would make one", () => {
  const href = (one: string) => sourceOf(LETTERS, { items: [{ ...item(1), href: one }] }).items[0]!.href
  expect(href("/cabinets.md")).toBe("/cabinets.md")
  expect(href("https://olai.example.com/x")).toBe("https://olai.example.com/x")
  for (const text of ["javascript:alert(1)", "//olai.example.com/x", "mailto:alice@olai.example.com", "house.olai"]) {
    expect(href(text)).toBeUndefined()
  }
})

test("a source whose address does not open is read with no address", () => {
  const source = sourceOf({ ...LETTERS, href: "//olai.example.com/letters" }, { items: [] })
  expect(source.href).toBeUndefined()
  expect(sourceOf({ ...LETTERS, href: "/letters" }, { items: [] }).href).toBe("/letters")
})

test("a line opens inside olai, in a new browser tab, or not at all", () => {
  expect(openingOf("/house.olai#a1b2c3")).toEqual({ kind: "inside", href: "/house.olai#a1b2c3" })
  expect(openingOf("/#a1b2c3")).toEqual({ kind: "inside", href: "/#a1b2c3" })
  expect(openingOf("https://olai.example.com/x")).toEqual({ kind: "outside", href: "https://olai.example.com/x" })
  for (const text of ["http://olai.example.com", "javascript:alert(1)", "mailto:alice@olai.example.com", "//olai.example.com", "/\\olai.example.com", "house.olai", "https:///x"]) {
    expect(openingOf(text)).toBeNull()
  }
  expect(openingOf(undefined)).toBeNull()
})
