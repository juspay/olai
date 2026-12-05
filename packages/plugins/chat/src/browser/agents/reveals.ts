/**
 * THE REVEAL REQUESTS THIS ACTIVATION HAS HEARD, one ticket number per node,
 * written where a "needs you" press is (`../chat/attention/reveal.ts`).
 *
 * A PRESS IS NOT ADDRESSED TO A PANEL. The banner names a node, and whether
 * anything is drawing that node's conversation yet is not a fact about the
 * request: the panel is being opened by the same press, and its rows land
 * later still. Kept here, the request outlives all of that and whichever
 * transcript draws the node reads it (`../chat/Transcript.tsx`) and marks the
 * number it has answered beside it. It used to be parked in a plain set and
 * handed on by an effect that wrote the panel's own signal, which ran that
 * transcript twice for one frame of rows (Solid's EFFECT_RELAY_TEAR).
 *
 * Made and held by chat's activation as the readings are (`./reading.ts`).
 */
import { createStore } from "solid-js"
import { heldService } from "@olai/ui-primitives/held.ts"

export const createReveals = () => {
  const [tickets, setTickets] = createStore<Record<string, number | undefined>>({})
  return {
    /** Somebody pressed the banner for this node's conversation. */
    reveal: (node: string): void => setTickets((all) => { all[node] = (all[node] ?? 0) + 1 }),
    /** ...and the number of presses a transcript of this node has to answer
     *  for — the ticket it marks against its own. */
    asked: (node: string): number => tickets[node] ?? 0,
  }
}
export type Reveals = ReturnType<typeof createReveals>
const held = heldService<Reveals>()
export const holdReveals = held.hold
export const reveals = held.read
