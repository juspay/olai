/**
 * The ops layer's tool table, projected onto `@kolu/surface-mcp`'s vocabulary.
 *
 * `@olai/ops` declares WHAT an agent may do — one table, each entry carrying its
 * name, title, description, request schema, and (for a read) its own reader.
 * This file says how that reaches an MCP host. One declaration, two uses, no
 * second list: the table stays the single place a tool is described, and
 * everything below is mechanical.
 *
 * **Why this lives in the MCP plugin and not beside the table.** It used to:
 * `@olai/ops/src/mcp.ts` was the dispatch, deliberately SDK-free, and the table
 * was kept unexported because "what a consumer wants is the server, and the list
 * is what the server is made of". Both halves of that stopped being true at
 * once. The server is the framework's now, so what a consumer wants IS the list;
 * and the framework brings the MCP SDK, which would put express, hono and ajv in
 * the dependency closure of a package whose own manifest says it knows "nothing
 * about a listener, a socket or a browser". The ops layer goes back to being
 * that. The wire vocabulary lives with the two faces that speak it.
 *
 * Three things the projection has to get right, and each is a place the old
 * hand-rolled dispatch had a matching line:
 *
 *   - **The fixed field never reaches the agent.** `outlines_done` IS `op: "done"`,
 *     so an agent asked to supply it would be filling in a field with one legal
 *     value. The old dispatch compiled the whole request schema and then deleted
 *     those properties out of the JSON Schema; this subtracts them from the
 *     SCHEMA instead ({@link argsOf}), which is the same subtraction one step
 *     earlier and strictly better — what the adapter advertises and what it
 *     decodes against are now the same object, rather than two things that agree.
 *   - **A refusal is an answer.** It comes back as `isError` WITH its structured
 *     detail, so "these three children are not done" is data the agent can act
 *     on rather than a sentence it has to parse. That is what `ToolFailure`
 *     is for (juspay/kolu#2155), and it is the reason this migration waited.
 *   - **A long title is answered as one.** A write that SENT a title past
 *     `@olai/format`'s `LONG_TITLE` lands, and its `nudge` gains a sentence
 *     saying the title is the row's name and the rest belongs in the note
 *     ({@link hinted}). It is here because this is the one place a write is
 *     known to be an agent's: a person's edit reaches the same planner through
 *     the browser's `edit.apply` and is told nothing (human ruling).
 *   - **A read is a read.** `mutates: false` is a conscious opt-in to the
 *     auto-approvable hint, and it is correct for the six query tools and for
 *     nothing else.
 *   - **A read carries its age.** Every read's answer gains a `vintage`, from
 *     the store's own read socket at the class an agent's result needs
 *     (`@olai/store`'s `Freshness`). It is here rather than in each tool's
 *     answer schema for the same reason `root` is: it is a fact about the
 *     SERVER that answered, true of every read the same way, and a field
 *     twelve schemas each declare is twelve places for it to go missing. On
 *     2026-08-25 a running server answered `outlines_read` normally with week-old
 *     truth for half an hour; what was missing was not a tool, it was this.
 */
import { claims } from "@olai/format"
import {
  type CommitRequest,
  type CommitResult,
  isOpFailure,
  kindOf,
  type OpFailure,
  type PushResult,
  stampOf,
} from "@olai/format"
import { isStale, type Vintage } from "@olai/store"
import { landed, type Acting, type Applied, type Asking, type CalledFrom, type Planning, type Running, type Tool } from "@olai/ops"
import { type BespokeTool, scopedToolName, ToolFailure, type ToolInputSchema } from "@kolu/surface-mcp"
import { Effect, Result, Schema } from "effect"
import type { Restricted } from "@olai/plugin-api/services"

import type { Request } from "@olai/ops"
import { resolvedWrite } from "@olai/ops/resolved"
import { longTitlesIn } from "@olai/format/read"
import { clientAt, type RootedSurfaceClients, type SurfaceClientCallable } from "@kolu/surface/client"
import { ownerIn, runnerIn, type Row } from "./bundle.ts"
import { opened } from "./restriction.ts"

/** The three ops-layer doors a tool call needs, together. `@olai/ops` names
 *  them one per tool arm; nothing but this projection ever wants all three, so
 *  the union is spelled here rather than exported as a fourth name upstream. */
type Door = Running & Asking & Acting

