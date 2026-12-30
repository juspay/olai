/**
 * THE SERVICES THIS PLUGIN CARRIES — a plain list, filtered by the settings,
 * and the server half reads nothing else to know what to ask Google for and
 * which tools to offer.
 *
 * A service is a folder under `src/` holding its permissions, its tools and
 * its story. The sign-in asks for `openid email` plus the permissions of the
 * services that are on.
 */

import { calendar } from "./calendar/index.ts"
import { docs } from "./docs/index.ts"
import { drive } from "./drive/index.ts"
import { mail } from "./mail/index.ts"
import type { Service } from "./service.ts"
import type { Config } from "./settings.ts"

export const SERVICES: ReadonlyArray<Service> = [calendar, mail, drive, docs]

/** The services the settings switch on, in the list's order. */
export const servicesFor = (config: Pick<Config, "calendar" | "mail" | "drive" | "docs">): ReadonlyArray<Service> =>
  SERVICES.filter((service) => config[service.word as keyof typeof config] === true)

/** Every permission the services ask for, with the service that needs it. */
export const permissionsOf = (services: ReadonlyArray<Service>): ReadonlyArray<{ readonly service: string; readonly scope: string }> =>
  services.flatMap((service) => service.permissions.map((scope) => ({ service: service.label, scope })))
