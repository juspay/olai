/** THE NOW PLUGIN'S ONE SETTING: how often the agent sorts the page. A
 *  duration (`15m`, `2h`) or `off`, which leaves only **Refresh**. */
import { Effect, Schema } from "effect"
import { preference } from "@olai/plugin-api/configuration"

const units: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }

/** Milliseconds for a duration, `null` for `off`, `undefined` for neither. */
export const everyMillis = (value: string): number | null | undefined => {
  if (value.trim() === "off") return null
  const match = /^(\d+)(s|m|h|d)$/.exec(value.trim())
  const ms = match ? Number(match[1]) * units[match[2]!]! : NaN
  return Number.isSafeInteger(ms) && ms > 0 && ms <= 2_147_483_647 ? ms : undefined
}

export const DEFAULT_EVERY = "15m"

export const Config = Schema.Struct({
  every: Schema.String.check(Schema.makeFilter((value) => everyMillis(value) !== undefined, {
    expected: "a duration with a unit (30s, 15m, 2h, 1d), or off",
  })).pipe(
    Schema.withDecodingDefaultKey(Effect.succeed(DEFAULT_EVERY)),
    Schema.annotate({ description: "How often the agent sorts the Now page, when something changed; off leaves only Refresh" }),
    preference,
  ),
})

/** The words the page shows for a setting: `every 15 min`. */
export const everySaid = (value: string): string => {
  if (value.trim() === "off") return "sorting off"
  const match = /^(\d+)(s|m|h|d)$/.exec(value.trim())
  if (match === null) return `every ${value}`
  const word = { s: "s", m: "min", h: "h", d: "d" }[match[2] as "s" | "m" | "h" | "d"]
  return `every ${match[1]} ${word}`
}
