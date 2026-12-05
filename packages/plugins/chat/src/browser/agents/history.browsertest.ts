/**
 * The history list's openness, as the activation owns it (`./history.ts`): the
 * same owner and the same lifetime as `./folding.ts`'s fold.
 *
 * WHAT IS PINNED HERE is the half a unit test can pin — that the fact lives in
 * the holder and not in the frame that read it, so a panel rebuilt by a roster
 * answer comes back with the list the reader opened still up. That a REMOUNT
 * actually happens on the frame in question is the browser's to say, and
 * `the_agent.feature`'s "A stored conversation refused after restart can be
 * retried" holds it.
 */
import { expect, test } from "bun:test"
import { createRoot, flush } from "solid-js"

import { createHistory, historySeat, holdHistory } from "./history.ts"

test("a node's seat keeps what the frame that wrote it could not", () => {
  const history = createHistory()
  const seat = history.seat("pane-1", "door-live")
  expect(seat.read()).toEqual({ _tag: "shut" })
  seat.write({ _tag: "open", over: true })
  flush()
  // ...the SAME node, read again: a second History in a rebuilt panel asks its
  // own seat and hears the reader's press.
  expect(history.seat("pane-1", "door-live").read()).toEqual({ _tag: "open", over: true })
  // ...and shutting is the reader's too, and it sticks.
  seat.write({ _tag: "shut" })
  flush()
  expect(history.seat("pane-1", "door-live").read()).toEqual({ _tag: "shut" })
})

test("one node's history is not another's", () => {
  const history = createHistory()
  history.seat("pane-1", "door-live").write({ _tag: "open", over: true })
  flush()
  expect(history.seat("pane-1", "kitchen").read()).toEqual({ _tag: "shut" })
})

/** THE DEFECT THIS KEY EXISTS FOR: one node's conversation is drawn in its
 *  row's fold and on its own page at the same time, and the fold stays mounted
 *  in the tab behind. With one fact per node both pickers were up at once, and
 *  the hidden one answered the dismissal a press on the front list's row made
 *  — shutting the row out from under the press (`./History.tsx`). */
test("one node's history in two panes is two lists", () => {
  const history = createHistory()
  history.seat("pane-2", "door-live").write({ _tag: "open", over: true })
  flush()
  expect(history.seat("pane-1", "door-live").read()).toEqual({ _tag: "shut" })
  expect(history.seat("pane-2", "door-live").read()).toEqual({ _tag: "open", over: true })
  // ...and shutting the one does not shut the other.
  history.seat("pane-1", "door-live").write({ _tag: "open", over: true })
  history.seat("pane-2", "door-live").write({ _tag: "shut" })
  flush()
  expect(history.seat("pane-1", "door-live").read()).toEqual({ _tag: "open", over: true })
})

test("the door answers the activation that holds it, and a seat with none at all", () => {
  // The activation owns the History; installing it is a write, so the hold is
  // made outside the body that made it.
  const activation = createRoot(dispose => ({ history: createHistory(), dispose }))
  const release = holdHistory(activation.history)
  flush()
  try {
    const held = historySeat(() => "pane-1", () => "door-live")
    held.write({ _tag: "open", over: true })
    flush()
    expect(historySeat(() => "pane-1", () => "door-live").read()).toEqual({ _tag: "open", over: true })
    release()
    flush()
    // No activation, no memory — and a picker that still works, which is what
    // the absent arm is for rather than a throw inside a render.
    const none = historySeat(() => "pane-1", () => "door-live")
    expect(none.read()).toEqual({ _tag: "shut" })
    none.write({ _tag: "open", over: true })
    flush()
    expect(none.read()).toEqual({ _tag: "shut" })
  } finally {
    release()
    activation.dispose()
  }
})

test("a rebuilt activation starts shut", () => {
  const activation = createRoot(dispose => ({ history: createHistory(), dispose }))
  const rebuilt = createRoot(dispose => ({ history: createHistory(), dispose }))
  const first = holdHistory(activation.history)
  let second: (() => void) | undefined
  flush()
  try {
    historySeat(() => "pane-1", () => "door-live").write({ _tag: "open", over: true })
    flush()
    second = holdHistory(rebuilt.history)
    flush()
    expect(historySeat(() => "pane-1", () => "door-live").read()).toEqual({ _tag: "shut" })
  } finally {
    first()
    second?.()
    rebuilt.dispose()
    activation.dispose()
  }
})
