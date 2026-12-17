import { CLEARANCE, PAGE_INSET_TOP } from "olai-plugin-layout/clearance"
import { COLUMN } from "olai-plugin-layout/entry"
import { Chats } from "./Agents.tsx"

export function ChatsPage() {
  return (
    <main class={`${COLUMN} mx-auto w-full max-w-3xl px-4 ${PAGE_INSET_TOP} pb-6 ${CLEARANCE}`}>
      <Chats page />
    </main>
  )
}
