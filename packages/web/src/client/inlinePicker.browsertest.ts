/**
 * The open/shut machine both chat pickers run on (`./inlinePicker.ts`), as its
 * transitions and as what it hands the dismissal.
 *
 * Under the browser condition, because every case is a press followed by a
 * read of what the picker is up over: on a server-resolved Solid the state
 * signal's write is never visible to the read after it, so a toggle would be
 * asserted against the value it started from (`justfile`'s `test` leg). Each
 * press is `flush`ed, which is what a real one gets from the frame it happens
 * in.
 *
 * ## WHY THE DISMISSAL IS STUBBED
 *
 * What the picker hands over is exactly the wiring the two call sites used to
 * spell twice, and a stub is the only way to read it back. So the module is
 * replaced before the subject is loaded.
 *
 * The stub is safe because nothing else in this package imports `./dismiss.ts`
 * from a test — the day something does, it would get this one, and this comment
 * is where to start.
 *
 * ## AND WHAT IS STILL NOT HERE
 *
 * The GESTURES themselves, because the module that listens for them is the one
 * stubbed out above: what a pointer press outside the list does is
 * `./dismiss.ts`'s own, and nothing here loads it. They are pinned where they
 * can happen, in a browser:
 * `packages/plugins/chat/e2e/features/the_agent.feature` holds the three ways
 * out of the conversations list, and `features/dismiss_stack.feature` holds
 * which panel a gesture is for.
 *
 * Nothing here asks what a picker LOOKS like. The classes, the anchoring and the
 * rows are the call sites' and are not this module's to have an opinion about.
 */

import { expect, mock, test } from "bun:test"
import { createRoot, createSignal, flush, getOwner, type Owner, runWithOwner } from "solid-js"

import type { Dismissable } from "./dismiss.ts"
import type { InlinePicker, PickerSeat, PickerState } from "./inlinePicker.ts"

/** What the picker last handed the dismissal — the accessors it would answer a
 *  gesture with, and the shutting it would do. */
let wired: Dismissable | undefined

mock.module("./dismiss.ts", () => ({
  dismissOn: (on: Dismissable): void => {
    wired = on
  },
}))

// AFTER the stub, and that is the whole reason this import is dynamic: a static
// one is evaluated before anything in this file runs, and would load the real
// module first.
const { createInlinePicker } = await import("./inlinePicker.ts")

/** A drawing of the list, the way the `<Show>` inside a component makes one:
 *  under the picker's owner, so it goes with the picker, and droppable on its
 *  own, which is the `<Show>` letting the list go. `bind` is what the list's
 *  `ref` is handed. */
interface Drawing {
  readonly bind: (el: HTMLElement) => void
  readonly drop: () => void
}

/** An owner, because the state behind the list is a signal and Solid wants one.
 *  It is disposed at the end of every case, which is also what runs the
 *  cleanups the disposal case is about — and the case's own body runs OUTSIDE
 *  it, because a press, and a ref landing on an element, are imperative work
 *  rather than anything a component body does. */
const withPicker = <T>(
  opening: () => T,
  run: (
    picker: InlinePicker<T>,
    dismissal: Dismissable,
    dispose: () => void,
    draw: () => Drawing,
  ) => void,
  seat?: PickerSeat<T>,
  /** The caller's "what it is up over has gone", when the case is about one. */
  stale?: (over: T) => boolean,
): void => {
  // Cleared first, so a case reads the dismissal THIS picker wired and never
  // the one before it.
  wired = undefined
  const { picker, owner, dispose } = createRoot((dispose) => ({
    picker: createInlinePicker({ opening, stale }, seat),
    owner: getOwner() as Owner,
    dispose,
  }))
  const dismissal = wired
  if (dismissal === undefined) throw new Error("the picker wired no dismissal")
  const draw = (): Drawing =>
    runWithOwner(owner, () => createRoot((drop) => ({ bind: picker.listRef(), drop })))
  try {
    run(picker, dismissal, dispose, draw)
  } finally {
    dispose()
  }
}

/** A control that counts the times the caret was handed back to it. Not an
 *  element: `focus()` is the whole of what this module asks of a trigger, and a
 *  DOM to hold one is exactly what this resolution has not got. */
const control = (): { readonly el: HTMLElement; readonly focused: () => number } => {
  let focused = 0
  return {
    el: { focus: () => { focused += 1 } } as unknown as HTMLElement,
    focused: () => focused,
  }
}

/** A stand-in for the list's own box, for the same reason. */
const box = (): HTMLElement => ({}) as HTMLElement

test("it rests SHUT, and a shut picker is up over nothing", () => {
  withPicker(() => "", (picker) => {
    expect(picker.open()).toBe(false)
    // The whole point of the union: there is no payload to read while it is
    // down, so there is none to read STALE.
    expect(picker.showing()).toBeUndefined()
  })
})

test("a press puts it up over what `opening` answers", () => {
  withPicker(() => "start here", (picker) => {
    picker.toggle()
    flush()
    expect(picker.open()).toBe(true)
    expect(picker.showing()).toBe("start here")
  })
})

