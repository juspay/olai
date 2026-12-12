/** Each content provider owns its creation interaction; files renders only
 * capabilities which are currently registered. */

import { location,serviceTag } from "@olai/plugin-api/contracts"
import type { JSX } from "@solidjs/web"
export const name = "files"
/** ONE KIND OF FILE a reader can start from the sidebar, contributed by the
 *  kind's own row (outlines, markdown). `making` is the item it puts in the
 *  Files heading's `+` menu — `undefined` while the kind cannot mint (no
 *  outline row configured), and then there is no item. `Create` is its path
 *  box, drawn under the heading and empty until the item opens it.
 *
 *  `make` is the WRITE alone, callable where no component is: the path box
 *  hands it the file it completed, and the palette's row
 *  (`./file/palette.ts`) hands it the same. It answers the refusal to draw,
 *  verbatim, or `null` when the write landed and the kind opened its page.
 *  One function per kind, so the two doors cannot mint differently. */
export interface FileType {
 readonly making: () => import("./file/making.ts").Making | undefined
 readonly Create: () => JSX.Element
 readonly make: (file: string) => Promise<string | null>
}
export const fileTypes = location<FileType>("files.types")
export const fileState = serviceTag<FileControls>("files.state")

export interface FileControls {
 readonly Delete: (props:{readonly file:string})=>JSX.Element
 readonly New: (props:{readonly making:import("./file/making.ts").Making;readonly create:(file:string)=>Promise<string|null>})=>JSX.Element
 /** Open the new-file box for one kind — the same thing picking that kind's
  *  item in the Files heading's `+` menu does. For a page that offers the
  *  first file of a kind (an empty directory's `New outline`). */
 readonly open: (of:import("./file/making.ts").Making["of"])=>void
}
/**
 * ## THE TWO WRAPPERS LEFT THIS DOOR, and the signal behind them went with
 *
 * `DeleteFile` and `NewFile` were exported here over a module signal in
 * `./contracts/controls.tsx`, installed by this row's activation and drawn by
 * `olai-plugin-outlines` and `olai-plugin-markdown` — so the controls crossed
 * two package walls as a module variable and neither consumer declared
 * anything (the audit's §12). {@link fileState} already carried them; each of
 * those rows declares it on a component of its own now and draws the control
 * out of what it was handed.
 */


import type { FileKindKey } from "@olai/plugin-api/file-kinds"
import type { AnyTestId } from "@olai/ui-primitives/testids.ts"
export interface FileKindDrawing {
  readonly by: FileKindKey
  readonly glyph: () => JSX.Element
  readonly noun: string
  readonly article: "a" | "an"
  readonly testid: AnyTestId
}
export const fileKinds = location<FileKindDrawing>("files.kinds", "many", "key")
