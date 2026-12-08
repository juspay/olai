/**
 * THE LINE CHAT DRAWS UNDER A REPLY to one of this plugin's tools: what the
 * call read or changed, its refusal, or, for a call Google asked about, the
 * question itself with its buttons, read from the one questions cell the
 * Google line reads too. Once that question is gone (answered and carried,
 * dismissed, or the plugin restarted), one quiet line says Google asked.
 */

import { Show, type Accessor } from "solid-js"

import { TESTID } from "../testids.ts"
import type { Question } from "../wire.ts"
import { OneQuestion, type QuestionClient } from "./Questions.tsx"
import { askedOf, storyOf } from "./story.ts"

/** The words left under a call once its question is gone. */
export const ASKED_BEFORE = "Google asked before this call ran."

export const story = (questions: Accessor<ReadonlyArray<Question>>, client: QuestionClient) =>
  (props: { reply: unknown }) => {
    const asked = askedOf(props.reply)
    if (asked !== null) {
      const waiting = () => questions().find((question) => question.id === asked.question)
      return (
        <div class="border-t border-rule px-2 py-1" data-testid={TESTID.googleStory} data-google-story="asked" data-google-question={asked.question}>
          <Show when={waiting()} fallback={<p class="text-label text-muted">{ASKED_BEFORE}</p>}>
            {(question) => <OneQuestion question={question()} client={client} />}
          </Show>
        </div>
      )
    }
    const said = storyOf(props.reply)
    return said ? <div class="border-t border-rule px-2 py-1 text-label" data-testid={TESTID.googleStory} data-google-story={said.kind}>{said.text}</div> : null
  }