/**
 * THE MOST A TOOL DESCRIPTION MAY WEIGH, in UTF-8 bytes.
 *
 * The Antigravity CLI drops MCP tools it cannot fit, and its own account puts
 * the bound near 2.2 KB per tool declaration. That is a correlation we have
 * measured here, not a cause we have tested — agy itself is not in this
 * suite. 2,000 leaves margin for a host that counts the whole declaration
 * rather than the description.
 *
 * A TEST HOLDS IT over the full bundle (`@olai/server`'s `profiles.test.ts`):
 * a description is authored in a row's own table, which cannot see the MCP
 * host that will read it.
 */
export const MAX_TOOL_DESCRIPTION_BYTES = 2000

/**
 * Every verb the ROWS brought, as bespoke MCP tools over the SURFACE.
 *
 * Takes the list rather than reaching for it, and since #546 there is nothing
 * left to reach for: `@olai/ops` held one closed table of thirty verbs, and
 * each is now its owning row's, handed to the host beside that row's
 * `faces.agent` and composed by the registry (`@olai/bundle`'s `tools.ts`). A
 * test can still project a subset without a module mock, which is the other
 * half of why this is a parameter.
 *
 * THREE OF THEM USED TO LIVE IN THIS FILE. `vault-plugins_inspect`, `vault-plugins_run` and
 * `vault-plugins_stop` were hand-written `BespokeTool`s here, with a name-to-member
 * map beside them in a `catalog.ts` deciding when to advertise them — one row's
 * vocabulary held by another row. They are `olai-plugin-vault-plugins`' now,
 * through the `surface` arm of `Tool`, which was added for exactly the case
 * they are: a verb whose subject is the row's own procedures rather than the
 * ops layer's doors.
 *
 * **It takes no ops layer, and that is the change this file exists to record.**
 * A tool used to be a closure over a local `Ops`, which meant an MCP face could
 * only exist in a process holding the store. Now every arm lands on a
 * surface procedure, and the client that carries it is handed in per call by
 * the adapter: a direct dispatch in the process that holds the store. One
 * path — not a second olai kept beside the first that could answer differently.
 *
 * **It takes the face's IDENTITY, and nothing else about the face.** `capture_add`
 * records `captured-by` from the identity its door already has, omitting the
 * property when the door has none (ruled, human 2026-08-22) — so this is who
 * the face KNOWS, decided by the composition root that serves it: the login a
 * reverse proxy injected on THIS request, and nobody at all on a direct
 * loopback call or in this process, which is an answer and not a gap. It is a
 * parameter for the same reason the writer once was, and it is bound in the
 * same place — a tool that could name an identity could name the wrong one, and
 * an identity a CALLER could send would not be an attribution at all.
 *
 * **`git_commit` / `git_push` call through the ledger door**, with the face's writer
 * already bound on {@link Served}. They do not reach the git sibling by
 * spelling its tags; a serve that did not mount the row refuses in the same
 * words `ops.commit` / `ops.push` do.
 */
