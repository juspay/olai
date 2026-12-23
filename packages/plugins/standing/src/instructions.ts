/**
 * THE INSTRUCTIONS, READ OFF ONE REVISION — every row that carries
 * `standing-when`, with what the plugin needs to know about it.
 *
 * An instruction is a regular row, not in the Trash and not in `_olai/`, with
 * a `standing-when`; its kind admits only a rule that parses, so every one
 * read here has a rule olai knows. Its run rows are its children that
 * carry `standing-run`, newest first: a run adds its row as the instruction's
 * first child, so sibling order is the order they ran in, newest at the top.
 *
 * `standing-when` is read by its KIND (`textDeclaredAs`), so a vault may keep
 * its rule under a word of its own. The switch, the cursor and a run's state
 * are read under EXACTLY the keys `./policy.ts` reserves, with no declaration
 * and no other spelling meaning them: an agent that declared an alias, or
 * wrote `Standing-On`, would otherwise switch an instruction on through a key
 * the write door does not reserve. The row's chat is chat's two keys, read as
 * chat writes them (`chat-agent-session`, `chat-read-only`).
 *
 * Pure over the reading.
 */
import {
  customText,
  declarationsOf,
  type Derived,
  inOlaiDir,
  isRegular,
  isTrashed,
  type PropDeclarations,
  type Reading,
  sessionIn,
  textDeclaredAs,
} from "@olai/format"

import { isRunState, ON_KEY, ownKinds, RAN_KEY, type RunState, RUN_KEY, WHEN_KEY } from "./kinds.ts"
import { parseWhen, type When } from "./when.ts"

/** Chat's tie and its read-only mark, as chat writes them on a row. */
export const SESSION_KEY = "chat-agent-session"
export const READ_ONLY_KEY = "chat-read-only"

/** One row a run left. */
export interface RunRow {
  readonly id: string
  readonly state: RunState
}

export interface Instruction {
  readonly id: string
  readonly title: string
  readonly file: string
  /** The rule as written. */
  readonly said: string
  /** ...and what it says. */
  readonly rule: When
  /** The computer it is on, or `undefined` while it is off. */
  readonly on: string | undefined
  /** The due instant last handled (ms), or `undefined` when absent or
   *  unreadable. */
  readonly ran: number | undefined
  /** The row's chat, or `null` for a row with none. */
  readonly chat: { readonly engine: string; readonly session: string | null } | null
  /** Whose read-only chat it is (`chat-read-only`'s plugin), or `undefined`
   *  for a chat that may change things. */
  readonly keeps: string | undefined
  /** Its first child's id: where a new run row goes in front of. */
  readonly first: string | undefined
  /** Its run rows, newest first. */
  readonly runs: ReadonlyArray<RunRow>
}

/** A cursor as olai writes it, or anything else `Date` reads as one instant. */
const instantOf = (text: string | undefined): number | undefined => {
  if (text === undefined) return undefined
  const at = Date.parse(text)
  return Number.isNaN(at) ? undefined : at
}

/** Whether the row's chat is this plugin's own read-only one. */
export const ownChat = (instruction: Instruction, keeps: string): boolean =>
  instruction.chat !== null && instruction.keeps === keeps

/** The instructions of one file of this revision, in line order. A run's row
 *  is its instruction's child, and a child lives in its parent's file. */
const instructionsOf = (reading: Pick<Reading, "claims" | "derived">, file: string, declarations: PropDeclarations): ReadonlyArray<Instruction> => {
  const derived: Derived = reading.derived
  if (isTrashed(reading.claims, file) || inOlaiDir(file)) return []
  const found: Array<Instruction> = []
  for (const located of derived.byFile.get(file) ?? []) {
    if (!isRegular(located)) continue
    const node = located.node
    const said = textDeclaredAs(declarations, node, WHEN_KEY)
    // The kind admits only a rule that parses, so a file holding another is
    // broken whole and never reaches here.
    const rule = said === undefined ? undefined : parseWhen(said)
    if (said === undefined || rule === undefined) continue
    const children = derived.children.get(node.id) ?? []
    const runs: Array<RunRow> = []
    for (const child of children) {
      if (!isRegular(child)) continue
      const state = customText(child.node, RUN_KEY)
      if (state !== undefined && isRunState(state)) runs.push({ id: child.node.id, state })
    }
    const tie = customText(node, SESSION_KEY)
    const on = customText(node, ON_KEY)?.trim()
    const keeps = customText(node, READ_ONLY_KEY)?.trim()
    found.push({
      id: node.id,
      title: node.title,
      file: located.file,
      said,
      rule,
      on: on === undefined || on === "" ? undefined : on,
      ran: instantOf(customText(node, RAN_KEY)),
      chat: tie === undefined ? null : sessionIn(tie),
      keeps: keeps === undefined || keeps === "" ? undefined : keeps,
      first: children[0]?.node.id,
      runs,
    })
  }
  return found
}

/** Every instruction in this revision, in corpus order. */
export const instructionsIn = (reading: Pick<Reading, "claims" | "derived">): ReadonlyArray<Instruction> => {
  const declarations = declarationsOf(reading.derived, ownKinds)
  return [...reading.derived.byFile.keys()].flatMap((file) => instructionsOf(reading, file, declarations))
}

/** A revision as the vault door hands it: the reading, and which files it
 *  re-read or dropped since the last one (`@olai/store`'s `Snapshot`). */
export interface Revision {
  readonly value: Pick<Reading, "claims" | "derived">
  readonly changed: ReadonlyArray<string>
  readonly removed: ReadonlyArray<string>
}

/**
 * THE INSTRUCTIONS, FOLLOWED REVISION BY REVISION — each file's held until a
 * revision names it, so a change to one outline re-reads that outline alone.
 * A change under `_olai/` (where a vault declares its keys and names its
 * Trash) re-reads every file. One per activation; `null` while nothing moved
 * for this plugin.
 */
export const followInstructions = () => {
  let held: Map<string, ReadonlyArray<Instruction>> | null = null
  return (revision: Revision): ReadonlyArray<Instruction> | null => {
    const { value } = revision
    const whole = held === null || [...revision.changed, ...revision.removed].some(inOlaiDir)
    const declarations = declarationsOf(value.derived, ownKinds)
    let moved = whole
    const next = new Map(whole ? [] : held ?? [])
    for (const file of revision.removed) if (next.delete(file)) moved = true
    for (const file of whole ? value.derived.byFile.keys() : revision.changed) {
      const found = instructionsOf(value, file, declarations)
      if (found.length > 0) {
        next.set(file, found)
        moved = true
      } else if (next.delete(file)) moved = true
    }
    if (!moved) return null
    // CORPUS ORDER, which is path order: the order the chips are listed in.
    held = new Map([...next].sort(([one], [two]) => one < two ? -1 : one > two ? 1 : 0))
    return [...held.values()].flat()
  }
}
