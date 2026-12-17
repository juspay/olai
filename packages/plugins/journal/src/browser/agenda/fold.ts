/**
 * WHETHER THE AGENDA PART ON THE NOW PAGE IS FOLDED — a preference of this
 * browser, with a key of its own.
 *
 * FOLDED BY DEFAULT: the count beside **Now** already says something is owed,
 * and the part's own one line says how much. Arriving through `/agenda`,
 * **Go to Agenda** or a reminder unfolds it (`./Part.tsx`), which is a reader
 * asking for it rather than a default.
 */
import { boolCodec, createPreference } from "@olai/web/client/preference.ts"

export const AGENDA_PART_FOLDED_KEY = "olai.now.agenda-part"

const part = createPreference(AGENDA_PART_FOLDED_KEY, boolCodec(true))

export const agendaPartFolded = part.value
export const setAgendaPartFolded = (folded: boolean): void => part.set(folded)
export const followAgendaPart = part.follow
