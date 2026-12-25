/**
 * WHAT ON THE PAGE IS POINTED AT ONE SERVED FILE — asked by every row whose
 * steps find a picture, a frame or an object by the file it fetches.
 *
 * The address the app mints is the file's media address AT THE REVISION it is
 * at: the revision rides the query, so a file replaced on disk is fetched
 * again (`@olai/surface`'s `media.ts`), and what a step about the file is
 * asking is WHICH FILE. So the query is cut: the element matches the bare
 * address, or the bare address with a query after it.
 */
import { attr } from "./selectors.ts";

/** `selector` whose `attribute` is `address` — a file's bare media address,
 *  spelled by `@olai/surface`'s `mediaHref` or by the feature — at any
 *  revision. */
export const pointingAt = (selector: string, attribute: string, address: string): string =>
  `${selector}${attr(attribute, address)}, ${selector}${attr(attribute, `${address}?`, "^=")}`;
