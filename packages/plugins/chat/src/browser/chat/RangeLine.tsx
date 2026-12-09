/**
 * ONE RANGE OF A KEEPING PLUGIN'S MESSAGES, FOLDED TO A LINE — the newest
 * update's first line, how many earlier updates it stands for, and one press that
 * shows or hides the rows.
 *
 * The rule is {@link ./ranges.ts}'s; this file is only what it looks like. A
 * ground and an edge of the plugin's own rather than a person's bubble, because
 * nobody typed it — the same vocabulary `./Rang.tsx` uses for one message, one
 * step quieter: a range is a shelf of them, not a message.
 *
 * THE PRESS IS THE WHOLE LINE, unlike a `Rang` row. There is no reference in
 * the newest update's first line for a press to compete with — the plugin writes
 * it, and an update's opening line is plain — so the line can be one target and be
 * the disclosure a reader expects. `aria-expanded` says which way.
 *
 * A RANGE STILL WORKING SAYS SO, in the doing tone the panel uses for a turn:
 * a fold that hid a running update would look like the last one had finished, and
 * what a person wants from the line while they wait is exactly that.
 */
import { Show } from "solid-js"

import { TESTID } from "../../testids.ts"
import type { Range } from "./ranges.ts"

export function RangeLine(props: {
  readonly range: Range
  readonly open: boolean
  readonly running: () => boolean
  readonly toggle: () => void
}) {
  return (
    <div
      class="my-1 rounded-control border border-rule border-l-[3px] border-l-ink bg-desk/60 px-2 py-1 text-caption text-muted"
      data-testid={TESTID.chatRange}
      data-earlier={props.range.earlier}
      data-open={String(props.open)}
      data-running={String(props.running())}
      data-asking={String(props.range.asking)}
      data-entry-id={props.range.id}
    >
      <button
        type="button"
        class="flex w-full min-w-0 items-center gap-2 bg-transparent p-0 text-left text-body text-muted hover:text-ink"
        aria-expanded={props.open ? "true" : "false"}
        onClick={props.toggle}
      >
        <span aria-hidden="true" class={props.open ? "rotate-90 transition-transform" : "transition-transform"}>▸</span>
        <span class="min-w-0 flex-1 truncate">{props.range.said}</span>
        <Show when={props.range.earlier > 0}>
          <span class="whitespace-nowrap text-caption" data-testid={TESTID.chatRangeEarlier}>
            and {props.range.earlier} earlier
          </span>
        </Show>
        <Show when={props.range.asking} fallback={
          <Show when={props.running()}>
            <span class="whitespace-nowrap text-caption text-doing">Working…</span>
          </Show>
        }>
          <span class="whitespace-nowrap text-caption text-alarm" data-testid={TESTID.chatRangeAsking}>Waiting on you</span>
        </Show>
      </button>
    </div>
  )
}
