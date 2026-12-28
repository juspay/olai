/**
 * THE CHAT'S NAME IS THE DOOR TO WHAT IT IS ABOUT — the item into the pane on
 * the LEFT, this chat into the pane on its right.
 *
 * A conversation is about something, and reading the two together is the
 * whole point of a chat being a pane: the note on the left, the agent talking
 * about it on the right, in the order a person reads. So the press is the
 * pair a press on a chat with no tab of its own opens (`./focus.ts`'s
 * `asideOf`), composed against the layout that is open: this pane becomes the
 * ITEM and the chat moves to a new pane on its right, as one history entry.
 *
 * WHERE A PANE ALREADY SHOWS THE ITEM nothing is opened: the press focuses
 * that pane, and the name says so to a reader who cannot see the other column
 * (`data-beside`, and the tip). Two panes on one note is a thing a person can
 * ask for by hand, never a thing a press should do by surprise.
 *
 * IT IS A LINK, NOT A BUTTON, because it goes to a page: an anchor carrying
 * the ITEM'S OWN ADDRESS, exactly as a **Chats** row carries its chat's. So
 * the gestures a link has are the browser's — `Cmd`/`Ctrl` + click and the
 * middle button open the item in a tab of its own — and the plain press is
 * the pair above. The heading it sits in is named by the CHAT'S NAME and
 * nothing else; what the press does is the link's DESCRIPTION
 * (`aria-description`), so a reader is told the name first and the verb
 * after, rather than hearing an action where a title belongs.
 *
 * ## On a phone it puts the item in the next tab
 *
 * Below `md` the panes are a strip of tabs, one at a time
 * (`olai-plugin-layout`'s `Panes.tsx`), so there is no left and no right. The
 * press adds the item as another TAB and goes there (`openRight`, which on a
 * strip is "the next one along"). The chat stays a tab away.
 */

import { createMemo } from "solid-js"
import type { AgentItem } from "@olai/format"
import { intentOf } from "@olai/surface"
import { useRouter } from "olai-plugin-navigation/routing"
import { shownIn } from "olai-plugin-navigation/places"
import { usePane } from "olai-plugin-navigation/pane"
import { Tip } from "@olai/web/client/Tip.tsx"

import { TESTID } from "../../testids.ts"
import { desktop } from "../shell.ts"
import { showPane } from "./ChatBeside.tsx"
import { routeOfItem } from "./here.ts"
import { asideOf } from "./focus.ts"

export function SubjectDoor(props: { readonly item: AgentItem; readonly name: string }) {
  const router = useRouter()
  const pane = usePane()
  const target = createMemo(() => routeOfItem(props.item))
  /** The pane the item is already in, or `-1` — "already shows it" read as
   *  the page whatever its filter (navigation's `shownIn`, with the router's
   *  own `samePage`), so a pane narrowed by a filter still counts. */
  const shown = createMemo(() => shownIn((a, b) => router.routes.samePage(a, b), router.workspace(), { page: target() }))
  const press = (event: MouseEvent) => {
    // A MODIFIED PRESS IS THE BROWSER'S: `Cmd`/`Ctrl` + click and the middle
    // button open the subject's own address in a tab of its own, which is
    // what the href is for. Only the plain primary press is ours.
    if (intentOf(event) !== "go") return
    event.preventDefault()
    const already = shown()
    if (already >= 0) { showPane(router, already); return }
    const here = pane?.index ?? router.focusIndex()
    if (!desktop()) { router.openRight(here, target(), true); return }
    router.open(asideOf(router.workspace(), here, props.item))
  }
  const said = () => desktop()
    ? shown() < 0 ? `Open ${props.name} beside` : `${props.name} is shown beside`
    : `Open ${props.name}`
  return (
    <Tip text={said()}>
      <a
        href={router.routes.href(target())}
        class="block cursor-pointer truncate rounded-control text-left text-inherit [font:inherit] hover:underline focus-visible:underline md:inline"
        data-testid={TESTID.chatSubjectDoor}
        data-beside={String(desktop() && shown() >= 0)}
        // THE NAME OF THE HEADING IS THE CHAT'S NAME, which is why there is no
        // `aria-label` here: this link IS the `<h1>`'s text, and a label saying
        // *Open the hinges beside* would rename the heading after an action.
        // What the press does is the DESCRIPTION instead — read after the name,
        // by the readers who ask for it — and the tip draws the same sentence
        // for a pointer.
        aria-description={said()}
        onClick={press}
      >{props.name}</a>
    </Tip>
  )
}
