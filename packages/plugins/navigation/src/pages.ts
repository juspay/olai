/**
 * THE ROUTES THE MOUNTED PLUGINS CLAIM — this row's own table, and PRIVATE to
 * this package.
 *
 * It is a projection of `Faces`: `./browser.tsx`'s `renderer` component reads
 * `app.route` off the renderer's slot table and settles it into the claim list
 * (`./routes.ts`'s `settleRoutePages`, which decides claim priority and reports
 * an overlap). That component is where the dependency on the renderer is
 * DECLARED, and this module is where its answer is held for that activation.
 *
 * ## What this replaced
 *
 * A module variable in `./routes.ts` — a declared contract door — with a
 * `holdRoutePages` beside it. Five packages parsed and printed URLs against it
 * with no dependency declared anywhere, and `routeFace` handed the mounted
 * CONTRIBUTION of another row straight across the wall. The grammar takes the
 * table as an argument now, and what crosses to another package is the bound
 * {@link Routing} capability on `navigation.state`.
 *
 * ## The empty answer is a real state, and it is this row's
 *
 * With no renderer contributing, no plugin claims a URL — so `/d/2026-09-07`
 * is read by the address grammar rather than by the journal, which is the
 * reading this app has always had before its renderer settled. It is not a
 * reading any OTHER package can now reach by accident: a consumer asks
 * `navigation.state`, and a consumer that has one is a consumer this row is
 * mounted for.
 */
import { workspaceRoutingOver } from "./workspace.ts"
import type { Directory } from "olai-plugin-vault/file-state"
import type { Claims } from "@olai/format"
import { heldService } from "@olai/ui-primitives/held.ts"

import { type MountedPages, NO_PAGES, routingOver } from "./routes.ts"
import type { FilePage } from "./index.ts"

// `head` is which revision one file is at: what a plugin's `file.page` face is
// handed so it reads a file again when the file moves (`./PageView.tsx`).
const files = heldService<Pick<Directory, "claims" | "asked" | "paths" | "standing" | "head">>()
export const holdFiles = files.hold
export const directory = files.read
export const fileClaims = () => files.read()?.claims()
/** The directory's door onto the file-kinds table, which a palette row's
 *  title is drawn through (`@olai/markdown-ui`'s `table.ts`). */
export const fileTable = () => directory()?.asked
const table = heldService<() => MountedPages>()

/** Told by `./browser.tsx`'s `renderer` component, for that activation. */
export const holdRoutePages = table.hold

/** The claim table as it stands — empty while no renderer is contributing. */
export const routePages = (): MountedPages => table.read()?.() ?? NO_PAGES

const pluginFiles = heldService<() => ReadonlyArray<FilePage>>()
const NO_FILE_PAGES: ReadonlyArray<FilePage> = []

/** The `file.page` faces, settled into pages — told by `./browser.tsx`'s
 *  `renderer` component, which holds the faces they are read from, so the
 *  pages exist exactly while that component stands (`./file-pages.ts`). */
export const holdPluginFilePages = pluginFiles.hold

/** ...and read by `./PageView.tsx`: empty while no renderer holds them. A
 *  tracked holder, so a reader learns when they are held and released. */
export const pluginFilePages = (): ReadonlyArray<FilePage> => pluginFiles.read()?.() ?? NO_FILE_PAGES

/**
 * ...and the grammar bound over it — the value `navigation.state` carries and
 * this package's own modules spend.
 *
 * ONE binding rather than one per reader, because it closes over an accessor
 * rather than a snapshot: two would be two objects answering the same question
 * about the same table, which is a distinction with nothing behind it.
 */
export const routing = workspaceRoutingOver(routingOver(fileClaims, routePages))
