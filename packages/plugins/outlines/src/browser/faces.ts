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
import { type Faces, heldFaces } from "@olai/plugin-api"

// EACH SLOT'S ANSWER IS ALREADY REMEMBERED AND COMPARED by the renderer that
// offers `Faces` (`olai-plugin-ui-renderer`'s `remembered.ts`), so a reader
// here wakes only when its own slot's faces change; nothing is repeated here.
const faces = heldFaces()
export const { hung, dressed } = faces
export const holdFaces = (value: Faces) => faces.hold(value)
export const rowAsides = () => hung("outline.row.aside")
export const crumbAsides = () => hung("outline.crumb.aside")
export const rowFolds = () => hung("outline.row.fold")
export const pageHeads = () => hung("outline.page.head")
export const pageFeet = () => hung("outline.page.foot")
