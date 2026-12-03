/**
 * WHAT IS ABOVE A NODE ON THIS PAGE — one lookup, answered by the row that
 * holds the tree.
 *
 * A node's ancestry is an outlines fact: the server sends no map of node →
 * ancestors and should not, because the answer moves whenever any ancestor
 * moves, and the page reading already carries every crumb needed to join it in
 * the tab. What was wrong was WHERE the join happened — a consumer walked the
 * reading itself, which in a tracking scope is a subscription to every row of
 * every open page (Solid's WIDE_SCOPE_DEPS, 686 sources at one `<For>`), and
 * the first asker paid for it wherever it happened to ask from.
 *
 * So the lookup is published beside the reading it is about
 * (`../browser/ancestry.ts`), one per pane, and a consumer asks about ONE id.
 */
export type Ancestry = (
  /** The node asked about. */
  id: string,
) =>
  /**
   * Its ancestors, OUTERMOST FIRST and excluding the node itself, or
   * `undefined` for a node this page does not hold at all — which is the one
   * thing a consumer with several panes open has to tell apart from "it is
   * here and it is at the top", an empty array.
   */
  ReadonlyArray<string> | undefined
