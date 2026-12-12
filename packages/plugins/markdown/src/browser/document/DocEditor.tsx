/**
 * A document, being written: the page's edit mode.
 *
 * WHAT IS EDITED IS THE SOURCE. Everywhere in this app what you type is the
 * source and the rendering comes back the moment you leave (website/docs/editing.md),
 * and a document is the biggest instance of that trade rather than an
 * exception to it: a textarea holding the file verbatim is honest about what a
 * `.md` is, and a structured editor over it is a different product (the
 * kitchen-sink WYSIWYG this item's scope rules out).
 *
 * THE MODE IS DECLARED, WHICH IS WHY LEAVING IT IS TOO. A note's editor is
 * entered by a click and left by clicking away, and commits on blur, because
 * one line is a small claim. A document's is entered by a verb — Edit — so it
 * is left by one: Save commits (⌘Enter is its chord, on the editor's own
 * element, the row editors' rule), Cancel abandons (Escape, likewise), and a
 * stray click elsewhere does neither, because a whole file written on a blur
 * nobody meant is a write nobody asked for. There is no idle commit for the
 * same reason at the other end: a document mid-edit is often half a sentence,
 * and a timer that committed it would publish the half to every open tab.
 *
 * THE DRAFT IS NOT A CLAIM ABOUT THE FILE — the client's one standing rule.
 * While this editor is open the file on disk goes on being served, an
 * external edit reaches the rendered page in every OTHER tab, and this tab's
 * draft sits untouched over it. What keeps that honest is `was`: the commit
 * sends what this editor READ, so a file that moved refuses the write in the
 * ops layer's own words, the draft is kept, and nothing anyone typed —
 * here or in vim — is silently lost. The refusal then has two doors out, and
 * both are the person's: re-derive (copy what you need, Cancel, reopen), or
 * OVERWRITE, an explicit second verb that sends no `was` and means exactly
 * what it says. The drift is also said BEFORE the refusal can happen — a line
 * appears the moment the served text stops matching what this editor read —
 * so save-time is never the first anyone hears of a conflict.
 */
import { TESTID } from "olai-plugin-markdown/testids"
import { createMemo, onSettled, Show } from "solid-js"

import { useHistory } from "../history.ts"
import { Refused } from "@olai/web/client/Refused.tsx"

import { applying } from "../writes.ts"
import type { DocumentDraft } from "./drafts.ts"

