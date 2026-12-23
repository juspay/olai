import { declarationsOf, isRegular, textDeclaredAs } from "@olai/format"
import { readingOf, setOf } from "@olai/format/testlib"
import { expect, test } from "bun:test"

import { kinds, ON_KEY, ownKinds, RAN_KEY, RUN_KEY, WHEN_KEY } from "./kinds.ts"
import { writeReservations } from "./policy.ts"

const kindOf = (word: string) => kinds.find((one) => one.kind === word)!

test("each kind's composed word is the plugin's name and the bare word", () => {
  expect([WHEN_KEY, ON_KEY, RAN_KEY, RUN_KEY]).toEqual(["standing-when", "standing-on", "standing-ran", "standing-run"])
  expect([...ownKinds.built.keys()]).toEqual([WHEN_KEY, ON_KEY, RAN_KEY, RUN_KEY])
  for (const [word, entry] of ownKinds.built) expect([entry.kind, entry.claims]).toEqual([word, word])
})

test("a rule olai does not know, a mistyped cursor and any computer's name are kept, not refused", () => {
  expect(kindOf("when").admits("every fortnight at noon")).toBe(true)
  expect(kindOf("ran").admits("last tuesday")).toBe(true)
  expect(kindOf("on").admits("kitchen-laptop")).toBe(true)
})

test("a run's state is one of its four words and nothing else", () => {
  for (const word of ["running", "done", "failed", "skipped"]) expect(kindOf("run").admits(word)).toBe(true)
  for (const word of ["Done", "ok", ""]) expect(kindOf("run").admits(word)).toBe(false)
  expect(kindOf("run").takes).toContain("`standing-run`")
})

test("the rule's refusal clause names the four rules", () => {
  const takes = kindOf("when").takes
  for (const one of ["every day at", "every weekday at", "every week on", "every month on day"]) expect(takes).toContain(one)
})

test("a vault reads each key under its kind with nothing declared", () => {
  const derived = readingOf(setOf({
    "house.olai": `{"id":"bins","ord":"a0","title":"Put the bins out","custom":{"standing-when":"every week on monday at 07:00","standing-on":"kitchen-laptop"}}`,
  })).derived
  const declarations = declarationsOf(derived, ownKinds)
  const located = derived.byId.get("bins")
  if (located === undefined || !isRegular(located)) throw new Error("the row did not read as a regular row")
  expect(textDeclaredAs(declarations, located.node, WHEN_KEY)).toBe("every week on monday at 07:00")
  expect(textDeclaredAs(declarations, located.node, ON_KEY)).toBe("kitchen-laptop")
})

test("the policy reserves exactly the three keys olai and a person write, each with its own clause", () => {
  expect(writeReservations.map((one) => one.key)).toEqual([ON_KEY, RAN_KEY, RUN_KEY])
  expect(new Set(writeReservations.map((one) => one.says)).size).toBe(3)
})
