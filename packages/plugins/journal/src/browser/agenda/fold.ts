/**
 * WHETHER THE OWED ROWS ARE FOLDED AWAY under the sidebar's `Agenda` row — a
 * preference of this browser, kept the way the month under `Today` is
 * (`../calendar/fold.ts`, `olai.sidebar.*`, `@olai/web`'s `createPreference`):
 * remembered across reloads, followed across this browser's tabs, and never
 * sent anywhere.
 *
 * FOLDED BY DEFAULT, like the month: the red count on the door already says
 * that something is owed, and the Agenda page lists it. A reader who wants
 * the rows in the column unfolds them, and the choice stays unfolded.
 *
 * FOLDING IS A DRAWING DECISION AND NOT A SUBSCRIPTION: the held `owed` stream
 * keeps running while the list is shut, which is what keeps the count on the
 * door live (`../../browser/owed.ts`).
 *
 * The journal's activation follows the stored value for as long as it stands
 * (`../../browser.tsx`).
 */
import { boolCodec, createPreference } from "@olai/web/client/preference.ts"

export const AGENDA_ROWS_FOLDED_KEY = "olai.sidebar.agenda-rows"

/** The preference NAMES the folded state, and its default is "folded" — one
 *  boolean, so a reader who never presses the chevron gets the count alone. */
const preference = createPreference(AGENDA_ROWS_FOLDED_KEY, boolCodec(true))

export const agendaRowsFolded = preference.value
export const setAgendaRowsFolded = (folded: boolean): void => preference.set(folded)
export const followAgendaRows = preference.follow

/**
 * ...AND WHETHER THE AGENDA PART ON THE NOW PAGE IS FOLDED — the same kind of
 * preference, with a key of its own, because they are two different folds a
 * reader sets for two different reasons: the list under the **Now** row is a
 * glance from wherever they are standing, and the part is the whole agenda on
 * the page that collects it.
 *
 * FOLDED BY DEFAULT for the list's reason: the count beside **Now** already
 * says something is owed, and the part's own one line says how much. Arriving
 * through `/agenda`, **Go to Agenda** or a reminder unfolds it
 * (`./Part.tsx`), which is a reader asking for it rather than a default.
 */
export const AGENDA_PART_FOLDED_KEY = "olai.now.agenda-part"

const part = createPreference(AGENDA_PART_FOLDED_KEY, boolCodec(true))

export const agendaPartFolded = part.value
export const setAgendaPartFolded = (folded: boolean): void => part.set(folded)
export const followAgendaPart = part.follow
