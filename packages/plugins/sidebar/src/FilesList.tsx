import { For } from "solid-js"
import type { RendererSlots } from "olai-plugin-ui-renderer/contract"
import { PRESSES_GO_TO_PLACES } from "olai-plugin-navigation/places"
import { PluginEntries, PluginSections } from "./Seats.tsx"
import { regions, type SidebarRegionProps } from "./contract.ts"
import { TESTID } from "./testids.ts"

function Regions(props: { readonly at: string; readonly region: SidebarRegionProps }) {
  return <For each={props.region.slots.read(regions).filter(({ value }) => value.at === props.at)}>{({ value }) => <value.Body {...props.region} />}</For>
}

export function FilesList(props: { readonly slots: RendererSlots }) {
  const region = (): SidebarRegionProps => ({
    slots: props.slots,
    Resize: () => <></>,
    open: true,
    onClose: () => {},
  })
  return (
    <div class="flex h-full min-h-0 flex-col" data-testid={TESTID.sidebar} {...PRESSES_GO_TO_PLACES}>
      <div class="olai-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3 pt-2" data-testid={TESTID.sidebarBody}>
        <PluginEntries place="top" />
        <Regions at="primary" region={region()} />
        <PluginSections place="top" />
        <PluginEntries place="bottom" />
        <Regions at="files" region={region()} />
        <PluginSections place="bottom" />
      </div>
      <div class="shrink-0 px-2 pb-2 pt-1 empty:hidden" data-testid={TESTID.sidebarFoot}>
        <PluginEntries place="foot" />
      </div>
    </div>
  )
}
