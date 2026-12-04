/**
 * THE CHATS ON THE FOLDED STRIP — with the sidebar folded to its strip of
 * icons, every chat holding a seat stays one press away: its agent's mark with
 * its state dot, in the Chats list's own order (`./chats-order.ts`), its name
 * as the tip.
 *
 * THE MARK'S NAME IS THE CHAT'S NAME AND HOW IT STANDS, in `./roster.ts`'s
 * own words — *pick the hinges, Idle* — because on this strip the dot is the
 * only thing saying the second half, and a dot is what a reader using a
 * screen reader does not have. The list's row says it the same way (its dot
 * is a named `img`); here there is no room for a second element, so the one
 * name carries both. `data-standing` stays for the tests that assert the
 * strip's order and state, and says nothing to anybody reading the page.
 *
 * A press does what a press on its row does (`./focus.ts`'s `focusAgent`): the
 * chat's own tab. Contributed to `sidebar.rail` for chat's activation, so with
 * chat off the strip has no chats on it.
 */
import { createMemo, For } from "solid-js"
import { RailButton } from "@olai/ui-primitives/RailButton.tsx"
import { DOT } from "@olai/web/client/readout.ts"
import { Tip } from "@olai/web/client/Tip.tsx"

import { TESTID } from "../../testids.ts"
import { AgentMark } from "../chat/AgentMark.tsx"
import { navigation } from "../navigation.ts"
import { useAgents } from "./answered.tsx"
import { chatsList } from "./chats-order.ts"
import { focusAgent } from "./focus.ts"
import { LOOK } from "./roster.ts"

export function ChatsRail() {
  const agents = useAgents()
  const seated = createMemo(() => chatsList(agents.rows(), (row) => agents.named(row).name).seated, { name: "chats.rail" })
  return <For each={seated()} keyed={(row) => row.id}>{(row) =>
    <Tip text={agents.named(row()).name}>
      <RailButton
        testid={TESTID.railChat}
        label={`${agents.named(row()).name}, ${LOOK[row().standing].label}`}
        data={{ "data-agent": row().id, "data-standing": row().standing }}
        onClick={() => {
          const nav = navigation()
          if (nav !== undefined) focusAgent(nav, row())
        }}
      >
        <AgentMark id={row().engine} />
        {/* THE STANDING'S DOT, from the one table, at the mark's corner. It
            is `aria-hidden` because the button's own name already says the
            standing in those same words. */}
        <span data-testid={TESTID.railChatDot} class={`${DOT} ${LOOK[row().standing].dot} absolute right-1 top-1`} aria-hidden="true" />
      </RailButton>
    </Tip>
  }</For>
}
