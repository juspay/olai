/**
 * WHAT A SERVICE IS — its permissions, its tool server and its tools — as a
 * leaf the service folders and the list both import, so neither imports the
 * other.
 */

import { Effect, Schema } from "effect"

import type { Saved } from "./saved.ts"
import type { Google, Refused, Result } from "./questions.ts"
import { name as row } from "./wire.ts"

/** What a tool's call is handed: the calls to Google, the activation's
 *  directory of saved files, the service it belongs to, and `held`: one value
 *  per key for the current connection (a label list, a thread's write permit),
 *  made on first use and forgotten with the connection (`./connection.ts`). */
export interface ToolContext {
  readonly google: Google
  readonly saved: Saved
  readonly service: Service
  readonly held: <T>(key: string, make: () => T) => T
}

/** ONE TOOL, as a service declares it: olai's own schema over a subset of
 *  Google's arguments, and what a call does with them. */
export interface ToolSpec {
  /** After the row's prefix: `calendar_list` is `google_calendar_list`. */
  readonly name: string
  readonly title: string
  readonly description: string
  readonly schema: Schema.Struct<Schema.Struct.Fields>
  readonly mutates: boolean
  /** The call, with the decoded arguments. */
  readonly call: (input: never, context: ToolContext) => Effect.Effect<Result, Refused>
}

/** A TOOL THAT IS ONE CALL OF GOOGLE'S: its tool name, the permissions its page
 *  says it accepts, and olai's arguments as Google's. `after` may read the
 *  result before the agent does (to cap a body, or to remember what a later
 *  call may ask for), and answers what the agent gets. */
export const tool = <F extends Schema.Struct.Fields>(spec: {
  readonly name: string
  readonly title: string
  readonly description: string
  readonly schema: Schema.Struct<F>
  readonly mutates: boolean
  readonly google: string
  /** The tool server's host label when it is not the service's own (Docs, within Drive). */
  readonly host?: string
  readonly accepts: ReadonlyArray<string>
  readonly args: (input: Schema.Struct<F>["Type"]) => Readonly<Record<string, unknown>>
  readonly after?: (result: Result, context: ToolContext, input: Schema.Struct<F>["Type"]) => Effect.Effect<Result, Refused>
}): ToolSpec => ({
  name: spec.name,
  title: spec.title,
  description: spec.description,
  schema: spec.schema as unknown as Schema.Struct<Schema.Struct.Fields>,
  mutates: spec.mutates,
  call: ((input: Schema.Struct<F>["Type"], context: ToolContext) =>
    Effect.flatMap(
      context.google.call({
        tool: `${row}_${spec.name}`,
        host: spec.host ?? context.service.host,
        name: spec.google,
        arguments: spec.args(input),
        accepts: spec.accepts,
        service: context.service.label,
      }),
      (result) => spec.after === undefined ? Effect.succeed(result) : spec.after(result, context, input),
    )) as ToolSpec["call"],
})

/** Google's names for arguments olai does not accept: present at all, the call
 *  is refused by the tool's schema before anything is sent. */
export const refused = (...names: ReadonlyArray<string>): Record<string, Schema.optionalKey<typeof Schema.Never>> =>
  Object.fromEntries(names.map((one) => [one, Schema.optionalKey(Schema.Never)]))

/** A TOOL OF OLAI'S OWN, which makes its own call through the context. */
export const own = <F extends Schema.Struct.Fields>(spec: {
  readonly name: string
  readonly title: string
  readonly description: string
  readonly schema: Schema.Struct<F>
  readonly mutates: boolean
  readonly call: (input: Schema.Struct<F>["Type"], context: ToolContext) => Effect.Effect<Result, Refused>
}): ToolSpec => spec as unknown as ToolSpec

export interface Service {
  /** The word in its tools' names, `google_<word>_…`, and its setting's key. */
  readonly word: string
  /** The name a person reads: `Calendar`. */
  readonly label: string
  /** The host label of its tool server: `<host>.googleapis.com/mcp/v1`. */
  readonly host: string
  /** The permissions olai asks Google for on its behalf. */
  readonly permissions: ReadonlyArray<string>
  readonly tools: ReadonlyArray<ToolSpec>
}
