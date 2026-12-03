/**
 * Empty drafts at one place: the parked ones first (Enter Enter Enter), then
 * the live caret if it is here. Tree and StartLine both draw this, so there
 * is one wiring of NewRow rather than two that can disagree about blur,
 * resume, or which input takes the caret.
 *
 * Parked inputs do not take focus; clicking one resumes it.
 */

import { createMemo, For, Show } from "solid-js"

import type { Ghost, Pending } from "./draft.ts"
import { useEditor } from "./editing.tsx"
import { NewRow } from "./NewRow.tsx"
import { keyHandler } from "./RowEditor.tsx"

/** Nothing standing here — one value, shared, for the reason the completion's
 *  own empty list is one value (`../complete/completing.tsx`). */
const NO_DRAFTS: ReadonlyArray<Ghost> = []

export function Ghosts(props: {
  readonly parked: ReadonlyArray<Pending>
  readonly live: Ghost | undefined
  /** The outline the new lines land in — what a wikilink typed in one is
   *  looked up from. */
  readonly from?: string
}) {
  // One keyed list preserves the input when its slot changes from parked to
  // active. Removing from one list and adding to another loses browser focus.
  //
  // A PARKED blank is a ghost too, and its address is the one thing the two
  // have to agree about: the slot it minted (`./draft.ts`'s `Ghost`). That is
  // what makes this list's KEY the same key either side of a landing.
  const drafts = createMemo(() => {
    const live = props.live
    const parked = props.parked
    // ONE empty list, not a fresh one per run: a seat that holds the caret and
    // no parked blanks is the answer on every frame of ordinary typing, and a
    // new-but-equal array there wakes the list for a question nobody asked
    // (Solid says so, UNSTABLE_MEMO_OUTPUT).
    if (live === undefined && parked.length === 0) return NO_DRAFTS
    const kept = parked
      .filter((draft) => live === undefined || draft.slot !== live.slot)
      .map((draft): Ghost => ({ draft, slot: draft.slot }))
    return live === undefined ? kept : [...kept, live]
  })
  return (
    <For each={drafts()} keyed={(line) => line.slot}>
      {(line) => (
        // The slot, settled HERE and handed on as a plain value: the row below
        // keeps it for its blur, which fires as the row unmounts — so it may
        // not be a reading, and a reading taken in that body could never
        // update anyway (Solid's STRICT_READ_UNTRACKED). The list is keyed by
        // this very slot, so another slot is another row.
        <Show when={line().slot} keyed>
          {(slot) => (
            <GhostRow
              line={line()}
              slot={slot}
              active={props.live?.slot === line().slot}
              from={props.from}
            />
          )}
        </Show>
      )}
    </For>
  )
}

/** The slot is a plain value the list settled (above): a blur fires as this
 *  row unmounts (Enter spent the draft, a mirror took its place), and reading
 *  the `<For>` accessor then is the stale-value throw. */
function GhostRow(props: {
  readonly line: Ghost
  readonly slot: string
  readonly active?: boolean
  readonly from?: string | undefined
}) {
  const editor = useEditor()
  const slot = props.slot
  return (
    <NewRow
      line={props.line}
      active={props.active}
      from={props.from}
      onActivate={props.active === false ? () => editor.resume(slot) : undefined}
      onParkedInput={(text) => editor.typeParked(slot, text)}
      onInput={editor.type}
      onKey={keyHandler("line", editor.press)}
      onBlur={(left) => editor.blur({ row: slot, field: "new" }, left)}
    />
  )
}
