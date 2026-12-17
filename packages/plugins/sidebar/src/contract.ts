import { location } from "@olai/plugin-api/contracts"
import type { RendererSlots } from "olai-plugin-ui-renderer/contract"
import type { JSX } from "@solidjs/web"
export interface SidebarRegionProps {
  readonly slots: RendererSlots
  /** On the `/files` page the list draws no heading of its own. */
  readonly page?: boolean
}
export const regions = location<{readonly at: "primary" | "files"; readonly Body: (props: SidebarRegionProps) => JSX.Element}>("sidebar.regions")
export const filesPageActions = location<() => JSX.Element>("sidebar.files-page-actions", "one")
