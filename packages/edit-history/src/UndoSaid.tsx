/**
 * What ⌘Z just did, when it has something to say.
 *
 * Every other thing a write says is drawn under the row it was typed in
 * (`./RowEditor.tsx`'s `DraftSaid`), and an undo cannot be: it is pressed with
 * no draft open — the chord is dead in one — so there is no editor to hang a
 * line under, and the row a refusal is ABOUT may be somewhere else on the page,
 * or gone, which is often exactly why the undo was refused.
 *
 * So it is drawn where the reader is looking rather than where the row is:
 * pinned under the header, over the page, in the same two moods as a draft's
 * line — the alarm tone for a refusal (the reason a key did nothing) and the
 * muted one for a remark about something that happened. It does not fade on a
 * timer: the next ⌘Z clears it, and a message that vanished on its own would
 * be a refusal a person can miss by looking away, which is the thing the
 * error rule is about.
 */
import { TESTID } from "@olai/edit-history/testids.ts"
import { Show } from "solid-js"

import { LAYER } from "@olai/web/client/layer.ts"

import { SaidLine } from "@olai/web/client/SaidLine.tsx"
import type { Said } from "@olai/web/client/saying.ts"

export function UndoSaid(props: { readonly said: Said | null }) {
  return (
    <Show when={props.said}>
      {(said) => (
        // Pointer-events off: it sits over the page, and a line of text is not
        // a thing to click — whatever is under it stays reachable.
        <div
          class={`pointer-events-none fixed inset-x-0 top-[var(--height-header)] ${LAYER.chrome} flex justify-center px-4`}
        >
          {/* The BORDER is toned here rather than in the line, and it is the
              one thing this surface adds: it is the only one of the five that
              draws a BOX over the page, so the mood has an edge to colour.
              What the mood MEANS — the words' colour, the announcement — is
              `../SaidLine.tsx`'s, once, for all five. */}
          <SaidLine
            said={said()}
            class={["mt-2 max-w-lg rounded-surface border bg-paper px-3 py-1.5 text-body leading-snug shadow-raised", {
              "border-alarm": said().tone === "alarm",
              "border-rule": said().tone !== "alarm",
            }]}
            testid={TESTID.undoSaid}
          />
        </div>
      )}
    </Show>
  )
}
