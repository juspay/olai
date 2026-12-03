import { expect, test } from "bun:test"
import { createRoot, flush } from "solid-js"
import { remembering } from "@olai/web/client/preference.testlib.ts"
import { row } from "../frame.testlib.ts"
import { createDoneRows } from "../pruning.ts"
import { createDoneReveals, holdDoneReveals, doneHiddenOn, landingReveal, revealDone, concealDone, setDoneFor, doneOverride, DONE_OVERRIDES_KEY } from "./done.ts"

test("production done rows keep pane-local reveals, preserve owners and honor token withdrawal", () => {
  remembering(store => {
    // The reveal table is HELD from out here and the rows are OWNED by the
    // root below: a hold is a write, and so is every pick this case makes, so
    // none of them happens inside the root body.
    const release = holdDoneReveals(createDoneReveals())
    setDoneFor("house.olai", "hidden")
    // Both are writes the rows below read, so they are landed before it.
    flush()
    const done = { ...row("/root/done", "done", "finished"), status: "done" as const }
    const root = { ...row("/root", "root", "root"), children: [done] }
    const panes = createRoot(dispose => ({
      dispose,
      a: createDoneRows(() => [root], () => doneHiddenOn("house.olai"), () => landingReveal("house.olai", "a")),
      b: createDoneRows(() => [root], () => doneHiddenOn("house.olai"), () => landingReveal("house.olai", "b")),
    }))
    const { a, b } = panes
    try {
      const retained = a()[0]
      expect(retained?.children.length).toBe(0)
      const before = store.get(DONE_OVERRIDES_KEY)
      const first = revealDone("house.olai", "a", new Set([done.key]))
      const same = revealDone("house.olai", "a", new Set([done.key]))
      flush()
      expect(same).toBe(first)
      expect(a()[0]).toBe(retained)
      expect(a()[0]?.children.length).toBe(1)
      expect(b()[0]?.children.length).toBe(0)
      expect(doneOverride("house.olai")).toBe("hidden")
      expect(store.get(DONE_OVERRIDES_KEY)).toBe(before)
      const next = revealDone("house.olai", "a", new Set([root.key]))
      concealDone("house.olai", "a", first)
      flush()
      expect(landingReveal("house.olai", "a")).toBe(next)
      expect(a()[0]?.children.length).toBe(0)
      setDoneFor("house.olai", "shown")
      flush()
      expect(a()[0]).toBe(retained)
      expect(a()[0]?.children.length).toBe(1)
      expect(b()[0]?.children.length).toBe(1)
      concealDone("house.olai", "a", next)
      flush()
      expect(landingReveal("house.olai", "a")).toBeUndefined()
    } finally { release(); panes.dispose() }
  })
})
