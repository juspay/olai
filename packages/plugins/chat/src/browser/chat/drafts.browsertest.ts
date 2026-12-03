import { expect, test } from "bun:test"
import { createMemo, createRoot, flush } from "solid-js"
import { createDrafts } from "./drafts.ts"

test("typing and clearing a question wakes only its changed fields", () => {
  const reads = [0, 0, 0]
  const fields = [["first", "name"], ["first", "choice"], ["second", "name"]] as const
  const view = createRoot(dispose => {
    const drafts = createDrafts()
    const values = fields.map(([ask, field], i) => createMemo(() => {
      reads[i]!++
      return drafts.draftOf(ask, field).join(",")
    }))
    return { drafts, values, dispose }
  })
  try {
    view.drafts.setDraft("first", "name", ["one"])
    flush()
    expect(view.values.map(read => read())).toEqual(["one", "", ""])
    expect(reads).toEqual([2, 1, 1])
    view.drafts.setDraft("second", "name", ["two"])
    flush()
    expect(reads).toEqual([2, 1, 2])
    view.drafts.forgetDraft("first")
    flush()
    expect(view.values.map(read => read())).toEqual(["", "", "two"])
    expect(reads).toEqual([3, 1, 2])
    expect(view.drafts.empty()).toBe(false)
    view.drafts.forgetDraft("second")
    flush()
    expect(view.drafts.empty()).toBe(true)
  } finally { view.dispose() }
})
