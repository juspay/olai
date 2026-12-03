import { createPreviews } from "./previews.ts"
import type { OpFailure } from "@olai/format"
import { createMessageMemory } from "./message-draft.ts"
import { createHoldingMemory } from "./holding.ts"
import type { Asked } from "./attention/asked.ts"
import { createContext, createSignal, onSettled, useContext, type Accessor } from "solid-js"
import { createArmed } from "./armed.ts"
import { createDrafts } from "./drafts.ts"
import { createFolds } from "./folds.ts"
import { createPreviewing } from "./previewing.ts"

/** A shared UI reads the live owner's value directly. Multiple page copies
 * may bind the same conversation; releasing one leaves the others intact. A
 * binding is its owner's setup: it is in once the owner has settled, and out
 * with the owner. */
const liveReading = <T,>(empty: T) => {
  const [owners, setOwners] = createSignal<ReadonlyArray<Accessor<T>>>([])
  return {
    value: () => owners().at(-1)?.() ?? empty,
    bind: (read: Accessor<T>) => {
      onSettled(() => {
        setOwners(before => [...before, read])
        return () => setOwners(before => before.filter(one => one !== read))
      })
    },
  }
}

/**
 * THE PRESSES A TAB HAS MADE AND NOT HEARD BACK ABOUT (`starting`), and the
 * boundary that ends them ({@link ConversationUI.taken}).
 *
 * A WRITABLE DERIVED over that boundary rather than a signal an effect zeroed.
 * The rule is the same one it always was — this tab's guess that a
 * conversation is opening lives only until the SERVER has a story of its own —
 * and the shape is what changed: the panel used to read the served status in
 * an effect and write this count from it, which is one of `./state.ts`'s own
 * `state` inputs written from the other, so every reader of both ran twice for
 * one server frame, the first time with the new status beside the stale count
 * (`EFFECT_RELAY_TEAR`). Derived, the forgetting lands in the frame that
 * caused it.
 */
export const createConversationUI = (previews = createPreviews()) => {
  /** Whether the server is saying anything other than `idle` about this
   *  conversation — bound by the panel that reads the cell (`./state.ts`), the
   *  way `uploadScope` is. Unbound it is `false`, which is what a UI with no
   *  reading can honestly say. */
  const taken = liveReading<boolean>(false)
  return {
    previews, uploadScope: liveReading<string | null>(null), taken,
    refused: createSignal<OpFailure | null>(null), starting: createSignal(() => { taken.value(); return 0 }), pendingSends: createSignal(0),
    // THE REVEAL IS A TICKET, not a flag: a reader spends it by remembering the
    // number it answered (`./Transcript.tsx`), so honouring a request is not a
    // write back into the value the request was read from.
    messages: createMessageMemory(), holding: createHoldingMemory(), armed: createArmed(), drafts: createDrafts(), folds: createFolds(), previewing: createPreviewing(), reveal: createSignal(0), question: liveReading<Asked | undefined>(undefined),
  }
}
export type ConversationUI = ReturnType<typeof createConversationUI>
const Context = createContext<ConversationUI>()
export const ConversationUIProvider = Context
export const useConversationUI = (): ConversationUI => useContext(Context)
