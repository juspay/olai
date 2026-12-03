import { expect, test } from "bun:test"
import { createComponent, createEffect, createRoot, flush, getOwner, runWithOwner } from "solid-js"
import { RowForms, useRowForms, type RowForm } from "./memory.tsx"

test("an outgoing row cannot discard a replacement row's forms", async () => {
  let first!: RowForm, replacement!: RowForm, current!: RowForm
  let releaseFirst = () => {}, releaseReplacement = () => {}
  let acquire!: () => RowForm
  const dispose = createRoot(dispose => {
    // The provider's children are a lazy memo, so what mounts them is a reader
    // — and the reader is what keeps the scope they were mounted in alive,
    // which is the owner a later row joins. A page gets both from drawing it.
    const drawn = createComponent(RowForms, { get children() {
      first = createRoot(stop => { releaseFirst = stop; return useRowForms("row") })
      releaseFirst()
      replacement = createRoot(stop => { releaseReplacement = stop; return useRowForms("row") })
      // This closure enters the provider owner, as a later row mount would.
      const owner = requireOwner()
      acquire = () => runWithOwner(owner, () => createRoot(stop => {
        current = useRowForms("row")
        stop()
        return current
      }))!
      return null
    } }) as unknown as () => unknown
    createEffect(() => drawn(), () => {})
    return dispose
  })
  flush()
  try {
    expect(replacement).toBe(first)
    await Promise.resolve()
    expect(acquire()).toBe(first)
    releaseReplacement()
    await Promise.resolve()
    expect(acquire()).not.toBe(first)
  } finally { dispose() }
})

const requireOwner = () => {
  const owner = getOwner()
  if (!owner) throw new Error("provider owner missing")
  return owner
}
