/**
 * WHERE `olai surface` DIALS, and what it dials with.
 *
 * The endpoint seam `@kolu/surface-cli` leaves to the app, because where a
 * server is reachable is a fact about the product and nothing in the projection
 * knows what a URL is. What it takes back is one `resolve` answering the
 * endpoint's NAME beside the thunk that opens it — the name is what a FAILED
 * dial has to report, which is exactly when there is no connection left to ask.
 *
 * ## The address: the flag, then the variable, then the installed olai for a read
 *
 * `--url` names it, and goes anywhere after `surface`. Left out,
 * `$OLAI_SURFACE_URL` names it. With neither, a command that only READS calls
 * `http://127.0.0.1:7714` — where `nix/runtime.nix` starts the service by
 * default — and a command that changes something is refused before a dial, as a
 * usage error worded by the CLI library.
 *
 * A READ IS THE SAFE DEFAULT and a WRITE IS NOT: reading the wrong olai shows
 * the wrong answer, and writing to one changes somebody's directory. So the
 * refusal rests on what the library tells this seam about the command
 * (`request.mutates`, the verb's own answer), never on a list kept here.
 *
 * There is no walk to a remembered socket and no remembered address. The
 * previous design walked a ladder to a per-user path that both ends agreed on
 * because neither chose it, which is how two servers on one machine came to race
 * for one path and how a capture meant for the human's vault landed in a
 * checkout's docs directory. A vault is not a thing to be inferred.
 *
 * ## It speaks MCP, to `/mcp`, and that is the whole authorization story
 *
 * `./mcpClient.ts` is the transport; what matters here is what it buys. This is
 * not a face of its own: it is the same protocol, at the same path, admitted by
 * the same rule as any bridged agent, reaching exactly the resources and tools
 * `MCP` publishes. So there is ONE answer to "who may call what", the browser's
 * face is untouched, and nothing had to be widened for a terminal to exist.
 * Remote is HTTPS through the reverse proxy that already fronts this server:
 * the proxy is the authentication, and the login it injects is what a capture is
 * recorded as (`./mcp/route.ts`).
 *
 * The door pushes nothing — one POST, one answer, a 405 on the SSE half — so the
 * projection is declared `streaming: false` and mounts no `watch` and no
 * `--follow`. Every other read works: each takes the opening snapshot frame and
 * interrupts the rest, and a door that answers once answers all of them.
 */

import type { RootedSurfaceClients } from "@kolu/surface/client"
import {
  type EndpointRequest,
  EndpointUsage,
  type ResolvedEndpoint,
  type SurfaceCliConnection,
} from "@kolu/surface-cli"
import { resolveExpose } from "@kolu/surface-mcp"
import { Effect, Option, Stream } from "effect"
import { Command, Flag } from "effect/cli"

import { AGENT_SIBLINGS } from "@olai/bundle/agent-face"
import { type McpConnection, McpUnreachable, openMcp } from "./mcpClient.ts"

/** Where an installed olai listens by default: the host and port `nix/runtime.nix` starts the service on unless the module's options change them. */
export const INSTALLED_URL = "http://127.0.0.1:7714"
/** The variable that names the olai when no flag does. Not `OLAI_URL`: the browser suite reads that. */
export const URL_ENV = "OLAI_SURFACE_URL"

/**
 * The endpoint flags, and the half of the seam that DECLARES them.
 *
 * Here rather than at the mount, beside the resolution that reads them, because
 * they are one decision: what a user may type about where to dial, and what
 * this file does with it. Declared as SHARED flags on the `surface` parent
 * ({@link surfaceRoot}), so the flag is accepted before or after any subcommand
 * word and lands in the parent's context for {@link dialOlai} to read.
 *
 * OPTIONAL, spelled as `Flag.optional`: only an absent flag falls through to
 * `$OLAI_SURFACE_URL` and the default. An empty `--url ""` is a value the
 * transport refuses, never a fall-through.
 */
export const endpointFlags = {
  url: Flag.String("url").pipe(
    Flag.withDescription(
      `the olai to call: the address a browser opens. Left out, $${URL_ENV} names it; with neither, a command that only reads calls ${INSTALLED_URL} and one that changes something is refused`,
    ),
    Flag.optional,
  ),
}

/** The `surface` command itself, carrying the endpoint flags as SHARED flags. */
export const surfaceRoot = Command.make("surface").pipe(Command.withSharedFlags(endpointFlags))

/** What a parse of {@link endpointFlags} hands the resolution — DERIVED from
 *  the flags rather than written out beside them, which is the whole safety
 *  story of this seam: renaming a flag is a compile error here rather than an
 *  `undefined` the app dials as the string `"undefined"`. */