test("shutting cannot leave anything behind", () => {
  // The bug the one signal exists against: a list reopened still narrowed by
  // what somebody typed at it a conversation ago.
  withPicker(() => "", (picker) => {
    picker.toggle()
    flush()
    picker.show("what was typed")
    flush()
    picker.shut()
    flush()
    expect(picker.open()).toBe(false)
    expect(picker.showing()).toBeUndefined()
    picker.toggle()
    flush()
    expect(picker.showing()).toBe("")
  })
})

test("`opening` is asked at every press, not once", () => {
  // Which is what makes the fresh payload above a fact about the list a reader
  // sees rather than about the first time they opened it — and it is the door
  // the conversations picker starts its ask through.
  let presses = 0
  withPicker(() => ++presses, (picker) => {
    picker.toggle()
    flush()
    expect(picker.showing()).toBe(1)
    picker.toggle()
    flush()
    picker.toggle()
    flush()
    expect(picker.showing()).toBe(2)
  })
})

test("showing something again replaces what it is up over", () => {
  withPicker(() => "", (picker) => {
    picker.toggle()
    flush()
    picker.show("a")
    picker.show("b")
    flush()
    expect(picker.showing()).toBe("b")
    expect(picker.open()).toBe(true)
  })
})

test("a press that CLOSES hands the caret back to the trigger", () => {
  // A press of the trigger while the list is up is a dismissal a keyboard can
  // reach, and no dismissal can see it: it lands on the trigger, which is inside
  // as far as `./dismiss.ts` is concerned.
  withPicker(() => "", (picker) => {
    const trigger = control()
    picker.setTrigger(trigger.el)
    picker.toggle()
    flush()
    expect(trigger.focused()).toBe(0)
    picker.toggle()
    flush()
    expect(trigger.focused()).toBe(1)
  })
})

test("...and `shut` on its own does not touch the caret", () => {
  // Where the caret goes is the caller's, and there are only two callers: the
  // dismissal, which hands it back for the key and leaves it alone for the
  // press, and the trigger above. A row picked out of the list shuts it without
  // moving anybody's focus.
  withPicker(() => "", (picker) => {
    const trigger = control()
    picker.setTrigger(trigger.el)
    picker.toggle()
    flush()
    picker.shut()
    flush()
    expect(trigger.focused()).toBe(0)
  })
})

test("`focusTrigger` is the caret handed back for a take", () => {
  // The dismissal's own rule reaches only Escape and the trigger's press: a
  // row TAKEN with a key is neither, and after the list went with the press
  // the caret sat on `<body>`. The caller asks the picker — the element is
  // the picker's (`setTrigger` is where it was told), which is the whole
  // contract.
  withPicker(() => "", (picker) => {
    const trigger = control()
    picker.setTrigger(trigger.el)
    picker.toggle()
    flush()
    picker.shut()
    flush()
    expect(trigger.focused()).toBe(0)
    picker.focusTrigger()
    expect(trigger.focused()).toBe(1)
  })
})

test("a picker with no trigger yet still opens and shuts", () => {
  // A ref is called when its element attaches, and a toggle is reachable before
  // that has happened — which must not be the throw that takes the panel with
  // it.
  withPicker(() => "", (picker) => {
    picker.toggle()
    flush()
    picker.toggle()
    flush()
    expect(picker.open()).toBe(false)
  })
})

test("the list's element is the picker's own to hand out, while it is on the page", () => {
  // A caller that must act on the LIST ITSELF — scrolling one of its rows
  // back on view — reads the element through the picker: the picker's is the
  // only keeping of it, which it needs for its THE dismissal's root in the
  // first place.
  withPicker(() => "", (picker, _dismissal, _dispose, draw) => {
    expect(picker.list()).toBeUndefined()
    const el = box()
    draw().bind(el)
    flush()
    expect(picker.list()).toBe(el)
  })
})

test("a list the <Show> lets go of is undefined again while the picker is shut", () => {
  // The contract's "undefined while shut": the drawing is what knows the list
  // left the page, so the shut picker holds no detached box and answers a
  // gesture with nothing rather than with an element that is gone.
  withPicker(() => "", (picker, dismissal, _dispose, draw) => {
    picker.toggle()
    const drawing = draw()
    const el = box()
    drawing.bind(el)
    flush()
    expect(picker.list()).toBe(el)
    picker.toggle()
    drawing.drop()
    flush()
    expect(picker.open()).toBe(false)
    expect(picker.list()).toBeUndefined()
    expect(dismissal.root()).toBeUndefined()
    // ...and the next opening's drawing hands over its own element.
    picker.toggle()
    const again = box()
    draw().bind(again)
    flush()
    expect(picker.list()).toBe(again)
  })
})

test("a drawing dropped before it settled leaves the picker holding no box", () => {
  // The ref lands before the drawing settles. The box is a record, not state,
  // so the drawing's own teardown forgets it, and that writes nothing Solid
  // would report (the preload fails the test on any diagnostic).
  withPicker(() => "", (picker, dismissal, _dispose, draw) => {
    picker.toggle()
    const drawing = draw()
    drawing.bind(box())
    drawing.drop()
    flush()
    expect(picker.list()).toBeUndefined()
    expect(dismissal.root()).toBeUndefined()
  })
})

