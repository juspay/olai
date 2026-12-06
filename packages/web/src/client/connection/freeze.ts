/**
 * THE FREEZE, as one bit the frame holds — what the outage card
 * (`./Offline.tsx`) paints, and what the plugin card (`./PluginChange.tsx`)
 * steps aside for: while the outage card is up it owns the page, its Reload
 * included. Made once by the frame that mounts both cards, under its owner, so
 * each card reads the same answer. Which downs freeze, and why the page's own
 * loading is not held back, is `./Offline.tsx`'s header.
 *
 * MEMOS, because the effects that read them are the whole of what they drive
 * and what they are derived from moves far more often than they do: a readout
 * carries the ATTEMPT COUNT while the wire is reconnecting, so a plain
 * function had the effects tracking every field of it — and one unregistered
 * and re-registered the window's keydown swallower on every attempt,
 * mid-freeze, for a boolean that had not moved
 * (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/reactivity-after-the-flip.md §4.1).
 *
 * The RULE lives in `./status.ts`'s `isFrozen`, so the test that holds the
 * grace honest reads the same predicate the overlay paints.
 */
import { createMemo, type Accessor } from "solid-js"

import { reachable } from "./reaching.ts"
import { isFrozen, type SurfaceReadout } from "./status.ts"

export interface Freeze {
  /** The down was this page loading its plugins (see {@link createFreeze}). */
  readonly urged: Accessor<boolean>
  /** The outage card is up. */
  readonly frozen: Accessor<boolean>
}

/**
 * The urging is LATCHED for the WHOLE down: `loading` goes false when the
 * composition resolves, which can be a moment before the readout says `live`;
 * without the latch the overlay would close that moment and reopen if the
 * grace had not elapsed. Cleared only when the wire is reachable again.
 * Derived, latch and all: the answer is the loading's news over the one the
 * memo last gave. Nothing writes it.
 */
export const createFreeze = (readout: Accessor<SurfaceReadout>, loading: Accessor<boolean>): Freeze => {
  const urged = createMemo<boolean>((was = false) =>
    reachable(readout()) ? false : loading() || was
  )
  const frozen = createMemo(() => isFrozen(readout(), urged()))
  return { urged, frozen }
}