type Dialled = Command.Command.Config.Infer<typeof endpointFlags>

/** `url` is dialled and is what a row's link is built on; `where` is what a failed dial shows;
 *  `named` is whether a person chose it (flag or variable) rather than the default. */
export interface Endpoint {
  readonly url: string
  readonly where: string
  readonly named: boolean
}

export const endpointOf = (flags: Dialled, variable: string | undefined): Endpoint =>
  Option.match(flags.url, {
    onSome: (url) => ({ url, where: url, named: true }),
    onNone: () =>
      variable === undefined || variable === ""
        ? { url: INSTALLED_URL, where: `${INSTALLED_URL} (the default; --url or $${URL_ENV} names another olai)`, named: false }
        : { url: variable, where: `${variable} (from $${URL_ENV})`, named: true },
  })

/** Why this command may not be given `at`, or `null`. A command that changes something goes only
 *  to an olai a person named. */
export const refusalOf = (at: Endpoint, request: EndpointRequest): string | null =>
  at.named || !request.mutates
    ? null
    : `this command changes something, so it must name the olai to change: pass --url <server>, or set $${URL_ENV}. Nothing was sent.`

/** The whole decision over plain values: no environment, no context, nothing dialled. */
export const resolveAt = (
  flags: Dialled,
  variable: string | undefined,
  request: EndpointRequest,
): Effect.Effect<ResolvedEndpoint, EndpointUsage> => {
  const at = endpointOf(flags, variable)
  const why = refusalOf(at, request)
  if (why !== null) return Effect.fail(new EndpointUsage({ why }))
  return Effect.succeed({
    where: at.where,
    open: async (): Promise<SurfaceCliConnection> => {
      const connection = await openMcp(at.url)
      return { client: clientOver(connection, at.url), dispose: () => connection.dispose() }
    },
  })
}

export const dialOlai = (request: EndpointRequest) =>
  Effect.flatMap(surfaceRoot, (flags) => resolveAt(flags, process.env[URL_ENV], request))

/**
 * The `/mcp` connection, dressed as the ROOTED BUNDLE `@kolu/surface-cli`
 * reads — one client per row, keyed as the served face keys them.
 *
 * The projection addresses members as `client.surface[member][verb](input)` and
 * expects a `Stream`; MCP addresses the same members as `surface://` resources
 * and answers one value. So this is the join, and it is a SHIM rather than a
 * second protocol: `resolveExpose` is the very function the server's own MCP
 * face resolves its resource list with, so the URIs read here are the URIs
 * published there, member for member — the sibling key included, since
 * juspay/kolu#2234 folds it into every name the resolver mints. A member this
 * face does not publish is simply not in the table, and the projection never
 * offers it either: both halves read the ROW's own `resources` map.
 *
 * ONE FRAME, then done. Every reader in the projection takes the opening
 * snapshot and interrupts the rest, so a single-element stream is not a
 * degraded subscription — it is exactly what a one-shot read consumes. What
 * would be dishonest is offering `watch`, which is why the seam says
 * `streaming: false` instead.
 *
 * `callTool` rides on the client because that is where a bespoke verb's handler
 * can reach it: the projection hands the handler this object, and olai's remote
 * verb table (`./mcp/tools.ts`'s `remoteFrom`) calls straight through. The verb
 * therefore runs on the SERVER, which is the point — a `capture` composed in
 * this process could name any `captured-by` it liked.
 */
