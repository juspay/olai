/**
 * One field of a question, as the control it asks for.
 *
 * Six kinds and two shapes: something to PICK (a single choice, several
 * choices, yes or no) and something to TYPE (free text, a number). Everything
 * pickable is a row of tappable chips rather than a `<select>` or a radio
 * group, for the reason a conversation is a narrow pane beside a page and is also a
 * bottom sheet under a thumb: the options are the question, they should be
 * readable without opening anything, and each of them has to be 44px of target.
 *
 * `yes`/`no` is a pair of those chips rather than a checkbox on purpose. A
 * checkbox has two states and the field has three — yes, no, and nobody said —
 * and the third is the one that matters here: an unanswered boolean must not
 * arrive at the agent as a `false` somebody never chose.
 *
 * The control never decides anything. It reads the values it is given and
 * reports the values it would become, so the same component draws a live field,
 * a field being filled in, and the disabled record of one that was answered
 * three turns ago.
 *
 * AN OPTION'S PREVIEW is drawn under the chips, when the agent sent one: a
 * mockup or a snippet showing what picking it means, which is only worth
 * anything drawn exactly as written, so it is quoted in fixed-width type and
 * never rendered. Which option's is shown is `askPreview.ts`'s rule; the one
 * input it takes that is nobody else's — which chip has keyboard focus — is
 * this control's own state, and dies with it.
 */

import { THUMB_FIELD_TEXT } from "@olai/ui-primitives/touch.ts"
import { type AskField, YES_NO } from "@kolu/acp/wire"
import { createMemo, createSignal, For, Match, Show, Switch } from "solid-js"

import { TESTID } from "../../testids.ts"
import { askPreview } from "./askPreview.ts"

/** Yes and no, as the two choices they are. The VALUES are the protocol
 *  vocabulary's (`@kolu/acp`, through the surface's re-export), not ours: the
 *  far end reads them back into an actual boolean, and both ends import the
 *  one spelling from the package whose reader lives beside it. */
const BOOLEAN = [
  { value: YES_NO.yes, label: "Yes" },
  { value: YES_NO.no, label: "No" },
]

