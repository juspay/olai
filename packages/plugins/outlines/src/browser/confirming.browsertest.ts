/**
 * A confirm's three states, and the moves between them (`./confirming.ts`).
 *
 * Under the browser condition, because every case below is a write followed by
 * a read and the DISARM — an armed question going away when its subject moves
 * — is a Solid effect: on a server-resolved Solid the writes would never be
 * visible and the effect would never run, so the whole file would pass having
 * observed nothing (`justfile`'s `test` leg). The end-to-end reading of the
 * disarm is `dragdrop_multiselect.feature`'s "The question does not outlive the
 * rows it is about" — the scenario that caught the comparison-instead-of-a-
 * watch spelling this module tried on its way here.
 *
 * The reason the module exists at all is `./saying.ts`'s: the rule was written
 * inside the selection bar, found there as a bug, and then needed a second time
 * by the Trash's `Empty trash`.
 */

import { expect, test } from "bun:test"
import { createRoot, createSignal, flush } from "solid-js"

import { type Confirming, createConfirming } from "@olai/web/client/confirming.ts"

/** An owner, because the state behind the question is a signal and Solid wants
 *  one — and the body runs OUTSIDE it, because a write in an owned scope is
 *  refused and because that is where a press really comes from. */
const withConfirming = (
  run: (confirm: Confirming) => void,
  subject: () => unknown = () => "unchanging",
): void => {
  const { confirm, dispose } = createRoot((dispose) => ({
    confirm: createConfirming(subject),
    dispose,
  }))
  try {
    run(confirm)
  } finally {
    dispose()
  }
}

test("it rests OFFERED — a control nobody has pressed is not asking anything", () => {
  withConfirming((confirm) => {
    expect(confirm.where()).toBe("offered")
  })
})

test("asking raises the question, and dropping it writes nothing", () => {
  // `drop` is what `Cancel` sends, and the whole of what it does is put the
  // control back — the caller's verb is never reached.
  withConfirming((confirm) => {
    confirm.ask()
    flush()
    expect(confirm.where()).toBe("asking")
    confirm.drop()
    flush()
    expect(confirm.where()).toBe("offered")
  })
})

test("a write in flight is its OWN state, not a flag beside the question", () => {
  // Which is the whole reason this is one value: `asking && working` is a
  // combination two booleans can spell and nothing means, and a reader would
  // have to hold both to know what is on screen.
  withConfirming((confirm) => {
    confirm.ask()
    confirm.begin()
    flush()
    expect(confirm.where()).toBe("working")
    confirm.done()
    flush()
    expect(confirm.where()).toBe("offered")
  })
})

test("going ahead does not need the question first — the caller owns the verb", () => {
  // `begin` is reachable from `offered` on purpose: what this module holds is
  // where the control IS, never a protocol the caller has to walk in order.
  withConfirming((confirm) => {
    confirm.begin()
    flush()
    expect(confirm.where()).toBe("working")
  })
})

test("a subject that MOVES disarms the question under it", () => {
  // The rule the module exists for, reachable here for the first time: the
  // effect runs under this condition. A subject that left and came back is
  // still a subject that moved — which is why what disarms is the watch and
  // not a comparison of the value.
  const [picked, setPicked] = createSignal("one row")
  withConfirming((confirm) => {
    confirm.ask()
    flush()
    expect(confirm.where()).toBe("asking")
    setPicked("")
    flush()
    expect(confirm.where()).toBe("offered")
    // ...and a write in flight is not a question, so it survives the frame
    // that usually changes the subject.
    confirm.begin()
    flush()
    setPicked("one row")
    flush()
    expect(confirm.where()).toBe("working")
  }, picked)
})
