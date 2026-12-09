/**
 * WHERE A TRANSCRIPT'S WINDOW OPENS — the row a fold starts drawing from.
 *
 * The newest rows are what a reader arrives at, but the boundary is not a
 * message: a sort's message, its answer and the next sort's first tokens are a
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
