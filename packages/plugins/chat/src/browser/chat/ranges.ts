/**
 * A RUN OF A PLUGIN'S MESSAGES, DRAWN AS ONE LINE — the transcript's rule for a
 * conversation a plugin keeps, in the chat of the note that plugin updates.
 *
 * The Now chat is one long conversation: every update olai's own timer starts
 * lands in it, and between two of the person's messages there may be a dozen
 * updates and their answers. Drawn row by row that is a wall of chrome the person
 * has to scroll past to find what they said and what the agent answered. So a
 * range — from a message that plugin rang, up to (not including) the next row
 * the PERSON wrote — folds to one line: the newest plugin message's first line,
 * and `and N earlier` when it stands for more than one update.
 *
 * WHY THE RANGE ENDS AT A PERSON'S ROW and not at a plugin's: the agent's
 * answer to an update belongs to that update's turn, and it is part of what the
 * folded line stands for. A person's message is the one row in the lane that is
 * not the plugin's, and it is where the next range begins after the answer to
 * it. A range therefore never swallows what the person said.
 *
 * WHAT IS COUNTED as "earlier" is the UPDATES the line folds away — the plugin's
 * own messages — and not the agent rows between them: `and 3 earlier` is three
 * more times your page was updated, which is what a person is choosing between.
 * The answers are still behind the press, because the press opens the rows.
 *
 * A SINGLE MESSAGE IS NOT A RANGE. `./Rang.tsx` already draws one plugin
 * message as one line with its own fold; folding it again would be two answers
 * to the same question, and the first update after a pick — the only row for a
 * while — would lose the press that shows its body.
 *
 * PURE, because it decides which of a person's rows are on screen: checked
 * without a browser and without a live conversation, in `./ranges.test.ts`.
 */

/** One row, as much of it as the rule needs. */
export interface RangeRow {
  /** The transcript's key for the row. */
  readonly id: string
  /** Is this the person's own message? A user row that no plugin rang ends a
   *  range. */
  readonly person: boolean
  /** The plugin that rang this row, when one did. */
  readonly rang?: string
  /** The row's first line — the fold's face — for a row a plugin rang. */
  readonly first?: string
  /** Is this row a question still waiting on the person ({@link ./agents/say-line.ts}'s
   *  `liveAsk`)? A range holding one is drawn open, so the form has a place. */
  readonly asks?: boolean
}

/** One range: which rows it holds, and the line that stands for them. */
export interface Range {
  /** The first and last row's positions in the list the rule was given. */
  readonly first: number
  readonly last: number
  /** The NEWEST plugin message the range holds: its row's key, its first line,
   *  and what the fold is remembered under. */
  readonly id: string
  readonly said: string
  /** How many updates the newest one folds away: `and 1 earlier` for two. */
  readonly earlier: number
  /** Does a row inside it wait on the person? Then the range cannot be shut. */
  readonly asking: boolean
}

/**
 * The ranges in one list of rows, for a conversation kept by `keeps` — the
 * plugin whose own tools it keeps, and no other. `undefined` is an ordinary
 * chat, which folds nothing.
 *
 * Only a row `keeps` rang can START a range, and only a range of more than one
 * row is folded: a lone plugin message is its own one-line face already
 * (`./rang.ts`).
 */
export const rangesOf = (rows: ReadonlyArray<RangeRow>, keeps: string | undefined): ReadonlyArray<Range> => {
  if (keeps === undefined) return []
  const ranges: Range[] = []
  for (let at = 0; at < rows.length; at++) {
    const start = rows[at]!
    if (start.person || start.rang !== keeps) continue
    let end = at
    while (end + 1 < rows.length && !rows[end + 1]!.person) end++
    if (end === at) continue
    let newest = at
    let updates = 0
    let asking = false
    for (let one = at; one <= end; one++) {
      if (rows[one]!.asks === true) asking = true
      if (rows[one]!.rang !== keeps) continue
      newest = one
      updates++
    }
    ranges.push({ first: at, last: end, id: rows[newest]!.id, said: rows[newest]!.first ?? "", earlier: updates - 1, asking })
    at = end
  }
  return ranges
}
