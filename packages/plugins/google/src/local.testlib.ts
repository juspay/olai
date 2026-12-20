/**
 * A `LocalState` DOOR OVER ONE OBJECT A TEST OWNS: the record's shape is what
 * the tests are about, not core's file and permit. `now()` reads what was
 * WRITTEN, as against what the module parsed.
 */

import type { LocalState } from "@olai/plugin-api/services"
import { Effect } from "effect"

export interface DoorOver {
  readonly door: LocalState
  readonly now: () => Record<string, unknown> | null
}

export const doorOver = (held: Record<string, unknown> | null): DoorOver => {
  let current = held
  return {
    door: {
      load: Effect.suspend(() => Effect.succeed(current)),
      save: (value) => Effect.sync(() => { current = value }),
      directory: Effect.fail({ _tag: "StateFailure", why: "google keeps no local directory" }),
    },
    now: () => current,
  }
}
