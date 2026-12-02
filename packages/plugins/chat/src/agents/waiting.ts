/**
 * WHAT IS BEING WAITED FOR, AND BY WHOM — the downloads and checks that
 * conversations are waiting on, drawn beside the engine's row in the picker
 * (`../wire/members.ts`'s `AgentChoice.fetching`, through `../server.ts`'s
 * `prepare`).
 *
 * ## KEYED BY THE WAITER, and that is the whole of this module
 *
 * It was keyed by the ENGINE, which reads as the obvious shape — one engine,
 * one download, one line — and is wrong the moment two conversations want the
 * same agent at once, which is the ordinary case for an agent nobody has yet:
 * somebody presses two rows. One map entry then has two owners, and the FIRST
 * of them to finish deleted the line the second was still waiting behind, so
 * a person watched the words vanish while nothing had arrived.
 *
 * One entry per waiter and the engine inside it answers both questions
 * honestly: a waiter clears only its own, and what a ROW says is whichever of
 * its waiters last reported — they are all waiting on one download anyway
 * (`olai-plugin-agent-distro`'s `ensure` shares it), so the newest step is the
 * truest thing to draw.
 *
 * The waiter is an object identity rather than a name, because the thing
 * waiting is a CALL: one `prepare`, with no word of its own and no way to
 * collide with another.
 */

import type { HarnessStep } from "@olai/plugin-api/services"

import type { FetchStep } from "../wire/members.ts"

/** A fetcher's step as both waiting lines draw it — the engine row's and the
 *  panel's — so the two cannot disagree about one event. */
export const fetchStepOf = (step: HarnessStep): FetchStep => ({
  step: step.kind,
  detail: step.kind === "downloading" ? step.detail : null,
})

export interface Waiting {
  /** This waiter is now waiting on `id`, at `step`. */
  readonly note: (waiter: object, id: string, step: FetchStep) => void
  /** This waiter is no longer waiting — `true` when it was, which is what
   *  tells a caller whether anything a person can see has changed. */
  readonly done: (waiter: object) => boolean
  /** What this engine's row says, or `null` when nobody is waiting on it. */
  readonly on: (id: string) => FetchStep | null
}

export const waiting = (): Waiting => {
  const waiters = new Map<object, { readonly id: string; readonly step: FetchStep }>()
  return {
    note: (waiter, id, step) => {
      waiters.set(waiter, { id, step })
    },
    done: (waiter) => waiters.delete(waiter),
    on: (id) => {
      // Insertion order, so the LAST report about this engine wins — the map
      // is small (one entry per start in flight) and a walk is cheaper than a
      // second index that could disagree with this one.
      let found: FetchStep | null = null
      for (const waiter of waiters.values()) if (waiter.id === id) found = waiter.step
      return found
    },
  }
}
