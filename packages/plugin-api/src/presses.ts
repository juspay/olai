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
 *   - the newest `kept` presses are remembered, and the oldest is forgotten
 *     first: a call is made again within one reconnection, so the memory only
 *     has to outlive that.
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
  const presses = new Map<string, Deferred.Deferred<A, E>>()
  return (press, work) =>
    Effect.suspend(() => {
      const taken = presses.get(press)
      if (taken !== undefined) return Deferred.await(taken)
      const answer = Deferred.makeUnsafe<A, E>()
      presses.set(press, answer)
      if (presses.size > kept) presses.delete(presses.keys().next().value!)
      // The detached fiber ends quietly: the calls waiting on `answer` are
      // where the work's end is said.
      const settled = Effect.exit(Effect.onExit(work, (exit) => Deferred.done(answer, exit)))
      return Effect.andThen(detach(Effect.asVoid(settled)), Deferred.await(answer))
    })
}
