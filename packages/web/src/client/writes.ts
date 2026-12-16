/**
 * A POINTER's write, at the same gate the keyboard's go through.
 *
 * Several surfaces send one now — the `•••` menu's verbs (`menu/actions.ts`),
 * the date picker (`date/DatePicker.tsx`), and the edge panel with the `×` on
 * a drawn reference (`edges/editing.tsx`) — which is why this sits beside
 * `run.ts` and `wire.ts` rather than inside any of them. They are the same
 * write with the same two answers, and a second copy of the four lines below
 * would be a second opinion about what happens to a refusal.
 *
 * The whole of what it adds to `runAsync` is TURNING BOTH ANSWERS INTO A
 * SENTENCE — because each of these surfaces has exactly one place to put one
 * (the line beside the `•••`, the line under the picker) and both moods belong
 * in it:
 *
 *   - a REFUSAL is quoted VERBATIM. Not "couldn't mark todo": the ops layer's
 *     own words are the only ones that say WHY — that this node is done and
 *     nothing should decide on somebody's behalf that finished work is not
 *     finished, that a placement is still named by three other rows and by
 *     which — and a caller that summarised them would be one that threw the
 *     answer away and kept the failure. The error rule, at the surface it
 *     applies to.
 *   - a NUDGE rides back on a write that LANDED, and it reaches the person who
 *     caused the write for the same reason it reaches an agent that did
 *     (`@olai/ops`' `Applied.nudge`, #109): completing the last task under a
 *     parent is the moment somebody might want to tick the parent too. The
 *     keyboard already draws its nudges under the row; a pointer that dropped
 *     them would be the one writer whose remarks nobody sees.
 *
 * The two are told apart by TONE rather than by which line they are on, which
 * is the same shape the row editor uses one level down.
 */

import type { Applied, Edit, PressedEdit } from "@olai/surface"
import type { OpFailure } from "@olai/format"
import { type Effect, Result } from "effect"

import { NO_EDITS, type EditWriters } from "@olai/plugin-api"
import { heldService } from "@olai/ui-primitives/held.ts"

import { type Connection, nextConnection, throughDoor } from "./again.ts"
import { quiescence } from "./quiescence.ts"
import { runAsync } from "./run.ts"
import { randomUuid } from "./uuid.ts"
import type { Undo } from "@olai/edit-history/undoing.ts"

/**
 * HOW AN EDIT REACHES ITS ROW, with the real types on it: sent, and answered
 * with what landed or why it did not. A promise rather than an Effect because
 * it is the edit DOOR, not one call: an edit cut with its connection is made
 * again behind it ({@link heldWrites}), and what comes back is the final
 * answer.
 *
 * `Edits` is spelled structurally in `@olai/plugin-api` because that package
 * may not import `@olai/surface` (which names it), so the `unknown` is cast
 * once at each end. This is the reading end.
 */
export type EditDoor = (edit: Edit) => Promise<Result.Result<Applied, OpFailure>>

/** What a verb has to say afterwards, in the two moods a write has: `alarm`
 *  for a refusal, which is why nothing happened, and `aside` for a remark
 *  about something that did.
 *
 *  ONE declaration, at the client's top level ({@link ./saying.ts}): several
 *  surfaces here say a thing about a write in these two moods, and a second
 *  spelling of the same pair would be a second answer to which moods there
 *  are. Imported rather than re-exported, so the type has one import path as
 *  well as one declaration. */
import type { Said } from "./saying.ts"

/**
 * Send it, and answer with whatever there is to say — `undefined` when a write
 * landed with nothing to add, which is the ordinary case and the one a quiet
 * gutter is right for.
 *
 * `record` is the undo stack's, and a pointer's write files onto it exactly as
 * a keystroke does ({@link ./edit/editing.tsx}): the server says what would take
 * a write back, `undefined` and all, and which of these verbs HAS an inverse is
 * its answer rather than this file's opinion. So ⌘Z takes back a mark chosen
 * from the menu, a date picked on a badge and a date cleared from either, a
 * move to the Trash — the inverse is `unarchive`, carrying the place the row
 * sat — and a `Put back` pressed in the Trash, whose inverse is the archive
 * again.
 */
