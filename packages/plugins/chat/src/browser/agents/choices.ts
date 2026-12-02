/**
 * WHICH ENGINE A PERSON MAY PICK, and what is said beside the ones that are
 * not on this machine yet.
 *
 * Three standings cross the wire (`olai-plugin-chat/wire`'s `AgentChoice`) and
 * only one of them is an absence. `here` is a program this machine has;
 * `to-fetch` is one the agent downloads plugin has a copy of and will
 * download the first time a conversation starts on it; `not-here` is the one
 * nothing can start, and the sentence saying what to install belongs to the
 * plugins panel rather than to a picker.
 *
 * PURE, and read by both halves of the question — the roster's startable fold
 * (`./answered.tsx`) and the picker that draws it (`./EngineMenu.tsx`) — so a
 * row the menu offers and a row the verbs start can never be two different
 * sets. Its table test is `./choices.test.ts`.
 */
import type { AgentChoice } from "../../wire.ts"

/** What a `to-fetch` row says beside its name, in the picker and nowhere else:
 *  picking it works, and the first press waits for a download. */
export const FETCH_NOTE = "downloads on first use"

/** Can a conversation be started on this engine? Everything but `not-here`. */
export const pickable = (engine: AgentChoice): boolean => engine.standing !== "not-here"

/** The words beside the name, or `null` for an engine that needs none. */
export const noteOf = (engine: AgentChoice): string | null =>
  engine.standing === "to-fetch" ? FETCH_NOTE : null
