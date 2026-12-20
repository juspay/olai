/**
 * WHAT `Enter` WILL DO, said before it is pressed — the one line the palette's
 * quick send draws above its foot while it is aimed at a chat
 * (`./say.tsx`).
 *
 * Seven meanings, decided here as a pure function of how the chat stands and
 * what the server publishes about a busy send, so the table is a bun test
 * rather than a face's guess. The chat is named in every one of them; the
 * agent where what happens depends on it.
 *
 * THE PAIR IS THE SERVER'S, read into plain facts in one place
 * (`../chat/mid-turn.ts`): a message is kept where the server says it is, and
 * goes into the running turn where that is what it says (`@kolu/acp-harness`'s
 * busy send; the box sends no files, which are never steered). While the turn
 * in flight is olai's own, the server says it is kept, for every agent
 * (`chat.ts`'s `bound`). The plugin's declared word (`midTurn`) decides only
 * what neither can say, today that the turn ends. Anything else is "has not
 * said", drawn loud.
 *
 * TWO ARE DRAWN SO THEY CANNOT BE MISSED: an agent that ends the turn it is
 * running, and one that has not said what it does. Both are a send whose
 * effect a person could not have guessed.
 */
import type { AgentStanding, AskEntry, ChatEntry } from "olai-plugin-chat/wire"

import { awake } from "../../attention.ts"
import { midTurnOf, type SaidMidTurn } from "../chat/mid-turn.ts"

export type SayMeaning = "idle" | "asking" | "kept" | "taken" | "ends" | "unsaid" | "asleep"

/** Which of the seven this chat is in now. A chat that is not running at all —
 *  asleep, or its process gone — is `asleep`: a send asks for it to be opened,
 *  which wakes it. A chat still starting takes the message as an idle one does. */
export const sayMeaning = (standing: AgentStanding | undefined, said: SaidMidTurn | null): SayMeaning => {
  if (standing === undefined || !awake(standing)) return "asleep"
  if (standing === "needs-you") return "asking"
  if (standing !== "working") return "idle"
  const midTurn = midTurnOf(said)
  if (midTurn.kept) return "kept"
  if (midTurn.taken) return "taken"
  return midTurn.word ?? "unsaid"
}

export interface SayLine {
  readonly meaning: SayMeaning
  /** The chat's name, drawn in bold between {@link before} and {@link after}. */
  readonly chat: string
  /** The words before and after the chat's name. */
  readonly before: string
  readonly after: string
  /** Drawn so it cannot be missed. */
  readonly loud: boolean
}

/** The line for a chat called `chat` whose agent is called `agent`. */
export const sayLine = (meaning: SayMeaning, chat: string, agent: string): SayLine => {
  const line = (before: string, after: string, loud = false): SayLine => ({ meaning, chat, before, after, loud })
  switch (meaning) {
    case "idle": return line("Enter sends this to ", ".")
    case "asking": return line("", " is waiting on your answer.")
    case "kept": return line("", ` is working. ${agent} keeps your message and answers it when this turn is over.`)
    case "taken": return line("", ` is working. Your message goes into what ${agent} is doing now.`)
    case "ends": return line("", ` is working. ${agent} stops what it is doing and answers this instead.`, true)
    case "unsaid": return line("", ` is working. ${agent} has not said what it does with a message while it works.`, true)
    case "asleep": return line("", " is asleep. Enter wakes it and sends this.")
  }
}

/** WHERE THE LAST TWO TURNS START: the person's second-to-last message, and
 *  every row after it — what they said and everything said back. `earlier` is
 *  whether anything older is in the chat, held here or still on the server.
 *  `spoken` keeps only what was said — the person's messages and the agent's
 *  prose — for a face that draws words and nothing else (a link's preview
 *  card); the turns start where they start either way. */
export interface LastTwoTurns {
  readonly keys: ReadonlyArray<string>
  readonly earlier: boolean
}

export const lastTwoTurns = (
  keys: ReadonlyArray<string>,
  kindOf: (key: string) => string | undefined,
  earlierOnServer: number,
  spoken = false,
): LastTwoTurns => {
  const said = (rows: ReadonlyArray<string>) => spoken
    ? rows.filter((key) => { const kind = kindOf(key); return kind === "user" || kind === "agent" })
    : rows
  let users = 0
  for (let at = keys.length - 1; at >= 0; at--) {
    if (kindOf(keys[at]!) === "user" && ++users === 2) return { keys: said(keys.slice(at)), earlier: at > 0 || earlierOnServer > 0 }
  }
  return { keys: said(keys), earlier: earlierOnServer > 0 }
}

/**
 * A QUESTION THE BOX CAN HOLD WHOLE: one set of choices, and at most the box
 * the agent paired with it for an answer in the person's own words. Anything
 * more — several parts, typed fields, a place to go instead, options that
 * carry a preview the box has no room to show — is `null`, and the box shows
 * its words and the way into the chat rather than cutting it down. A choice
 * pressed there without its preview would be answered blind.
 */
export const heldWhole = (ask: AskEntry["ask"]) => {
  if (ask.link !== null) return null
  const blocks = ask.fields.filter((field) => field.attachedTo === null)
  const field = blocks[0]
  if (blocks.length !== 1 || field === undefined || field.kind !== "choice" || field.choices.length === 0) return null
  if (field.choices.some((choice) => choice.preview !== null)) return null
  return { field, own: ask.fields.find((each) => each.attachedTo === field.key) ?? null }
}

/** A ROW THAT IS A QUESTION STILL WAITING ON AN ANSWER, or `undefined` — one
 *  test for the box's two readers: the question a typed line answers, and the
 *  row the last two turns draw as choices. */
export const liveAsk = (row: ChatEntry | undefined): AskEntry | undefined =>
  row?.kind === "ask" && row.ask.outcome === null ? row : undefined
