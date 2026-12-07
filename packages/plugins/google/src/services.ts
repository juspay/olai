/**
 * THE SERVICES THIS PLUGIN CARRIES — a plain list, and the server half reads
 * nothing else to know what to ask Google for and which tools to offer.
 *
 * A service is a folder under `src/` holding its permissions, its tools and
 * its story. The sign-in asks for `openid email` plus every listed service's
 * permissions.
 */

import { calendar } from "./calendar/index.ts"
import type { Service } from "./service.ts"

export const SERVICES: ReadonlyArray<Service> = [calendar]

/** Every permission the services ask for, once each. */
export const permissionsOf = (services: ReadonlyArray<Service>): ReadonlyArray<string> =>
  [...new Set(services.flatMap((service) => service.permissions))]
