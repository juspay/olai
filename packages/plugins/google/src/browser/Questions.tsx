/**
 * GOOGLE'S QUESTIONS ON THE GOOGLE LINE — each one as Google sent it: which
 * tool, Google's message, Google's question, and one button for each choice
 * Google offered, in Google's words. After a choice the line shows it and
 * **Withdraw**, until the agent's next identical call carries it to Google.
 * **Dismiss** removes a question and sends nothing: more than one can wait,
 * one for each call Google asked about, and each leaves only when its call
 * comes back or the person dismisses it.
 *
 * Google's message is Markdown somebody else wrote, so it is drawn with olai's
 * sanitising Markdown renderer and never set as HTML. A press stores a choice
 * on the server and sends nothing to Google.
 */

import { createSignal, For, Show, type Accessor } from "solid-js"
import { Effect, Result } from "effect"

import { Markdown } from "@olai/markdown-ui/Markdown.tsx"

import { TESTID } from "../testids.ts"
import type { Question } from "../wire.ts"
import { sentenceOf } from "./Row.tsx"

export interface QuestionClient {
  readonly procedures: {
    readonly question: {
      readonly answer: (input: { readonly id: string; readonly choice: string }) => Effect.Effect<unknown, unknown>
      readonly withdraw: (input: { readonly id: string }) => Effect.Effect<unknown, unknown>
      readonly dismiss: (input: { readonly id: string }) => Effect.Effect<unknown, unknown>
    }
  }
}

/** Whether a question still waits for the person: none chosen yet. */
export const questionsNeedYou = (questions: ReadonlyArray<Question>): boolean =>
  questions.some((question) => question.chosen === null)

function OneQuestion(props: { readonly question: Question; readonly client: QuestionClient }) {
  const [refused, setRefused] = createSignal<string | null>(null)
  const [busy, setBusy] = createSignal(false)
  const press = (call: () => Effect.Effect<unknown, unknown>): void => {
    if (busy()) return
    setRefused(null)
    setBusy(true)
    Effect.runPromise(Effect.result(call())).then(
      (outcome) => {
        setBusy(false)
        if (Result.isFailure(outcome)) setRefused(sentenceOf(outcome.failure))
      },
      (thrown: unknown) => {
        setBusy(false)
        setRefused(sentenceOf(thrown))
      },
    )
  }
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
