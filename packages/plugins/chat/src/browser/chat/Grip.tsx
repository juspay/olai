import { TESTID } from "../../testids.ts"
import { Show } from "solid-js"
import { createCarry } from "@olai/web/client/carry.ts"
import { HOVER_REVEAL } from "@olai/ui-primitives/touch.ts"
import { landings } from "../landings.ts"
import type { CarriedText } from "../../carry.ts"
export const textCarry = (text: () => string | null) => {
  const carry = createCarry(() => {
    const words = text()
    return words === null ? null : { kind: "chat.text", text: words } satisfies CarriedText
  }, landings)
  return {
    ...carry,
    touch: (event: PointerEvent) => {
      if (event.pointerType !== "touch") return
      if ((event.target as Element).closest("a, button, input, textarea, [data-grip]")) return
      event.stopPropagation()
      if (text() !== null) carry.grab(event)
    },
  }
}
/** THE GRIP IS THE POINTER'S. Where the pointer is a finger the row itself is
 *  the handle — a hold on it carries the words (`textCarry`'s `touch`) — and a
 *  grip a finger's size would lie over the first words of every row, so it is
 *  not drawn there.
 *
 *  `flow` keeps it in its holder's flow rather than at the holder's corner, so
 *  the holder is the grip's own size: a row's holder is pinned in the row's
 *  gutter (`./Row.tsx`), and a holder of no height would let the grip hang
 *  past the end of its row. A diff block's grip stays at its line's corner. */
export function Grip(props: { readonly has: boolean; readonly carry: ReturnType<typeof textCarry>; readonly flow?: boolean }) {
  return <Show when={props.has}><button type="button" aria-label="Drag these words" data-grip data-testid={TESTID.chatGrip}
    class={`${props.flow === true ? "block" : "absolute left-0 top-0"} cursor-grab text-muted ${HOVER_REVEAL} [@media(pointer:coarse)]:hidden`}
    draggable="false" onDragStart={event => event.preventDefault()}
    onPointerDown={event => { event.stopPropagation(); props.carry.grab(event) }}
    onContextMenu={props.carry.heldMenu} onClick={props.carry.click}>⠿</button></Show>
}
