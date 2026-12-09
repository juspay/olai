import type { ReadOnly } from "@olai/plugin-api/services"

/**
 * CHAT'S INTERNAL KIND WORDS. The bare contribution and its composed name
 * stay together because they describe one vocabulary decision. The literal
 * composed word lets module-scope readings use it before any fiber registers
 * kinds; `kinds.test.ts` holds it equal to `kindWordOf(name, SESSION_KIND)`.
 *
 * These constants used to be a public package export for the Spaces mirror.
 * Its real question was the seating reading, so `chat.seating` now owns that
 * boundary. Other plugins consume the answer without importing this module
 * or repeating the declaration fold. Chat's own kind and write paths still
 * need the words; keeping them internal does not create a second vocabulary.
 */
export const SESSION_KIND = "agent-session"

/** ...and the word a DECLARATION writes:
 *  `{"title":"agent-session","custom":{"type":"chat-agent-session"}}`. The
 *  header argues why it is a literal rather than a composition, and which bench
 *  holds it to the real one. */
export const SESSION_TYPE = "chat-agent-session"

/**
 * WHEN A NODE AGENT LAST TIDIED ITS OWN SUBTREE — the second kind this plugin
 * teaches a vault, and the same two-layer composition: the bare
 * {@link SLEPT_KIND} this plugin contributes, and the word a declaration writes,
 * `chat-agent-slept`.
 *
 * THE SAME WORD-BUILDING RULES AS THE BINDING'S, which is why they are one
 * module rather than two: a plugin's own name prefixed, a bare word that may
 * carry a hyphen of its own, and the first hyphen the separator — so
 * `chat-agent-slept` decomposes to `chat` and `agent-slept`. `kinds.test.ts`
 * holds both literals to the real composition.
 *
 * WHY IT IS A KIND AT ALL, when olai could have pinned one key: the key's
 * spelling is not a licence (`@olai/format`'s `agents.ts` argues the whole of
 * it one floor down). A vault that keeps its own `agent-slept` column, or
 * calls it `last-consolidated`, says so with one row and this plugin reads the
 * memo off whatever key the vault declared — and a vault that has said nothing
 * gets the composed word. {@link ./sleep.ts} is the value's rule; {@link
 * ./server/sleep.ts} is the only writer.
 */
export const SLEPT_KIND = "agent-slept"

/** ...and what a declaration writes for it:
 *  `{"title":"agent-slept","custom":{"type":"chat-agent-slept"}}`. */
export const SLEPT_TYPE = "chat-agent-slept"

/**
 * WHETHER THIS CHAT IS TIDIED ON ITS OWN CLOCK — the third kind this plugin
 * teaches a vault, and the same two-layer composition: the bare
 * {@link SLEEPING_KIND} this plugin contributes, and the word a declaration
 * writes, `chat-agent-sleep`.
 *
 * THE SAME WORD-BUILDING RULES AND THE SAME REASON FOR A KIND as the two above:
 * a key's spelling is not a licence, so a vault that keeps this mark under a
 * column of its own name declares that column this kind, and olai reads and
 * writes there. `kinds.test.ts` holds the literal to the real composition.
 *
 * WHAT IT MEANS IS A PERSON'S ANSWER RATHER THAN A MACHINE'S: absent or `off` is
 * "leave this one alone", `on` is "tidy it when it has been quiet". Nothing else
 * about the pass changes — the words are `./sleep.ts`, the loop is
 * `./server/sleep.ts`, and `website/docs/chat.md` says it in a person's terms.
 */
export const SLEEPING_KIND = "agent-sleep"

/** ...and what a declaration writes for it:
 *  `{"title":"agent-sleep","custom":{"type":"chat-agent-sleep"}}`. */
export const SLEEPING_TYPE = "chat-agent-sleep"

/**
 * WHETHER THIS CHAT CHANGES ANYTHING AT ALL — the fourth kind this plugin
 * teaches a vault, and the same two-layer composition: the bare
 * {@link READ_ONLY_KIND} this plugin contributes, and the word a declaration
 * writes, `chat-read-only`.
 *
 * A VALUE IS THE PLUGIN WHOSE OWN CHANGING TOOLS THIS CHAT KEEPS, and the key
 * being absent is an ordinary chat. One word rather than a flag and a second
 * key, because the two halves are never apart: a conversation is opened
 * read-only BY a row that has something for it to do, and the row that asked is
 * the one exception the restriction carries
 * (`@olai/plugin-api`'s `Conversations.open`).
 *
 * WRITTEN BY THE PROVIDER AND BY NOBODY ELSE, and refused to a session exactly
 * as the tie is: a chat that could take its own restriction off is not a
 * restricted chat (`./server.ts` puts it in the ticket's forbidden table beside
 * the binding).
 */
export const READ_ONLY_KIND = "read-only"

/** ...and what a declaration writes for it:
 *  `{"title":"read-only","custom":{"type":"chat-read-only"}}`. */
export const READ_ONLY_TYPE = "chat-read-only"

/** A read-only chat's restriction as the value under {@link READ_ONLY_TYPE}
 *  holds it: the kept plugin's name, then ` reads lists` when the chat reads
 *  only the served directory and the read tools the lists on Now name besides
 *  that plugin's tools. */
export const restrictionText = (restricted: ReadOnly): string =>
  restricted.reads === "lists" ? `${restricted.keeps} reads lists` : restricted.keeps
/** ...read back. ` reads directory`, which only the Now chat ever wrote, is
 *  read as ` reads lists`: that chat keeps its restriction and needs no new
 *  pick. A value in no known shape still restricts: it keeps the plugin it
 *  names and nothing is widened. The kept word is mapped through `current`, so
 *  a restriction written under the word a plugin had keeps that plugin. */
export const restrictionIn = (text: string, current: (word: string) => string = (word) => word): ReadOnly => {
  const said = /^(\S+) reads (?:lists|directory)$/.exec(text.trim())
  return said === null ? { keeps: current(text.trim()) } : { keeps: current(said[1]!), reads: "lists" }
}
