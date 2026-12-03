/** Mutable draft state outlives a rebuild of its page; readers and DOM
 * listeners are recreated by the new editor. Sharing the queue also lets a
 * dispatched write settle before the remounted editor sends another one. */
import { moveMemory } from "../move/memory.ts"
import { createContext, useContext, createSignal } from "solid-js"
import type { Draft, Pending, Slot } from "./draft.ts"
import { selectionMemory } from "../select/memory.ts"
import { serial } from "./queue.ts"
import type { Anchor } from "@olai/surface"
import type { Route } from "olai-plugin-navigation/routes"

export interface EditorRange {
  readonly slot: Slot
  readonly start: number
  readonly end: number
  readonly direction: "forward" | "backward" | "none"
}

/** WHICH TOKEN Escape has shut, and the draft slot it was shut for — ONE
 *  value, so "a fresh edit offers again" is a thing this says rather than a
 *  write somebody has to remember to make. A slot that is not the one held
 *  reads as nothing dismissed. */
export interface Dismissed {
  readonly slot: Slot | undefined
  readonly token: string | null
}

let activation = 0

export const editorMemory = () => {
  const born = activation
  const queued = serial()
  const [draft, setDraftSignal] = createSignal<Draft | null>(null)
  /** THE DRAFT AS IT STANDS, a plain value beside the signal that publishes
   *  it — `@olai/ui-primitives/held.ts`'s own guard, for its reason. A
   *  setter's value reaches a read only after the flush, and the two readers
   *  that ask at SETUP are asking about this instant: the editor, remade over
   *  a draft that was already standing, and a row's input, made by the very
   *  handler that opened it. A signal read there answers the frame before and
   *  can never update again (Solid's STRICT_READ_UNTRACKED). */
  let standing: Draft | null = null
  const setDraft = (next: Draft | null): Draft | null => {
    standing = next
    return setDraftSignal(next)
  }
  const [ghosts, setGhosts] = createSignal<ReadonlyArray<Pending>>([])
  const caretReaders = new Set<() => void>()
  let caretQueued = false
  const requestCaret = () => {
    if (caretQueued) return
    caretQueued = true
    queueMicrotask(() => { caretQueued = false; for (const take of caretReaders) take() })
  }
  const onCaret = (take: () => void) => { caretReaders.add(take); return () => { caretReaders.delete(take) } }
  const [resuming, setResuming] = createSignal<string | null>(null)
  const [placements, setPlacements] = createSignal<ReadonlyMap<string, Anchor>>(new Map())
  let slots = 0
  return {
    range: undefined as EditorRange | undefined,
    completion: createSignal<Dismissed>({ slot: undefined, token: null }),
    draft, setDraft, draftNow: () => standing, ghosts, setGhosts, requestCaret, onCaret, resuming, setResuming, placements, setPlacements,
    mintSlot: () => `d${++slots}`,
    enqueue: (step: () => unknown) => queued(() => born === activation ? step() : undefined),
    selection: selectionMemory(),
    moving: moveMemory(),
  }
}
export type EditorMemory = ReturnType<typeof editorMemory>

export const clearEditorMemory = (): void => { activation++ }

const Context = createContext<EditorMemory | null>(null)
export const EditorMemoryProvider = Context
export const useEditorMemory = (): EditorMemory => useContext(Context) ?? editorMemory()

export const resetEditorMemory = (memory: EditorMemory): void => {
  memory.setDraft(null)
  memory.completion[1]({ slot: undefined, token: null })
  memory.setGhosts([])
  memory.setPlacements(new Map())
  memory.setResuming(null)
  memory.range = undefined
  memory.selection.keys[1](new Set<string>())
  memory.selection.anchor[1](null)
  memory.selection.focus[1](null)
  memory.selection.said[1](null)
  memory.moving.standing[1](null)
  memory.moving.query[1]("")
  memory.moving.judging[1](null)
}
