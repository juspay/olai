/**
 * THE SERVICES THIS PLUGIN CARRIES — a plain list, and the server half reads
 * nothing else to know what to ask Google for.
 *
 * A service is a folder under `src/` holding its permissions, its tools and
 * its story. The sign-in asks for `openid email` plus every listed service's
 * permissions.
 */

import { calendar } from "./calendar/index.ts"

export interface Service {
  /** The word in its tools' names: `google_<word>_…`. */
  readonly word: string
  /** The host label of its tool server: `<host>.googleapis.com/mcp/v1`. */
  readonly host: string
  /** The permissions olai asks Google for on its behalf. */
  readonly permissions: ReadonlyArray<string>
}

export const SERVICES: ReadonlyArray<Service> = [calendar]

/** Every permission the services ask for, once each. */
export const permissionsOf = (services: ReadonlyArray<Service>): ReadonlyArray<string> =>
  [...new Set(services.flatMap((service) => service.permissions))]
