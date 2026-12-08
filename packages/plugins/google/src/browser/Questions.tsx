/**
 * GOOGLE'S QUESTIONS, drawn alike on the Google line, in the header line's
 * panel and under the call each stopped — each one as Google sent it: which
 * tool, Google's message, Google's question, and one button for each choice
 * offered, in Google's words, with olai's sentence under a question whose
 * choices it narrowed. A choice is told to the conversations the
 * question stopped, and until the agent's next identical call carries it to
 * Google the question shows it and **Withdraw**.
 * **Dismiss** removes a question and sends nothing: more than one can wait,
 * one for each call Google asked about, and each leaves only when its call
 * comes back or the person dismisses it.
 *
 * Google's message is Markdown somebody else wrote, so it is drawn with olai's
 * sanitising Markdown renderer and never set as HTML. A press stores a choice
 * on the server and sends nothing to Google.
 */

import { For, Show, type Accessor } from "solid-js"
import type { Effect } from "effect"

import { Markdown } from "@olai/markdown-ui/Markdown.tsx"

import { TESTID } from "../testids.ts"
import { plural } from "../lines.ts"
import type { Account, Question, ServerRefusal } from "../wire.ts"
import { connectNeeded, pressing } from "./Row.tsx"
import { refusedLabel, unanswered } from "./said.ts"

export interface QuestionClient {
  readonly procedures: {
    readonly question: {
      readonly answer: (input: { readonly id: string; readonly choice: string }) => Effect.Effect<unknown, unknown>
      readonly withdraw: (input: { readonly id: string }) => Effect.Effect<unknown, unknown>
      readonly dismiss: (input: { readonly id: string }) => Effect.Effect<unknown, unknown>
    }
  }
}

/** WHAT THE ROW NEEDS, in the Plugins panel's few words, or nothing: a press
 *  of Connect, a service Google refuses, or questions nobody has answered. */
export const rowNeeds = (account: Account, refusals: ReadonlyArray<ServerRefusal>, questions: ReadonlyArray<Question>): string | null => {
  if (connectNeeded(account)) return account.status === "absent" ? "Connect" : "Reconnect"
  if (refusals.length > 0) return refusedLabel(refusals)
  const waiting = unanswered(questions).length
  return waiting === 0 ? null : plural(waiting, "question")
}

/** ONE OF GOOGLE'S QUESTIONS with its buttons, drawn on the Google line and
 *  under the call it stopped alike. */
export function OneQuestion(props: { readonly question: Question; readonly client: QuestionClient }) {
  const { refused, busy, press } = pressing()
  const chosenLabel = () => {
    const chosen = props.question.chosen
    return props.question.choices.find((choice) => choice.value === chosen)?.label ?? chosen
  }
  const button = "rounded-control border border-rule px-2 py-0.5 text-label"
  return (
    <div class="flex flex-col gap-1 rounded-control border border-rule p-2" data-testid={TESTID.googleQuestion}
      data-google-tool={props.question.tool} data-google-chosen={props.question.chosen ?? undefined}>
      <div class="flex items-center justify-between gap-1.5">
        <p class="text-label text-muted"><code>{props.question.tool}</code></p>
        <button type="button" class={button} disabled={busy()} data-testid={TESTID.googleDismiss}
          onClick={() => press(() => props.client.procedures.question.dismiss({ id: props.question.id }))}>
          Dismiss
        </button>
      </div>
      <Markdown source={props.question.message} from="" class="olai-md-compact text-label" />
      <p class="text-label font-medium">{props.question.question}</p>
      <Show when={props.question.narrowed}>{(said) => <p class="text-label text-muted" data-testid={TESTID.googleNarrowed}>{said()}</p>}</Show>
      <Show when={props.question.chosen === null} fallback={
        <div class="flex items-center gap-1.5">
          <p class="text-label">Chosen: {chosenLabel()}. It goes to Google with the agent's next identical call.</p>
          <button type="button" class={button} disabled={busy()} data-testid={TESTID.googleWithdraw}
            onClick={() => press(() => props.client.procedures.question.withdraw({ id: props.question.id }))}>
            Withdraw
          </button>
        </div>
      }>
        <div class="flex flex-wrap gap-1.5">
          <For each={props.question.choices} keyed={(choice) => choice.value}>
            {(choice) => (
              <button type="button" class={button} disabled={busy()} data-testid={TESTID.googleChoice} data-google-choice={choice().value}
                onClick={() => press(() => props.client.procedures.question.answer({ id: props.question.id, choice: choice().value }))}>
                {choice().label}
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={refused()}>{(sentence) => <p class="text-label text-alarm">{sentence()}</p>}</Show>
    </div>
  )
}

export function GoogleQuestions(props: {
  readonly questions: Accessor<ReadonlyArray<Question>>
  readonly client: QuestionClient
}) {
  return (
    <Show when={props.questions().length > 0}>
      <div class="flex flex-col gap-1.5">
        <p class="text-label leading-relaxed text-muted">Google asks before these calls run. Choose, and the agent's next identical call takes your answer to Google.</p>
        <For each={props.questions()} keyed={(question) => question.id}>
          {(question) => <OneQuestion question={question()} client={props.client} />}
        </For>
      </div>
    </Show>
  )
}
