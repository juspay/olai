/**
 * WHICH ROW IS IN FRONT ON THIS PAGE — the row whose conversation and
 * backlinks the page's right margin shows.
 *
 * Provided by PageView and consumed by the pages that draw the margin. The
 * editor reports the place its caret is in; PageView resolves that place to
 * the row's node, falling back to the selected node and, on a zoomed page, to
 * the zoomed node itself.
 */
import { createContext, useContext, type Accessor } from "solid-js"

export interface Front {
  readonly inFront: Accessor<string | undefined>
  /** The row under the caret as the editor already holds it: its key and the
   *  node it shows, without searching the tree again. */
  readonly reportPlace: (read: Accessor<{ readonly place: string; readonly node: string } | undefined> | undefined) => void
}

export const FrontContext = createContext<Front | null>(null)

export const useInFront = (): Accessor<string | undefined> =>
  useContext(FrontContext)?.inFront ?? (() => undefined)

export const useReportPlace = (): ((read: Accessor<{ readonly place: string; readonly node: string } | undefined> | undefined) => void) | undefined =>
  useContext(FrontContext)?.reportPlace
