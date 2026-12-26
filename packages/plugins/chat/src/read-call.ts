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
 *   - WHAT IS WORTH FOLDING UNDER IT, which for a call of olai's own is what
 *     was ASKED and never the answer again: the reply is drawn by the owning
 *     plugin's own face, and a fold repeating it says the same thing twice. The
 *     conversation's default fold is the call's input AND its output together
 *     (`@kolu/acp-client`'s `detailOf`, which leaves the output out only for a
 *     call it was TOLD olai owns, and the harness builds its agent without
 *     that advertisement). So the fold of an owned call is written here, on
 *     every frame, because the harness's own `detail` is applied before this
 *     reading and would otherwise bring the answer back.
 *
 * OWNERSHIP MAY ARRIVE AFTER THE ARGUMENTS. A frame can carry a call's input
 * before anything says whose the call is, and the frames that do say carry no
 * input. So a frame that carries an input and no output is held as the call's
 * fold even while nobody owns the call — it is exactly the fold the
 * conversation draws for that frame anyway, so a row nobody ever owns reads the
 * same — and the owned frames after it fold that. It is never held over a
 * call's panes: a reading replaces the one before it, and the panes are what a
 * later empty pane list must still find to withdraw them.
 *
 * ONE CASE STAYS LOST, and no wire this reads sends it: a pane list that is not
 * empty, arriving between the arguments and the ownership, replaces the held
 * arguments, and the owned frames then fold the engine's own detail.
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
export type Advertising = ((server: string, tool: string) => Advertised | null) | undefined

export const readCall = (
  frame: ToolFrame,
  held: RowPatch<ChatEntry, "tool"> | undefined,
  advertised: Advertising,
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
  const reply = ours === null || frame.mcp.length !== 1 ? undefined : frame.answer as Json
  const named = frame.called === undefined ? {} : { untilNamed: { called: frame.called } }
  // HOW THIS CALL'S QUESTION REACHES A PERSON — the one thing olai reads off a
  // frame for a call that is NOT one of its own: the agent's built-in "ask the
  // human" tool belongs to no plugin here, and the row it would draw sits
  // directly above the form it opened (`./wire/members.ts`'s
  // `ToolEntry.asksThroughForm`). So it is written on both arms below.
  const asking = frame.asksThroughForm === true ? { asksThroughForm: true as const } : undefined
  if (ours === null) {
    const arming = frame.input !== undefined && frame.input !== null
        && (frame.answer === undefined || frame.answer === null)
        && held?.terminals === undefined
      ? { detail: JSON.stringify(frame.input, null, 2) }
      : undefined
    const extra = arming === undefined && asking === undefined ? undefined : { ...arming, ...asking }
    return extra === undefined && frame.called === undefined
      ? undefined
      : { ...(extra === undefined ? {} : { extra }), ...named }
  }
  // THE INPUT ALONE, as the agent wrote it — or what this call was last read
  // as, for a frame that carries no input.
  const asked = frame.input === undefined || frame.input === null
    ? held?.detail
    : JSON.stringify(frame.input, null, 2)
  return {
    extra: {
      // THE NAME OLAI GIVES IT, which arrives with the ownership and replaces
      // the engine's raw label exactly once.
      text: ours.title,
      ...(ours.owner === undefined ? {} : { row: ours.owner }),
      ...(reply === undefined ? {} : { reply }),
      ...(asked === undefined ? {} : { detail: asked }),
      ...asking,
    },
    ...named,
  }
}
