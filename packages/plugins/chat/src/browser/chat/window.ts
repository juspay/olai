/**
 * WHERE A TRANSCRIPT'S WINDOW OPENS — the row a fold starts drawing from.
 *
 * The newest rows are what a reader arrives at, but the boundary is not a
 * message: an update's message, its answer and the next update's first tokens are a
 * run, and a window that begins in the middle of one opens on an answer to
 * nothing. In a conversation a plugin keeps, the first drawn row is moved back
 * to the nearest message row, so the window always opens on one.
 *
 * PURE, and separate from `./Transcript.tsx` for that reason: the rule is
 * checked without a conversation in `./window.test.ts`.
 */

/** The first key a window of `drawn` rows opens on, or `null` for all of
 *  them. `kindOf` is a row's kind (`user` for a person's message or a
 *  plugin's), `undefined` while the row's value has not landed yet. */
export const windowStart = (
  keys: ReadonlyArray<string>,
  drawn: number,
  kept: boolean,
  kindOf: (key: string) => string | undefined,
): string | null => {
  if (keys.length <= drawn) return null
  let at = keys.length - drawn
  if (kept) {
    while (at > 0) {
      const kind = kindOf(keys[at]!)
      if (kind === undefined || kind === "user") break
      at--
    }
  }
  return keys[at] ?? null
}

/** What a view has decided about its window: the first key it draws, and
 *  whether the conversation was kept when it decided. */
export interface WindowAnswer {
  readonly key: string | null
  readonly kept: boolean
}

/** ONE ANSWER, FROM THE ROWS AND THE ROSTER AS THEY ARE NOW. `was` is the
 *  previous answer, `door` a press of the earlier-messages door. The answer is
 *  the same value when nothing it depends on moved, so a memo over it wakes
 *  nobody; a door is never undone by a later roster, and a roster that says
 *  "kept" after the rows arrived decides again, on a message. */
export const decideWindow = (
  was: WindowAnswer | undefined,
  door: { readonly key: string | null } | undefined,
  keys: ReadonlyArray<string>,
  drawn: number,
  kept: boolean,
  kindOf: (key: string) => string | undefined,
): WindowAnswer | undefined => {
  if (door !== undefined) {
    return was?.key === door.key && was.kept === kept ? was : { key: door.key, kept }
  }
  if (was !== undefined && was.kept === kept) return was
  if (keys.length === 0) return undefined
  return { key: windowStart(keys, drawn, kept, kindOf), kept }
}
