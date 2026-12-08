/**
 * MAIL'S LABEL TOOLS — seeing the mailbox's labels, making one, renaming or
 * recolouring one — over Google's Gmail tools (`list_labels`, `create_label`,
 * `update_label`).
 *
 * A label is one the mailbox already has, or one this file makes; nothing is
 * kept between calls beyond the list the mailbox holds. A rename or recolour
 * is sent once, and the list is read again when next needed.
 */

import { Effect, Schema } from "effect"

import { Refused } from "../calls.ts"
import { described, optional, own, refused } from "../service.ts"
import { CONTROL } from "./enclosures.ts"
import { ACCEPTS, gmail, isSystem, labels } from "./mailbox.ts"

/** Gmail's 21 contrast-safe colour tiles, named as a person would. */
const COLOURS = [
  "black", "dark_gray", "gray", "light_gray", "white", "red", "orange", "yellow", "green", "mint", "teal",
  "blue", "purple", "pink", "dark_red", "dark_orange", "dark_green", "dark_blue", "dark_purple", "dark_pink", "brown",
] as const

/** A label's name: at least one visible character, and no control characters. */
const labelName = (description: string) =>
  described(description).check(
    Schema.isPattern(/\S/),
    Schema.makeFilter((value: string) => !CONTROL.test(value), { expected: "a name with no control characters" }),
  )

export const labelTools = [
  own({
    name: "mail_labels",
    title: "List mail labels",
    description: "List every label in the mailbox: its id, the name Gmail shows, and whether Gmail made it (`SYSTEM`) or the person did (`USER`). Google's answer, as it came.",
    schema: Schema.Struct({}),
    mutates: false,
    call: (_input, context) => labels(context).read,
  }),
  own({
    name: "mail_label_create",
    title: "Make a mail label",
    description: "Make a label. A nested name such as `house/kitchen` makes its parent labels too. A name the mailbox already has, in any case, answers `created: false` and sends nothing.",
    schema: Schema.Struct({
      name: labelName("The label's name as Gmail shows it, such as `paid` or `house/kitchen`."),
      ...refused("color", "colorPreset", "messageListVisibility", "labelListVisibility", "autoCreateParentLabels"),
    }),
    mutates: true,
    call: (input, context) =>
      Effect.gen(function*() {
        const book = labels(context)
        yield* book.read
        const existing = book.list()?.find((one) => one.name.toLowerCase() === input.name.toLowerCase())
        if (existing !== undefined) {
          return { created: false, labelId: existing.id, name: existing.name, ...optional("labelType", existing.type) }
        }
        const made = yield* gmail(context, "create_label", { displayName: input.name }, ACCEPTS.create)
        book.forget()
        return { created: true, ...made }
      }),
  }),
  own({
    name: "mail_label_update",
    title: "Rename or recolour a mail label",
    description: "Rename a label the person made, give it one of Gmail's colour tiles, or both. The mail carrying it keeps it. A system label cannot be changed; a name another label holds is refused before anything is sent.",
    schema: Schema.Struct({
      label: described("The label's name as Gmail shows it, or its id from google_mail_labels.").check(Schema.isMinLength(1)),
      name: Schema.optionalKey(labelName("The new name as Gmail will show it.")),
      colour: Schema.optionalKey(Schema.Literals(COLOURS).annotate({ description: "One of Gmail's colour tiles, such as `red` or `dark_green`." })),
      ...refused("color", "colorPreset", "messageListVisibility", "labelListVisibility"),
    }),
    mutates: true,
    call: (input, context) =>
      Effect.gen(function*() {
        if (input.name === undefined && input.colour === undefined) {
          return yield* Effect.fail(new Refused("supply `name`, `colour`, or both: there is nothing to change"))
        }
        const book = labels(context)
        const found = yield* book.lookup(input.label)
        if (isSystem(found)) {
          return yield* Effect.fail(new Refused(`"${found.name}" is one of Gmail's system labels; olai renames or recolours only a label the person made`))
        }
        if (input.name !== undefined && input.name === found.name && input.colour === undefined) {
          return yield* Effect.fail(new Refused(`the label is already named ${JSON.stringify(found.name)}; supply a different name or a colour`))
        }
        if (input.name !== undefined) {
          const held = book.list()?.find((one) => one.name.toLowerCase() === input.name!.toLowerCase() && one.id !== found.id)
          if (held !== undefined) return yield* Effect.fail(new Refused(`the label named ${JSON.stringify(input.name)} already exists; choose another name`))
        }
        const changed = yield* gmail(context, "update_label", {
          labelId: found.id,
          ...optional("displayName", input.name),
          ...optional("colorPreset", input.colour === undefined ? undefined : `LABEL_COLOR_PRESET_${input.colour.toUpperCase()}`),
        }, ACCEPTS.labelUpdate)
        book.forget()
        return { ...changed, was: found.name, ...optional("colour", input.colour) }
      }),
  }),
]
