/**
 * IS THE NOW PAGE RUNNING — held for the component that depends on it.
 *
 * The journal has three things that only make sense while Now is served: the
 * Agenda part it draws on that page, the mark it hangs on that page's row, and
 * the palette's **Go to Agenda**. All three are registered by one component
 * that names `nowRunning` (`../browser.tsx`), so they come and go with the row
 * rather than being conditioned on at each site.
 *
 * WHAT THIS HOLDER IS FOR is the fourth reader, which is not a registration
 * and cannot be a component: a press on the day's reminder, answered from the
 * circuit the journal's own activation owns (`./reminders/circuit.ts`). It
 * opens the agenda where there is one and the day's own page where there is
 * not, and that is a question asked at the moment of the press.
 */
import { heldService } from "@olai/ui-primitives/held.ts"
import type { NowRunning } from "olai-plugin-dashboard/contract"

const held = heldService<NowRunning>()

/** Told by the component that names the row, for as long as it stands. */
export const holdNow = held.hold

/** ...and the question: is Now there to be opened? */
export const nowServed = (): boolean => held.read() !== undefined
