/**
 * THE GOOGLE PLUGIN'S SETTINGS — which services are on (each starts on),
 * whether Mail and Calendar are lists on the Now page (off until the person
 * turns it on), and how often the new-mail alert looks at Google by itself.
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
 *  whole and within a timer's reach, or `undefined`. */
export const pollMillis = (value: string): number | undefined => {
  const match = /^(\d+)(ms|s|m|h|d)$/.exec(value.trim())
  const ms = match ? Number(match[1]) * units[match[2]!]! : NaN
  return Number.isSafeInteger(ms) && ms > 0 && ms <= 2_147_483_647 ? ms : undefined
}

export const Config = Schema.Struct({
  calendar: service("Calendar tools for agents"),
  mail: service("Mail tools for agents"),
  drive: service("Drive tools for agents"),
  docs: service("Docs tools for agents"),
  now: Schema.Boolean.pipe(
    Schema.withDecodingDefaultKey(Effect.succeed(false)),
    Schema.annotate({ description: "Mail and Calendar on the Now page, and their text to the agent that updates it" }),
    preference,
  ),
  poll: Schema.String.check(Schema.makeFilter((value) => pollMillis(value) !== undefined, {
    expected: "a positive duration with a unit (500ms, 30s, 2m, 1h, 1d), at most 2147483647ms",
  })).pipe(
    Schema.withDecodingDefaultKey(Effect.succeed("2m")),
    Schema.annotate({ description: "How often the alert on new mail in a conversation looks at Google by itself" }),
    preference,
  ),
})
export type Config = typeof Config.Type
