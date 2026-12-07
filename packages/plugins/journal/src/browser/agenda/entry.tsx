/**
 * WHAT THE JOURNAL HANGS ON THE **Now** ROW — the mark the directory column
 * wears for what is owed, moved one row up.
 *
 * It is the Agenda entry's own readout, unchanged in every part that matters:
 * `./owed.ts`'s table over the two counts off the `owed` stream, the chip it
 * paints, the chevron beside the row and the five rows under it
 * (`./rows.tsx`). What changed is the ROW it hangs on. The Agenda page was
 * retired, its entry with it, and the one door onto what is owed is **Now** —
 * which already draws a row, already has a rail icon and already has a button
 * in the phone's bottom bar. So the journal fills the seat that row offers
 * (`olai-plugin-dashboard/contract`'s `entryMark`) and the Now plugin draws
 * its row with whatever the seat hands it, knowing nothing of what it means.
 *
 * ONE READING, SIX ANSWERS. Every member below is read off the same memo, so
 * the chip, the words, the ink, the rail's dot, the phone's number and the
 * list cannot come to six conclusions about one directory. The memo compares
 * by the counts (`./owed.ts`'s `unchanged`), which is what keeps a character
 * typed in an outline from rewriting nine bindings in the column.
 *
 * THE LIST IS PUT AWAY WHILE NOW IS IN FRONT and that decision is not here:
 * the Now row is the one that knows whether it is the page in front, and it
 * takes the body away itself. What IS here is the other two conditions — is
 * anything owed at all, and has the reader folded it — because both are facts
 * about what is owed and neither is a fact about which page is open.
 */
import { CountChip } from "@olai/ui-primitives/CountChip.tsx"
import type { EntryMark } from "olai-plugin-dashboard/contract"
import { createMemo, Show } from "solid-js"

import { TESTID } from "../../testids.ts"
import { useToday } from "../clock.ts"
import { owedToday } from "../owed.ts"
import { agendaRowsFolded } from "./fold.ts"
import { markOf, unchanged } from "./owed.ts"
import { AgendaFold, AgendaRows } from "./rows.tsx"

export const createEntryMark = (): EntryMark => {
  const today = useToday()
  const mark = createMemo(() => markOf(owedToday()), { equals: unchanged })
  /** Is there anything to fold, and anything to list? One condition for the
   *  chevron and the region it controls, so the two cannot come apart. */
  const owing = () => mark().face !== "quiet"
  return {
    said: () => mark().said,
    ink: () => mark().entry,
    dot: () => mark().dot,
    count: () => mark().count,
    // WHAT THE ROW SAYS ABOUT ITSELF IN THE MARKUP — the face it wears and
    // BOTH counts, whichever of them the chip went on to print. The row and
    // the phone's button carry the same three, so a scenario asks how many
    // are late rather than what colour that made something.
    data: () => ({
      "data-owed": mark().face,
      "data-overdue": String(mark().owed.overdue),
      "data-today": String(mark().owed.today),
    }),
    Chip: () => <CountChip count={mark().count} paint={mark().chip} testid={TESTID.agendaCount} />,
    Fold: () => <Show when={owing()}><AgendaFold /></Show>,
    Body: () => (
      <Show when={owing() && !agendaRowsFolded() ? owedToday() : undefined}>
        {(owed) => <AgendaRows reading={owed()} today={today()} />}
      </Show>
    ),
  }
}
