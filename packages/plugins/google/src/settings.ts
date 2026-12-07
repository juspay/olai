/**
 * THE GOOGLE PLUGIN'S SETTINGS — which services are on. Each starts on.
 *
 * A service that is off has no tools and its permission is not asked for. A
 * change re-applies the plugin (the default), and the new activation brings
 * the stored sign-in up again without asking the person anything.
 */

import { Effect, Schema } from "effect"
import { preference } from "@olai/plugin-api/configuration"

const service = (description: string) =>
  Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(true)), Schema.annotate({ description }), preference)

export const Config = Schema.Struct({
  calendar: service("Calendar tools for agents"),
  mail: service("Mail tools for agents"),
})
export type Config = typeof Config.Type
