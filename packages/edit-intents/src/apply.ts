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
 * HOW MANY SETTLED EDIT PRESSES A ROW REMEMBERS THE ANSWERS OF, on top of the
 * presses whose writes are still running, which are never forgotten
 * (`@olai/plugin-api`'s `pressMemory`).
 *
 * The quantity that matters is not how many edits are in flight when a
 * connection goes: it is how many edits EVERY page makes to this row while one
 * page is away with an answer it never heard. Its repeat arrives when it is
 * back, and if the other pages made more pressed edits than this meanwhile,
 * the press has been forgotten and the edit is written a second time. 1024 is
 * a long day of typing in other tabs and devices; an agent's edits (MCP) carry
 * no press and take no room. The cost is one entry per edit, an id and the
 * answer it was given (the written row and its inverse), a few hundred bytes:
 * well under a megabyte per row.
 */
export const EDIT_PRESSES_KEPT = 1024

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
 * WHERE "ONCE" ENDS: within this memory and this activation. A repeat is
 * written again if its press was forgotten (more than
 * {@link EDIT_PRESSES_KEPT} other pressed edits to this row while its page was
 * away), or if the row was mounted again on the server in between, since a new
 * activation starts with an empty memory and a page whose connection was
 * replaced sends its waiting edit to it. Both need an answer lost on a dead
 * link and a second event before the page is back. The memory is not durable.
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