export const bespokeFrom = (
  owner: string,
  tools: ReadonlyArray<Tool>,
  rows: () => ReadonlyArray<Row>,
  at: Served,
): Record<string, BespokeTool> =>
  Object.fromEntries(
    tools.map((
      tool,
    ) => [
      tool.name,
      // THE NAME AN AGENT ACTUALLY CALLED, which is not the name this row
      // declared. A row names its verbs relative to itself (`done`) and kolu
      // puts the row in front (`outlines_done`) — so `did` on an answer, and
      // the word a refusal quotes, have to be the composed one or they name a
      // tool the caller never asked for. Composed by `scopedToolName`, which is
      // the very function the adapter mints the advertised name with, rather
      // than by a second `${owner}_${name}` here that could drift from it.
      verb(tool, (args) => {
        // READ HERE, synchronously, on the request's own stack — see
        // `./route.ts`'s `WHOSE`. Deferring it into the Effect would read
        // whichever request happened to be running when the scheduler got to
        // it, which is a capture attributed to the wrong person.
        //
        // THE ADAPTER'S OWN `client` ARGUMENT IS NOT USED, and that is the one
        // place this face declines what kolu offers. A bundle-root tool is
        // handed the bundle the endpoint dialled, and what a tool needs here is
        // the bundle for THIS request — which the adapter cannot know about,
        // because a node agent's session rule is minted per ticket
        // (`./tickets.ts`). So the ticket resolves the bundle and the argument
        // goes unread rather than being trusted for the half it can answer.
        const restriction = at.readOnly?.() ?? null
        // ...AND A CONVERSATION THAT CHANGES NOTHING IS REFUSED HERE, which is
        // the one rule on this face that is not about the vault.
        //
        // The ticket's own answer for the WRITE DOOR is `closed` and lands in
        // `@olai/ops` (`./tickets.ts`), so a `markdown_edit` never reaches this
        // clause needing it. What that door cannot see is every tool whose
        // subject is somewhere else — a mail archive, a terminal, a browser —
        // and those are the whole reason this is judged where a CALL is, with
        // the row's own `mutates` as the test, so one declaration decides both
        // what is advertised as changing something and what is refused
        // ({@link changes}).
        //
        // THE KEEPING ROW IS THE EXCEPTION, because a read-only conversation is
        // opened BY a row that has something for it to do: refusing that row's
        // own tools would be a chat that cannot do the one thing it is for.
        //
        // ...AND SO IS A TOOL A LIST NAMES IN ITS `acts`, IN A TURN THE PERSON
        // OPENED AND IN NO OTHER. That is the one turn the door is open for
        // (`@olai/plugin-api`'s `Restricted`), and it is the list's word
        // rather than this file's: an update still changes no note and no mail, and a person
        // asking for their mail to be filed gets it filed. Read afresh on every
        // call, so a list withdrawn takes its `acts` with it.
        const mayChange = opened(restriction)
        const acted = mayChange && at.acted?.(owner, tool.name) === true
        /** THE SENTENCES A LISTS CHAT SAYS, true of the call it refuses: an
         *  update's turn is olai's, and the person's own is the one their message
         *  started. One spelling each, so the two clauses cannot disagree. */
        const lists = restriction?.rule.reads === "lists"
        const person = restriction?.person === true
        const called = scopedToolName(owner, tool.name)
        /** ONE SPELLING EACH, built only where a call is refused: the two
         *  clauses cannot disagree, and a call that passes pays for neither. */
        const startedSaid = (): string => `olai started this turn, and nothing but \`${restriction!.rule.keeps}\`'s own tools `
          + `changes anything in it. A change the person asks for is made in the turn their own message starts.`
        const personSaid = (): string => `in this conversation the person's own turn may change the directory and call the tools `
          + `the lists on Now name for it, and \`${called}\` is not one of them.`
        // ...AND THE DIRECTORY'S OWN WRITES GO TO THE DIRECTORY'S DOOR. A
        // `write` or `plan` is a request `@olai/ops` will run against the
        // directory, so the ticket's rule — not this face — is what answers for
        // it: open in the person's turn, closed in an update's. This face stays
        // the judge of everything whose subject is somewhere else (`surface`,
        // `act`).
        const directory = mayChange && (tool.kind === "write" || tool.kind === "plan")
        if (restriction !== null && changes(tool) && owner !== restriction.rule.keeps && !acted && !directory) {
          return Effect.fail(new ToolFailure(
            `\`${called}\` was refused (read-only): ${!lists
              ? `this conversation reads and `
                + `changes nothing. Only \`${restriction.rule.keeps}\`'s own tools change anything here; everything `
                + `else is yours to read.`
              : person ? personSaid() : startedSaid()}`,
            { kind: "read-only", keeps: restriction.rule.keeps, ...(restriction.rule.reads === undefined ? {} : { reads: restriction.rule.reads }) },
          ))
        }
        // ...AND ONE THAT READS ONLY THE LISTS: besides the keeping row's own
        // tools, the table's `read` kind answers (the directory's queries),
        // and so does a tool a list names — its `tools` on every turn, its
        // `acts` on the person's, asked afresh on every call so a list
        // withdrawn takes its tools with it. Any other row's tool is refused
        // whatever it says it does.
        if (
          restriction?.rule.reads === "lists" && owner !== restriction.rule.keeps && tool.kind !== "read"
          && at.listed?.(owner, tool.name) !== true && !acted && !directory
        ) {
          return Effect.fail(new ToolFailure(
            `\`${called}\` was refused (read-only): ${person
              ? personSaid()
              : `this conversation reads the `
                + `directory olai serves, what it was handed, and the read tools the lists on Now name, `
                + `and nothing else of another plugin's.`}`,
            { kind: "read-only", keeps: restriction.rule.keeps, reads: restriction.rule.reads },
          ))
        }
        const door = at.doorAt()
        const said = answer(tool, doorOver(door, rows, at), door, owner, scopedToolName(owner, tool.name), args, at.login(), at.callerAt())
        if (tool.kind !== "read") return Effect.map(said, (it) => named(it, at.root))
        // THE AGE IS ESTABLISHED FIRST, and that order is the honest one: the
        // look happens, then the read runs against a set that is at least as
        // current as the look proved. The other order would let a publish land
        // between them and stamp an answer with a vintage newer than the answer
        // is. This way the vintage can only understate, which is the direction
        // an agent can act on safely.
        return Effect.flatMap(
          at.vintage,
          (vintage) => Effect.map(said, (it) => named(it, at.root, vintage)),
        )
      }),
    ]),
  )

