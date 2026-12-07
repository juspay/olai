/** THE DAY THE SOURCES ARE READ FOR when no page has said one: the server's
 *  own day, for an instant `Clock` reported. */
import { dayOf, stampOf } from "@olai/format"

export const localDay = (now: string): string => dayOf(stampOf(new Date(now)))
