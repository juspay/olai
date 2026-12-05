/**
 * THE DOOR A DRAWING ASKS THE FILE-KINDS TABLE THROUGH — the served
 * directory's `asked` (`olai-plugin-vault`'s `Directory`), as a drawing takes
 * it: a function that runs a question on the current table and subscribes the
 * caller to the answers the question read, and to nothing else
 * (juspay/olai#766). A drawing made through it is drawn again when a kind it
 * asked about moves, not when any kind does.
 *
 * Typed here rather than imported, because a drawing is this package's and
 * the directory is a plugin's: the door is a function shape, and the plugin's
 * `asked` is one.
 */
import type { Claims } from "@olai/format"

export type AskTable = <A>(ask: (claims: Claims) => A) => A

/** Draw through `table`, or with no table at all when there is no directory —
 *  which is how a drawing with no claims has always been made. */
export const throughTable = <A,>(table: AskTable | undefined, draw: (claims: Claims | undefined) => A): A =>
  table === undefined ? draw(undefined) : table(draw)
