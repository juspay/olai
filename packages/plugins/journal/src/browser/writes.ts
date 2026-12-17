/**
 * WHERE THE JOURNAL'S OWN PRESSES GO — the Done button on a Now Needs-you line
 * is the one: a mark on a row of an outline, through the app's edit table.
 *
 * The app's edit table says which row writes which verb, and this is THIS
 * row's hold on it: `../browser.tsx` names `Edits`, holds the table here, and
 * the faces below spend this activation's hold and no other's. The note is
 * `@olai/web`'s `heldWrites`, the same one capture and outlines keep.
 */
import { heldWrites } from "@olai/web/client/writes.ts"

export const { holdEdits, writeEdit, applying, applyingAll, applied } = heldWrites()
