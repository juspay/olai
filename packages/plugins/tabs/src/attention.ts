/**
 * WHICH TABS WEAR A MARK — two readings over chat's roster, handed to the set
 * for as long as the `attention` component is active.
 *
 * A tab is caught by a mark when any pane of its workspace is a page the fact
 * is about, by chat's own predicate (`isCurrent`): a conversation waiting on an
 * answer wears the needs-you dot, and one whose agent has said something nobody
 * has read wears the muted one. The second is the quieter mark on purpose — a
 * question is asking you for something and a finished turn is only news — and
 * where a conversation is both, the needs-you dot wins, which is
 * `contract.ts`'s `Dots.rank` rather than a registration order.
 *
 * It is a dot and nothing more: no tab comes forward because of either. Without
 * the chat row the component waits and no tab wears one.
 *
 * `needs-you` is the standing the first of the two reads, where the sidebar's
 * Needs you section also lists `gone`: a dot on a tab says the page there is
 * waiting on an answer, and an agent that is not running asks nothing of the
 * page it is on.
 *
 * ## ONE WALK, TWO MARKS, and why that is the whole shape here
 *
 * The two readings differ in exactly two things — which rows they are over, and
 * how the mark looks — and everything expensive is shared: a tab's address is
 * PARSED once, and every mark filters over that one parse. Two walks would mean
 * two `panesOf(workspaceOf(…))` memos per tab, and the second would re-parse an
 * address the first had already parsed — which is the discipline
 * `./attention.browsertest.ts` counts, and the thing that keeps a tab's badge
 * from costing a workspace walk per frame.
 */
import { type Accessor, createMemo, mapArray } from "solid-js"

import { type Attention, type AttentionRow, NEEDS_YOU_DOT, UNREAD_DOT } from "olai-plugin-chat/attention"
import type { Routing } from "olai-plugin-navigation/routes"
import { panesOf, workspaceOf } from "olai-plugin-navigation/workspace"

import type { Dots, Mark, Tab } from "./contract.ts"

/**
 * THE WALK OF THE STRIP, gated on `active`: one memo per tab, rebuilt only when
 * that tab's own address changes, and no address parsed at all while `active`
 * is false. What it answers is a reading per predicate — the tabs with a pane
 * showing one of the rows `about` picks out, by chat's own `isCurrent`.
 *
 * Shared by the marks below and by `./desks.ts`, so the rule for which tab is
 * showing a chat is written once.
 */
export const walkOver = (
  attention: Attention,
  routes: Routing,
  tabs: Accessor<ReadonlyArray<Tab>>,
  active: Accessor<boolean>,
): ((about: (row: AttentionRow) => boolean) => Accessor<ReadonlySet<string>>) => {
  const parsed = mapArray(tabs, tab => {
    const id = tab().id
    const href = createMemo(() => tab().href)
    const panes = createMemo(() => active() ? panesOf(workspaceOf(routes, href())) : [])
    return { id, panes }
  }, { keyed: tab => tab.id })
  return about => createMemo(() => {
    const mine = attention.agents.rows().filter(about)
    if (mine.length === 0) return new Set<string>()
    return new Set(parsed().filter((tab) => tab.panes().some(({ route }) =>
      mine.some((row) => attention.isCurrent(route, row)))).map((tab) => tab.id))
  })
}

/**
 * THE MARKS A TAB CAN WEAR, over one walk of the strip.
 *
 * `active` gates the walk on there being a ROW SOME MARK IS ABOUT — a directory
 * whose agents are all idle and read parses no address at all — and each mark
 * then filters the rows it is about out of the roster it already holds.
 */
export const marksOver = (
  chat: Attention,
  routes: Routing,
  tabs: Accessor<ReadonlyArray<Tab>>,
): ReadonlyArray<Dots> => {
  /** EVERY MARK, and the rows it is about — ONE table, because the walk's gate
   *  and the readings are both derived from it: a third mark cannot arrive
   *  without the gate widening with it, and cannot arrive with a look that no
   *  reading draws. */
  const marks: ReadonlyArray<Mark & { readonly about: (row: AttentionRow) => boolean }> = [
    { about: row => row.standing === "needs-you", paint: NEEDS_YOU_DOT, label: "Needs you", rank: 2 },
    { about: row => row.unread, paint: UNREAD_DOT, label: "Unread", rank: 1 },
  ]
  /** Whether anything is on a tab at all: with no such row, NO tab's address is
   *  read — which is every directory whose agents are idle and read. The parse
   *  is gated HERE rather than in each mark, which is why each reading only has
   *  to answer *is this tab showing one of MY rows*. */
  const showing = walkOver(chat, routes, tabs,
    createMemo(() => chat.agents.rows().some(row => marks.some(({ about }) => about(row)))))
  return marks.map(({ about, ...mark }) => ({ ...mark, ids: showing(about) }))
}
