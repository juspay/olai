/**
 * @olai/ops — the only writer, and the only reader an agent gets.
 *
 * It sits between `@olai/format` (what a record is, and what is legal) and
 * `@olai/store` (how bytes become durable), and it is where an EDIT lives:
 * "mark this done", "put this under that", "archive this". Nothing above it —
 * the surface, the chat panel, the MCP tools — knows how a write is made; they
 * name an op and read the answer.
 *
 * FOUR things come out of here, and each is one socket rather than the wires
 * behind it:
 *
 *   - `codec` — the joint between the format and the store. It is here because
 *     this is the layer that holds both, and because the write gate validates
 *     through it on every commit;
 *   - `make` — the ops service: one `run` that plans, writes and retries, plus
 *     `commit` / `push` / `resume` through a ledger door the git plugin stands
 *     behind (or refuse in words when nobody does). The planner behind `run`
 *     is deliberately NOT exported: it is the inside of this one, and its own
 *     tests reach it directly;
 *   - `Query` — how a reader that is not a browser sees the set, over parsed
 *     nodes and never over bytes;
 *   - the TOOL GRAMMAR — `Tool`, the four constructors that build one, and the
 *     doors an entry reaches. NOT a list of tools: there was a closed `TOOLS`
 *     table here, and it went out to the rows (juspay/olai#546), because a
 *     general package naming every row's verbs is a general package that
 *     advertises `search_nodes` on a serve with no matcher and `commit` on one
 *     with no ledger. A tool leaves with the row that owns it; what a row needs
 *     from here is the grammar to spell its own table in.
 *
 * The grammar was private while this package also owned an MCP server (`Mcp`,
 * a hand-rolled JSON-RPC dispatch): what a consumer wanted then was the server,
 * and the list was what the server was made of. `@kolu/surface-mcp` is the
 * server now, so the projection onto MCP moved up to `@olai/server`, which keeps
 * the SDK out of this layer's dependency closure. An op still does not know it
 * is being called over a wire.
 */

export { codecFor, type Heard, SLOW_DECODE_MS } from "./codec.ts"
export type { Directory, Store, VaultSettings, RuntimePaths } from "./deps.ts"
export { type Caller, type Confinement, type SessionRule, type Barred, doorRefusal } from "./door.ts"
export {
  make,
  NO_DIRECTORY,
  NO_LEDGER,
  NO_SEARCH,
  type Ledger,
  type Ops,
  type Options,
  type Search,
} from "./ops.ts"
export { standing, type Standing } from "./standing.ts"
/** The two refusals a caller ABOVE this layer meets too, about an id: one the
 *  set does not declare, and one that names a PLACEMENT rather than a node.
 *  Exported so the keystroke resolver and the chat context resolver in
 *  `@olai/server` say what a tool call says. */
export { notANode, notFound, noSuchDocument } from "./refusals.ts"

/** What a `merge` WOULD DO — which row it joins, which branch that row adopts,
 *  and the two texts it ends up with. The keystroke resolver needs all three to
 *  say what would take a merge BACK, and one spelling is what keeps an undo from
 *  naming the row above the one it meant, putting a branch back in a different
 *  order, or carrying a guard that stopped matching. */
export { type Merging, merging } from "./plan.ts"

/** The write vocabulary, under the names this layer's own answers use. It
 *  lives on the FLOOR (`@olai/format`'s `writing.ts`, which says why): the
 *  surface carries these to an agent's door, so a package the browser bundles
 *  and a package that holds a store both need them. Two names differ and the
 *  aliasing is `committing.ts`'s precedent — `WriteRequest` is `Request` to a
 *  layer that knows exactly one kind, and `WriteResult` is the `Applied` every
 *  caller of `run` already speaks. */
export { WriteRequest as Request, type WriteResult as Applied } from "@olai/format"
/** The tool grammar, for the rows that spell their own tables in it: the four
 *  constructors, the union they build, the three doors an entry reaches, and the
 *  one schema three of those tables share (`NoArgs`, for the two listings and
 *  `push`). `asking` is not here — it is the envelope the ops layer builds over
 *  its own gated read, and `./ops.ts` is where that is made. */
export {
  act,
  calls,
  landed,
  type Acting,
  type Asking,
  type CalledFrom,
  NoArgs,
  plan,
  type Planning,
  read,
  type Running,
  type Tool,
  write,
} from "./tools.ts"

export * as Query from "./query.ts"
/** A document's `version` — what `markdown_read` answers and a document write
 *  takes as its condition. Exported so a test or a caller above this layer
 *  names a version the way the read does. */
export { documentVersion } from "./version.ts"

export { liveOps } from "./live.ts"
