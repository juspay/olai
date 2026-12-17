/**
 * WHAT THE JOURNAL HANGS ON THE **Now** ROOM — the words, count and data for
 * what is owed. The Agenda page was retired, its entry with it, and the one
 * door onto what is owed is **Now**. The journal fills the seat that room
 * offers (`olai-plugin-now/contract`'s `entryMark`) and the room draws its
 * badge and words from whatever the seat hands it, knowing nothing of what it
 * means.
 */
import type { EntryMark } from "olai-plugin-now/contract"
import { createMemo } from "solid-js"

import { owedToday } from "../owed.ts"
import { markOf, unchanged } from "./owed.ts"

export const createEntryMark = (): EntryMark => {
  const mark = createMemo(() => markOf(owedToday()), { equals: unchanged })
  return {
    said: () => mark().said,
    count: () => mark().count,
    // WHAT THE ROOM SAYS ABOUT ITSELF IN THE MARKUP — the face it wears and
    // BOTH counts, whichever of them the badge went on to print.
    data: () => ({
      "data-owed": mark().face,
      "data-overdue": String(mark().owed.overdue),
      "data-today": String(mark().owed.today),
    }),
  }
}
