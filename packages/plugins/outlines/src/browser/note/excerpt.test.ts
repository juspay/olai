import { expect, test } from "bun:test"

import { excerptOf } from "./excerpt.ts"

const shown = (desc: string, needle: string): string | undefined =>
  excerptOf(desc, [needle])?.map((run) => run.text).join("")

test("a word only in a comment is not a hit, and a window shows no comment's words", () => {
  expect(shown("water the basil %%zanzibar mix%% daily", "zanzibar")).toBeUndefined()
  const window = shown("%%\nbasil zanzibar\n%%\nwater the basil daily", "basil")
  expect(window).toContain("water the basil daily")
  expect(window).not.toContain("zanzibar")
  expect(shown("basil %%zanzibar%% after", "basil")).not.toContain("zanzibar")
})