export function AskControl(props: {
  readonly field: AskField
  /** What is picked or typed right now. */
  readonly values: ReadonlyArray<string>
  /** Whether the question is still waiting for an answer: a settled row's
   *  preview is the answer's, whatever has focus. */
  readonly waiting: boolean
  readonly disabled: boolean
  readonly onChange: (values: ReadonlyArray<string>) => void
}) {
  const picked = (value: string) => props.values.includes(value)

  /** The chip with KEYBOARD focus, by value — looking at an option before
   *  picking it is what shows its preview. Cleared when focus leaves the chips
   *  AND the preview box together (`onFocusOut` on their wrapper), so tabbing
   *  into the box to scroll it keeps showing the option it was showing.
   *
   *  Keyboard focus only (`:focus-visible`, as `olai-plugin-link-preview`
   *  reads it), and for a reason a pointer finds: a press focuses its chip on
   *  `mousedown`, and a preview that changed height there moved the chip out
   *  from under the pointer before `mouseup` — in a transcript held to its
   *  newest line the chips move, not just what is under them — so the press
   *  picked nothing. A pointer's pick changes the preview on `click`, after
   *  the press is over. */
  const [focused, setFocused] = createSignal<string | null>(null)
  const preview = createMemo(() =>
    askPreview(props.field, props.values, focused(), props.waiting)
  )

  /** A chip pressed: the only one for a single choice, one more or one fewer
   *  for a multi-select. Pressing the picked one again clears it — a question
   *  nothing is required by can be un-answered, and the alternative is a choice
   *  you cannot take back once you have touched it. */
  const toggle = (value: string, many: boolean) => {
    if (!many) {
      props.onChange(picked(value) ? [] : [value])
      return
    }
    props.onChange(
      picked(value)
        ? props.values.filter((each) => each !== value)
        : [...props.values, value],
    )
  }

  return (
    <Switch>
      <Match when={props.field.kind === "choice" || props.field.kind === "choices"}>
        <div
          onFocusOut={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(null)
          }}
        >
          <Chips
            choices={props.field.choices}
            many={props.field.kind === "choices"}
            picked={picked}
            disabled={props.disabled}
            onPick={toggle}
            onLook={setFocused}
          />
          <Show when={preview()}>
            {(shown) => (
              // A REGION NAMED FOR ITS OPTION, so a screen reader that lands
              // in it hears whose preview it is; the heading says the same to
              // a reader who sees it. The text is a `<pre>` with `pre-wrap`:
              // the agent's spaces and line breaks are the picture, and a
              // long line wraps rather than widening a narrow pane.
              <section
                class="mt-1.5 rounded-control border border-rule"
                aria-label={`Preview of ${shown().label}`}
                data-testid={TESTID.chatAskPreview}
                data-value={shown().value}
              >
                <p
                  class="m-0 border-b border-rule px-2 py-1 text-label text-muted"
                  data-testid={TESTID.chatAskPreviewLabel}
                >
                  {shown().label}
                </p>
                <pre
                  class="m-0 max-h-60 overflow-auto whitespace-pre-wrap break-words px-2 py-1.5 font-mono text-caption text-ink"
                  data-testid={TESTID.chatAskPreviewText}
                >
                  {shown().text}
                </pre>
              </section>
            )}
          </Show>
        </div>
      </Match>

      <Match when={props.field.kind === "boolean"}>
        <Chips
          choices={BOOLEAN.map((option) => ({ ...option, hint: null }))}
          many={false}
          picked={picked}
          disabled={props.disabled}
          onPick={toggle}
        />
      </Match>

      <Match when={true}>
        <input
          type={props.field.kind === "text" ? "text" : "number"}
          // A whole number is asked for with the browser's own stepper rather
          // than with a message after the fact; the server checks it again,
          // because an input's `step` is a hint and not a gate.
          step={props.field.kind === "integer" ? 1 : undefined}
          class={`w-full rounded-control border border-rule bg-paper px-2 py-1.5 text-body outline-none focus:border-accent disabled:text-muted ${THUMB_FIELD_TEXT}`}
          data-testid={TESTID.chatAskText}
          data-field={props.field.key}
          placeholder={props.field.attachedTo === null
            ? undefined
            : props.field.label ?? "Something else"}
          aria-label={props.field.label ?? props.field.key}
          disabled={props.disabled}
          value={props.values[0] ?? ""}
          onInput={(event) => props.onChange([event.currentTarget.value])}
        />
      </Match>
    </Switch>
  )
}

function Chips(props: {
  readonly choices: ReadonlyArray<{
    readonly value: string
    readonly label: string
    readonly hint?: string | null
  }>
  readonly many: boolean
  readonly picked: (value: string) => boolean
  readonly disabled: boolean
  readonly onPick: (value: string, many: boolean) => void
  /** Which chip has keyboard focus, or `null` for none, told when focus
   *  arrives and again on a press. Optional: yes/no chips have no previews. */
  readonly onLook?: (value: string | null) => void
}) {
  return (
    <div class="flex flex-wrap gap-1.5">
      <For each={props.choices} keyed={choice => choice.value}>
        {(choice) => (
          <button
            type="button"
            class={["min-h-11 rounded-control border px-2 py-1 text-left text-body disabled:hover:border-rule", {
              "border-accent text-accent": props.picked(choice().value),
              "border-rule text-ink hover:border-accent": !props.picked(choice().value),
            }]}
            data-testid={TESTID.chatAskChoice}
            data-value={choice().value}
            aria-pressed={props.picked(choice().value) ? "true" : "false"}
            disabled={props.disabled}
            onClick={(event) => {
              props.onPick(choice().value, props.many)
              // A pointer's press clears what the keyboard was looking at, so
              // the preview follows the pick; `Enter` or `Space` keeps it.
              props.onLook?.(event.currentTarget.matches(":focus-visible") ? choice().value : null)
            }}
            onFocus={(event) => {
              if (event.currentTarget.matches(":focus-visible")) props.onLook?.(choice().value)
            }}
          >
            <span class="block">{choice().label}</span>
            {/* The option's own second line, when the agent wrote one. Dim and
                under the label rather than in a `title`: what an option MEANS
                is most of what a person is choosing between, and hover is not
                something a thumb has. */}
            <Show when={choice().hint}>
              {(hint) => <span class="block text-label text-muted">{hint()}</span>}
            </Show>
          </button>
        )}
      </For>
    </div>
  )
}
