/**
 * WHAT A MESSAGE SENT WHILE A TURN WORKS DOES, read once out of `Talking`'s
 * `queues` and `steers` and what the plugin declared (`midTurn`). Every face
 * that says or offers something about a mid-turn send derives from these plain
 * facts: the quick send box's line above `Enter` (`../agents/say-line.ts`'s
 * `sayMeaning`) and the composer's promise and interrupt (`./Composer.tsx`).
 *
 * THE PAIR IS THE SERVER'S, not a copy of a handshake: what the agent said,
 * except while the turn in flight is olai's own — an update, a wake, a sleep —
 * when the server reports that the message waits and no interruption is
 * offered (`chat.ts`'s `bound`, `olaisTurn`).
 *
 *   - `kept`: the message waits for the turn to end and is answered after it;
 *   - `taken`: a busy send goes into the turn — where both are true, the queue
 *     wins for what a send does, and the composer still offers to interrupt;
 *   - `word`: the plugin's declared word, for what neither can say (today,
 *     that the turn ends).
 */
import { agentIn, type ChatState, type Talking } from "olai-plugin-chat/wire"

/** What a message sent while a turn works does, as the server publishes it. */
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

/** WHETHER A SEND NOW IS PROMISED A TURN: a turn is running, and what is sent
 *  while it runs waits for it (`kept`). The one rule behind the line that says
 *  **Messages wait their turn**, wherever that line is drawn — the composer's
 *  own note row (`./Composer.tsx`) or a page's foot line (`./Busy.tsx`). */
export const promisedIn = (state: ChatState): boolean =>
  state.status === "thinking" && midTurnOf(agentIn(state)).kept
