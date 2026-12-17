import type { RendererSlots } from "olai-plugin-ui-renderer/contract"
import { CLEARANCE, PAGE_INSET_TOP } from "olai-plugin-layout/clearance"
import { PAGE_TITLE } from "@olai/web/client/look.ts"
import { FilesList } from "./FilesList.tsx"

export function FilesPage(props: { readonly slots: RendererSlots }) {
  return (
    <main class={`mx-auto flex h-[calc(100dvh-var(--height-header)-var(--height-bottom-chrome,0px))] w-full max-w-3xl flex-col px-4 ${PAGE_INSET_TOP} pb-2`}>
      <h1 class={PAGE_TITLE}>Files</h1>
      <div class="flex min-h-0 flex-1 flex-col">
        <FilesList slots={props.slots} column />
      </div>
    </main>
  )
}