/** What the FACE knows about itself — the two facts a tool's answer needs that
 *  no caller may supply.
 *
 *  `login` is who the door knows (below); `root` is which directory this server
 *  is serving, and it rides every answer out because "which vault answered" was
 *  a question no answer could be asked. It is not a diagnostic nicety: a capture
 *  meant for the human's own vault landed in a checkout's docs directory and the
 *  reply looked exactly like a success, because nothing in it named the place
 *  (2026-08-23). An agent gets it for the same reason a terminal does. */
export interface Served {
  /** The identity this door HAS, or nobody — see the note above.
   *
   *  A THUNK, and read at the top of each handler, because on `/mcp` the answer
   *  is a fact about the REQUEST rather than about the face: the proxy injects a
   *  login per request and two people can be behind one proxy
   *  (`./route.ts`'s `currentLogin`). A face that knows nobody passes
   *  `() => null`, which is a decision said out loud rather than an absence. */
  readonly login: () => string | null
  /** The absolute path of the directory this server is serving. */
  readonly root: string
  /**
   * HOW CURRENT AN ANSWER FROM THIS SERVER IS — the store's read socket, at the
   * class a tool result deserves.
   *
   * An EFFECT and not a value, because it is asked per call: the whole content
   * of a vintage is when it was established, and one taken at composition time
   * would be a number that ages while claiming not to. It cannot fail —
   * `@olai/store`'s read has no failure channel, and a look that could not be
   * taken comes back as an arm of the proof rather than as a defect a tool
   * handler would have to word.
   */
  readonly vintage: Effect.Effect<Vintage | undefined>
  /** Select the per-request write door before the adapter starts a fresh Effect
   * fiber and request-local context is no longer available. */
  /** THE BUNDLE THIS REQUEST MAY REACH — the per-ticket session rule resolved
   *  before the adapter starts a fresh Effect fiber and request-local context
   *  is no longer available.
   *
   *  It took the adapter's own client and handed back a narrowed one; it takes
   *  NOTHING now, because there is no single client to narrow. The rule is a
   *  property of the CALLER (`./tickets.ts` mints one per node ticket), so what
   *  it produces is a whole bundle whose every sibling client carries it — and
   *  a face with no ticket gets the panel bundle, which is the same answer it
   *  always got. */
  readonly doorAt: () => RootedSurfaceClients
  /** WHICH CONVERSATION THIS REQUEST COMES FROM, or nobody's: read on the
   *  request's own stack, as `doorAt` is, and handed to a row's own verb. */
  readonly callerAt: () => CalledFrom | null
  /**
   * ...AND WHAT IT MAY NOT CHANGE OUTSIDE THE VAULT — the restriction on this
   * request's ticket, or `null` for every ordinary caller
   * (`./tickets.ts`'s `readOnlyAt`). Read on the request's own stack, beside
   * the bundle, for {@link doorAt}'s reason.
   *
   * OPTIONAL, and absent is UNRESTRICTED: a face stood up without a ticket
   * registry (the benches in this tree) has no bearer to resolve, which is the
   * state they were already in.
   */
  readonly readOnly?: () => Restricted | null
  /**
   * WHETHER A LIST ON NOW NAMES `tool` AMONG `owner`'S READ TOOLS — core's
   * `Attention` table, read afresh on each call, which is what a conversation
   * that reads only the lists may reach beyond the directory.
   *
   * OPTIONAL, and absent is no list.
   */
  readonly listed?: (owner: string, tool: string) => boolean
  /**
   * ...AND WHETHER A LIST NAMES IT AMONG THE TOOLS A PERSON'S OWN TURN MAY
   * ALSO CALL ({@link AttentionSource.acts}). Read afresh on each call, and on
   * the same table as {@link listed}: a list withdrawn takes both with it.
   *
   * OPTIONAL, and absent is no list.
   */
  readonly acted?: (owner: string, tool: string) => boolean
  /**
   * RECORD A WRITE, with this face's writer already bound — `ops.commit`
   * through the ledger door. A serve that did not mount the git row refuses
   * in words.
   */
  readonly record: (request: CommitRequest) => Effect.Effect<CommitResult>
  /** Send the current branch, the same door. */
  readonly push: Effect.Effect<PushResult>
}

