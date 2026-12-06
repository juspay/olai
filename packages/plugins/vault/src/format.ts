/** The format setting names the active row used to mint new outlines. */
import { serviceTag } from "@olai/plugin-api/services"
import { Effect, Schema, Stream } from "effect"

export const Config = Schema.Struct({
  format: Schema.String.pipe(
    Schema.withDecodingDefaultKey(Effect.succeed("outline-olai" as const)),
    Schema.annotate({ description: "the file-kind row used to create new outlines" }),
  ),
})
export type Config = typeof Config.Type

/** The main component owns decoded row config; file access declares this
 * dependency rather than reaching into another activation. The value is LIVE:
 * `current` is the name in force and `changes` is the event that says it moved,
 * so a reader (and a test) waits on the change rather than polling the value. */
export interface OutlineRow {
  readonly current: () => string
  readonly changes: Stream.Stream<string>
}
export const OutlineRow = serviceTag<OutlineRow>("vault.outline-row")
