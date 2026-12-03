import { expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"
import { createMessageDraft, createMessageMemory, keepMessage } from "./message-draft.ts"

test("two readers share words while other conversations stay independent, including after remount", () => {
  const memory = createMessageMemory()
  let stop = () => {}
  const first = createRoot(dispose => { stop = dispose; return createMessageDraft(() => "one", memory) })
  first.setDraft("timber")
  flush()
  const view = createRoot(dispose => ({
    second: createMessageDraft(() => "one", memory),
    other: createMessageDraft(() => "two", memory),
    dispose,
  }))
  try {
    expect(view.second.draft()).toBe("timber")
    view.second.setDraft("oak")
    flush()
    expect(first.draft()).toBe("oak")
    expect(view.other.draft()).toBe("")
    stop()
    const remount = createRoot(dispose => ({ draft: createMessageDraft(() => "one", memory), dispose }))
    try {
      expect(remount.draft.draft()).toBe("oak")
    } finally { remount.dispose() }
  } finally { view.dispose() }
})

test("a delayed refusal restores into its own conversation alongside newer words", () => {
  const [key, setKey] = createSignal<string | null>(null)
  const view = createRoot(dispose => ({ draft: createMessageDraft(key, createMessageMemory()), dispose }))
  const draft = view.draft
  try {
    draft.setDraft("queued during opening")
    setKey("one")
    flush()
    expect(draft.draft()).toBe("queued during opening")
    const recover = draft.recover()
    draft.setDraft("")
    setKey("two")
    flush()
    draft.setDraft("other")
    recover()
    flush()
    expect(draft.draft()).toBe("other")
    expect(draft.retry()).toBe(false)
    setKey("one")
    flush()
    expect(draft.draft()).toBe("queued during opening")
    expect(draft.retry()).toBe(true)
    draft.setRetry(false)
    flush()
    expect(draft.retry()).toBe(false)
  } finally { view.dispose() }
})

test("a page's opening gesture transfers newer words and recovers a refused first send", () => {
  const memory = createMessageMemory()
  keepMessage(memory, "one", "words typed while opening")
  flush()
  const view = createRoot(dispose => ({ draft: createMessageDraft(() => "one", memory), dispose }))
  try {
    expect(view.draft.draft()).toBe("words typed while opening")
    expect(view.draft.retry()).toBe(false)
    keepMessage(memory, "one", "the refused first message", true)
    flush()
    expect(view.draft.draft()).toBe("the refused first message\nwords typed while opening")
    expect(view.draft.retry()).toBe(true)
  } finally { view.dispose() }
})
