import type { RendererSlots } from "olai-plugin-ui-renderer/contract"
import { Dynamic } from "@solidjs/web"
import { Show } from "solid-js"
import { CLEARANCE, PAGE_INSET_TOP } from "olai-plugin-layout/clearance"
import { PAGE_TITLE } from "@olai/web/client/look.ts"
import { FilesList } from "./FilesList.tsx"
import { filesPageActions } from "./contract.ts"

export function FilesPage(props: { readonly slots: RendererSlots }) {
  const plus = () => props.slots.read(filesPageActions)[0]?.value
  return (
    <main class={`mx-auto flex h-[calc(100dvh-var(--height-header)-var(--height-bottom-chrome,0px))] w-full max-w-3xl flex-col px-4 ${PAGE_INSET_TOP} pb-2 ${CLEARANCE}`}>
      <div class="flex items-center gap-2">
        <h1 class={`${PAGE_TITLE} min-w-0 flex-1`}>Files</h1>
        <Show when={plus()}>{(action) => <Dynamic component={action()} />}</Show>
      </div>
      <div class="flex min-h-0 flex-1 flex-col">
        <FilesList slots={props.slots} page />
      </div>
    </main>
  )
}
