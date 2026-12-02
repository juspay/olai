/**
 * A MOUNT THAT HAS TO WAIT FOR A CHUNK — and the one shape in which its cleanup
 * is actually registered.
 *
 * ## The bug this is the name of
 *
 * `onSettled(async () => { await import(…); …; onCleanup(…) })` reads exactly
 * right and installs nothing. Solid restores the owner in the `finally` of the
 * computation it ran the body in, and an `async` body RETURNS at its first
 * `await` — so everything after it runs on a later microtask with no owner,
 * where registering a cleanup is this:
 *
 * ```js
 * function cleanup(fn, owner = context) {
 *   if (!owner) return fn
 *   …
 * }
 * ```
 *
 * An empty statement in the production build. Not a warning, not a throw, and
 * not a race: `await` always yields, so the cleanup is ALWAYS dropped and the
 * pane's terminal and its `ResizeObserver` were never released, on every close,
 * in every browser.
 *
 * ## Why `runWithOwner` is not the answer
 *
 * The obvious rescue — capture `getOwner()` before the await and re-enter it
 * after — closes the common case and leaves the worse one. `onCleanup` inside a
 * DISPOSED owner is a no-op too (it pushes onto a `cleanups` array nothing will
 * read again), and the whole reason for the dynamic import is that the first
 * open pays a network fetch: closing the pane while the chunk is in flight is
 * the case with the longest window and no cleanup at all.
 *
 * ## So: register first, guard after
 *
 * The cleanup goes in SYNCHRONOUSLY, while the frame is still owned, and names
 * a slot rather than a value — there is nothing to release yet. The
 * continuation then asks whether it still has a reader before it builds
 * anything. Both closes are covered by construction and neither depends on how
 * fast a chunk arrives.
 */

import { onSettled } from "solid-js"

/**
 * Mount something that has to be loaded first.
 *
 * `made` is handed what `load` resolved to and answers with the way to release
 * what it made — so acquisition and release are written in one place and cannot
 * drift apart, which is the same pairing `Effect.acquireRelease` is on the
 * other side of this tree.
 *
 * `failed` is the arm a bare `await` in an `onSettled` does not have at all: a
 * chunk that will not fetch is an ordinary thing on a flaky connection, and
 * without this the rejection lands on the console as an unhandled promise and
 * the reader is left looking at an empty box that never says why.
 *
 * NOTHING RUNS AFTER THE OWNER IS GONE. `made` is not called if the owner was
 * disposed while `load` was in flight, `failed` is not called either, and what
 * `made` returned is released exactly once when the owner goes.
 *
 * A `made` THAT THROWS reaches `failed` like a load that would not fetch, so a
 * reader is told rather than left in front of an empty box with an unhandled
 * rejection behind it. What that does NOT do is release what a half-finished
 * `made` had already built: this function never saw those, and the only code
 * that can put them back is the code that made them. `made` owns its own
 * partial allocations — `../LivePane.tsx`'s does, and says so.
 */
export const mountLater = <A>(
  load: () => Promise<A>,
  made: (loaded: A) => () => void,
  failed: (reason: unknown) => void,
): void => {
  onSettled(() => {
    let release: (() => void) | undefined
    let closed = false
    // THE WHOLE OF THE REPAIR IS THIS CLEANUP'S SHAPE: it is the settle's own
    // return value, registered while the frame is still owned, over a slot
    // that is still empty.
    void load().then(
      (loaded) => {
        if (closed) return
        // THE THROW HAS SOMEWHERE TO GO. It used to have nowhere: `made` runs
        // inside a `.then`, so anything it threw became an unhandled rejection
        // and the reader was told nothing at all.
        try {
          release = made(loaded)
        } catch (reason) {
          failed(reason)
        }
      },
      (reason) => { if (!closed) failed(reason) },
    )
    return () => {
      closed = true
      const releasing = release
      release = undefined
      releasing?.()
    }
  })
}
