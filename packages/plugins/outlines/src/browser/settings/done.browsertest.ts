import { expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"
import { remembering } from "@olai/web/client/preference.testlib.ts"
import { row } from "../frame.testlib.ts"
import { createDoneRows } from "../pruning.ts"
import { doneHiddenOn, setDoneFor, doneOverride, DONE_OVERRIDES_KEY } from "./done.ts"

test("production done rows keep pane-local reveals, preserve owners and honor withdrawal", () => {
  remembering(store => {
    // The pick is a write the rows below read, so it is landed before them.
    setDoneFor("house.olai", "hidden")
    flush()
    const done = { ...row("/root/done", "done", "finished"), status: "done" as const }
    const root = { ...row("/root", "root", "root"), children: [done] }
    // THE REVEAL IS THE PAGE VIEW'S OWN READING now (`../PageView.tsx`'s
    // `spared`), handed to the sweep as an accessor — so a pane is exactly its
    // own answer, which is what the two below stand for.
    const [spared, setSpared] = createSignal<ReadonlySet<string> | undefined>(undefined)
    const panes = createRoot(dispose => ({
      dispose,
      a: createDoneRows(() => [root], () => doneHiddenOn("house.olai"), spared),
      b: createDoneRows(() => [root], () => doneHiddenOn("house.olai"), () => undefined),
    }))
    const { a, b } = panes
    try {
      const retained = a()[0]
      expect(retained?.children.length).toBe(0)
      const before = store.get(DONE_OVERRIDES_KEY)
      // The pane whose address named the row spares the places on the way to
      // it; its neighbour's reading is untouched, and so is the pick itself —
      // nothing about a reveal is stored.
      setSpared(new Set([done.key]))
      flush()
      expect(a()[0]).toBe(retained)
      expect(a()[0]?.children.length).toBe(1)
      expect(b()[0]?.children.length).toBe(0)
      expect(doneOverride("house.olai")).toBe("hidden")
      expect(store.get(DONE_OVERRIDES_KEY)).toBe(before)
      // A reveal replaced by the same pane's next one draws that one and no
      // longer the one before it.
      setSpared(new Set([root.key]))
      flush()
      expect(a()[0]?.children.length).toBe(0)
      setDoneFor("house.olai", "shown")
      flush()
      expect(a()[0]).toBe(retained)
      expect(a()[0]?.children.length).toBe(1)
      expect(b()[0]?.children.length).toBe(1)
      // ...and the reveal withdrawn takes nothing with it: the pick is what
      // the rows answer to once there is no address asking.
      setSpared(undefined)
      setDoneFor("house.olai", "hidden")
      flush()
      expect(a()[0]?.children.length).toBe(0)
    } finally { panes.dispose() }
  })
})