const clientOver = (connection: McpConnection, url: string): RootedSurfaceClients => {
  const clients: Record<string, {
    surface: Record<string, Record<string, (input: unknown) => Stream.Stream<unknown, unknown>>>
    callTool: McpConnection["callTool"]
    url: string
  }> = {}
  for (const [key, sibling] of Object.entries(AGENT_SIBLINGS)) {
    // THE SIBLING'S KEY IS PASSED IN, and that is the whole of the composition:
    // `resolveExpose` folds it into every name it mints, so the URI read here
    // is `surface://collections/markdown/documents` — the very one the server
    // published for that row, minted by the same function from the same map.
    const resolved = resolveExpose(sibling.surface.spec as never, sibling.expose as never, key)
    const byKey = new Map(resolved.resources.map((resource) => [resource.key, resource]))
    const templateByKey = new Map(
      resolved.resourceTemplates.map((template) => [template.key, template]),
    )
    const members: Record<string, Record<string, (input: unknown) => Stream.Stream<unknown, unknown>>> = {}
    for (const [member, resource] of byKey) {
      const verbs: Record<string, (input: unknown) => Stream.Stream<unknown, unknown>> = {}
      if (resource.kind === "collection") {
        // The key SET, at the collection's own URI…
        verbs.keys = () => once(() => connection.readResource(resource.uri))
        // …and one item, at the template the face publishes beside it. The key
        // travels as the placeholder's own expansion, which {@link itemAddress}
        // spells and REFUSES to guess at.
        const template = templateByKey.get(member)
        if (template !== undefined) {
          verbs.get = (input) =>
            once(() =>
              connection.readResource(itemAddress(template.uriTemplate, keyOf(input))),
            )
        }
      } else {
        verbs.get = () => once(() => connection.readResource(resource.uri))
      }
      members[member] = verbs
    }
    // THE TOOL DOOR RIDES EVERY CLIENT, not only the bundle. kolu hands a
    // SIBLING's verb that sibling's own client (`clients[key]`) — one rule for
    // every table these faces take — so `remoteFrom`'s handler reaches
    // `callTool` through whichever client it was declared on. It is a property
    // of the CONNECTION and there is one of those, so putting it on each is a
    // second reference rather than a second door. Without it a sibling's verb
    // is `door.callTool is not a function`, which is what `olai surface
    // capture add` answered until it was.
    clients[key] = { surface: members, callTool: connection.callTool, url }
  }

  return {
    clients,
    // The two things this shim carries that a real client does not: the tool
    // door, for the verbs whose handlers dispatch remotely, and the address it
    // was opened on — which is the half of "which vault answered" that only this
    // side knows, since a server behind a proxy cannot tell what reached it.
    // They ride the BUNDLE rather than a surface, because a bundle-root verb is
    // handed the bundle — kolu's one rule for every table these faces take.
    callTool: connection.callTool,
    url,
  } as unknown as RootedSurfaceClients
}

/** One answer, as the one-frame stream a reader consumes.
 *
 *  The promise is run INSIDE the stream rather than before it, so a read that is
 *  never consumed never dials — and a Ctrl-C between the two interrupts it. */
const once = (answer: () => Promise<unknown>): Stream.Stream<unknown, unknown> =>
  Stream.fromEffect(Effect.tryPromise({ try: answer, catch: (cause) => cause }))

/** The key out of a collection `get`'s input, as a path segment.
 *
 *  The projection calls `get` with `{ key }` for a collection — that is its own
 *  shape, not a guess — and the key is written into the URI as text because a
 *  URI segment is text. The SERVER decodes it back through the collection's own
 *  `keySchema`, which is why a numeric key survives the round trip. */
const keyOf = (input: unknown): string => {
  const said = (input as { readonly key?: unknown })?.key
  if (said === undefined) {
    throw new McpUnreachable("a collection read reached the transport with no key")
  }
  return typeof said === "string" ? said : JSON.stringify(said)
}

/** One item's address: the published template with its placeholder filled.
 *
 *  The fill is not a string replace with a spelling baked in, and that is the
 *  whole reason this is a function. `@kolu/surface-mcp` publishes the item
 *  template as `…/{+id}` — RFC 6570's RESERVED expansion — since
 *  juspay/kolu#2393, and `.replace("{id}", …)` therefore found nothing and read
 *  the template ITSELF: the server answered `has no value yet — its collection
 *  key is not present` for a name the collection did hold, and olai's own
 *  read-back of a capture failed with it.
 *
 *  `{+id}` ALONE, and anything else is refused rather than guessed at. The
 *  server's reader happens to accept a simple `{id}` expansion too — it decodes
 *  `a%2Fb` to the same name — but that is the server tolerating an old client,
 *  not a second contract this side may build against: a fill that quietly
 *  handled both would go on working (and go on being wrong about which
 *  expansion the address is) through a change nobody read. So the shape here
 *  says what is published today, and a template that stops matching is a
 *  sentence naming itself rather than a read that lands on the wrong row.
 *
 *  A name is written SEGMENT BY SEGMENT and joined with `/` — `{+id}`'s own
 *  rule, and the one that keeps the `/` in `_olai/Inbox.olai` so the whole
 *  thing stays ONE address rather than two path segments. */
export const itemAddress = (uriTemplate: string, name: string): string => {
  const placeholder = "{+id}"
  const at = uriTemplate.indexOf(placeholder)
  if (at === -1) {
    throw new McpUnreachable(
      `the item template ${uriTemplate} does not carry ${placeholder}, which is the only placeholder a collection's item address is published with`,
    )
  }
  const filled = name
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")
  return uriTemplate.slice(0, at) + filled + uriTemplate.slice(at + placeholder.length)
}