test("BOTH ROOTS go to the dismissal: the list, and the trigger that is not in it", () => {
  // The bug this half exists against: the list is a sibling of the button rather
  // than a child of it, so a click-away told only about the list reads a press
  // of the trigger as a press outside — shutting on the pointerdown and reopened
  // by that same press's click.
  withPicker(() => "", (picker, dismissal, _dispose, draw) => {
    const trigger = control()
    const list = box()
    picker.setTrigger(trigger.el)
    draw().bind(list)
    flush()
    expect(dismissal.root()).toBe(list)
    expect(dismissal.trigger?.()).toBe(trigger.el)
  })
})

test("the dismissal listens only while the list is up, and its shutting is the picker's", () => {
  withPicker(() => "typed", (picker, dismissal) => {
    expect(dismissal.open()).toBe(false)
    picker.toggle()
    flush()
    expect(dismissal.open()).toBe(true)
    // What `dismiss` means here is the same `shut` a press means, payload and
    // all — the caret it does or does not hand back is the dismissal's own.
    dismissal.dismiss()
    flush()
    expect(picker.open()).toBe(false)
    expect(picker.showing()).toBeUndefined()
  })
})

test("a list that has gone is one the dismissal is no longer told about", () => {
  // The disposal: the drawing is owned under the picker's owner, as the
  // `<Show>` is in a component, so the picker going takes the drawing and its
  // forgetting with it. Solid never calls a ref with `undefined`, so what says
  // the list is gone is that lifetime ending. Without it a disposed picker
  // keeps its detached box and answers a gesture with an element that is no
  // longer on the page.
  withPicker(() => "", (picker, dismissal, dispose, draw) => {
    draw().bind(box())
    flush()
    expect(dismissal.root()).toBeDefined()
    dispose()
    flush()
    expect(dismissal.root()).toBeUndefined()
  })
})

test("a SEAT keeps the list up across the component that drew it", () => {
  // The claim the seat exists for, and it is a product one: a panel rebuilt by
  // a frame of its own — a restart's refusal, a roster that empties for a beat
  // — must not come back with a list the reader opened shut under the pointer.
  // So the fact lives in the caller's holder, and the SECOND picker to use that
  // holder finds it up over the payload the first one opened it with.
  let state: PickerState<string> = { _tag: "shut" }
  const seat: PickerSeat<string> = {
    read: () => state,
    write: (up) => { state = up },
  }
  withPicker(() => "the query", (first) => {
    first.toggle()
    expect(first.showing()).toBe("the query")
  }, seat)
  // ...a new owner, and a new picker in it: the frame is gone, the fact is not.
  withPicker(() => "a fresh ask", (second) => {
    expect(second.open()).toBe(true)
    // The payload travels WHOLE, so a kept list is up over what it was up over
    // rather than over whatever this frame would have asked.
    expect(second.showing()).toBe("the query")
    second.shut()
    expect(second.showing()).toBeUndefined()
  }, seat)
})

test("a list up over something that has GONE is shut, without anybody shutting it", () => {
  // The effect this affordance replaced: a scope that read `showing()` and
  // called `shut()` was writing the signal it had just read.
  const [idle, setIdle] = createSignal(true)
  withPicker(() => "the session", (picker) => {
    picker.toggle()
    flush()
    expect(picker.open()).toBe(true)
    setIdle(false)
    flush()
    expect(picker.open()).toBe(false)
    expect(picker.showing()).toBeUndefined()
  }, undefined, () => !idle())
})

test("...and it STAYS shut when the staleness goes away", () => {
  // The latch, which is the whole reason this is not a plain derivation: a
  // turn ends and the agent is idle again, and a menu nobody is looking at
  // must not come back up over a press made before it started.
  const [idle, setIdle] = createSignal(true)
  withPicker(() => "the session", (picker) => {
    picker.toggle()
    flush()
    setIdle(false)
    flush()
    setIdle(true)
    flush()
    expect(picker.open()).toBe(false)
    // ...and the way back is the ordinary one: a press, over a payload asked
    // for afresh.
    picker.toggle()
    flush()
    expect(picker.open()).toBe(true)
    expect(picker.showing()).toBe("the session")
  }, undefined, () => !idle())
})

test("the latch is the OPENING's, so the next one is judged on its own", () => {
  // A payload that was stale when it was taken down says nothing about the
  // next one: `stale` is asked again at the press, over what that press
  // opened the list with.
  const [over, setOver] = createSignal("the old session")
  withPicker(() => over(), (picker) => {
    picker.toggle()
    flush()
    expect(picker.open()).toBe(false)
    setOver("a fresh session")
    flush()
    picker.toggle()
    flush()
    expect(picker.showing()).toBe("a fresh session")
  }, undefined, (at) => at === "the old session")
})
