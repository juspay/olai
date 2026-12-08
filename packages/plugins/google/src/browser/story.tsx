/**
 * THE LINE CHAT DRAWS UNDER A REPLY to one of this plugin's tools: what the
 * call read or changed, or its refusal, and any question of Google's the
 * reply names, with its buttons, read from the one questions cell the Google
 * line reads too. Once a call Google asked about before it ran has no question
 * left (answered and carried, dismissed, or the plugin restarted), one quiet
 * line says Google asked.
 */

import { Show, type Accessor } from "solid-js"

import { TESTID } from "../testids.ts"
import type { Question } from "../wire.ts"
import { OneQuestion, type QuestionClient } from "./Questions.tsx"
import { askedBefore, questionOf, storyOf } from "./story.ts"

/** The words left under a call once its question is gone. */
export const ASKED_BEFORE = "Google asked before this call ran."

export const story = (questions: Accessor<ReadonlyArray<Question>>, client: QuestionClient) =>
  (props: { reply: unknown }) => {
    const said = storyOf(props.reply)
    const named = questionOf(props.reply)
    const asked = askedBefore(props.reply)
    const waiting = () => named === null ? undefined : questions().find((question) => question.id === named)
    return (
      <>
        <Show when={said}>
          {(line) => <div class="border-t border-rule px-2 py-1 text-label" data-testid={TESTID.googleStory} data-google-story={line().kind}>{line().text}</div>}
        </Show>
        <Show when={named !== null && (asked || waiting() !== undefined)}>
          <div class="border-t border-rule px-2 py-1" data-testid={TESTID.googleStory} data-google-story="asked" data-google-question={named ?? undefined}>
            <Show when={waiting()} fallback={<p class="text-label text-muted">{ASKED_BEFORE}</p>}>
              {(question) => <OneQuestion question={question()} client={client} />}
            </Show>
          </div>
        </Show>
      </>
    )
  }
