/** Unsent words belong to a conversation in this tab. All its mounted
 * composers share the same draft; closing the last reader keeps the draft
 * without keeping a subscription. The chat activation owns this memory. */
import { createMemo, createSignal, type Accessor, type Signal } from "solid-js"

interface Draft {
  readonly retry: boolean
  readonly text: string
  readonly taken: ReadonlySet<string>
  readonly caret: number
  readonly dismissed: string | null
}
const empty = (): Draft => ({ retry: false, text: "", taken: new Set(), caret: 0, dismissed: null })
/** One conversation's unsent words. A WRITE NAMES ONE: a setter is handed the
 *  bin a caller inside an effect read in that effect's compute, and reads the
 *  current one itself where it is called at an event. */
export type MessageBin = Signal<Draft>
const bin = (): MessageBin => createSignal<Draft>(empty())
export const createMessageMemory = () => new Map<string, MessageBin>()

/** Where one conversation's words are filed: one spelling for every box. */
export const draftKeyOf = (to: { readonly agent: string; readonly session: string }): string =>
  JSON.stringify([to.agent, to.session])

/** A plain page's opening gesture can outlive its plain composer. Transfer
 * those words into the resulting conversation without mounting another Chat. */
export const keepMessage = (memory: ReturnType<typeof createMessageMemory>, key: string, text: string, retry = false) => {
  if (text === "") return
  let value = memory.get(key)
  if (value === undefined) { value = bin(); memory.set(key, value) }
  value[1](before => {
    const words = before.text === "" ? text : `${text}\n${before.text}`
    return { ...before, text: words, caret: words.length, retry: before.retry || retry }
  })
}

/** ONE CONVERSATION'S WORDS for a box that is not a composer — the palette's
 *  quick send, which shares them with the chat's own box because a draft
 *  belongs to the chat. `text` reads them, `set` replaces them, caret at the
 *  end. */
export const draftIn = (memory: ReturnType<typeof createMessageMemory>, to: { readonly agent: string; readonly session: string }) => {
  const key = draftKeyOf(to)
  let value = memory.get(key)
  if (value === undefined) { value = bin(); memory.set(key, value) }
  const held = value
  return {
    text: () => held[0]().text,
    set: (text: string) => held[1](before => before.text === text ? before : { ...before, text, caret: text.length }),
  }
}

const restored = (failed: Draft, current: Draft): Draft => {
  if (current.text === "") return { ...failed, retry: true }
  const text = failed.text === "" ? current.text : `${failed.text}\n${current.text}`
  return { retry: true, text, taken: new Set([...failed.taken, ...current.taken]), caret: text.length, dismissed: null }
}

export const createMessageDraft = (conversation: Accessor<string | null>, memory: ReturnType<typeof createMessageMemory>) => {
  const initial = bin()
  let previous = initial
  let first = true
  const current = createMemo(() => {
    const key = conversation()
    // A reconnect is not a change of conversation. Words typed before the
    // initial identity arrives belong to that first conversation.
    if (key === null) return previous
    let value = memory.get(key)
    if (value === undefined) {
      value = first ? initial : bin()
      memory.set(key, value)
    }
    first = false
    previous = value
    return value
  })
  /** WHICH BIN A WRITE LANDS IN is {@link current}, read where the write comes
   *  from. A listener, a handler and a timer read it at the event, which is a
   *  read nothing can follow and nothing needs to. The one write made from
   *  inside an effect is HANDED the bin that effect's own compute read
   *  (`./Composer.tsx`'s hand-back of a refused message), because an effect's
   *  second function is not a place to read from. No copy is kept: a copy
   *  written by an effect is a flush behind the memo that publishes it. */
  const field = <K extends keyof Draft>(key: K) =>
    (next: Draft[K] | ((before: Draft[K]) => Draft[K]), into: MessageBin = current()) => {
      let answer!: Draft[K]
      into[1](before => {
        answer = typeof next === "function" ? next(before[key]) : next
        return { ...before, [key]: answer }
      })
      return answer
    }
  const recover = () => {
    const owner = current()
    const failed = owner[0]()
    return () => owner[1](now => restored(failed, now))
  }
  return {
    draft: createMemo(() => current()[0]().text), setDraft: field("text"),
    retry: createMemo(() => current()[0]().retry), setRetry: field("retry"),
    taken: createMemo(() => current()[0]().taken), setTaken: field("taken"),
    caret: createMemo(() => current()[0]().caret), setCaret: field("caret"),
    dismissed: createMemo(() => current()[0]().dismissed), setDismissed: field("dismissed"),
    /** The bin a write would land in, for a caller that must read it in an
     *  effect's compute and hand it to a setter. */
    into: current,
    recover,
  }
}
