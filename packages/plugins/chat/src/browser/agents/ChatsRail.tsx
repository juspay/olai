/**
 * THE CHATS ON THE FOLDED STRIP — with the sidebar folded to its strip of
 * icons, every chat holding a seat stays one press away: its agent's mark with
 * its state dot, in the Chats list's own order (`./chats-order.ts`), its name
 * as the tip and as the name a screen reader reads.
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
        label={agents.named(row()).name}
        data={{ "data-agent": row().id, "data-standing": row().standing }}
        onClick={() => {
          const nav = navigation()
          if (nav !== undefined) focusAgent(nav, row())
        }}
      >
        <AgentMark id={row().engine} />
        {/* THE STANDING'S DOT, from the one table, at the mark's corner. The
            standing is `data-standing` on the button for whoever cannot see
            the colour's place. */}
        <span class={`${DOT} ${LOOK[row().standing].dot} absolute right-1 top-1`} aria-hidden="true" />
      </RailButton>
    </Tip>
  }</For>
}
