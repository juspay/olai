import { TESTID } from "../testids.ts"
import { storyOf } from "./story.ts"

/** The line chat draws under a reply to one of this plugin's tools. */
export const story = (props: { reply: unknown }) => {
  const said = storyOf(props.reply)
  return said ? <div class="border-t border-rule px-2 py-1 text-label" data-testid={TESTID.googleStory} data-google-story={said.kind}>{said.text}</div> : null
}
