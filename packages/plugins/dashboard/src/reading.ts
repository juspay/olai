/** AN INSTANT IN THIS MACHINE'S ZONE: the day the sources are read for when
 *  no page has said one, and the clock time a page or a message prints. */
import { dayOf, stampOf } from "@olai/format"

export const localDay = (now: string): string => dayOf(stampOf(new Date(now)))
/** The local `HH:MM` of an instant. */
export const clockOf = (at: string): string => stampOf(new Date(at)).slice(11, 16)
