/**
 * WHICH ADDRESS A PICTURE IS FETCHED FROM — the two the page writes, each
 * with a name of its own, so a step says which one it is claiming.
 *
 * A file the directory holds is fetched AT ITS REVISION, which rides the
 * query (`@olai/surface`'s `mediaHref`): a file replaced on disk is a new
 * address, so the browser asks again. A file the directory does not hold —
 * under a dot-directory, which the directory does not enter and the route
 * still answers — is fetched by its BARE address. A step that took either for
 * the other would pass with the fault back: the bare address is exactly what
 * a held file must not be asked for.
 */
import { attr } from "./selectors.ts";

/** `selector` whose `attribute` is `address` at a revision — `address` being
 *  a file's bare media address, as a feature or `mediaHref` spells it. */
export const atRevision = (selector: string, attribute: string, address: string): string =>
  `${selector}${attr(attribute, `${address}?rev=`, "^=")}`;

/** …and `selector` whose `attribute` is `address` itself, with nothing after
 *  it: what the page asks for a file the directory does not hold. */
export const bareAddress = (selector: string, attribute: string, address: string): string =>
  `${selector}${attr(attribute, address)}`;
