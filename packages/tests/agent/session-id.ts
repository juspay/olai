/**
 * WHAT A NEW CONVERSATION IS CALLED — the id the scripted agent answers
 * `session/new` with, spelled once for the agent that mints it and for the
 * steps that recognise one.
 *
 * NEW EVERY TIME, as a real agent's is. Olai keeps what it overheard a
 * conversation do under that conversation's id for the life of the server —
 * above all that it has been told how to use its node (`olai-plugin-chat`'s
 * `sessions.ts`). A stand-in that answered every `session/new` with one id
 * handed every chat after a server's first a conversation olai had already
 * told, so what a scenario saw depended on which scenario ran before it on
 * that server. Random rather than counted because every chat runs an agent
 * process of its own, and a count kept in one would start over in the next.
 *
 * Nobody can write a new id down in advance, so a scenario asks whether an id
 * is one ({@link isNewSessionId}) and compares it with the conversation on
 * screen.
 */
import { randomUUID } from "node:crypto"

const NEW = /^fake-session-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export const newSessionId = (): string => `fake-session-${randomUUID()}`

/** Whether `id` is one {@link newSessionId} minted — not a conversation a
 *  fixture names, and not an empty half. */
export const isNewSessionId = (id: string): boolean => NEW.test(id)