/**
 * The SAME table, dispatched to a server instead of answered by one — what
 * `olai surface <verb>` mounts.
 *
 * Every field a caller sees is the field `bespokeFrom` publishes: one name, one
 * input schema, one description, one `mutates`. Only the handler differs, and it
 * differs in the one way that matters — it does not RUN the verb, it CALLS it,
 * as an MCP `tools/call` on the connection the projection handed it. So the verb
 * executes on the server, under the server's own gate, with the server's own
 * identity: a `capture_add` composed in the calling process could name any
 * `captured-by` it liked, which is precisely what "never caller-set" forbids.
 *
 * The answer comes back already naming the vault's `root` — the server stamped
 * it — and this adds the `url` the caller dialled, which is the half only this
 * side knows: behind a reverse proxy a server cannot tell what address reached
 * it.
 */
export const remoteFrom = (owner: string, tools: ReadonlyArray<Tool>): Record<string, BespokeTool> =>
  Object.fromEntries(
    tools.map((tool) => [
      tool.name,
      verb(tool, (args, client) => {
        const door = client as unknown as Dialled
        // THE NAME THE SERVER SERVES, not the name this row declared. A row
        // names its verbs relative to itself (`add`) and composition puts the
        // row in front (`capture_add`); argv spells that composition with a
        // subcommand, so the CLI's own key stays bare while the CALL has to
        // carry it. `olai surface capture add` answered `unknown tool "add"`
        // until it did — the same slip `did` made on the served face, one
        // door over.
        const called = scopedToolName(owner, tool.name)
        return Effect.map(
          Effect.tryPromise({
            try: () => door.callTool(called, args),
            // The transport's own failures are already the two values the CLI's
            // classifier reads (`../mcpClient.ts`) — a refusal on exit 1 with its
            // structured detail, an unreachable door on exit 3 naming the URL —
            // so they travel untouched rather than being re-worded here.
            catch: (cause) => cause,
          }),
          (said) => at(said, door.url),
        ) as Effect.Effect<unknown, ToolFailure>
      }),
    ]),
  )

/** What `remoteFrom`'s handlers need off the client the projection hands them —
 *  the tool door and the address it was opened on. Declared here, where it is
 *  read, and satisfied by `../dial.ts`'s shim. */
interface Dialled {
  readonly callTool: (name: string, args: unknown) => Promise<unknown>
  readonly url: string
}

/**
 * WHETHER CALLING THIS TOOL CHANGES SOMETHING — the row's own word where it
 * has one, and the table's kind where it has not.
 *
 * ONE SPELLING FOR TWO READERS, and that is the whole reason it has a name:
 * what the adapter ADVERTISES as changing something and what a read-only
 * conversation is REFUSED for are the same claim, and two copies of this
 * expression would be a tool advertised as harmless and refused anyway, or the
 * reverse.
 */
export const changes = (tool: Tool): boolean => tool.kind === "surface" ? tool.mutates : tool.kind !== "read"

/** One row of the table, with its dispatch left open. Both faces build their
 *  verbs through this, so the two cannot drift on what a verb is CALLED, what it
 *  TAKES, or whether it is read-only — only on what calling it does. */
const verb = (
  tool: Tool,
  run: (args: unknown, client: unknown) => Effect.Effect<unknown, ToolFailure>,
): BespokeTool => {
  // Built ONCE — it compiles a `Schema.Struct` — and read twice below, which is
  // what the test for it is asking about.
  const input = argsOf(tool)
  return {
    // Omitted rather than passed as `undefined` when the tool takes nothing —
    // see {@link argsOf}. An absent `input` is what the adapter reads as "no
    // arguments"; a present-but-empty schema is a different claim.
    ...(input === undefined ? {} : { input }),
    title: tool.title,
    description: tool.description,
    // Conservative where it matters and honest where it does not: only the six
    // query tools are read-only (`outlines_index`, `markdown_index`,
    // `outlines_read`, `outlines_subtree`, `markdown_read`, `search_nodes`), and
    // `readOnlyHint` is what can let a host run a call unconfirmed. Everything
    // else is left mutating.
    mutates: changes(tool),
    // The client the ADAPTER holds, not one this projection closed over — so a
    // socket that dropped and was re-dialled is answered by the fresh one, and
    // the tool surface never has to be rebuilt. Typed at this one seam, where
    // `./face.ts` already keeps the framework-forced structural cast.
    handler: (args, client) => run(args, client),
  }
}

