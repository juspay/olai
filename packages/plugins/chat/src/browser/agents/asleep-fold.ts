/**
 * WHETHER THE ASLEEP CHATS ARE FOLDED AWAY under the sidebar's **Chats** — a
 * preference of this browser, kept the way the sidebar's other folds are
 * (`olai.sidebar.*`, `@olai/web`'s `createPreference`): remembered across
 * reloads, followed across this browser's tabs, and never sent anywhere.
 *
 * FOLDED BY DEFAULT: the list's job is the chats that are awake, and the
 * asleep ones are a count until a reader asks for them. Unfolded once, it stays
 * unfolded.
 *
 * Chat's activation follows the stored value for as long as it stands
 * (`../../browser.tsx`).
 */
import { boolCodec, createPreference } from "@olai/web/client/preference.ts"

export const ASLEEP_FOLDED_KEY = "olai.sidebar.asleep-chats"

const preference = createPreference(ASLEEP_FOLDED_KEY, boolCodec(true))

export const asleepFolded = preference.value
export const setAsleepFolded = (folded: boolean): void => preference.set(folded)
export const followAsleepFold = preference.follow
