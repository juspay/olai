/**
 * WHAT A START GESTURE ON A NODE IS DOING, between the press and the fold.
 *
 * Pressing *Start an agent* on a bare row sends one call and waits for it
 * (`../verbs.tsx`, `./Standing.tsx`), and the row draws nothing of that wait:
 * the node's fold only exists once the conversation has opened. That is
 * seconds while an agent is merely booting — and minutes when the agent has
 * to be DOWNLOADED first (`olai-plugin-agent-distro`), where a person stares
 * at the pill they pressed with nothing on screen to say why.
 *
 * Worse at the other end: a start that FAILED left the pill exactly as it
 * was, with the reason in a line that clears itself after six seconds
 * (`@olai/web/client/saying.ts`'s `SAID_MS`). Nix's own words about a refused
 * download are the one thing a person needs out of that press, and they went
 * away on their own.
 *
 * So the attempt is a FACT THE ROSTER KEEPS, keyed by node, and the two
 * gestures that start one write it: the pill and the outline row's menu. It
 * is what lets the wait and the reason be drawn BESIDE THE PILL, by a face
 * that did not make the press ({@link ./Standing.tsx}'s `waiting` and `refused`) — and
 * what keeps the two gestures from growing two answers.
 *
 * WHAT IT IS NOT is the download's progress. That is the server's reading, on
 * the engine's own row of the standing table (`olai-plugin-chat/wire`'s
 * `AgentChoice.fetching`), because the same download is what every other
 * conversation waiting on that agent is waiting for. This says only WHICH
 * engine this node's press is waiting on, which is how the right line is
 * found.
 *
 * Activation-owned, like everything else on the roster ({@link
 * ./answered.tsx}): a tab that recomposed is not a tab mid-press.
 */
import { createStore } from "solid-js"

/** A start this tab has made and not yet seen the end of, or the reason the
 *  last one on this node did not happen. */
export type StartAttempt =
  | { readonly kind: "starting"; readonly engine: string }
  | { readonly kind: "failed"; readonly why: string }

export interface Starts {
  /** What the last press on this node came to, or `null` for a node nobody
   *  has pressed — the tracked read every face draws from. */
  readonly at: (node: string) => StartAttempt | null
  /** A press has gone out on this engine. Clears whatever the one before it
   *  said, which is what makes a second attempt the end of the first one's
   *  reason. */
  readonly began: (node: string, engine: string) => number
  /** ...and how it came out: a sentence to keep drawing, or `null` for a
   *  start that worked — which has a conversation now, so there is nothing
   *  left for this to say. */
  readonly ended: (node: string, why: string | null) => void
  /** Whether a start press is still the newest one this tab made. A start
   *  that finishes after a later press must not reveal its row over the one
   *  the reader asked for since. */
  readonly isLatest: (ticket: number) => boolean
}

export const createStarts = (): Starts => {
  const [attempts, setAttempts] = createStore<Record<string, StartAttempt | undefined>>({})
  let issued = 0
  let newest = 0
  // THE VALUE AT A KEY IS REPLACED WHOLE through the draft, never merged into
  // the one already there: a `failed` written over a `starting` must not keep
  // the engine beside the reason, or the arms would stop being arms.
  const put = (node: string, attempt: StartAttempt | undefined) =>
    setAttempts(held => { held[node] = attempt })
  return {
    at: (node) => attempts[node] ?? null,
    began: (node, engine) => {
      issued += 1
      newest = issued
      put(node, { kind: "starting", engine })
      return issued
    },
    ended: (node, why) => put(node, why === null ? undefined : { kind: "failed", why }),
    isLatest: (ticket) => ticket === newest,
  }
}
