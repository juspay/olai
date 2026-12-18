/**
 * Which option's preview a question's field shows.
 *
 * The rule is pure, so every branch is held here rather than in a browser: the
 * browser scenarios (`the_agent.feature`) hold that the box is drawn where
 * this says and reads what the agent wrote.
 */

import { describe, expect, test } from "bun:test"
import type { AskChoice, AskField } from "@kolu/acp/wire"

import { askPreview } from "./askPreview.ts"

const choice = (value: string, preview: string | null): AskChoice => ({
  value,
  label: value.toUpperCase(),
  hint: null,
  preview,
})

const field = (
  kind: AskField["kind"],
  choices: ReadonlyArray<AskChoice>,
): AskField => ({
  key: "question_0",
  label: "Cabinets",
  hint: null,
  kind,
  choices,
  required: false,
  attachedTo: null,
})

const OAK = choice("oak", "  | drawer |\n  |  door  |")
const BIRCH = choice("birch", "  | shelf |")
const PINE = choice("pine", null)
const single = field("choice", [PINE, OAK, BIRCH])
const many = field("choices", [PINE, OAK, BIRCH])

describe("while the question waits", () => {
  test("nothing touched: the first option that has a preview, named by its label", () => {
    expect(askPreview(single, [], null, true)).toEqual({
      value: "oak",
      label: "OAK",
      text: "  | drawer |\n  |  door  |",
    })
  })

  test("picked: the picked option's preview", () => {
    expect(askPreview(single, ["birch"], null, true)?.value).toBe("birch")
  })

  test("picked an option without one: no preview, not the first that has one", () => {
    expect(askPreview(single, ["pine"], null, true)).toBeNull()
  })

  test("focus wins over what is picked", () => {
    expect(askPreview(single, ["oak"], "birch", true)?.value).toBe("birch")
  })

  test("focus on an option without one: no preview, whatever is picked", () => {
    expect(askPreview(single, ["oak"], "pine", true)).toBeNull()
  })

  test("focus on a value that is not an option falls through to the pick", () => {
    expect(askPreview(single, ["birch"], "walnut", true)?.value).toBe("birch")
  })

  test("a multi-select shows its newest pick", () => {
    expect(askPreview(many, ["birch", "oak"], null, true)?.value).toBe("oak")
    expect(askPreview(many, ["oak", "birch"], null, true)?.value).toBe("birch")
  })

  test("a multi-select whose newest pick has none shows nothing", () => {
    expect(askPreview(many, ["oak", "pine"], null, true)).toBeNull()
  })
})

describe("once the question has settled", () => {
  test("the last picked option's preview", () => {
    expect(askPreview(single, ["birch"], null, false)?.value).toBe("birch")
    expect(askPreview(many, ["birch", "oak"], null, false)?.value).toBe("oak")
  })

  test("nothing picked: no preview, not the first that has one", () => {
    expect(askPreview(single, [], null, false)).toBeNull()
  })

  test("focus left on a chip is not the answer", () => {
    expect(askPreview(single, ["oak"], "birch", false)?.value).toBe("oak")
    expect(askPreview(single, [], "birch", false)).toBeNull()
  })

  test("a picked option without one shows nothing", () => {
    expect(askPreview(single, ["pine"], null, false)).toBeNull()
  })
})

describe("fields with nothing to preview", () => {
  test("options none of which has a preview draw no box", () => {
    const plain = field("choice", [PINE, choice("ash", null)])
    expect(askPreview(plain, [], null, true)).toBeNull()
    expect(askPreview(plain, ["ash"], "pine", true)).toBeNull()
  })

  test("a field that is not a choice has none", () => {
    for (const kind of ["text", "number", "integer", "boolean"] as const) {
      expect(askPreview(field(kind, []), ["oak"], "oak", true)).toBeNull()
    }
  })
})
