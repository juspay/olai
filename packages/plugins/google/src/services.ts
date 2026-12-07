/**
 * THE SERVICES THIS PLUGIN CARRIES — a plain list, and the server half reads
 * nothing else to know what to ask Google for and which tools to offer.
 *
 * A service is a folder under `src/` holding its permissions, its tools and
 * its story. The sign-in asks for `openid email` plus every listed service's
 * permissions.
 */

import type { Schema } from "effect"

import { calendar } from "./calendar/index.ts"

/** ONE TOOL, as a service declares it: olai's own schema over a subset of
 *  Google's arguments, and the mapping onto Google's. */
export interface ToolSpec {
  /** After the row's prefix: `calendar_list` is `google_calendar_list`. */
  readonly name: string
  readonly title: string
  readonly description: string
  readonly schema: Schema.Struct<Schema.Struct.Fields>
  readonly mutates: boolean
  /** Google's tool name on the service's server. */
  readonly google: string
  /** The permissions Google's page says the tool accepts, any one of them. */
  readonly accepts: ReadonlyArray<string>
  /** olai's decoded arguments, as Google's. */
  readonly args: (input: never) => Readonly<Record<string, unknown>>
}

/** A tool spec, typed against its own schema and stored with that type erased. */
export const tool = <F extends Schema.Struct.Fields>(spec: Omit<ToolSpec, "schema" | "args"> & {
  readonly schema: Schema.Struct<F>
  readonly args: (input: Schema.Struct<F>["Type"]) => Readonly<Record<string, unknown>>
}): ToolSpec => spec as unknown as ToolSpec

export interface Service {
  /** The word in its tools' names: `google_<word>_…`. */
  readonly word: string
  /** The name a person reads: `Calendar`. */
  readonly label: string
  /** The host label of its tool server: `<host>.googleapis.com/mcp/v1`. */
  readonly host: string
  /** The permissions olai asks Google for on its behalf. */
  readonly permissions: ReadonlyArray<string>
  readonly tools: ReadonlyArray<ToolSpec>
}

export const SERVICES: ReadonlyArray<Service> = [calendar]

/** Every permission the services ask for, once each. */
export const permissionsOf = (services: ReadonlyArray<Service>): ReadonlyArray<string> =>
  [...new Set(services.flatMap((service) => service.permissions))]