/** The three, over one row's writer. `olai-plugin-outlines`' `browser/writes.ts`
 *  is the worked example: one `writingWith` per activation, held for it. */
export interface Writing {
  readonly applying: (edit: Edit, record: Undo["record"]) => Promise<Said | undefined>
  readonly applyingAll: (
    edits: ReadonlyArray<Edit>,
    record: Undo["record"],
  ) => Promise<Said | undefined>
  readonly applied: (
    edit: Edit,
    record: Undo["record"],
  ) => Promise<Result.Result<Applied, OpFailure>>
}

export const writingWith = (write: EditDoor): Writing => {
const applying = async (
  edit: Edit,
  record: Undo["record"],
): Promise<Said | undefined> => {
  const outcome = await applied(edit, record)
  if (Result.isFailure(outcome)) {
    return { tone: "alarm", text: outcome.failure.message }
  }
  const nudge = outcome.success.nudge
  return nudge === undefined ? undefined : { tone: "aside", text: nudge }
}

/**
 * A GESTURE that is several writes: each one sent in turn, stopping at the
 * first refusal, answering with whatever the run has to say.
 *
 * Two surfaces make one — a bulk verb over a multi-selection, and a drop that
 * lands several rows (`./select/bulk.ts`, `./drag/dragging.ts`) — and both are
 * N ops rather than one, deliberately: a gesture the browser could send as a
 * single op would be a thing this face can do and MCP cannot, and what an agent
 * does when it is told to indent three rows is call the tool three times.
 *
 * IN TURN rather than together, for the reason the editor's own queue exists:
 * each edit is judged against what the one before it did — "indent this" means
 * something different once the row above has moved — so two in flight are two
 * writes derived from a state neither of them can see.
 *
 * AND IT STOPS AT THE FIRST REFUSAL. Half an indent is a shape nobody asked
 * for, and carrying on would pile refusals up until only the last one could be
 * shown. What already landed stays landed, exactly as it would have if a person
 * had pressed the key once per row and stopped when it would not go.
 */
const applyingAll = async (
  edits: ReadonlyArray<Edit>,
  record: Undo["record"],
): Promise<Said | undefined> => {
  let last: Said | undefined
  for (const edit of edits) {
    const said = await applying(edit, record)
    if (said === undefined) continue
    last = said
    if (said.tone === "alarm") return said
  }
  return last
}

/**
 * The same write, answering with WHAT LANDED rather than only what there is to
 * say about it — for the caller that needs the answer's `id` to go somewhere:
 * a minted document's PATH is the server's to derive (a day note carries a
 * date, and where the vault keeps its notes is read off the set), so
 * the affordance that pressed it can only learn where to navigate from the
 * reply. Recording is the same either way — which writes have an inverse is
 * the server's answer, filed here so no caller can forget to file it.
 */
const applied = async (
  edit: Edit,
  record: Undo["record"],
): Promise<Result.Result<Applied, OpFailure>> => {
  const pending = write(edit)
  // Reserved BEFORE the reply, as the editor's `send` does: the frame that
  // redraws the write can arrive ahead of its answer, and a ⌘Z pressed in that
  // gap must wait for this inverse rather than spend an older one or say there
  // is nothing to undo.
  record(pending.then((outcome) => Result.isSuccess(outcome) ? outcome.success.undo : undefined))
  return await pending
}

  return { applying, applyingAll, applied }
}

/**
 * ONE ROW'S BINDING OF THE APP'S EDIT TABLE — the hold its activation makes,
 * the send over whatever it is holding, and the three sentences above.
 *
 * ## A factory, because six packages had the same ten lines
 *
 * Every row that spends an edit held `Edits` in a private module of its own,
 * and those modules were byte-identical: mint a holder, bind a send over it,
 * spread {@link writingWith}. What is per-package is WHICH activation holds
 * the table — and a factory keeps exactly that while removing the copies.
 * Calling it twice gives two holders, which is the rule
 * `@olai/ui-primitives`' `heldService` and `@olai/plugin-api`'s `heldFaces`
 * already keep.
 *
 * It also puts the two things that move on one schedule in one place: the
 * shape of {@link writingWith} and the answer for a row that is not holding
 * are this file's, and they used to be restated in six.
 *
 * ## The send resolves PER CALL
 *
 * A row that stopped and came back writes through the table it is holding
 * NOW, and a face drawn with nothing held is refused in the words a verb whose
 * provider left already got — rather than throwing inside a click handler.
 * The cast is the one this file's header describes: `Edits` is spelled
 * structurally in `@olai/plugin-api`, which may not name `@olai/surface`.
 */
