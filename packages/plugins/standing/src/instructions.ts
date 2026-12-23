/**
 * THE INSTRUCTIONS, READ OFF ONE REVISION — every row that carries
 * `standing-when`, with what the plugin needs to know about it.
 *
 * An instruction is a regular row, not in the Trash and not in `_olai/`, with
 * a `standing-when` olai knows or does not. Its run rows are its children that
 * carry `standing-run`, newest first: a run adds its row as the instruction's
 * first child, so sibling order is the order they ran in, newest at the top.
 *
 * The plugin's own four keys are read by their KIND (`textDeclaredAs`), so a
 * vault that keeps them under words of its own is read the same way. The row's
 * chat is chat's two keys, read as chat writes them (`chat-agent-session`,
 * `chat-read-only`), because they are the facts this plugin refuses a press on.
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
  /** ...and what it says, or `undefined` for a rule olai does not know. */
  readonly rule: When | undefined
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

/** Every instruction in this revision, in corpus order. */
export const instructionsIn = (reading: Pick<Reading, "claims" | "derived">): ReadonlyArray<Instruction> => {
  const derived: Derived = reading.derived
  const declarations = declarationsOf(derived, ownKinds)
  const found: Array<Instruction> = []
  for (const located of derived.nodes) {
    if (!isRegular(located)) continue
    const node = located.node
    const said = textDeclaredAs(declarations, node, WHEN_KEY)
    if (said === undefined) continue
    if (isTrashed(reading.claims, located.file) || inOlaiDir(located.file)) continue
    const children = derived.children.get(node.id) ?? []
    const runs: Array<RunRow> = []
    for (const child of children) {
      if (!isRegular(child)) continue
      const state = textDeclaredAs(declarations, child.node, RUN_KEY)
      if (state !== undefined && isRunState(state)) runs.push({ id: child.node.id, state })
    }
    const tie = customText(node, SESSION_KEY)
    const on = textDeclaredAs(declarations, node, ON_KEY)?.trim()
    const keeps = customText(node, READ_ONLY_KEY)?.trim()
    found.push({
      id: node.id,
      title: node.title,
      file: located.file,
      said,
      rule: parseWhen(said),
      on: on === undefined || on === "" ? undefined : on,
      ran: instantOf(textDeclaredAs(declarations, node, RAN_KEY)),
      chat: tie === undefined ? null : sessionIn(tie),
      keeps: keeps === undefined || keeps === "" ? undefined : keeps,
      first: children[0]?.node.id,
      runs,
    })
  }
  return found
}
