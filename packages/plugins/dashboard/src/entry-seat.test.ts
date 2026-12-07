/** WHAT HANGS ON NOW'S SIDEBAR ENTRY: one occupant, a second refused naming
 *  who asked, and with none the row is plain. */
import { expect, test } from "bun:test"
import { location, locations } from "@olai/effect-cordis"
import { Cause, Effect, Exit } from "effect"

import { type EntryMark, entryMark } from "./index.ts"

const markBy = (said: string): EntryMark => ({
  said: () => said, ink: () => "", Chip: () => null, count: () => 0, data: () => ({}), dot: () => "", Fold: () => null, Body: () => null,
})

test("the entry's seat holds one occupant and refuses a second by name; empty, the row is plain", () => Effect.runPromise(Effect.scoped(Effect.gen(function*() {
  const store = yield* locations()
  // The seat is a child of the contribution that declares it, as Now's page
  // does in `./browser.tsx`; the root stands in for that page here.
  yield* store.forOwner("dashboard").contribute(location("root", "one"), null, { children: [entryMark] })
  yield* store.settled
  expect(store.read(entryMark)).toEqual([])
  yield* store.forOwner("journal").contribute(entryMark, markBy("Now — 2 overdue"))
  yield* store.settled
  expect(store.read(entryMark).map((one) => one.value.said())).toEqual(["Now — 2 overdue"])
  const second = yield* Effect.exit(store.forOwner("errands").contribute(entryMark, markBy("Now — errands")))
  yield* store.settled
  expect(Exit.isFailure(second)).toBe(true)
  if (Exit.isFailure(second)) expect(String(Cause.squash(second.cause))).toContain("errands")
  expect(store.read(entryMark).map((one) => one.value.said())).toEqual(["Now — 2 overdue"])
}))))
