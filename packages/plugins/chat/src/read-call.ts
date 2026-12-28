/**
 * WHAT A TOOL CALL IS, AS OLAI READS IT — the product's half of the row, and
 * the only thing about a call that is not the protocol's. The harness hands
 * each frame of a call here with what this returned for that call last
 * (`held`), and copies what comes back onto the row
 * (`@kolu/acp-harness`'s `HarnessOptions.readCall`).
 *
 * A PURE FUNCTION of the frame, what was held and what olai advertises, so the
 * readings a call goes through are a sequence a unit test can replay
 * (`./read-call.test.ts`).
 *
 * WHAT IT ANSWERS:
 *
 *   - the agent's own PANES for a `terminal/*` call, which arrive as a frame
 *     carrying nothing else. They are the call's own output as it runs, so they
 *     are the row's and nobody else's. An EMPTY list for a call that never had
 *     a pane says nothing — the client reports one for every frame whose
 *     content names no terminal — so it is not answered, and what this call
 *     was last read as stays held.
 *   - WHAT OLAI ADVERTISES THE CALL AS. A frame is one row however many calls
 *     it made, so the row is composed rather than picked: a frame that ran
 *     three of olai's tools is three advertised titles on one line, and a row
 *     that showed the first of them would be claiming the other two did not
 *     happen. The OWNER is taken only where they agree — two plugins' tools in
 *     one frame is one row that is not either of theirs — and the REPLY is
 *     single-call only: which of three calls one answer belongs to is not said
 *     anywhere.
 *   - the ENGINE'S OWN SPELLING of the call, which is `untilNamed`'s whole
 *     reason: it is taken while the row has no name and never again, so the
 *     friendly title that arrives with the ownership cannot be overwritten by
 *     the raw label repeating itself.
 *   - THAT OLAI DRAWS THE ANSWER (`drawsAnswer`), said on exactly the frames
 *     that write a `reply`: one call of olai's own, with an answer. The owning
 *     plugin's face draws that reply, so the fold under the row is left the
 *     arguments alone. The fold itself is kolu's, worked out on every write
 *     from the arguments and the answer it keeps (`@kolu/acp-harness`'s
 *     `Transcript.tool`), so this writes no `detail`. It is never said for a
 *     frame that ran several of olai's tools: no reply is drawn there, and an
 *     answer left out of the fold would then show nowhere.
 *
 * WHOSE A CALL IS is decided here and nowhere else. It may be said on a later
 * frame than the arguments; kolu keeps each half of the call until a frame
 * states it again, so a frame between them (a pane list, a live update) loses
 * nothing, and the saying applies to the call from then on.
 *
 * `held` is read for one thing: whether a pane was drawn, so an empty pane
 * list after it withdraws it and one for a call that never had a pane says
 * nothing.
 *
 * A call nothing recognised and nothing armed answers nothing at all, which is
 * what lets a background task's own report stay a report rather than minting a
 * card for a call nobody made.
 */
import type { RowPatch, ToolFrame, ToolReading } from "@kolu/acp-harness"
import type { Advertised } from "@olai/plugin-api/services"
import type { ChatEntry } from "olai-plugin-chat/wire"

import type { Json } from "./json.ts"

/** What olai advertises one of its own tools as, or `null` for a tool that is
 *  not one of olai's — the composition root's lookup, handed through. */
export type Advertising = (server: string, tool: string) => Advertised | null

export const readCall = (
  frame: ToolFrame,
  held: RowPatch<ChatEntry, "tool"> | undefined,
  advertised: Advertising | undefined,
): ToolReading<ChatEntry> | undefined => {
  if (frame.terminals !== undefined) {
    return frame.terminals.length === 0 && held?.terminals === undefined
      ? undefined
      : { extra: { terminals: frame.terminals } }
  }
  const owned = frame.mcp.map((one) => advertised?.(one.server, one.tool) ?? null)
  const ours = owned.length > 0 && owned.every((one) => one !== null)
    ? {
      title: [...new Set(owned.map((one) => one!.title))].join(" · "),
      owner: new Set(owned.map((one) => one!.owner)).size === 1 ? owned[0]!.owner : undefined,
    }
    : null
  // ONE CALL OF OLAI'S, WITH AN ANSWER: the only reply olai draws, and so the
  // only answer it tells kolu to leave out of the fold. An arming frame's
  // answer is absent or `null`, which is no answer.
  const reply = ours === null || frame.mcp.length !== 1 || frame.answer === undefined || frame.answer === null
    ? undefined
    : frame.answer as Json
  const named = frame.called === undefined ? {} : { untilNamed: { called: frame.called } }
  // HOW THIS CALL'S QUESTION REACHES A PERSON — the one thing olai reads off a
  // frame for a call that is NOT one of its own: the agent's built-in "ask the
  // human" tool belongs to no plugin here, and the row it would draw sits
  // directly above the form it opened (`./wire/members.ts`'s
  // `ToolEntry.asksThroughForm`). So it is written on both arms below.
  const asking = frame.asksThroughForm === true ? { asksThroughForm: true as const } : undefined
  if (ours === null) {
    return asking === undefined && frame.called === undefined
      ? undefined
      : { ...(asking === undefined ? {} : { extra: asking }), ...named }
  }
  return {
    extra: {
      // THE NAME OLAI GIVES IT, which arrives with the ownership and replaces
      // the engine's raw label exactly once.
      text: ours.title,
      ...(ours.owner === undefined ? {} : { row: ours.owner }),
      ...(reply === undefined ? {} : { reply }),
      ...asking,
    },
    ...named,
    ...(reply === undefined ? {} : { drawsAnswer: true as const }),
  }
}
