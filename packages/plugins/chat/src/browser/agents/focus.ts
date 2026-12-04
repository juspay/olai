/**
 * WHERE A CHAT GOES WHEN SOMEBODY PRESSES IT — its desk.
 *
 * A DESK is a tab whose workspace holds a chat's page. It is not a new kind of
 * thing: it is a tab, found by what it shows. A press goes to the chat's desk,
 * and the four cases are, in order:
 *
 * 1. a pane of the tab in front already shows the chat: that pane is focused
 *    (`./beside.ts`'s `drawnIn`, the drawn-once rule);
 * 2. another tab shows it: that tab comes to the front, through navigation's
 *    `bringForward` — nothing is mounted, fetched or drawn again;
 * 3. no tab does: a new tab opens in front holding the chat's subject on the
 *    left and the chat on the right, the chat focused ({@link pairOf});
 * 4. no strip draws tabs (a phone, the tabs plugin off, no layout): that same
 *    pair opens in place, in the window's own history.
 *
 * CHAT DOES NOT IMPORT THE TABS PLUGIN. The second and third cases are
 * navigation's doors (`bringForward`, `openTab`), which the tab owner lends
 * and which answer `false` without one — so the fourth case is simply what is
 * left when both said no.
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
import { type AgentItem, itemOf } from "@olai/format"
import type { NavigationRouter } from "olai-plugin-navigation/routing"
import type { Route } from "olai-plugin-navigation/routes"
import { lone, navigateIn, openRight, type Workspace } from "olai-plugin-navigation/workspace"
import { drawnIn } from "./beside.ts"
import { talking, type Row } from "./roster.ts"
import { unfold } from "./folding.ts"
import { agentReadings } from "./reading.ts"
import { routeOfItem } from "./here.ts"
import { chatRouteOf } from "./route.ts"
import { nextNeeding } from "./chats-order.ts"
/** Opening a conversation marks it visited and unfolds it — under its row, so
 *  the outline it came from still holds the conversation when the reader goes
 *  back. A chat with no conversation yet has nothing to unfold. */
export const visitAgent = (row: Row): void => {
  agentReadings()?.visit(row.id)
  if (talking(row)) unfold(row.id)
}
/**
 * THE ITEM AND ITS CHAT, SIDE BY SIDE — the pane a press lands in becomes the
 * ITEM, and the conversation opens in a NEW pane to its right.
 *
 * COMPOSED AGAINST THE LAYOUT THAT IS OPEN, not out of thin air, and with
 * `forceNew` rather than `openRight`'s ordinary reuse of the column already
 * there — the column to the right is a page somebody put there, and opening a
 * conversation closes nothing.
 */
export const asideOf = (workspace: Workspace, index: number, item: AgentItem): Workspace =>
  openRight(navigateIn(workspace, index, routeOfItem(item)), index, chatRouteOf(item), true)
/** THE PAIR A NEW DESK HOLDS: the chat's subject on the left, the chat on the
 *  right with the caret. */
export const pairOf = (item: AgentItem): Workspace => asideOf(lone(routeOfItem(item)), 0, item)
/**
 * WHAT A PRESS DOES WITH THE PANES IN FRONT: focus the one already showing
 * the chat, or go to the chat's desk — its page, to bring forward where it is
 * kept, and the pair to open where it is not. A table over the pane routes
 * (`./focus.test.ts`).
 */
export type Press =
  | { readonly kind: "focus"; readonly index: number }
  | { readonly kind: "desk"; readonly page: Route; readonly pair: Workspace }
export const pressOf = (row: Row, routes: ReadonlyArray<Route>): Press => {
  const at = drawnIn(routes, row.id)
  if (at !== null) return { kind: "focus", index: at }
  const item = itemOf(row.id)
  return { kind: "desk", page: chatRouteOf(item), pair: pairOf(item) }
}
/** The window-wide doors a press spends: the panes in front and the four ways
 *  a press can end ({@link pressOf}). */
export type PressDoors = Pick<NavigationRouter, "panes" | "focus" | "bringForward" | "openTab" | "open">
/** THE PRESS, and the visit it marks. It unfolds nothing under the chat's
 *  row: the conversation is on its own page in its own tab, and a fold left
 *  open in the subject's outline would draw it a second time there. */
export const focusAgent = (nav: PressDoors, row: Row): void => {
  const press = pressOf(row, nav.panes().map((pane) => pane.route()))
  if (press.kind === "focus") nav.focus(press.index)
  else if (!nav.bringForward(press.page) && !nav.openTab(press.pair)) nav.open(press.pair)
  agentReadings()?.visit(row.id)
}
/**
 * ...AND THE OTHER PRESS: `Alt` + click on a row, or *Open beside* in its
 * `•••`. The conversation goes in the pane to the right of the one with the
 * caret, in the tab in front, reusing a pane already there — and where a pane
 * of this tab already shows it, that pane is focused instead, the drawn-once
 * rule (`./beside.ts`).
 *
 * `Alt` + `Shift` asks for a pane of its OWN — the app's "open in a new pane"
 * everywhere else — so it skips the drawn-once rule and forces one. The row's
 * press spends it: the row's href is the PAIR now (`../agents/Agents.tsx`),
 * and a modifier the app owns must not be left to an address that would open
 * the subject as well.
 */
export type BesideDoors = Pick<NavigationRouter, "panes" | "focus" | "focusIndex" | "openRight">
export const besideAgent = (nav: BesideDoors, row: Row, forceNew = false): void => {
  const at = forceNew ? null : drawnIn(nav.panes().map((pane) => pane.route()), row.id)
  if (at !== null) nav.focus(at)
  else nav.openRight(nav.focusIndex(), chatRouteOf(itemOf(row.id)), forceNew)
  agentReadings()?.visit(row.id)
}
/**
 * THE NEXT CHAT THAT NEEDS YOU, pressed: after the one in front, in the
 * Chats list's order, wrapping (`./chats-order.ts`'s `nextNeeding`). With none
 * waiting it does nothing. The count beside the list's heading and
 * `Cmd`/`Ctrl` + `J` are both this.
 */
export const focusNextNeeding = (nav: PressDoors, seated: ReadonlyArray<Row>, inFront: (row: Row) => boolean): void => {
  const next = nextNeeding(seated, seated.find(inFront)?.id)
  if (next !== undefined) focusAgent(nav, next)
}