export function DocEditor(props: {
  readonly file: string
  /** The text as SERVED, live — what the wire says the file holds right now,
   *  which is how this editor can see the disk move underneath it. */
  readonly served: string
  /** Leave the editor, whichever door: a commit that landed, or a Cancel. */
  readonly onDone: (draft: DocumentDraft) => void
  readonly onNudge: (text: string | null) => void
  readonly draft: DocumentDraft
}) {
  const undo = useHistory()
  /** What this editor READ when it opened — the `was` every guarded commit
   *  sends, and the baseline drift is measured against.
   *
   *  The draft is read WHERE it is used — this memo, the commit below, the
   *  box and its verbs — rather than taken apart at the top of the body. The
   *  prop is the page's own `editor.draft(…)`, so a body that unwraps it
   *  reads it once and holds whatever the first frame had. */
  const drifted = createMemo(() => props.served !== props.draft.base)

  const commit = async (guarded: boolean): Promise<void> => {
    const draft = props.draft
    if (draft.busy()) return
    // Nothing changed: leaving is the whole of what Save means, and a write
    // that would change nothing sends nothing — the draft rule, at file size.
    if (guarded && draft.text() === draft.base) {
      props.onDone(draft)
      return
    }
    draft.setBusy(true)
    try {
      const outcome = await applying(
        {
          verb: "doc",
          file: props.file,
          text: draft.text(),
          ...(guarded ? { was: draft.base } : {}),
        },
        undo.record,
      )
      if (outcome?.tone === "alarm") {
        // Refused: the draft is kept and the reason is the ops layer's own —
        // which for this editor is nearly always the file having moved.
        draft.setSaid(outcome.text)
        return
      }
      props.onNudge(outcome?.tone === "aside" ? outcome.text : null)
      props.onDone(draft)
    } finally {
      draft.setBusy(false)
    }
  }

  let editor: HTMLTextAreaElement | undefined
  /** A paste is the one edit whose redo the browser may mislay. Chromium 156
   *  redoes a select-all paste in a textarea whose value ends with a newline as
   *  an empty field; 149 redoes the pasted text. The editor is the only one that
   *  knows what its paste replaced and what it produced, so a redo of that paste
   *  puts the pasted text back, whatever the browser's history held. A browser
   *  that redoes it correctly is left alone, and nothing is ever claimed for an
   *  edit that was not a paste. */
  let paste: { readonly before: string; readonly after: string } | undefined
  /** What the last `beforeinput` announced: what the browser means to do, and —
   *  for a paste — the text it is about to replace, read before it does. */
  let announced: { readonly intent: string; readonly before: string | undefined } | undefined
  onSettled(() => {
    // The body arrives independently of navigation. By then the user may
    // already be typing the next filename (or another field); mounting this
    // editor must not redirect their next key into the document instead.
    if (document.activeElement?.matches("input, textarea, [contenteditable=true]")) return
    editor?.focus()
  })

  return (
    <div class="flex flex-col gap-2">
      <Show when={drifted() && props.draft.said() === null}>
        <p
          class="m-0 rounded-control border border-alarm/60 bg-paper px-3 py-1.5 text-body leading-snug text-alarm"
          data-testid={TESTID.documentDrifted}
          role="status"
        >
          This file changed while you were editing. Your text is safe here, and
          Save won't overwrite the change.
        </p>
      </Show>

      <textarea
        ref={editor}
        class="min-h-[60vh] w-full resize-y rounded-control border border-rule bg-panel p-3 font-mono text-body leading-relaxed text-ink outline-none focus:border-accent"
        data-testid={TESTID.documentEditor}
        aria-label={`Edit ${props.file}`}
        spellcheck="false"
        value={props.draft.text()}
        onBeforeInput={(event) => {
          // What the browser means to do, before it does it: a redo is only
          // recognisable here, and this is the last moment the field holds the
          // text a paste is about to replace.
          announced = {
            intent: event.inputType,
            before: event.inputType === "insertFromPaste" ? event.currentTarget.value : undefined,
          }
        }}
        onInput={(event) => {
          const field = event.currentTarget
          const intent = announced?.intent ?? event.inputType
          const replaced = announced?.before
          announced = undefined
          const redone = intent === "historyRedo" ? paste : undefined
          // A redo that restored something the paste never produced — Chromium
          // 156's empty field for a select-all paste into a value ending in a
          // newline — gets the pasted text put back, caret after it.
          const restored = redone !== undefined && field.value !== redone.after ? redone.after : undefined
          if (restored !== undefined) {
            field.value = restored
            field.setSelectionRange(restored.length, restored.length)
          }
          const text = restored ?? field.value
          if (intent === "insertFromPaste") {
            // Without a `beforeinput` there is no reading of what the paste
            // replaced, and a paste equal to its own result cannot be undone
            // into anything else anyway.
            paste = { before: replaced ?? text, after: text }
          } else if (intent === "historyUndo") {
            // Armed while an undo lands on the text the paste replaced; an undo
            // that went past the paste leaves nothing to put back.
            if (paste !== undefined && text !== paste.before) paste = undefined
          } else paste = undefined
          props.draft.setText(text)
          // Whatever the last write said was about the text this replaces.
          props.draft.setSaid(null)
        }}
        onKeyDown={(event) => {
          // The row editors' rule: bare keys and their chords are matched on
          // the editor's own element, never on the window.
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault()
            void commit(true)
          }
          if (event.key === "Escape") {
            event.preventDefault()
            props.onDone(props.draft)
          }
        }}
      />

      <Refused said={props.draft.said()} testid={TESTID.documentSaid} />

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="cursor-pointer rounded-control border border-rule bg-panel px-3 py-1 text-body font-semibold text-ink hover:bg-rule/60"
          data-testid={TESTID.documentSave}
          onClick={() => void commit(true)}
        >
          Save
        </button>
        <button
          type="button"
          class="cursor-pointer rounded-control border-0 bg-transparent px-2 py-1 text-body text-muted hover:text-ink"
          data-testid={TESTID.documentCancel}
          onClick={() => props.onDone(props.draft)}
        >
          Cancel
        </button>
        {/* The explicit second verb, and only after the refusal has been read:
            a write with no `was`, meaning exactly what it says. */}
        <Show when={props.draft.said() !== null && drifted()}>
          <button
            type="button"
            class="cursor-pointer rounded-control border border-alarm/60 bg-transparent px-2 py-1 text-body text-alarm hover:bg-alarm/10"
            data-testid={TESTID.documentOverwrite}
            onClick={() => void commit(false)}
          >
            Overwrite anyway
          </button>
        </Show>
      </div>
    </div>
  )
}
