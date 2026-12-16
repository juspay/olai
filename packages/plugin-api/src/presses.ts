/**
 * ONE PRESS IS ONE CALL, however many times its call is made.
 *
 * A page that did not hear the answer to a call cannot tell "the server never
 * took it" from "the server took it and the answer went with the connection"
 * (`@olai/web`'s `client/run.ts`, `REPLACED`). So a call a person's gesture
 * makes carries a press id, minted by the page once, and the page sends it
 * again, with the same press, once the next connection stands. This is the
 * server's half of that rule, shared by every row that keeps it (the Now
 * updater's `pick` and `refresh`, every row's `edit.apply` through
 * `@olai/edit-intents`):
 *
 *   - a press already taken is answered with its OWN answer, waiting for it if
 *     the work is still being done, and starts nothing;
 *   - the work runs APART FROM THE CALL (`detach`, a fork into the owner's
 *     scope), so a call that goes leaves its press to finish, and the answer is
 *     however the work ended: a work that dies ends every call waiting on it
 *     with that defect;
 *   - the newest `kept` SETTLED presses are remembered, and the oldest settled
 *     one is forgotten first. A press whose work is still running is never
 *     forgotten: a repeat of it would start a second run beside the first. So
 *     the memory holds `kept` answers plus whatever is still being made.
 *
 * WHERE "ONCE" ENDS. A repeat of a press the memory has forgotten is a new
 * call, and it runs again: `kept` is how many other presses the owner may
 * take while one page is away before that page's repeat is written twice. And
 * the memory is the owner's, so a new owner (the activation restarted) starts
 * with none. Both need an answer lost on a dead link and a second event before
 * the page is back; a caller sizes `kept` for the first and says the second.
 *
 * TAKING A PRESS IS ONE STEP: the press is remembered and its work forked
 * under one uninterruptible region, so a call cut between the two cannot
 * leave a press nothing will ever answer. The work itself stays
 * interruptible: the owner's scope ending stops it.
 *
 * The memory is the caller's: it lives as long as the closure this returns,
 * which the caller holds for its own activation, and `detach` is that
 * activation's scope, so the work and the memory end with it.
 */

import { Deferred, Effect } from "effect"

export const pressMemory = <A, E = never>(
  kept: number,
  detach: (work: Effect.Effect<void>) => Effect.Effect<void>,
): (press: string, work: Effect.Effect<A, E>) => Effect.Effect<A, E> => {
  const presses = new Map<string, { readonly answer: Deferred.Deferred<A, E>; settled: boolean }>()
  /** Forget the oldest settled presses past `kept` of them. */
  const forget = (): void => {
    let settled = 0
    for (const entry of presses.values()) if (entry.settled) settled += 1
    for (const [press, entry] of presses) {
      if (settled <= kept) return
      if (!entry.settled) continue
      presses.delete(press)
      settled -= 1
    }
  }
  return (press, work) =>
    Effect.flatMap(
      Effect.uninterruptibleMask((restore) =>
        Effect.suspend(() => {
          const taken = presses.get(press)
          if (taken !== undefined) return Effect.succeed(taken.answer)
          const entry = { answer: Deferred.makeUnsafe<A, E>(), settled: false }
          presses.set(press, entry)
          // The detached fiber ends quietly: the calls waiting on the answer
          // are where the work's end is said.
          const settled = Effect.exit(Effect.onExit(restore(work), (exit) =>
            Effect.andThen(Effect.sync(() => { entry.settled = true; forget() }), Deferred.done(entry.answer, exit))))
          return Effect.as(detach(Effect.asVoid(settled)), entry.answer)
        })),
      Deferred.await,
    )
}
