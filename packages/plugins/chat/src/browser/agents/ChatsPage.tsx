import { CLEARANCE, PAGE_INSET_TOP } from "olai-plugin-layout/clearance"
import { PAGE_TITLE } from "@olai/web/client/look.ts"
import { COLUMN } from "olai-plugin-layout/entry"
import { Chats } from "./Agents.tsx"

export function ChatsPage() {
  return (
    <main class={`${COLUMN} mx-auto w-full max-w-3xl px-4 ${PAGE_INSET_TOP} pb-6 ${CLEARANCE}`}>
      <h1 class={PAGE_TITLE}>Chats</h1>
      <Chats />
    </main>
  )
}
