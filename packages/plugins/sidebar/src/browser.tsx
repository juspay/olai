/** The sidebar occupies a layout-owned location; it does not provide layout.
 * Only the renderer service is required to register: an absent layout leaves
 * this entry waiting while the plugin stays independent. The column and rail
 * are two presentations of one entry, sharing its child locations. Those child
 * declarations are available only while this entry is active, so withdrawal
 * drains dependent integrations before removing their container. Solid owns
 * subscriptions made while rendering; the renderer owns the integration scope.
 * The content pane is a sibling and keeps its identity when this row leaves.
 * Notebook readings inside Sidebar remain an explicit Phase 18 extraction. */
import { slotContracts } from "./slots.ts"
import { definePlugin, Faces, Slots } from "@olai/plugin-api"
import { holdFaces } from "./faces.ts"
import { shell as appShell, rooms } from "olai-plugin-layout/contract"
import { holdShell } from "./shell.ts"
import { Effect } from "effect"
import { sidebar } from "olai-plugin-layout/contract"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { defineSelfDrawnPage, defineSelfDrawnRoute } from "olai-plugin-navigation/routes"
import { Rail } from "./Rail.tsx"
import { Sidebar } from "./Sidebar.tsx"
import { FilesPage } from "./FilesPage.tsx"
import { railEntries,regions } from "./contract.ts"
import { name } from "./index.ts"

function FilesGlyph() {
  return <svg viewBox="0 0 16 16" class="size-5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2.5" y="2" width="11" height="12" rx="2"/><path d="M5 6h6M5 9h4"/></svg>
}

export default definePlugin({
  name, needs: [rendererSlots, Faces, Slots], apply: Effect.gen(function*() {
    // The sections and entries other rows hang here, held for this activation.
    yield* holdFaces(yield* Faces)
    const slots = yield* rendererSlots
    const registry = yield* Slots
    yield* slots.contribute(sidebar, { Sidebar: (props) => <Sidebar {...props} slots={slots} />, Rail: () => <Rail slots={slots} /> }, {
      children: [regions, railEntries, slotContracts["sidebar.entry"], slotContracts["sidebar.section"]],
    })
    const filesPage = defineSelfDrawnRoute<{}>({
      claims: [{ kind: "exact", path: "/files" }],
      parse: (pathname) => pathname === "/files" ? {} : null,
      href: () => "/files",
      breadcrumb: () => "Files",
      narrowable: false,
    })
    yield* registry.register("app.route", defineSelfDrawnPage(filesPage, () => <FilesPage slots={slots} />))
    yield* slots.contribute(rooms, {
      id: "files",
      order: 20,
      label: "Files",
      home: "/files",
      Glyph: FilesGlyph,
    })
    yield* registry.register("app.palette", {
      id: "nav-files",
      label: "Go to Files",
      hint: "The list of your files",
      search: "go to files list",
      href: "/files",
    })
  }),
})

/** The shell's geometry, DECLARED — a component of its own because content
 *  runs under another layout entirely (`./shell.ts`). */
export const components = {
  shell: definePlugin({ name: "shell", needs: [appShell], apply: Effect.gen(function*() {
    const geometry = yield* appShell
    yield* Effect.acquireRelease(Effect.sync(() => holdShell(geometry)), stop => Effect.sync(stop))
  }) }),
}
