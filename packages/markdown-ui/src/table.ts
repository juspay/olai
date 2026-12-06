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
import { asking, noteAsked, type ClaimKey, type Claims } from "@olai/format"

export type AskTable = <A>(ask: (claims: Claims) => A) => A

/** Draw through `table`, or with no table at all when there is no directory —
 *  which is how a drawing with no claims has always been made. */
export const throughTable = <A,>(table: AskTable | undefined, draw: (claims: Claims | undefined) => A): A =>
  table === undefined ? draw(undefined) : table(draw)

/** What a drawing made with no table asked of it. */
export const ASKED_NOTHING: ReadonlySet<ClaimKey> = new Set()

/**
 * MAKE A DRAWING THROUGH A NOTING VIEW of `claims`, and say what it read: the
 * keys are noted on `claims` too (a view a caller is already noting through
 * hears them), and handed back so a drawing kept in memory can note them
 * again each time it is handed out. The one spelling of that protocol for
 * every cache in this package (juspay/olai#766).
 */
export const madeAsking = <A,>(claims: Claims, make: (claims: Claims) => A): { readonly value: A; readonly asked: ReadonlySet<ClaimKey> } => {
  const view = asking(claims)
  const value = make(view.claims)
  noteAsked(claims, view.asked)
  return { value, asked: view.asked }
}
