import type { RendererSlots } from "olai-plugin-ui-renderer/contract"
import { CLEARANCE, PAGE_INSET_TOP } from "olai-plugin-layout/clearance"
import { PAGE_TITLE } from "@olai/web/client/look.ts"
import { FilesList } from "./FilesList.tsx"

export function FilesPage(props: { readonly slots: RendererSlots }) {
  return (
    <main class={`mx-auto w-full max-w-3xl px-4 ${PAGE_INSET_TOP} pb-6 ${CLEARANCE}`}>
      <h1 class={PAGE_TITLE}>Files</h1>
      <FilesList slots={props.slots} />
    </main>
  )
}
