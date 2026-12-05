/**
 * WHICH HISTORY LIST IS OPEN, AND WHERE — held for this browser plugin
 * activation, never persisted, exactly as `./folding.ts` holds a fold.
 *
 * The two are the same fact about the same owner: a person's gesture on a
 * conversation's pane. The pane is what ends it (the reader shuts it, folds it,
 * or leaves), and the frame that happens to be drawing the list is NOT — which
 * is the difference this file exists for. A restart is the case that showed it:
 * the server comes back and refuses the conversation a node was in, so the
 * panel's address moves from that session to the node and the panel — with the
 * list inside it — is rebuilt. A list somebody had just opened shut under the
 * pointer, and the row they were about to press moved out from under it: a
 * roster frame deciding what the reader had open.
 *
 * So the picker is handed a seat here rather than keeping one of its own
 * (`@olai/web/client/inlinePicker.ts`), and the union travels whole, so what
 * the list is up over is the one this frame asked for and not the departed
 * one's.
 *
 * PER PANE AND NODE, which is what "the pane is what ends it" says and what a
 * seat per NODE alone stopped meaning: one node's conversation is now drawn in
 * more than one place at a time — the fold under its row, which stays mounted
 * once opened, and the chat's own page in the tab a press opens for it — and
 * the fact is one gesture per DRAWING, not one per node. Shared, the two
 * pickers went up together, and the one the reader could not see answered the
 * dismissal for the one they could: a pointer down on a row of the list in
 * front is outside the hidden list, so it shut the shared seat on that
 * pointerdown and the row went out from under the press that was landing on
 * it. The chat's own page could not open an earlier chat at all
 * (`../../e2e/features/node_agent_history_beside.feature`).
 */
import { createStore, type Accessor } from "solid-js"
import { heldService } from "@olai/ui-primitives/held.ts"
import type { PickerSeat, PickerState } from "@olai/web/client/inlinePicker.ts"

/** Nothing at all, for a node nobody has opened. One frozen value because it
 *  is read on every frame and compared by identity, like any signal's value. */
const SHUT: PickerState<never> = { _tag: "shut" }

/** The activation's own reading of every drawing's history list. */
export interface History {
  /** The seat a picker drawing this node in this pane keeps its one fact in.
   *  `place` is the pane the list hangs in — chrome with no pane of its own
   *  shares the one place there is, as it shares the screen. */
  readonly seat: (place: string, node: string) => PickerSeat<true>
}

export const createHistory = (): History => {
  const [state, setState] = createStore<Record<string, PickerState<true> | undefined>>({})
  return {
    seat: (place: string, node: string) => {
      // Joined by a character no pane id or node id carries, so no pair can
      // spell another pair's key.
      const key = `${place}\0${node}`
      return {
        read: () => state[key] ?? SHUT,
        // A REPLACEMENT, not a merge: a store writes an object at a path by
        // merging its keys, and the two arms of the union share none — writing
        // `shut` over `open` that way leaves the old `over` behind, which is
        // exactly the stale payload the union exists against.
        write: (up) => setState((state) => { state[key] = up }),
      }
    },
  }
}

const held = heldService<History>()
export const holdHistory = held.hold
/** ...and the seat itself, which the door answers with a picker that works and
 *  forgets: a null owner draws for nobody, the way `./folding.ts`'s does.
 *
 *  THE ACTIVATION IS READ INSIDE THE SEAT, never once at the call: the picker
 *  reads its state in a tracking scope and writes it from a press, so an
 *  activation that arrives or leaves — and a door that moves to another node —
 *  is answered rather than frozen at whatever was held when the picker was
 *  made. */
export const historySeat = (place: Accessor<string>, node: Accessor<string>): PickerSeat<true> => ({
  read: () => held.read()?.seat(place(), node()).read() ?? SHUT,
  write: (up) => { held.read()?.seat(place(), node()).write(up) },
})
