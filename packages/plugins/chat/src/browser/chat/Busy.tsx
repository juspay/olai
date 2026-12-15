/**
 * THE PANEL IS DOING SOMETHING — said where a person is looking, which is the
 * bottom of the transcript.
 *
 * The header has said this for a while ({@link ./Header.tsx}'s `working…`) and
 * it was not enough. That line lives in a two-line block of small mono chrome
 * beside a model name and a context readout, at the TOP of a panel whose
 * reader is at the BOTTOM — they have just pressed enter, so their eye is on
 * the box and the message above it. A turn that then produces nothing for
 * twenty seconds looks exactly like a turn that produced nothing at all, and
 * the one report that started this file was precisely that: *the row appears,
 * then nothing* (`https://github.com/juspay/oss.olai/blob/main/projects/olai/roadmap/bugs.olai`, `opencode-send-silent`).
 *
 * The composer's own border turns while a turn runs, and that is FOCUS styling
 * — it is the same border a click into the box draws — so it says "you are
 * typing here" to everybody who has ever used a text field, and cannot be
 * taught to say anything else.
 *
 * So: a strip between the last row and the box, in the flow rather than over
 * it, present exactly while the panel is busy and gone the instant it is not.
 *
 * ## Both kinds of busy, in one strip
 *
 * `booting` and `thinking` are one fact to a reader — *something is happening,
 * wait* — and two facts to the panel, and both used to be invisible down here.
 * A boot is the longer of the two now that choosing an agent starts a
 * subprocess, and it is the window a message sent into it goes quiet in
 * (`send-during-boot-doubles`), so it is the half most worth drawing.
 *
 * WHAT IT SAYS is not decided here. The DECISION — which of three things the
 * panel is busy with, and the one ordering that matters (a turn stopped on a
 * question is not the agent's move) — is {@link ./busy.ts}'s, because the header
 * asks the same question and two sites deriving one precedence from one cell
 * are two answers free to disagree. What is here is this face's WORDING of it,
 * which has a line to itself and so can name who.
 */

import { Show } from "solid-js"

import { TESTID } from "../../testids.ts"
import { type Busy as Doing, busyIn } from "./busy.ts"
import type { Holding } from "./holding.ts"
import { promisedIn } from "./mid-turn.ts"
import { LIVE_DOT } from "./live.ts"
import type { Chat } from "./state.ts"

/**
 * This face's WORDING of {@link ./busy.ts}'s decision.
 *
 * It has a line to itself under somebody's own message, so it names who — a
 * machine with two agents installed is one where *the agent* is a question, and
 * the answer is already on the cell. The header's copy of the same fact is two
 * words wide beside a model name and says the terse version.
 */
const saying = (doing: Doing): string => {
  if (doing.kind === "waiting") return "Waiting on your answer"
  if (doing.kind === "starting") {
    return doing.agent === null ? "Starting…" : `Starting ${doing.agent}…`
  }
  return doing.agent === null ? "Working…" : `${doing.agent} is working…`
}

/** The strip. Drawn between the transcript and the box (`../agents/Fold.tsx`)
 *  — except on a chat page on a desktop, whose status bar stands there and
 *  says the same thing beside the agent's controls (`../agents/AgentLine.tsx`). */
export function Busy(props: { readonly chat: Chat }) {
  const doing = () => {
    const busy = busyIn(props.chat.state())
    return busy === null ? null : saying(busy)
  }
  return (
    <Show when={doing()}>
      {(what) => (
        <div
          class="flex shrink-0 items-center gap-2 border-t border-rule px-3 py-1.5 text-label text-doing"
          data-testid={TESTID.chatBusy}
          aria-live="polite"
        >
          <span class={LIVE_DOT} aria-hidden="true" />
          <span class="truncate">{what()}</span>
        </div>
      )}
    </Show>
  )
}

/**
 * ONE STATUS LINE, in a page's pinned foot below `md`: what this strip says,
 * and what the composer's own note row would say under the box — a file being
 * attached, the promise that a message waits its turn — on the one line above
 * the box. A phone's foot is spent out of the only band a person reads, so a
 * turn makes it taller by this line and nothing else, and "Waiting on your
 * answer" is said here once rather than here and under the box.
 *
 * The parts keep the ids each wears where it is drawn on its own
 * (`chatBusy`, `chatWaiting`, `chatUploadProgress`, `chatQueues`), so what a
 * reader is told is the same fact by the same name wherever it is said.
 */
export function FootLine(props: { readonly chat: Chat; readonly holding: Holding }) {
  const busy = () => busyIn(props.chat.state())
  const promised = () => promisedIn(props.chat.state())
  const sending = () => props.holding.sending()
  return (
    <Show when={busy() !== null || sending() > 0 || promised()}>
      <div
        class="flex shrink-0 items-center gap-3 overflow-hidden whitespace-nowrap border-t border-rule px-3 py-1.5 text-label"
        data-testid={TESTID.chatFootLine}
        aria-live="polite"
      >
        <Show when={busy()}>{(doing) =>
          <span class="flex min-w-0 shrink items-center gap-2 text-doing" data-testid={TESTID.chatBusy}>
            <span class={LIVE_DOT} aria-hidden="true" />
            <span class="truncate" data-testid={doing().kind === "waiting" ? TESTID.chatWaiting : undefined}>{saying(doing())}</span>
          </span>
        }</Show>
        <Show when={sending() > 0}>
          <span class="shrink-0 tabular-nums text-caption text-muted" data-testid={TESTID.chatUploadProgress}>
            Attaching{sending() > 1 ? ` ${sending()}` : ""}… {props.holding.progress()}%
          </span>
        </Show>
        <Show when={promised()}>
          <span class="truncate text-caption text-muted" data-testid={TESTID.chatQueues}>Messages wait their turn</span>
        </Show>
      </div>
    </Show>
  )
}
