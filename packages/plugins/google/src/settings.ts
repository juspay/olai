/**
 * THE GOOGLE PLUGIN'S SETTINGS — which services are on (each starts on), and
 * how often the mail alert looks for new mail.
 *
 * A service that is off has no tools and its permission is not asked for. A
 * change re-applies the plugin (the default), and the new activation brings
 * the stored sign-in up again without asking the person anything.
 */

import { Effect, Schema } from "effect"
import { preference } from "@olai/plugin-api/configuration"

const service = (description: string) =>
  Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(true)), Schema.annotate({ description }), preference)

const units: Record<string, number> = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }

/** A duration with its unit (`500ms`, `30s`, `2m`, `1h`, `1d`) in milliseconds,
 *  whole and within a timer's reach, or `undefined`. The old Mail plugin's rule. */
export const pollMillis = (value: string): number | undefined => {
  const match = /^(\d+)(ms|s|m|h|d)$/.exec(value.trim())
  const ms = match ? Number(match[1]) * units[match[2]!]! : NaN
  return Number.isSafeInteger(ms) && ms > 0 && ms <= 2_147_483_647 ? ms : undefined
}

export const Config = Schema.Struct({
  calendar: service("Calendar tools for agents"),
  mail: service("Mail tools for agents"),
  drive: service("Drive and Docs tools for agents"),
  poll: Schema.String.check(Schema.makeFilter((value) => pollMillis(value) !== undefined, {
    expected: "a positive duration with a unit (500ms, 30s, 2m, 1h, 1d), at most 2147483647ms",
  })).pipe(
    Schema.withDecodingDefaultKey(Effect.succeed("2m")),
    Schema.annotate({ description: "How often the alert on new mail looks for it" }),
    preference,
  ),
})
export type Config = typeof Config.Type
