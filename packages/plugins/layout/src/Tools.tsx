import type { RendererSlots } from "olai-plugin-ui-renderer/contract"
import { sameList } from "@olai/web/client/same.ts"
import { createMemo, For, useContext } from "solid-js"
import { HealthSeat } from "./contracts/BarDoor.tsx"
import { tools, type ToolWhere } from "./index.ts"

export function Tools(props: {
  readonly slots: RendererSlots
  readonly where: ToolWhere
}) {
  const entries = createMemo(() => props.slots.read(tools)
    .filter((entry) => (entry.value.desktop ?? "header") === props.where)
    .sort((a, b) => a.value.headerOrder - b.value.headerOrder), { equals: sameList })
  // In the health seat each door portals its own row into the popover's foot,
  // so each is told its place there (`./contracts/BarDoor.tsx`'s `HealthSeat`).
  const seat = props.where === "health" ? useContext(HealthSeat) ?? undefined : undefined
  return <For each={entries()}>{({ value: tool }) => seat === undefined
    ? <tool.body where={props.where} />
    : <HealthSeat value={{ ...seat, order: tool.headerOrder }}><tool.body where={props.where} /></HealthSeat>}</For>
}
