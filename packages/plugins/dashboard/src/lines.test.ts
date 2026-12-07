import { expect, test } from "bun:test"

import { openingOf, plainOf, PLAIN_CAP, READ_CAP, sourceOf } from "./lines.ts"

const item = (n: number) => ({ id: `m${n}`, label: `mail ${n}`, detail: "Quote for the worktop", body: `body ${n}` })
const MAIL = { plugin: "mail", said: "Mail", href: "/mail" }

test("a source's first fifty items reach the page, in its order", () => {
  const source = sourceOf(MAIL, { items: Array.from({ length: 73 }, (_, n) => item(n)) })
  expect(source.items.length).toBe(READ_CAP)
  expect(source.items[0]!.id).toBe("m0")
  expect(source.items.at(-1)!.id).toBe("m49")
})

test("a body never leaves the server", () => {
  const source = sourceOf(MAIL, { items: [item(1)], rest: "19 more unread in Gmail" })
  expect(source.items[0]).toEqual({ id: "m1", label: "mail 1", detail: "Quote for the worktop" })
  expect(JSON.stringify(source)).not.toContain("body")
})

test("a plain list draws five lines, then the source's own last line", () => {
  const source = sourceOf(MAIL, { items: Array.from({ length: 24 }, (_, n) => item(n)), rest: "19 more unread in Gmail" })
  const plain = plainOf(source)
  expect(plain.shown.map((line) => line.id)).toEqual(["m0", "m1", "m2", "m3", "m4"])
  expect(plain.shown.length).toBe(PLAIN_CAP)
  expect(plain.last).toBe("19 more unread in Gmail")
})

test("with no words of its own, the last line counts what is left; five or fewer have none", () => {
  expect(plainOf(sourceOf(MAIL, { items: Array.from({ length: 8 }, (_, n) => item(n)) })).last).toBe("3 more")
  expect(plainOf(sourceOf(MAIL, { items: Array.from({ length: 5 }, (_, n) => item(n)) })).last).toBeUndefined()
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
