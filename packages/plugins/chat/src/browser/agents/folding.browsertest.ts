import { expect, test } from "bun:test"
import { createRoot, flush } from "solid-js"
import { createFolding, holdFolding, unfold, unfolded, fold } from "./folding.ts"

test("folds are independent and a rebuilt activation starts closed", () => {
  // The activation OWNS the fold state and INSTALLS it: the owner is a root,
  // and the hold — a write — is made from outside that body, the way an
  // `apply`'s acquire does it.
  const first = createRoot(dispose => ({ folding: createFolding(), dispose }))
  const next = createRoot(dispose => ({ folding: createFolding(), dispose }))
  const release = holdFolding(first.folding)
  let replacement: (() => void) | undefined
  flush()
  try {
    unfold("one")
    unfold("two")
    fold("one")
    flush()
    expect(unfolded("one")).toBe(false)
    expect(unfolded("two")).toBe(true)
    replacement = holdFolding(next.folding)
    flush()
    expect(unfolded("two")).toBe(false)
    unfold("replacement")
    flush()
    release()
    flush()
    expect(unfolded("replacement")).toBe(true)
    replacement()
    flush()
    expect(unfolded("replacement")).toBe(false)
  } finally {
    replacement?.()
    release()
    next.dispose()
    first.dispose()
  }
})
