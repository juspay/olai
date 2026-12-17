/** The sidebar capability owns the Files room's list. Only the renderer
 * service is required to register: an absent layout leaves this entry waiting
 * while the plugin stays independent. The child declarations are available only
 * while this entry is active, so withdrawal drains dependent integrations
 * before removing their container. The content pane is a sibling and keeps its
 * identity when this row leaves. */
import { slotContracts } from "./slots.ts"
import { definePlugin, Faces, Slots } from "@olai/plugin-api"
import { holdFaces } from "./faces.ts"
import { rooms } from "olai-plugin-layout/contract"
import { Effect } from "effect"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { defineSelfDrawnPage, defineSelfDrawnRoute } from "olai-plugin-navigation/routes"
import { FilesPage } from "./FilesPage.tsx"
import { FilesList } from "./FilesList.tsx"
import { filesPageActions, regions } from "./contract.ts"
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
      List: () => <FilesList slots={slots} />,
      Glyph: FilesGlyph,
    }, {
      children: [regions, filesPageActions, slotContracts["sidebar.entry"], slotContracts["sidebar.section"]],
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