/** The served directory, and — for a read — how old what it says is. An object
 *  answer gains the keys; anything else is left alone rather than wrapped,
 *  because a wrapper would change the shape of an answer to say something about
 *  the server. */
const named = (said: unknown, root: string, vintage?: Vintage): unknown =>
  isRecord(said)
    ? { ...said, root, ...(vintage === undefined ? {} : { vintage: stated(vintage) }) }
    : said

/**
 * THE VINTAGE AS AN AGENT READS IT — the store's value, said in the wire's own
 * vocabulary.
 *
 * Three things an agent can act on and no fourth. `stale` is the bit, and it is
 * first because it is the one an agent must not miss: a set the disk no longer
 * agrees about, or one nobody could check, is not a set to plan a write against.
 * `asOf` and `ageMs` are the same instant said twice on purpose — a timestamp
 * is what a human reading a transcript wants and a duration is what a rule can
 * be written against, and deriving one from the other needs a clock the reader
 * may not share with this process. `proof` says which of the four it is, and
 * carries the one extra fact each arm has: the paths that moved, or the disk's
 * own words for why nobody could look.
 *
 * A projection rather than the store's value passed through, for the reason
 * every wire shape in this tree is one: what `@olai/store` calls its arms is
 * that package's to change, and an agent's transcript is not the place to find
 * out that it did.
 */
const stated = (vintage: Vintage): Record<string, unknown> => ({
  stale: isStale(vintage),
  asOf: new Date(vintage.at).toISOString(),
  ageMs: vintage.age,
  proof: vintage.proof._tag.toLowerCase(),
  ...(vintage.proof._tag === "Diverged" ? { diverged: vintage.proof.paths } : {}),
  ...(vintage.proof._tag === "Unchecked" ? { why: vintage.proof.why } : {}),
})

/** The address this answer was fetched from, on the answer — the client's half
 *  of the same fact. */
const at = (said: unknown, url: string): unknown =>
  isRecord(said) ? { ...said, url } : said

const isRecord = (said: unknown): said is Record<string, unknown> =>
  typeof said === "object" && said !== null && !Array.isArray(said)

/**
 * The surface, as the doors `@olai/ops`' arms are declared against.
 *
 * Every line is one procedure call and there is nothing else to it — which is
 * the property worth having: the ops layer's own implementation of these
 * interfaces and this one answer the same questions, so a tool cannot behave
 * differently for being reached over a socket.
 *
 * `git_commit` and `git_push` call through the ledger door with the face's writer
 * already bound on {@link Served}; the rest are surface calls, and each lands
 * on the ROW that declares it.
 *
 * ## Every line RESOLVES ITS OWNER, and none of them names one
 *
 * This was ten calls on one flat client — `client.surface.ops.node(request)` —
 * over a `mcpContract` that copied six rows' members into one un-prefixed
 * namespace. #546 deleted the flat names and juspay/kolu#2234 deleted the need
 * for the contract, so a call now picks the client of the row that declares the
 * member: `ownerIn` walks the standing rows' own specs, and `clientAt` is
 * kolu's own lookup into the bundle. Nothing here says `ops.node` is outlines'.
 *
 * `run` is the one that cannot be settled from the member, because outlines,
 * markdown, files and trash all declare `ops.run` — so it is settled from the
 * REQUEST, by which row brought the tool whose `op` this is ({@link runnerIn}).
 *
 * NOT ONE DOOR PER CLIENT ANY MORE, and the reason it used to be is gone with
 * the flat client. Four of these were Effect VALUES rather than thunks
 * (`git_push`, `outlines`, `paths`, `documents` — a question with no argument is a
 * value), so a door per call would have decoded `git.push`'s empty input on
 * every `outlines_done`. They are `Effect.suspend`ed instead: the description is
 * still built once per call rather than per subscriber, and the owner is read
 * when the call runs — which is what a roster that moves under a standing face
 * requires. A door cached against a bundle would answer out of the roster it
 * was minted for.
 */
