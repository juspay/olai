/**
 * WHICH OPTION a question's preview box is showing, as one pure rule.
 *
 * An option may carry a preview: a mockup, a snippet, a comparison the agent
 * wrote to show what picking it means (`AskChoice.preview`, which kolu fills
 * from the Claude adapter's `_meta`). A field with any preview draws one box
 * under its options, and the box is on ONE option at a time:
 *
 *   1. while the question waits, the option that has focus — looking before
 *      picking;
 *   2. else the one picked last (`values`' last entry, which is the newest pick
 *      of a multi-select);
 *   3. else, while the question waits, the first option that has a preview, so
 *      a question with previews shows one before anything is touched.
 *
 * While the question waits the box is drawn whatever option it is on: an
 * option without a preview is still the one it names, and the box says it has
 * none, so the form keeps its shape (`AskControl.tsx` says why that matters).
 * The answer is `null` only for a field that has no box at all: one that is not
 * a `choice` or `choices`, or none of whose options has a preview, which draws
 * as it always did.
 *
 * A settled row (answered, dismissed, withdrawn) is a record with nothing in it
 * to press, so it shows only what was picked: focus on a disabled chip says
 * nothing about the answer, and a pick without a preview shows no box.
 */

import type { AskChoice, AskField } from "@kolu/acp/wire"

/** The option the box is on: whose (`value`, what a test names it by), what it
 *  is called, and its preview as the agent wrote it, or `null` for none. */
export interface AskPreview {
  readonly value: string
  readonly label: string
  readonly text: string | null
}

export const askPreview = (
  field: AskField,
  values: ReadonlyArray<string>,
  focused: string | null,
  waiting: boolean,
): AskPreview | null => {
  if (field.kind !== "choice" && field.kind !== "choices") return null
  const first = field.choices.find((choice) => choice.preview !== null)
  if (first === undefined) return null
  const choiceOf = (value: string | null | undefined): AskChoice | undefined =>
    value == null ? undefined : field.choices.find((choice) => choice.value === value)
  const shown = waiting
    ? choiceOf(focused) ?? choiceOf(values.at(-1)) ?? first
    : choiceOf(values.at(-1))
  if (shown === undefined || (!waiting && shown.preview === null)) return null
  return { value: shown.value, label: shown.label, text: shown.preview }
}
