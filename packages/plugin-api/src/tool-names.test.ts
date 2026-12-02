import { expect, test } from "bun:test"

import { jointed, jointless } from "./tool-names.ts"

/** Names in {@link jointless}'s domain, including the ones olai serves as an
 *  underscore and a hyphen already. */
const SPELT = [
  "plain",
  "markdown_read",
  "markdown_write",
  "outlines_done",
  "vault-plugins_guide",
  "vault-plugins_list-tools",
  "a_b_c",
  "a_b-c_d",
  "_a",
]

test("the two spellings undo each other exactly", () => {
  for (const name of SPELT) {
    const spelt = jointless(name)
    expect(spelt).not.toBeNull()
    expect(jointed(spelt as string)).toBe(name)
  }
  for (const spelt of ["plain", "markdownRead", "vault-pluginsGuide", "MarkdownRead", "a-B", "A"]) {
    const name = jointed(spelt)
    expect(name).not.toBeNull()
    expect(jointless(name as string)).toBe(spelt)
  }
})

test("a jointless name holds no underscore", () => {
  for (const name of SPELT) expect(jointless(name)).not.toContain("_")
})

test("a name with no jointless spelling has none", () => {
  // An upper-case letter, a digit after the underscore, a doubled or hanging
  // underscore, and nothing at all: none of these can be read back.
  for (const name of ["markdownRead", "a_3", "a__b", "a_", "_", "", "a b", "a.b"]) {
    expect(jointless(name)).toBeNull()
  }
  for (const spelt of ["markdown_read", "a_b", "a b", "a.b", "a_", ""]) {
    expect(jointed(spelt)).toBeNull()
  }
})
