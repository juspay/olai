/**
 * `trackTyping` (`./thumb-owner.ts`): when the move away from a field is
 * published, across a press and every way a press ends.
 *
 * No DOM in this leg, so the window and document it listens on are bare
 * `EventTarget`s and the fields are stand-ins of the classes it asks about,
 * all put back after each row. What it published is read from the function
 * it is handed, as the changes a reader sees: the reading is a signal, and
 * the same answer twice is not a second publishing.
 */

import { afterEach, beforeEach, expect, test } from "bun:test"

import { PRESS_ENDS_ON_DOCUMENT, PRESS_ENDS_ON_WINDOW } from "@olai/web/client/after-gesture.ts"

import { trackTyping } from "./thumb-owner.ts"

const real = {
  window: globalThis.window,
  document: globalThis.document,
  textarea: globalThis.HTMLTextAreaElement,
  input: globalThis.HTMLInputElement,
  element: globalThis.HTMLElement,
}

class Element { isContentEditable = false }
class TextArea extends Element { readOnly = false; disabled = false }

let windowTarget: EventTarget
let documentTarget: EventTarget & { activeElement: Element | null }
const field = (): Element => new TextArea()
const button = (): Element => new Element()

beforeEach(() => {
  windowTarget = new EventTarget()
  documentTarget = Object.assign(new EventTarget(), { activeElement: null as Element | null })
  const stand = globalThis as unknown as Record<string, unknown>
  stand.window = windowTarget
  stand.document = documentTarget
  stand.HTMLElement = Element
  stand.HTMLTextAreaElement = TextArea
  stand.HTMLInputElement = class Input extends Element {}
})

afterEach(() => {
  globalThis.window = real.window
  globalThis.document = real.document
  globalThis.HTMLTextAreaElement = real.textarea
  globalThis.HTMLInputElement = real.input
  globalThis.HTMLElement = real.element
})

/** One turn of the microtask queue: where `focusout`'s answer is read. */
const tick = (): Promise<void> => new Promise((resolve) => queueMicrotask(resolve))
/** The next task: where a press that ended is answered. */
const task = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

/** What a step does. Each is followed by the reading it must leave. */
type Step =
  | "down"
  | "up"
  | "to field"
  | "to button"
  | "blur"
  | "tick"
  | "task"
  | "stop"
  | { end: string; on: "document" | "window" }

type Row = {
  name: string
  from: "field" | "button"
  steps: ReadonlyArray<readonly [Step, boolean]>
  /** Everything published after the first reading, in order. */
  published: ReadonlyArray<boolean>
}

/** A focus move as the browser sends it: `focusout` on the old element while
 *  `activeElement` already says where it went, then `focusin`. */
const move = (to: Element | null): void => {
  documentTarget.activeElement = to
  documentTarget.dispatchEvent(new Event("focusout"))
  if (to !== null) documentTarget.dispatchEvent(new Event("focusin"))
}

const takenAway = (end: Step): ReadonlyArray<readonly [Step, boolean]> => [
  ["down", true],
  ["to button", true],
  ["tick", true],
  [end, true],
  ["tick", true],
  ["task", false],
]

const ROWS: ReadonlyArray<Row> = [
  {
    name: "a press that takes the caret away is answered in the task after its mouseup",
    from: "field",
    steps: [
      ["down", true],
      ["to button", true],
      ["tick", true],
      ["up", true],
      ["tick", true],
      ["task", false],
    ],
    published: [false],
  },
  {
    name: "a press into a field is published at once",
    from: "button",
    steps: [
      ["down", false],
      ["to field", true],
      ["up", true],
      ["task", true],
    ],
    published: [true],
  },
  {
    name: "the focus moving to a button with no press (Tab) is published at once",
    from: "field",
    steps: [
      ["to button", false],
      ["tick", false],
    ],
    published: [false],
  },
  {
    name: "the focus leaving every field with no press (a blur) is published at once",
    from: "field",
    steps: [
      ["blur", true],
      ["tick", false],
    ],
    published: [false],
  },
  ...PRESS_ENDS_ON_DOCUMENT.map((end): Row => ({
    name: `a press that ends in the document's ${end}, with no mouseup, is answered in the task after it`,
    from: "field",
    steps: takenAway({ end, on: "document" }),
    published: [false],
  })),
  ...PRESS_ENDS_ON_WINDOW.map((end): Row => ({
    name: `a press that ends in the window's ${end}, with no mouseup, is answered in the task after it`,
    from: "field",
    steps: takenAway({ end, on: "window" }),
    published: [false],
  })),
  {
    name: "a second press before the first one's task is answered once, after the second",
    from: "field",
    steps: [
      ["down", true],
      ["to button", true],
      ["tick", true],
      ["up", true],
      ["down", true],
      ["task", true],
      ["up", true],
      ["task", false],
    ],
    published: [false],
  },
  {
    name: "withdrawn in mid-press, it says not typing and the press it was holding never publishes",
    from: "field",
    steps: [
      ["down", true],
      ["to button", true],
      ["tick", true],
      ["up", true],
      ["stop", false],
      ["task", false],
      ["to field", false],
      ["tick", false],
    ],
    published: [false],
  },
]

for (const row of ROWS) {
  test(row.name, async () => {
    documentTarget.activeElement = row.from === "field" ? field() : button()
    const seen: boolean[] = []
    const stop = trackTyping((typing) => { if (seen.at(-1) !== typing) seen.push(typing) })
    expect(seen).toEqual([row.from === "field"])
    for (const [step, typing] of row.steps) {
      if (step === "down") documentTarget.dispatchEvent(new Event("mousedown"))
      else if (step === "up") documentTarget.dispatchEvent(new Event("mouseup"))
      else if (step === "to field") move(field())
      else if (step === "to button") move(button())
      else if (step === "blur") move(null)
      else if (step === "tick") await tick()
      else if (step === "task") await task()
      else if (step === "stop") stop()
      else (step.on === "document" ? documentTarget : windowTarget).dispatchEvent(new Event(step.end))
      expect({ step, typing: seen.at(-1) }).toEqual({ step, typing })
    }
    expect(seen.slice(1)).toEqual([...row.published])
    stop()
  })
}
