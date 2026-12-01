import { expect, test } from "bun:test"

import { read } from "@olai/prose/read.ts"
import { generatedTexts } from "@olai/prose/generated.testlib.ts"

import { excerptOf } from "./excerpt.ts"

/** The window a note draws around a word, its comments where its reading
 *  says they are. */
const shown = (desc: string, needle: string): string | undefined =>
  excerptOf(desc, read(desc).hidden, [needle])?.map((run) => run.text).join("")

test("a word only in a comment is not a hit, and a window shows no comment's words", () => {
  expect(shown("water the basil %%zanzibar mix%% daily", "zanzibar")).toBeUndefined()
  const window = shown("%%\nbasil zanzibar\n%%\nwater the basil daily", "basil")
  expect(window).toContain("water the basil daily")
  expect(window).not.toContain("zanzibar")
  expect(shown("basil %%zanzibar%% after", "basil")).not.toContain("zanzibar")
})

test("a `%%` the parse reads as text does not take the real comment's opener as its close", () => {
  expect(shown("a %%\n\nthen %%secretexcerpt%% end of the excerptword line", "excerptword")).not.toContain("secretexcerpt")
  expect(shown("code `%%` and %%secretpreview%% b", "code")).not.toContain("secretpreview")
})

test("over generated texts, a window never holds a word the reading does not", () => {
  for (const text of generatedTexts(3000, 12, 29, ["secret", "%%secret", "secret%%", "found"]).filter((one) => !one.includes("```"))) {
    const said = read(text)
    if (said.words.includes("secret")) continue
    expect([text, shown(text, "found")?.includes("secret") ?? false]).toEqual([text, false])
  }
})
