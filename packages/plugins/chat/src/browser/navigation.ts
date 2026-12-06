import { heldService } from "@olai/ui-primitives/held.ts"
import type { Navigation, PaletteControl } from "olai-plugin-navigation/contract"
import type { DrawnChats } from "./agents/drawn.ts"
const held = heldService<Navigation>()
export const holdNavigation = held.hold
export const navigation = held.read

const control = heldService<PaletteControl>()
export const holdPalette = control.hold
export const palette = control.read

/** Which pane draws each chat, for the page (`./agents/drawn.ts`): made and
 *  let go by chat's `navigation` component, beside the router it reads. */
const drawn = heldService<DrawnChats>()
export const holdDrawnChats = drawn.hold
export const drawnChatsOf = drawn.read
