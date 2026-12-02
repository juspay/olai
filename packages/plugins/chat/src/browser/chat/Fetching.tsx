/**
 * THE WAIT BEFORE A CONVERSATION — one quiet line while the agent downloads
 * plugin fetches the agent it is about to open on, and then while that copy
 * is checked.
 *
 * TWO FACES, ONE LINE, because the same wait is seen from two places and a
 * person who pressed one of them must read the same words:
 *
 *   - the PANEL's, drawn over its own branch rather than inside the
 *     transcript, because the conversation has not opened yet — there is
 *     nothing to put a row in, and the face below is whichever of the two the
 *     panel happens to be showing ({@link Fetching}, read off
 *     `olai-plugin-chat/wire`'s `ChatState.fetching`);
 *   - the OUTLINE ROW's, beside the *Start an agent* pill that is still the
 *     only thing on screen while the press waits ({@link
 *     ../agents/Standing.tsx}, read off the engine's own
 *     `AgentChoice.fetching`).
 *
 * Nothing here guesses at progress: `detail` is Nix's own latest line about
 * this download, drawn after the sentence when there is one and left out when
 * there is not.
 *
 * QUIET, and not an alarm: a download that is going is not something wrong.
 * What goes wrong clears this and is said where the press can see it — the
 * panel's `ChatState.trouble` (`./Transcript.tsx`), and the row's own
 * `chatStartTrouble` line (`../agents/Standing.tsx`).
 */
import { Show } from "solid-js"

import type { FetchStep } from "olai-plugin-chat/wire"

import { TESTID } from "../../testids.ts"
import type { Chat } from "./state.ts"

/** The paint of a line that is a wait rather than news. The caller adds where
 *  it sits, which is the one thing the two differ about. */
const QUIET_LINE = "m-0 shrink-0 truncate text-label text-muted"

/**
 * The words themselves, with the agent's name in them — `agent` is the NODE
 * this wait belongs to where there is one, so a scenario (and a reader with
 * two rows waiting) can tell which press is which.
 */
export function FetchingLine(props: {
  readonly name: string
  readonly fetching: FetchStep
  readonly agent?: string
  readonly class?: string
}) {
  return <p class={`${QUIET_LINE} ${props.class ?? ""}`}
    data-testid={TESTID.chatFetching} data-step={props.fetching.step} data-agent={props.agent}>
    <Show when={props.fetching.step === "downloading"}
      fallback={`Checking that ${props.name} answers…`}>
      {`Downloading ${props.name}…`}
      <Show when={props.fetching.detail}>{(detail) => <span class="ml-2">{detail()}</span>}</Show>
    </Show>
  </p>
}

/** The panel's own, for the conversation this panel is opening. */
export function Fetching(props: { readonly chat: Chat }) {
  return <Show when={props.chat.state().fetching}>{(fetching) =>
    <FetchingLine name={fetching().name} fetching={fetching()} class="border-t border-rule px-3 py-1.5" />
  }</Show>
}