export interface HeldWrites extends Writing {
  /** Told by the row's `apply`, for that activation, with the connection its
   *  edits wait on when one is cut. The release ends every edit still waiting
   *  for a connection through this hold. */
  readonly holdEdits: (table: EditWriters, connection: Connection) => () => void
  /** The door itself, for the one caller that needs the promise before it is
   *  awaited: the row editor reserves its place on the undo stack while the
   *  write is still in flight. */
  readonly writeEdit: EditDoor
}

/** One activation's hold on the edit table, and what its edits wait with. */
interface Holding {
  readonly edits: EditWriters
  readonly connection: Connection
  /** Aborted when the activation lets go of the table: the one fact an edit
   *  waiting through this hold reads, wherever it needs it. */
  readonly ended: AbortSignal
}

/** The one cast this end makes: the structural table's answer, typed. */
const sent = (edits: EditWriters, edit: PressedEdit) => edits.write(edit) as Effect.Effect<Applied, unknown>

/** Settles once a connection newer than `epoch` stands, or once the hold has
 *  ended, whichever is first. The wait's reactive root is disposed when the
 *  hold ends ({@link nextConnection} owns it through `waits`). */
const nextOrEnded = (holding: Holding, epoch: number): Promise<void> => {
  if (holding.ended.aborted) return Promise.resolve()
  const waits = new Set<() => void>()
  const { promise: ended, resolve } = Promise.withResolvers<void>()
  const stop = (): void => {
    for (const dispose of waits) dispose()
    resolve()
  }
  holding.ended.addEventListener("abort", stop, { once: true })
  return Promise.race([nextConnection(holding.connection, epoch, waits), ended])
    .finally(() => holding.ended.removeEventListener("abort", stop))
}

export const heldWrites = (): HeldWrites => {
  const table = heldService<Holding>()
  const holdEdits = (edits: EditWriters, connection: Connection): (() => void) => {
    const ending = new AbortController()
    const release = table.hold({ edits, connection, ended: ending.signal })
    return () => {
      release()
      ending.abort()
    }
  }
  /**
   * THE EDIT DOOR. The press is minted here, once per edit, and every time the
   * edit is sent it carries the same one: an edit cut with its connection
   * (`cutWithConnection`) is made again once the next connection stands, on
   * the wire's own facts and never a timer (`./again.ts`), and the server
   * answers a press it has taken with its own answer instead of writing it
   * twice (`@olai/edit-intents`' `editPresses`). Every other failure is handed
   * back, and nothing is made again.
   *
   * THE WAIT BELONGS TO THE HOLD the edit was sent through. An edit still
   * waiting when its row lets go of the table ends there, answered in the
   * words this door gives an edit nothing is holding — it is not sent through
   * a table some later activation holds, which never saw it.
   *
   * A KEY IS NOT FINISHED WHILE ITS EDIT WAITS: the whole door is one hold on
   * `./quiescence.ts`, so `data-keys-settling` is not `"0"` until the final
   * answer.
   */
  const writeEdit: EditDoor = (edit) => {
    const holding = table.read()
    if (holding === undefined) return runAsync(sent(NO_EDITS, edit))
    const pressed: PressedEdit = { ...edit, press: randomUuid() }
    return quiescence.holding(throughDoor(
      holding.connection,
      (epoch) => nextOrEnded(holding, epoch),
      () => sent(holding.ended.aborted ? NO_EDITS : holding.edits, pressed),
    ))
  }
  return { holdEdits, writeEdit, ...writingWith(writeEdit) }
}
