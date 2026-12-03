/**
 * WHICH TABS ARE WORTH DRAWING BEFORE THEY ARE SHOWN — the tabs showing a chat
 * whose agent is awake, over chat's roster, handed to the set for as long as
 * the `desks` component is active (`./browser.tsx`).
 *
 * A restored tab is only an address until it is first shown, so the first
 * press on it after a reload mounts its page. For a tab that shows a working
 * conversation that is the press a person makes most, so the set draws such a
 * tab hidden ahead of time (`./store.ts`'s `warm`). A tab showing no awake chat
 * still loads nothing until it is pressed.
 *
 * WHICH PAGE A CHAT IS ON is chat's own answer (`isCurrent`, the one the dots
 * read), and which agents are awake is chat's door's (`awake`). The walk is
 * gated on there being an awake chat at all: a directory with every agent
 * asleep parses no tab's address.
 */
import { type Accessor, createMemo, mapArray } from "solid-js"

import { type Attention, awake } from "olai-plugin-chat/attention"
import type { Routing } from "olai-plugin-navigation/routes"
import { panesOf, workspaceOf } from "olai-plugin-navigation/workspace"

import type { Tab } from "./contract.ts"

export const desksOver = (
  chat: Attention,
  routes: Routing,
  tabs: Accessor<ReadonlyArray<Tab>>,
): Accessor<ReadonlySet<string>> => {
  const rows = createMemo(() => chat.agents.rows().filter((row) => awake(row.standing)), { name: "tabs.desks.awake" })
  const parsed = mapArray(tabs, (tab) => {
    const id = tab().id
    const href = createMemo(() => tab().href, { name: "tabs.desks.href" })
    const panes = createMemo(() => rows().length > 0 ? panesOf(workspaceOf(routes, href())) : [], { name: "tabs.desks.panes" })
    return { id, panes }
  }, { keyed: (tab) => tab.id })
  return createMemo(() => {
    const mine = rows()
    if (mine.length === 0) return new Set<string>()
    return new Set(parsed().filter((tab) => tab.panes().some(({ route }) =>
      mine.some((row) => chat.isCurrent(route, row)))).map((tab) => tab.id))
  }, { name: "tabs.desks" })
}
