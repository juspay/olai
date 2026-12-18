/**
 * WHICH OPTION'S PREVIEW a question shows, as one pure rule.
 *
 * An option may carry a preview: a mockup, a snippet, a comparison the agent
 * wrote to show what picking it means (`AskChoice.preview`, which kolu fills
 * from the Claude adapter's `_meta`). A field shows at most ONE of them, under
 * its options:
 *
 *   1. while the question waits, the option that has keyboard focus — looking
 *      before picking;
 *   2. else the one picked last (`values`' last entry, which is the newest pick
 *      of a multi-select);
 *   3. else, while the question waits, the first option that has a preview, so
 *      a question with previews shows one before anything is touched.
 *
 * A settled row (answered, dismissed, withdrawn) is a record, so it shows only
 * what was picked: focus on a disabled chip says nothing about the answer.
 *
 * If the option the rule lands on has no preview, nothing is shown: another
 * option's preview beside the one you are on would read as this one's. Only
 * `choice` and `choices` fields have options, and a field none of whose
 * options has a preview lands on nothing, so it draws as it always did.
 */

import type { AskChoice, AskField } from "@kolu/acp/wire"

/** The preview a field shows: whose (`value`, what a test names it by), what
 *  that option is called, and the text exactly as the agent wrote it. */
export interface AskPreview {
  readonly value: string
  readonly label: string
  readonly text: string
}

export const askPreview = (
  field: AskField,
  values: ReadonlyArray<string>,
  focused: string | null,
  waiting: boolean,
): AskPreview | null => {
  if (field.kind !== "choice" && field.kind !== "choices") return null
  const choiceOf = (value: string | null | undefined): AskChoice | undefined =>
    value == null ? undefined : field.choices.find((choice) => choice.value === value)
  const shown = waiting
    ? choiceOf(focused)
      ?? choiceOf(values.at(-1))
      ?? field.choices.find((choice) => choice.preview !== null)
    : choiceOf(values.at(-1))
  return shown === undefined || shown.preview === null
    ? null
    : { value: shown.value, label: shown.label, text: shown.preview }
}
