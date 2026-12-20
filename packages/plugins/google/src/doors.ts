/**
 * THE ROW'S ENVIRONMENT VARIABLES, NAMED ONCE.
 *
 * Three variables are this plugin's whole configuration: the OAuth client, its
 * secret, and the loopback origin the test harness points every Google address
 * at. Every reader derives from this leaf (it imports nothing): the
 * `environment` table the Plugins panel draws, the reads in `./server.ts`, the
 * sentence the line shows when a connect cannot work, and the harness's strip
 * list, which goes through `./appliance/testlib`. A variable the harness forgot
 * to strip is a scenario that reads a developer's real Google account, so the
 * list lives in one place.
 */

export const DOOR = {
  /** The Google OAuth client (type: Web application) this serve signs in with. */
  client: "OLAI_GOOGLE_OAUTH_CLIENT",
  /** ...and its secret, which is why neither is written to the served directory. */
  secret: "OLAI_GOOGLE_OAUTH_SECRET",
  /** One loopback origin for every Google address. Tests only; unset in every deployment. */
  endpoint: "OLAI_GOOGLE_ENDPOINT",
} as const

/** Every variable this row reads, for a caller that sweeps them. */
export const DOORS: ReadonlyArray<string> = Object.values(DOOR)

/** The two a connect spends, as the sentence the line prints. */
export const CREDENTIALS = `${DOOR.client} and ${DOOR.secret}`
