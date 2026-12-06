/**
 * Can a QUESTION reach the server right now?
 *
 * A different question from what the pill DRAWS (`./status.ts`, which is the
 * look and only the look), and it arrived the day a page started asking things
 * it used to answer for itself: the filter over the page is a procedure call
 * now (`../filter/asking.ts`), and a call sent down a socket that is not there
 * is not a slower answer, it is no answer.
 *
 * IT IS ALSO THE FREEZE. `./Offline.tsx` draws its overlay over the whole app
 * while this says no — with ONE deliberate exception, added the day a
 * sub-second blink was seen flashing it: the transient drop (`reconnecting`) is
 * held back by `./Offline.tsx` until it has PERSISTED the framework's
 * disconnect grace, so a redial that heals in well under a second never freezes
 * the page. THIS PREDICATE STAYS INSTANTANEOUS for the reason it exists: a door
 * that has to ask the server whether to speak cannot wait out a grace that the
 * alarm can. So "a door may not speak" and "the app is frozen" are one
 * predicate with two clocks — the same fact, read at the patience each reader
 * can afford — rather than two lists of state names that could drift apart.
 * That is why what is left here is a BOOLEAN: a door used to draw its own inert
 * face wearing the pill's sentence, and under an overlay that covers the app
 * there is no door to draw it on.
 *
 * A `Record` over the readout's own states rather than a comparison, so a sixth
 * state arriving upstream is a type error here — a door that has to decide
 * whether to speak must not inherit a default about a state nobody has thought
 * about.
 *
 * `degraded` is `true` on purpose, and it is the one line worth arguing: it
 * means a subscription riding this socket stopped, not that the socket did, so
 * a procedure sent down it still lands and still answers. What is missing under
 * a degraded readout is whatever those subscriptions carry, which the pill
 * already says in its own words — and the app is not frozen for it.
 */
import { type Accessor, createMemo } from "solid-js"

import type { SurfaceReadout, SurfaceReadoutStatus } from "./status.ts"

const REACHES: Record<SurfaceReadoutStatus, boolean> = {
  /** The first dial has not answered yet — there is nowhere to send it. */
  connecting: false,
  live: true,
  degraded: true,
  /** The link is re-dialling on its own; what is on screen is the last thing
   *  the server said, and a question asked now is asked into nothing. */
  reconnecting: false,
  /** The server that served this page has been replaced. There is nothing to
   *  wait for — recovery is a reload, which the overlay offers. */
  retired: false,
}

export const reachable = (readout: SurfaceReadout): boolean => REACHES[readout.status]

/** THE ANSWER, AS ONE YES/NO SHARED BY EVERY READER. A reconnect publishes a
 *  readout per attempt, and a reader asking {@link reachable} of the readout
 *  itself re-runs for each while the answer stays "no"; this memo wakes its
 *  readers when the answer moves. Made once, by the owner of the readout
 *  (`../wire.ts`'s `connectionReachable`). */
export const reachableOf = (readout: Accessor<SurfaceReadout>): Accessor<boolean> =>
  createMemo(() => reachable(readout()), { name: "connection-reachable" })
