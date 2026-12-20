/**
 * THE LAST TWO TURNS OF A HELD CHAT, as a reply is written into it — the one
 * reading the quick send box and a link's preview card both draw
 * (`./held-chat.ts`'s `heldTurns`).
 *
 * A streamed reply replaces the row it is written into on every chunk, and the
 * turns read every row's kind, so the reading re-runs per chunk while the rows
 * it names stay the same. Handed back as a fresh list each time, that is a
 * memo whose output never holds still, which Solid's development build names
 * (UNSTABLE_MEMO_OUTPUT) and the browser leg's judge fails — and an effect
 * over it, standing for the card's `<For>`, re-runs for nothing per chunk.
 *
 * UNDER THE BROWSER CONDITION, for `../settled.browsertest.ts`'s reason: the
 * server build never re-runs a memo, so this would pass having re-run nothing.
 */

import { expect, test } from "bun:test"
import { createEffect } from "solid-js"

import type { Chat } from "../chat/state.ts"
import { agentRow as agent, live, userRow as user } from "../chat/live.testlib.ts"
import { heldTurns } from "./held-chat.ts"

for (const spoken of [false, true]) {
  test(`a reply written chunk by chunk leaves the turns where they were${spoken ? ", spoken only" : ""}`, () => {
    let drawn = 0
    const chat = live((held) => {
      // Nothing older is on the server: the testlib's chat carries the rows only.
      const turns = heldTurns({ ...held, earlier: () => 0 } as Chat, spoken)
      // What the faces' `<For>` over the turns' keys is: an effect over them.
      createEffect(() => turns().keys, () => { drawn += 1 })
      return turns
    })
    chat.add("u1", user(1, "Which timber for the doors?"))
    chat.add("a1", agent(2, "Oak."))
    chat.add("u2", user(3, "And the frame?"))
    chat.add("a2", agent(4, "Ash"))
    const before = drawn
    for (const text of ["Ash, or", "Ash, or larch", "Ash, or larch if", "Ash, or larch if it is outside."]) {
      chat.token("a2", agent(4, text))
    }
    expect(chat.value()).toEqual({ keys: ["u1", "a1", "u2", "a2"], earlier: false })
    expect(drawn).toBe(before)
    chat.stop()
  })
}
