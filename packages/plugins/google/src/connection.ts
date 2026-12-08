/**
 * WHAT BELONGS TO ONE CONNECTION — the mailbox's label list, the attachments a
 * thread read has shown, the files saved from them and from Drive, Google's
 * questions waiting for the person, and what Now's lists last read with the
 * mail texts behind them (`./now.ts`).
 *
 * Each is about one account's data, so none outlives the connection it came
 * from: a label id from one mailbox must not be sent to another, and what Google
 * handed over is not kept once the person has disconnected. The connection is
 * the stored record's `connectedAt`, which every connect mints anew and a
 * refresh keeps; the alert's mark already belongs to it (`./local.ts`). When it
 * changes — Disconnect, or a new connection replacing the old — everything here
 * is forgotten, saved files included.
 */

import type { Effect } from "effect"

/** Values held for the activation's current connection, made on first use. */
export interface Held {
  readonly get: <T>(key: string, make: () => T) => T
  readonly forget: () => void
}

export const makeHeld = (): Held => {
  const store = new Map<string, unknown>()
  return {
    get: <T>(key: string, make: () => T): T => {
      if (!store.has(key)) store.set(key, make())
      return store.get(key) as T
    },
    forget: () => store.clear(),
  }
}

/**
 * WATCH THE CONNECTION: `seen` is called with the stored connection after every
 * change the account publishes, and the first call only takes note. A
 * different value forgets the held values and the questions at once, and runs
 * the saved files' removal and `forgotten` (Now's lists saying they changed)
 * on `run`, the activation's own runner.
 */
export const forgetOnChange = (parts: {
  readonly initial: string | undefined
  readonly held: Held
  readonly questions: { readonly forget: () => void }
  readonly saved: { readonly forget: () => Effect.Effect<void> }
  readonly forgotten: Effect.Effect<void>
  readonly run: (work: Effect.Effect<void>) => void
}): (connection: string | undefined) => void => {
  let current = parts.initial
  return (connection) => {
    if (connection === current) return
    current = connection
    parts.held.forget()
    parts.questions.forget()
    parts.run(parts.saved.forget())
    parts.run(parts.forgotten)
  }
}
