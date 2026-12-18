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
 * never rendered. Which option the box is on is `askPreview.ts`'s rule; the
 * one input it takes that is nobody else's — which chip has focus — is this
 * control's own state, and dies with it.
 *
 * THE FORM KEEPS ITS SHAPE WHILE IT IS BEING ANSWERED. Which option a person
 * is looking at changes many times a minute, and a focus event fires at the
 * START of a press: a box whose height followed the option in view moved what
 * was under the pointer between pointer-down and pointer-up, and the press
 * did nothing. So while the question waits, every option's preview is laid
 * out in one grid cell and only the one the box is on is visible: the box is
 * as tall as the tallest of them (each capped, each with its own scroll), and
 * an option without one says so in the same box. Its shape changes when the
 * question arrives and when it is answered, and at no other time.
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

  /** The chip with focus, by value — looking at an option before picking it
   *  is what puts the box on it. Cleared when focus leaves the chips AND the
   *  preview box together (`onFocusOut` on their wrapper), so tabbing into the
   *  box to scroll it keeps it on the option it was on, and so does a press
   *  on its text: the layer in sight takes focus on a press (`tabindex="-1"`,
   *  no Tab stop), so focus moves INTO the box rather than to nowhere, which
   *  would have read as "focus left" and swapped the text being selected. */
  const [focused, setFocused] = createSignal<string | null>(null)
  const preview = createMemo(() =>
    askPreview(props.field, props.values, focused(), props.waiting)
  )
  /** What the box lays out: every option while the question waits, which is
   *  what holds its size; once it has settled, only the answer's. */
  const layers = createMemo(() =>
    props.waiting
      ? props.field.choices
      : props.field.choices.filter((choice) => choice.value === preview()?.value)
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
              <div
                class="mt-1.5 grid rounded-control border border-rule"
                data-testid={TESTID.chatAskPreview}
                data-value={shown().value}
              >
                <For each={layers()} keyed={(choice) => choice.value}>
                  {(choice) => {
                    const on = () => choice().value === shown().value
                    return (
                      // ONE CELL, EVERY LAYER IN IT: the hidden ones still take
                      // their room, which is the box's size; `invisible` takes
                      // them from sight, from the tab order and from a screen
                      // reader. The shown one is a region named for its option,
                      // and its heading says the same to a reader who sees it.
                      // The text is a `<pre>` with `pre-wrap`: the agent's
                      // spaces and line breaks are the picture, and a long line
                      // wraps rather than widening a narrow pane.
                      <section
                        class={["col-start-1 row-start-1 min-w-0", { invisible: !on() }]}
                        aria-label={`Preview of ${choice().label}`}
                        data-testid={TESTID.chatAskPreviewOption}
                        data-value={choice().value}
                        data-shown={String(on())}
                        tabindex={on() ? -1 : undefined}
                      >
                        <p
                          class="m-0 border-b border-rule px-2 py-1 text-label text-muted"
                          data-testid={TESTID.chatAskPreviewLabel}
                        >
                          {choice().label}
                        </p>
                        <Show
                          when={choice().preview}
                          fallback={
                            <p
                              class="m-0 px-2 py-1.5 text-caption text-muted"
                              data-testid={TESTID.chatAskPreviewNone}
                            >
                              No preview
                            </p>
                          }
                        >
                          {(text) => (
                            <pre
                              class="m-0 max-h-60 overflow-auto whitespace-pre-wrap break-words px-2 py-1.5 font-mono text-caption text-ink"
                              data-testid={TESTID.chatAskPreviewText}
                            >
                              {text()}
                            </pre>
                          )}
                        </Show>
                      </section>
                    )
                  }}
                </For>
              </div>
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
  /** A chip took focus. Optional: yes/no chips have no previews. */
  readonly onLook?: (value: string) => void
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
            onClick={() => props.onPick(choice().value, props.many)}
            onFocus={() => props.onLook?.(choice().value)}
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
