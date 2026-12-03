import type { Undo } from "@olai/edit-history/undoing.ts"
import type { Accessor } from "solid-js"
import { heldService } from "@olai/ui-primitives/held.ts"
const held = heldService<Undo>()
/** The history this row's writes record into — AN ACCESSOR, read where it is
 *  used. The hold is withdrawn and restored with the activation, so a
 *  consumer that took the value in its own body would keep the one that was
 *  in as it drew and never hear the next. */
export const useTrashUndo = (): Accessor<Undo> => () => {
 const value = held.read()
 if (value === undefined) throw new Error("trash history is not active")
 return value
}
export const holdTrashUndo = held.hold
