/**
 * WHAT AN AGENT DOES WITH A MESSAGE SENT WHILE IT WORKS, read once out of what
 * it said at its handshake (`Talking`'s `queues` and `steers`) and what its
 * plugin declared (`midTurn`). Every face that says or offers something about
 * a mid-turn send derives from these plain facts: the quick send box's line
 * above `Enter` (`../agents/say-line.ts`'s `sayMeaning`) and the composer's
 * promise and interrupt (`./Composer.tsx`).
 *
 *   - `kept`: it advertised a queue, so it keeps a message and answers it when
 *     the turn is over;
 *   - `taken`: it advertised steering, so a busy send goes into the turn —
 *     where both are advertised, the queue wins for what a send does, and the
 *     composer still offers to interrupt;
 *   - `word`: the plugin's declared word, for what a handshake cannot say
 *     (today, that the turn ends).
 */
import type { Talking } from "olai-plugin-chat/wire"

/** What this conversation's agent said about a message sent while it works. */
export type SaidMidTurn = Pick<Extract<Talking, { kind: "agent" }>, "queues" | "steers" | "midTurn">

export interface MidTurn {
  readonly kept: boolean
  readonly taken: boolean
  readonly word: SaidMidTurn["midTurn"]
}

/** The facts, from what the agent and its plugin said, or from nothing said
 *  (`null`: a conversation not held yet). */
export const midTurnOf = (said: SaidMidTurn | null | undefined): MidTurn => ({
  kept: said?.queues === true,
  taken: said?.steers === true,
  word: said?.midTurn,
})
