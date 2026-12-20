/**
 * THE GOOGLE PLUGIN — one sign-in to a Google account, and the services olai
 * reaches through Google's own tool servers on it.
 *
 * The wire identity is re-exported rather than restated: `name` is the row id,
 * the docs slug and the prefix of every tool, spelled once in `./wire.ts`.
 */

export { faces, name, surface } from "./wire.ts"
export { type Account, AccountStatus, GOOGLE_UNCONNECTED, GoogleRefusal } from "./wire.ts"
