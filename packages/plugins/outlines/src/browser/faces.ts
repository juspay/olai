/**
 * WHAT OTHER PLUGINS HUNG ON A ROW, as the outline reads it — the door on a
 * row, the verbs on its `•••`, and the dressing a contributed kind wears.
 *
 * Held by the `content` component, which is the one activation that draws any
 * of them: every one of these reads happens inside the page that component
 * contributes, so the hold precedes the drawing and leaves with it.
 *
 * Private to this package, for `olai-plugin-layout`'s `faces.ts` reason.
 */
import type {} from "../slots.ts"
import { Effect } from "effect"
import { createMemo, createRoot, runWithOwner } from "solid-js"
import { heldService } from "@olai/ui-primitives/held.ts"
import { sameList } from "@olai/web/client/same.ts"
import { type Faces, heldFaces } from "@olai/plugin-api"

const faces = heldFaces()
export const { hung, dressed } = faces
const createLists = () => ({
  asides: createMemo(() => hung("outline.row.aside"), { equals: sameList }),
  crumbs: createMemo(() => hung("outline.crumb.aside"), { equals: sameList }),
  folds: createMemo(() => hung("outline.row.fold"), { equals: sameList }),
  heads: createMemo(() => hung("outline.page.head"), { equals: sameList }),
  feet: createMemo(() => hung("outline.page.foot"), { equals: sameList }),
})
const lists = heldService<ReturnType<typeof createLists>>()
export const holdFaces = (value: Faces) => Effect.gen(function*() {
  yield* faces.hold(value)
  // The memos are made in a root of their own; the hold is a write, so it is
  // made outside that root.
  yield* Effect.acquireRelease(Effect.sync(() => {
    const made = runWithOwner(null, () => createRoot(dispose => ({ dispose, lists: createLists() })))
    const release = lists.hold(made.lists)
    return () => { release(); made.dispose() }
  }), stop => Effect.sync(stop))
})
export const rowAsides = () => lists.read()?.asides() ?? []
export const crumbAsides = () => lists.read()?.crumbs() ?? []
export const rowFolds = () => lists.read()?.folds() ?? []
export const pageHeads = () => lists.read()?.heads() ?? []
export const pageFeet = () => lists.read()?.feet() ?? []
