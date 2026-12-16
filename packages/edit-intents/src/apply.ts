/** Resolve a UI intent against the authoritative vault gate. The capability
 * registering the wire handler decides which intent variants it owns. */
import { Effect, type Scope } from "effect"
import { pressMemory } from "@olai/plugin-api/presses"
import type { Ops } from "@olai/ops"
import { runResolved } from "@olai/ops/resolved-gate"
import type { Edit, Applied, PressedEdit } from "@olai/surface"
import type { OpFailure } from "@olai/format"
import { RequestAuthority } from "@olai/plugin-api/authority"
import { inverseOf, reresolves, requestFor } from "./index.ts"
export const applyEdit = (ops: Ops, edit: Edit): Effect.Effect<Applied, OpFailure> => Effect.gen(function*() {
  const caller = yield* RequestAuthority
  return yield* Effect.map(runResolved(ops, caller, at => requestFor(at, edit), reresolves(edit)), ({ at, request, done }) => {
    const undo = inverseOf(at, edit, request, done.id)
    return { id: done.id, title: done.title, file: done.file,
      ...(done.nudge === undefined ? {} : { nudge: done.nudge }),
      ...(undo.length === 0 ? {} : { undo }),
    }
  })
})
export const runWrite = (ops: Ops, request: Parameters<Ops["run"]>[0]) => Effect.gen(function*() {
  const caller = yield* RequestAuthority
  return yield* ops.run(request, caller.writer, caller.rule)
})

/**
 * HOW MANY EDIT PRESSES A ROW REMEMBERS THE ANSWERS OF. A press is sent again
 * within one reconnection, and what can be waiting on one is small: a tab's
 * editor sends one edit at a time and a gesture of several sends them in turn
 * (`@olai/web`'s `client/writes.ts`), so a tab has one edit, a few at most,
 * cut by a reconnect. Sixty-four is every edit a dozen tabs could have in
 * flight on one row when their connections go, several times over, and a
 * press is a few hundred bytes.
 */
export const EDIT_PRESSES_KEPT = 64

/**
 * ONE ROW'S `edit.apply`, keeping the press rule (`@olai/plugin-api`'s
 * `pressMemory`): an edit sent again with the press it was first sent with is
 * answered with the first one's own answer, waiting for it if it is still
 * being written, and is written once. The write runs on the ROW'S scope, the
 * activation that called this, not on the call: a call cut after the write was
 * made leaves it to finish, and the answer is remembered for the call made
 * again. The memory is this closure's, and the row's activation is its owner:
 * switching the row off ends the scope, every write still running on it, and
 * the memory with them.
 *
 * An edit with no press (an older page, the MCP door, an agent) is applied
 * exactly as it was before presses existed.
 */
export const editPresses = (
  apply: (edit: Edit) => Effect.Effect<Applied, OpFailure>,
): Effect.Effect<(input: PressedEdit) => Effect.Effect<Applied, OpFailure>, never, Scope.Scope> =>
  Effect.gen(function*() {
    const scope = yield* Effect.scope
    const pressed = pressMemory<Applied, OpFailure>(
      EDIT_PRESSES_KEPT,
      (work) => Effect.asVoid(Effect.forkIn(work, scope)),
    )
    return (input) => input.press === undefined ? apply(input) : pressed(input.press, apply(input))
  })