const doorOver = (bundle: RootedSurfaceClients, rows: () => ReadonlyArray<Row>, at: Served): Door => {
  /** The client of whoever answers this member, or a refusal in the words an
   *  absent capability already has. One spelling, so no line below can forget
   *  that a row may be off. */
  const on = (member: string, verb: string, owner?: string): SurfaceClientCallable => {
    const who = owner ?? ownerIn(rows(), member, verb)
    const client = who === undefined ? undefined : clientAt(bundle, who)
    if (client === undefined) {
      throw new ToolFailure("The capability for this operation is not active.", { unavailable: `${member}.${verb}` })
    }
    return client
  }
  const call = <A>(member: string, verb: string, input: unknown, owner?: string): Effect.Effect<A, OpFailure> =>
    Effect.suspend(() => landed(on(member, verb, owner).surface[member]![verb]!(input) as Effect.Effect<A, unknown>))
  return {
    // WHICH ROW RUNS IT is read off the request's own `op`, because four rows
    // declare this member. A verb no standing row claims resolves to nobody and
    // is refused, which is the same answer its tool's absence from `tools/list`
    // already gave.
    run: request => Effect.suspend(() =>
      call("ops", "run", request, runnerIn(rows()).get((request as { readonly op: string }).op))),
    // The act arm has NO failure channel and says so by type: every way a commit
    // or a push can go wrong is a value the caller is entitled to see, carried on
    // the answer. So the only thing left for these two to fail with is the
    // transport, and `orDie` is {@link landed}'s rule with nothing to spare.
    //
    // Through the ledger door, with this face's writer already bound. A serve
    // that did not mount the git row refuses in the same words `ops.commit`
    // / `ops.push` do.
    commit: (request: CommitRequest) => Effect.orDie(at.record(request)),
    push: Effect.orDie(at.push),
    outlines: call("ops", "outlines", undefined),
    paths: call("ops", "paths", undefined),
    node: request => call("ops", "node", request),
    subtree: request => call("ops", "subtree", request),
    search: request => call("search", "nodes", request),
    documents: call("ops", "documents", undefined),
    document: request => call("ops", "document", request),
  }
}

/**
 * What an agent fills in: the request schema minus the fields the tool's NAME
 * already decides, or `undefined` for a tool that takes nothing at all.
 *
 * A write's schema carries its `op` discriminator, which is exactly one value
 * for this tool — so it comes out here, once, and the handler puts it back.
 * Reaching for `.fields` is how a `Schema.Struct` is taken apart in Effect 4;
 * there is no `Schema.omit` at this pin, and the table's own declaration says
 * every tool's schema IS a struct, so this reads them rather than asserting
 * them. Field-level annotations ride on the field schemas, so the descriptions
 * an agent reads survive the rebuild.
 *
 * **An empty field set becomes `undefined`, and must.** Effect compiles
 * `Schema.Struct({})` to `anyOf: [object, array]` rather than to an object
 * type, so the adapter's "is this an object?" test says no and advertises the
 * input WRAPPED under a single `value` property — after which dispatch unwraps
 * `args.value`, finds nothing, and every call of a no-argument tool is refused
 * with "Expected object | array". `outlines_index` is that tool, and it is the
 * first call an agent makes. An absent `input` is the honest spelling anyway: a
 * tool that takes nothing has no argument schema, and the adapter advertises it
 * as the empty object MCP wants.
 */
const argsOf = (tool: Tool): ToolInputSchema<unknown> | undefined => {
  const fields = { ...tool.schema.fields }
  if (tool.kind === "write") {
    for (const fixed of Object.keys(tool.fixed)) delete fields[fixed]
  }
  if (Object.keys(fields).length === 0) return undefined
  return (tool.kind === "read"
    ? tool.schema
    : Schema.Struct(fields)) as unknown as ToolInputSchema<unknown>
}

const answer = (
  tool: Tool,
  door: Door,
  bundle: RootedSurfaceClients,
  owner: string,
  called: string,
  args: unknown,
  login: string | null,
  caller: CalledFrom | null,
): Effect.Effect<unknown, ToolFailure> =>
  Effect.mapError(
    tool.kind === "write"
      // The `op` the name decides, put back — see {@link argsOf}. Already
      // decoded by the adapter against the schema this tool advertised, so
      // there is nothing left to validate.
      ? Effect.suspend(() => {
        const request = { ...(args as object), ...tool.fixed } as Request
        return Effect.map(door.run(request), (applied) => ({ ...hinted(request, applied), did: called }))
      })
      : tool.kind === "act"
      ? Effect.map(
        tool.act(door, args as never),
        (result) => ({ ...(result as object), did: called }),
      )
      : tool.kind === "plan"
      ? Effect.map(
        planned(tool, door, args, login),
        (written) => ({ ...hinted(written.request, written.done), did: called }),
      )
      // THE ARM THAT REACHES ITS OWN ROW, and the one that takes the CLIENT
      // rather than the ops door. `olai-plugin-vault-plugins`' three verbs are
      // the case: they call `plugins.inspect` / `run` / `stop`, which no
      // ops-layer door has, and they lived in this file as hand-written
      // `BespokeTool`s until #546 sent them home. The client handed over is the
      // FENCED one this handler already resolved, so a row's own verb is under
      // the same write door every other tool is — a row cannot get an unfenced
      // client by declaring this arm instead of `write`.
      : tool.kind === "surface"
      ? Effect.suspend(() => {
        const client = clientAt(bundle, owner)
        return client === undefined
          ? Effect.die(new Error(`the row "${owner}" is not standing`))
          : tool.call(client as never, args as never, caller)
      })
      : tool.ask(door, args as never),
    (failure: OpFailure) => refusal(called, failure),
  )

