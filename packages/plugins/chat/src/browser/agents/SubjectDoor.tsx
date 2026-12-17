/**
 * THE CHAT'S NAME IS THE DOOR TO WHAT IT IS ABOUT — the subject in this pane,
 * the chat left as one Back behind it.
 *
 * A plain press goes to the subject on every width (`router.goIn(here,
 * target())`), and `Alt` + click is the link's own beside gesture, landing the
 * subject in a pane to this one's right. The chat page is alone now, so the
 * name does not build a pair: Back returns to the conversation, and `Alt` +
 * click remains the one explicit beside gesture.
 *
 * IT IS A LINK, NOT A BUTTON, because it goes to a page: an anchor carrying
 * the ITEM'S OWN ADDRESS. Its heading is named by the chat's name and nothing
 * else; what the press does is the link's DESCRIPTION (`aria-description`).
 */

import { createMemo } from "solid-js"
import type { AgentItem } from "@olai/format"
import { intentOf } from "@olai/surface"
import { useRouter } from "olai-plugin-navigation/routing"
import { usePane } from "olai-plugin-navigation/pane"
import { Tip } from "@olai/web/client/Tip.tsx"

import { TESTID } from "../../testids.ts"
import { routeOfItem } from "./here.ts"

export function SubjectDoor(props: { readonly item: AgentItem; readonly name: string }) {
  const router = useRouter()
  const pane = usePane()
  const target = createMemo(() => routeOfItem(props.item))
  const press = (event: MouseEvent) => {
    // A MODIFIED PRESS IS THE BROWSER'S: `Cmd`/`Ctrl` + click and the middle
    // button open the subject's own address in a tab of its own, and `Alt` +
    // click opens it beside. Only the plain primary press is ours.
    if (intentOf(event) !== "go") return
    event.preventDefault()
    router.goIn(pane?.index ?? router.focusIndex(), target())
  }
  const said = () => `Open ${props.name}`
  return (
    <Tip text={said()}>
      <a
        href={router.routes.href(target())}
        class="block cursor-pointer rounded-control text-left text-inherit [font:inherit] hover:underline focus-visible:underline md:inline"
        data-testid={TESTID.chatSubjectDoor}
        aria-description={said()}
        onClick={press}
      >{props.name}</a>
    </Tip>
  )
}
