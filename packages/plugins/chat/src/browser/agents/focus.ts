/**
 * WHERE A CHAT GOES WHEN SOMEBODY PRESSES IT.
 *
 * A press on a chat is going to a place, by navigation's one rule
 * (`olai-plugin-navigation/places`), and all chat says is WHAT the place is:
 *
 * - it is FOUND by the chat's own page — wherever a pane already draws the
 *   conversation, that pane is where the press goes (the drawn-once rule);
 * - it is OPENED as the chat's own page alone, with the caret on it.
 *
 * How the press lands is navigation's to say, and chat holds none of the
 * router's verbs to say it with.
 *
 * ## One door for every press
 *
 * The sidebar's **Chats** rows, the palette's agent rows, a crumb's mark, a
 * row verb and the palette's new chat all spend {@link focusAgent}, so none of
 * them can come to a different answer about where a conversation lives.
 *
 * NO FACE AND NO HOOK IN HERE, deliberately: the palette's levels are plain
 * values a bun test loads directly (`./new-chat-level.browsertest.ts`), and a
 * module of theirs that reached navigation's `routing.tsx` would drag a
 * renderer in with it.
 */
import { type AgentItem, itemKey, itemOf } from "@olai/format"
import { atNode } from "olai-plugin-navigation/routes"
import type { NavigationRouter } from "olai-plugin-navigation/routing"
import type { Finding } from "olai-plugin-navigation/places"
import { lone, openRight, type Workspace } from "olai-plugin-navigation/workspace"
import { drawnIn } from "./beside.ts"
import { talking, type Row } from "./roster.ts"
import { unfold } from "./folding.ts"
import { agentReadings } from "./reading.ts"
import { navigation } from "../navigation.ts"
import { chatRouteOf } from "./route.ts"
import { chatsOf, nextNeeding } from "./chats-order.ts"
import type { Roster } from "./answered.tsx"
import type { Attention } from "../../attention.ts"
/** Bring a row in front on its page — what **Show in outline** does, for a
 *  wide page whose conversation lives in the margin. */
export const revealRow = (node: string): void => {
  const nav = navigation()
  if (nav === undefined) return
  // A caret left in another row's editor stays the page's "row in front"
  // otherwise; leaving that field is what makes the revealed row the one
  // whose conversation the margin draws.
  if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
    document.activeElement.blur()
  }
  nav.goIn(nav.focusIndex(), atNode(node))
}

/** Opening a conversation marks it visited and unfolds it — under its row, so
 *  the outline it came from still holds the conversation when the reader goes
 *  back. A chat with no conversation yet has nothing to unfold. */
export const visitAgent = (row: Row): void => {
  agentReadings()?.visit(row.id)
  if (talking(row)) unfold(row.id)
}
/** THE PLACE A PRESS ON A CHAT GOES TO: found by its own page, opened as that
 *  page alone, with the caret on it. Said by the item, so a door that has the
 *  item before the roster has its row (the palette's new chat) goes to the
 *  same place. A table (`./focus.test.ts`). */
export const placeOf = (item: AgentItem): { readonly found: Finding; readonly open: Workspace } =>
  ({ found: { page: chatRouteOf(item) }, open: lone(chatRouteOf(item)) })
/** The one door a press spends: navigation's, for going to a place. */
export type PressDoors = Pick<NavigationRouter, "goTo">
/** THE PRESS, and the visit it marks. It unfolds nothing under the chat's
 *  row: the conversation is on its own page, and a fold left open in the
 *  subject's outline would draw it a second time there. */
export const focusAgent = (nav: PressDoors, row: Row): void => {
  const place = placeOf(itemOf(row.id))
  nav.goTo(place.found, place.open)
  agentReadings()?.visit(row.id)
}
/**
 * ...AND THE OTHER PRESS: `Alt` + click on a row, or *Open beside* in its
 * `•••`. The conversation goes in the pane to the right of the one with the
 * caret, in the window in front, reusing a pane already there — and where a pane
 * of this tab already shows it, that pane is focused instead, the drawn-once
 * rule (`./beside.ts`).
 *
 * `Alt` + `Shift` asks for a pane of its OWN — the app's "open in a new pane"
 * everywhere else — so it skips the drawn-once rule and forces one. The row's
 * press spends it: the browser's own gestures follow the chat's page alone
 * (`../agents/Agents.tsx`).
 */
export type BesideDoors = Pick<NavigationRouter, "panes" | "focus" | "focusIndex" | "openRight">
/** THE CHAT OF `item`, BESIDE PANE `from`: the pane that already draws it is
 *  focused — the drawn-once rule (`./beside.ts`), which counts the pane the
 *  press came from — or else it opens to that pane's right; `forceNew` skips
 *  the rule and opens a pane of its own. The one spelling of "open the chat
 *  beside", for the row's press and menu here and for chat's `beside` door
 *  other plugins call (`../../browser.tsx`). */
export const besideItem = (nav: BesideDoors, item: AgentItem, from: number, forceNew = false): void => {
  const at = forceNew ? null : drawnIn(nav.panes().map((pane) => pane.route()), itemKey(item))
  if (at !== null) nav.focus(at)
  else nav.openRight(from, chatRouteOf(item), forceNew)
}
/** ...for a row of Chats, from the pane with the caret, and marked visited. */
export const besideAgent = (nav: BesideDoors, row: Row, forceNew = false): void => {
  besideItem(nav, itemOf(row.id), nav.focusIndex(), forceNew)
  agentReadings()?.visit(row.id)
}
/**
 * THE NEXT CHAT THAT NEEDS YOU, pressed: after the one in front, in the
 * Chats list's order, wrapping (`./chats-order.ts`'s `nextNeeding`). With none
 * waiting it does nothing. The count beside the list's heading is this, and
 * {@link goToNextNeeding} is this for every door outside the list. Answers
 * the chat it went to.
 */
export const focusNextNeeding = (nav: PressDoors, seated: ReadonlyArray<Row>, inFront: (row: Row) => boolean): Row | undefined => {
  const next = nextNeeding(seated, seated.find(inFront)?.id)
  if (next !== undefined) focusAgent(nav, next)
  return next
}
/**
 * ...THE SAME PRESS FROM OUTSIDE THE LIST: `Cmd`/`Ctrl` + `J`, its palette
 * row, and a press on a "needs you" notification. The chats in the order the
 * Chats section draws them, and the one in front the chat the page in front
 * is about (`isCurrent`, chat's own reading of a page). One door for "take me
 * to the chat that needs me", so the key and the notification land the same.
 */
export const goToNextNeeding = (
  nav: PressDoors & { readonly route: () => Parameters<Attention["isCurrent"]>[0] },
  agents: Pick<Roster, "rows" | "named">,
  isCurrent: Attention["isCurrent"],
): Row | undefined =>
  focusNextNeeding(nav, chatsOf(agents).seated, (row) => isCurrent(nav.route(), row))
