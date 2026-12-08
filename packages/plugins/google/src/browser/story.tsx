/**
 * THE LINE CHAT DRAWS UNDER A REPLY to one of this plugin's tools: what the
 * call read or changed, or its refusal, read from the reply alone.
 */

import { Show } from "solid-js"

import { TESTID } from "../testids.ts"
import { storyOf } from "./story.ts"

export const story = (props: { reply: unknown }) => {
  const said = storyOf(props.reply)
  return (
    <Show when={said}>
      {(line) => <div class="border-t border-rule px-2 py-1 text-label" data-testid={TESTID.googleStory} data-google-story={line().kind}>{line().text}</div>}
    </Show>
  )
}