/**
 * A PLAN arm, run: read the directory, resolve the request against it, write —
 * and resolve ONCE MORE if the write was refused, because the arm may simply
 * have gone stale.
 *
 * THE RACE IS REAL and it is the reason this is not one line. A capture
 * resolves to `create` when the directory has no inbox and `add` when it has
 * one; between the reading and the write, somebody else's capture can mint the
 * very file this one was going to create, and `create` is refused for a file
 * that exists. Re-resolving turns that into the `add` it should have been.
 *
 * The mechanism is `../resolving.ts`'s, which is where the whole argument for
 * it lives — including why the retry compares the OP and why it fires once. All
 * this supplies is the two things that differ here: the reading is the outline
 * PATHS (what the inbox convention is read off, and the only shape a face with
 * no store can get) and the run is a surface call that names no writer, because
 * the face this dispatches at already decided one.
 *
 * IT USED TO ASK FOR THE LISTING and drop everything but the file names, which
 * is the whole corpus materialised per capture — and the retry above means
 * twice. `ops.paths` is the same question without the records
 * (`perf-capture-paths`); the listing is still what `outlines_index` answers,
 * counts and all.
 */
const planned = (
  tool: Extract<Tool, { readonly kind: "plan" }>,
  door: Door,
  args: unknown,
  login: string | null,
): Effect.Effect<{ readonly request: Request; readonly done: Applied }, OpFailure> =>
  resolvedWrite(
    Effect.map(door.paths, (listed): Planning => ({
      paths: listed.paths,
      claims: claims(listed.claims),
      outlineRow: listed.outlineRow,
      login,
      // Read PER CALL, so a process left running overnight still dates a
      // capture today — `asking`'s rule for `date:yesterday`, kept here.
      now: () => stampOf(new Date()),
    })),
    (at) => tool.plan(at, args as never),
    door.run,
    true,
  )

/**
 * A write's answer with the LONG-TITLE HINT joined onto its `nudge`, after
 * whatever the planner already said — `@olai/format`'s `longTitlesIn` over the
 * request THIS CALL SENT (the resolved one, for a plan arm).
 *
 * Here and nowhere lower because this is the one place a write is known to be
 * an agent's: the planner answers every caller alike, and a person's edit in
 * the app reaches the same `ops.run` through `edit.apply` and never passes
 * this table (human ruling: the hint is for agents only). Mechanical, like
 * `did` beside it — no op and no row is named here.
 */
const hinted = (request: Request, applied: Applied): Applied => {
  const hint = longTitlesIn(request, applied)
  if (hint === undefined) return applied
  return { ...applied, nudge: applied.nudge === undefined ? hint : `${applied.nudge} ${hint}` }
}

/**
 * A refusal, in the two halves a refusal has.
 *
 * `message` is the sentence the model reads; `detail` is the data the caller
 * acts on, and only the raiser knows both. The kind is spelled into both — into
 * the prose because a model reading only the text should still know what class
 * of "no" this was, and into the detail because that is what a caller asserts
 * on.
 */
/** ONE CALL'S ANSWER, with a refusal worded the way every other tool's is —
 *  {@link answer}'s last line for the three verbs that are not table rows. A
 *  refusal is DATA on the way out (`isError` with its structured detail), which
 *  is the property `refusal` exists for and the reason these three do not simply
 *  `orDie`. */
const asked = <A>(name: string, call: Effect.Effect<A, OpFailure>): Effect.Effect<A, ToolFailure> =>
  Effect.mapError(call, (failure) => refusal(name, failure))

const refusal = (name: string, failure: OpFailure): ToolFailure =>
  new ToolFailure(
    `\`${name}\` was refused (${kindOf(failure)}): ${failure.message}`,
    { kind: kindOf(failure), ...(failure.toJSON() as Record<string, unknown>) },
  )
