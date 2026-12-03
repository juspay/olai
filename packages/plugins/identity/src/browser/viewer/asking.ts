/**
 * Who this tab is, refreshed whenever Kolu establishes a usable connection.
 * The identity comes from the WebSocket upgrade headers, so reconnects and
 * roster replacements can change it even while the app stays mounted.
 * A missing identity is null; a pending or failed ask is kept distinct.
 */

import type { Who } from "@olai/surface"
import { type Accessor, createEffect, createSignal } from "solid-js"

import { runAsync } from "@olai/web/client/run.ts"
import { olai, connectionEpoch } from "@olai/web/client/wire.ts"
import { fromAsk } from "./fromAsk.ts"

export type { Who }
export { fromAsk }

export interface Asking {
  /** `undefined` until the server has answered; `null` when nobody is on
   *  this connection; the login, the display name and the picture the
   *  server resolved when somebody is. */
  readonly who: Accessor<Who | null | undefined>
  /** Whether that answer has arrived. Its own bit so a chip can wait on
   *  "none" as a fact rather than as a missing element. */
  readonly heard: Accessor<boolean>
  /** The door failed — a transport error, or a procedure the face refused.
   *  Distinct from nobody: a `null` is absence, a failure is not. */
  readonly failed: Accessor<boolean>
}

export const createWho = (): Asking => {
  /** The last person the server named — held through the next ask, so a
   *  reconnect does not blank the chip while it is answered again. */
  const [latest, setLatest] = createSignal<Who | null | undefined>(undefined)
  /**
   * WHICH CONNECTION THE DOOR FAILED ON, rather than a flag reset at the next
   * ask. The reset was a write made in this effect's apply off the very
   * reading the chip is drawn from, so one reconnect drew the chip twice: once
   * with the new connection beside the previous one's failure, and again when
   * the reset landed (Solid's EFFECT_RELAY_TEAR). Stamped, the failure stops
   * describing the connection the moment that connection is replaced — which
   * is what the reset was for — with nothing to write.
   */
  const [failedOn, setFailedOn] = createSignal<number | null>(null)
  const [answered, setAnswered] = createSignal(false)
  const failed = (): boolean => { const at = failedOn(); return at !== null && at === connectionEpoch() }
  // ONE ASK PER USABLE CONNECTION, written where its answer lands. The
  // cleanup drops an answer that arrives after the connection it was asked
  // on has been replaced, or after this asker's owner has gone.
  createEffect(
    () => connectionEpoch(),
    (epoch) => {
      if (epoch === 0) return
      let live = true
      void runAsync(olai.procedures.who.get()).then((outcome) => {
        if (!live) return
        try {
          setLatest(fromAsk(outcome))
        } catch {
          setFailedOn(epoch)
        }
        setAnswered(true)
      })
      return () => { live = false }
    },
  )
  return {
    // A failed door is `failed`, not a thrown render (which is a fault card).
    who: () => (failed() ? undefined : latest()),
    heard: () => connectionEpoch() > 0 && answered(),
    failed,
  }
}
