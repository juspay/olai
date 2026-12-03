/** Under the browser condition, because the case is a write followed by a
 *  read: what somebody typed is a signal, and on a server-resolved Solid the
 *  `text()` below still answers the baseline it was opened with — so the claim
 *  that a draft SURVIVES a retain would hold over a draft that was never
 *  written (`justfile`'s `test` leg). */
import { expect, test } from "bun:test"
import { createRoot, flush } from "solid-js"
import { createDocumentEditors } from "./drafts.ts"

test("drafts stay with their live pane and are abandoned on navigation or close", () => {
  const owned = createRoot(dispose => ({ ...createDocumentEditors(), dispose }))
  const first = owned.editor("a", "one.md")
  first.open()
  first.draft("base").setText("unsent")
  flush()
  const other = owned.editor("b", "one.md")
  expect(other.editing()).toBe(false)
  owned.retain(new Map([["a", "one.md"], ["b", "one.md"]]))
  expect(owned.editor("a", "one.md")).toBe(first)
  expect(first.draft("changed baseline").text()).toBe("unsent")
  owned.retain(new Map([["a", "two.md"], ["b", "one.md"]]))
  expect(owned.editor("a", "one.md")).not.toBe(first)
  expect(owned.editor("b", "one.md")).toBe(other)
  owned.retain(new Map())
  expect(owned.editor("b", "one.md")).not.toBe(other)
  owned.dispose()
})
