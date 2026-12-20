/**
 * The internal route, over real HTTP.
 *
 * This is the face olai's OWN agent talks to, and it had no test — which is how
 * the SSE default got as far as the e2e suite. The transport prefers an SSE
 * stream unless told otherwise, and a client that asked for
 * `application/json, text/event-stream` (every ACP agent does) and then called
 * `response.json()` waits on it forever. That is not a shape a unit test of the
 * face can see, because it is a property of the TRANSPORT and its headers.
 *
 * So the assertions here are deliberately about the envelope rather than about
 * the tools: one POST, one JSON reply, loopback without a token, off-loopback
 * still refused, and the SSE half refused. What is inside the reply is
 * `tools.test.ts`'s subject — with one
 * exception, and it earns it: a REFUSAL is an envelope claim as much as a
 * payload one, because getting it wrong here means a 500, or a JSON-RPC error
 * frame, or a structured half that never made it into the reply. This is the
 * pipe the chat panel's agent reads its refusals through.
 */
import { TEST_CLAIMS } from "olai-plugin-outline-olai/testlib"
import { unheard } from "@olai/ops/testlib"
import { capabilitiesOver } from "../capabilities.testlib.ts"
import { WRITE_RESERVATIONS } from "@olai/bundle/policy"
import {
  codecFor,
  make as makeOps,
  type Store as OutlineStore,
  type Tool,
} from "@olai/ops"
import { NO_KINDS } from "@olai/format"
import * as Store from "@olai/store"
import { expect, test } from "bun:test"
import { Effect, Option } from "effect"
import * as fs from "node:fs"
import * as http from "node:http"
import * as os from "node:os"
import * as path from "node:path"

import { watchFault } from "../fault.ts"
import type { Reading } from "../who.ts"
import { listen } from "../listener.ts"
import { SERVER_LAYERS } from "../serve.testlib.ts"
import { toolServerAt } from "../serve.ts"
import { hostname } from "../hostname.ts"
import { bind } from "../runtime.ts"
import type { RootedSurfaceClients } from "@kolu/surface/client"
/** ONE STATEMENT, where six stood. `mcpContract`, `AGENT_EXPOSE`, `McpClient`,
 *  `liveClient` and `toOwner` are all gone with the flat contract
 *  (juspay/kolu#2234), and what is left of the served face's shape is the two
 *  halves of `bundle.ts` beside the door and the transport. */
import {
  bespokeFrom,
  clientsFor,
  currentLogin,
  currentTicket,
  fromLoopback,
  MCP_JOINTLESS_PATH,
  MCP_PATH,
  mcpAllowed,
  mcpRoute,
  mcpTransport,
  serveFace,
  siblingsOf,
  ticketing,
  type Row,
  type Ticket,
} from "olai-plugin-mcp/testlib"

/** The codec this suite validates through — the vocabulary of a build that
 *  composed no plugin, which is what these fixtures declare nothing about
 *  (`@olai/ops`' `codecFor`, and `@olai/format`'s `NO_KINDS`). */
const codec = codecFor(NO_KINDS, { current: TEST_CLAIMS }, unheard)

const HOUSE = `{"id":"kitchen","ord":"a0","title":"Kitchen remodel"}\n`

const TOKEN = "test-token"

/** The header this bench's pretend proxy injects. Spelled here because the
 *  requests below spell it too, and a name a test writes and a name a test
 *  reads under must be one string. */
const LOGIN = "tailscale-user-login"

/**
 * A STAND-IN FOR THE IDENTITY ROW'S READING, and deliberately a bare one.
 *
 * What this bench is about is that the route asks per request and carries the
 * answer on the request's own stack — not what any particular deployment's
 * ladder makes of a login. So it takes a login and hands back a person with no
 * picture, which is all the attribution below reads, rather than mounting the
 * real row for two fields it never looks at.
 *
 * A serve mints this over whatever row offers `Identity` (`../serve.ts`'s
 * `readingOf`, answering nobody when none does); this bench builds its own
 * listener by hand, so it hands over its own.
 */
const PROXY: Reading = (headers) => {
  const raw = headers[LOGIN]
  const login = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? ""
  return login === "" ? null : { login, name: null, picture: null }
}

interface Served {
  /** The directory this route is serving — so a case can read back what a call
   *  actually wrote, rather than trusting the answer it was given. */
  readonly root: string
  /** POST one JSON-RPC message, with the token unless told otherwise. */
  readonly post: (
    message: unknown,
    headers?: Record<string, string>,
  ) => Promise<Response>
  /** POST one JSON-RPC message at the jointless address, with the token
   *  unless told otherwise. */
  readonly postJointless: (
    message: unknown,
    headers?: Record<string, string>,
  ) => Promise<Response>
  /** A ticket and the BUNDLE it was minted for — one client per standing
   *  row, where it was one flat client until juspay/kolu#2234. */
  readonly retainedTicket: () => { ticket: Ticket; client: RootedSurfaceClients }
  readonly mintTicket: () => Ticket
  readonly url: string
  /** The same server under tool names with no `_` in the tool half. */
  readonly jointlessUrl: string
}

const withRoute = <A>(
  use: (served: Served) => Promise<A>,
  listenOn: { readonly host: string; readonly definitions?: boolean } = { host: "127.0.0.1" },
): Promise<A> => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "olai-route-")))
  fs.writeFileSync(path.join(root, "house.olai"), HOUSE)

  return Effect.gen(function*() {
    const store: OutlineStore = yield* Store.make({
      root,
      codec,
      watch: false,
      settle: "10 millis",
    })
    const ops = makeOps({claims: { current: TEST_CLAIMS }, format: "outline-olai",  store, root })
    const wired = yield* bind({
      hostname: hostname(),
      startedAt: "2026-08-29T09:31:00.000Z",
      plugins: yield* capabilitiesOver(store, ops, root, {definitions:listenOn.definitions ?? true}),
    })
    const runtime = yield* watchFault(wired.bound)
    yield* Effect.addFinalizer(() => Effect.promise(() => wired.bound.close()))

    const transport = mcpTransport()
    // THE BUNDLE THE SERVED FACE IS, off the rows this bind actually composed —
    // `bundle.ts`'s two halves, called as `binding.ts` and `endpoint.ts` call
    // them.
    //
    // IT WAS A FLAT CONTRACT AND A HAND-WRITTEN EXPOSE MAP OVER ONE `liveClient`
    // ROUTED BY `toOwner`, and none of those names exists. A member is addressed
    // through the row that declares it (`ops.node` is
    // `surface/outlines/ops/node`), which the per-sibling client does by
    // construction rather than by consulting a route.
    const rows = (): ReadonlyArray<Row> =>
      wired.bound.rows.map(row => ({ name: row.name, surface: row.surface, resources: row.resources ?? {}, tools: row.tools ?? [], charter: row.charter }))
    const panel = () => clientsFor(
      rows(),
      () => ({ group: wired.bound.group, handlers: wired.bound.handlers, writes: wired.bound.writes, expose: wired.faces.agent }),
      { writer: "mcp" },
    )
    let selectingTicket: string | null = null
    const tickets = ticketing({ reservations: WRITE_RESERVATIONS, bound: wired.bound, face: wired.faces.agent, ops, token: TOKEN, currentTicket: () => selectingTicket ?? currentTicket(), rows })
    yield* serveFace({
      // EVERY VERB COMES OFF ITS OWN ROW, including the plugin ones.
      // `vault-plugins_inspect`, `vault-plugins_run` and `vault-plugins_stop` used to arrive through
      // a second spread (`pluginTools()`), because they call a row's own client
      // rather than an ops-layer door; then through one build-wide table
      // (`agentTools()`) handed in flat. They are `olai-plugin-vault-plugins`'
      // own `tools.ts` now and they ride that row's SIBLING ENTRY, so the case
      // below that lists and calls all three is asking whether the roster
      // carries them — which is the question that replaced "does the filter
      // still name them".
      siblings: siblingsOf(rows(), row => bespokeFrom(row.name, row.tools as ReadonlyArray<Tool>, rows, {
        login: currentLogin,
        root,
        vintage: Effect.map(store.read("verified"), (aged) => aged.vintage),
        doorAt: () => tickets.doorAt(panel()),
        callerAt: () => tickets.callerAt(),
        record: (request) => ops.commit(request, "mcp"),
        push: ops.push,
      })),
      client: panel,
      rows,
      transport,
    })
    yield* Effect.addFinalizer(() => runtime.stopped)

    // olai's REAL listener, so the route is proved where it actually lives —
    // ranked against the shell's catch-all, on the socket a browser shares.
    // `listen` rather than `serve` for one reason: the token is minted inside
    // `serve` and handed only to the session it spawns, so a test that wanted
    // to present a valid one could not get it.
    const base = yield* listen({
      host: listenOn.host, port: 0,
      contributions: [{ routes: mcpRoute({ transport, token: TOKEN, who: PROXY }) }],
    })

    const url = `${base}${MCP_PATH}`
    const jointlessUrl = `${base}${MCP_JOINTLESS_PATH}`
    const postTo = (where: string) => (message: unknown, headers?: Record<string, string>) =>
      fetch(where, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          authorization: `Bearer ${TOKEN}`,
          ...headers,
        },
        body: JSON.stringify(message),
      })
    return yield* Effect.promise(() =>
      use({
        root,
        url,
        jointlessUrl,
        retainedTicket: () => {
          const ticket = tickets.mint(() => [], "chat-agent", { kind: "node", id: "seat" })
          selectingTicket = ticket.bearer
          try { return { ticket, client: tickets.doorAt(panel()) } }
          finally { selectingTicket = null }
        },
        mintTicket: () => tickets.mint(
          () => [],
          "chat-agent",
          { kind: "node", id: "seat" },
        ),
        post: postTo(url),
        postJointless: postTo(jointlessUrl),
      })
    )
  }).pipe(Effect.scoped, Effect.provide(SERVER_LAYERS), Effect.runPromise).finally(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })
}

const initialize = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "route.test", version: "0" },
  },
}

test("a POST is answered with JSON, not an SSE stream", async () => {
  await withRoute(async ({ post }) => {
    const response = await post(initialize)

    expect(response.status).toBe(200)
    // THE assertion. `text/event-stream` here is a client hanging on
    // `response.json()`, which is what the e2e chat scenarios saw.
    expect(response.headers.get("content-type")).toContain("application/json")

    const body = await response.json() as { result?: { serverInfo?: { name?: string } } }
    expect(body.result?.serverInfo?.name).toBe("olai")
  })
})

test("a tool call goes through and comes back as one reply", async () => {
  await withRoute(async ({ post }) => {
    await post(initialize)
    // The handshake's third leg. A notification, so the transport answers 202
    // with no body — and the server refuses real work until it has arrived,
    // which is the lifecycle the specification defines and the one every real
    // client follows.
    const ack = await post({ jsonrpc: "2.0", method: "notifications/initialized" })
    expect(ack.status).toBe(202)

    // `outlines_read` rather than `search_nodes`, which this used to call: the
    // matcher is a ROW now (`olai-plugin-search`) and this harness mounts none,
    // so a search here answers with the row's absence in words — one reply, which is
    // all this test claims, but a payload about an absent plugin rather than
    // about the transport. A read core answers for itself keeps the claim about
    // the thing under test: arguments in, one JSON reply out.
    const response = await post({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "outlines_read", arguments: { id: "kitchen" } },
    })

    expect(response.status).toBe(200)
    const body = await response.json() as {
      result?: { structuredContent?: { title?: string } }
    }
    expect(body.result?.structuredContent?.title).toBe("Kitchen remodel")
  })
})

test("tools/list and a resource read answer over the same POST", async () => {
  await withRoute(async ({ post }) => {
    await post(initialize)
    await post({ jsonrpc: "2.0", method: "notifications/initialized" })

    const listed = await post({ jsonrpc: "2.0", id: 2, method: "tools/list" })
    expect(listed.status).toBe(200)
    const tools = (await listed.json() as {
      result?: { tools?: ReadonlyArray<{ name: string }> }
    }).result?.tools ?? []
    expect(tools.map((tool) => tool.name)).toContain("outlines_done")
    expect(tools.map((tool) => tool.name)).toContain("outlines_index")
    expect(tools.map((tool) => tool.name)).not.toContain("plugins_configure")
    const configure = await post({ jsonrpc: "2.0", id: 99, method: "tools/call", params: { name: "plugins_configure", arguments: { name: "git", key: "commit", value: "auto" } } })
    const refused = await configure.json() as { error?: unknown; result?: { isError?: boolean } }
    expect(refused.error !== undefined || refused.result?.isError === true).toBe(true)

    const read = await post({
      jsonrpc: "2.0",
      id: 3,
      method: "resources/read",
      params: { uri: "surface://collections/outlines/outlines" },
    })
    expect(read.status).toBe(200)
    expect(JSON.stringify(await read.json())).toContain("house.olai")
  })
})

/** THE SECOND ADDRESS'S THREE CLAIMS: the names it lists, the names it takes,
 *  and the name it refuses. The stand-in that drives a real `agy` reaches olai's
 *  own tools through this path, so a list that leaked an underscore or a call
 *  that took one would break the one path a person is never asked about. */
test("the jointless address lists olai's tools under names with no underscore", async () => {
  await withRoute(async ({ post, postJointless }) => {
    await post(initialize)
    await post({ jsonrpc: "2.0", method: "notifications/initialized" })

    const listed = await postJointless({ jsonrpc: "2.0", id: 2, method: "tools/list" })
    expect(listed.status).toBe(200)
    const tools = (await listed.json() as {
      result?: { tools?: ReadonlyArray<{ name: string }> }
    }).result?.tools ?? []
    expect(tools.length).toBeGreaterThan(0)
    for (const tool of tools) expect(tool.name).not.toContain("_")
    expect(tools.map((tool) => tool.name)).toContain("outlinesDone")
    expect(tools.map((tool) => tool.name)).toContain("markdownRead")
  })
})

test("a jointless call runs the tool, and a name holding an underscore runs nothing", async () => {
  await withRoute(async ({ post, postJointless, root }) => {
    await post(initialize)
    await post({ jsonrpc: "2.0", method: "notifications/initialized" })

    // This bench serves one node, so that is the one the two calls name.
    const done = () => fs.readFileSync(path.join(root, "house.olai"), "utf8").includes(`"done"`)

    // THE OLD SPELLING IS NOBODY'S HERE: it is the name another server can hold,
    // and a call of it must not reach a tool of ours.
    const refused = await postJointless({
      jsonrpc: "2.0", id: 2, method: "tools/call",
      params: { name: "outlines_done", arguments: { id: "kitchen" } },
    })
    expect((await refused.json() as { error?: { code?: number } }).error?.code).toBe(-32602)
    expect(done()).toBe(false)

    const ran = await postJointless({
      jsonrpc: "2.0", id: 3, method: "tools/call",
      params: { name: "outlinesDone", arguments: { id: "kitchen" } },
    })
    expect((await ran.json() as { result?: { isError?: boolean } }).result?.isError).not.toBe(true)
    expect(done()).toBe(true)
  })
})

test("the jointless address refuses the SSE half too", async () => {
  await withRoute(async ({ jointlessUrl }) => {
    const response = await fetch(jointlessUrl, {
      method: "GET",
      headers: { authorization: `Bearer ${TOKEN}` },
    })
    expect(response.status).toBe(405)
  })
})

test("the address a chat is handed names the route's own two paths", () => {
  // The composition root spells both literals once; this holds them to the
  // route's constants, the way `dial.test.ts` holds its own `/mcp`.
  expect(toolServerAt("http://127.0.0.1:7714", "a-token")).toEqual({
    name: "olai",
    url: `http://127.0.0.1:7714${MCP_PATH}`,
    jointless: `http://127.0.0.1:7714${MCP_JOINTLESS_PATH}`,
    token: "a-token",
  })
})

/**
 * A refusal is an ANSWER on this transport too.
 *
 * `tools.test.ts` pins the contract — `isError` with the structured detail
 * beside the prose — over an `InMemoryTransport`, where a result is handed
 * across in one call. This face is the one transport olai wrote itself: a
 * half-duplex HTTP shape with a waiter table, built because neither of the
 * SDK's Streamable modes fits (`https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/surface-mcp-viewing.md`).
 * It has three ways to get a refusal wrong that an in-memory pair cannot have
 * — an HTTP status keyed off `isError`, a JSON-RPC `error` frame instead of a
 * result, or the structured half dropped in the reply's serialization — and
 * the panel's agent reads its refusals through exactly this pipe.
 */
test("a refused write crosses as a 200 result carrying its structured detail", async () => {
  await withRoute(async ({ post }) => {
    await post(initialize)
    await post({ jsonrpc: "2.0", method: "notifications/initialized" })

    const response = await post({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "outlines_done", arguments: { id: "nowhere" } },
    })

    // 200 and a RESULT: a refused write is something the server answered, not
    // something that went wrong in it.
    expect(response.status).toBe(200)
    const body = await response.json() as {
      error?: unknown
      result?: { isError?: boolean; structuredContent?: Record<string, unknown> }
    }
    expect(body.error).toBeUndefined()
    expect(body.result?.isError).toBe(true)
    expect(body.result?.structuredContent)
      .toMatchObject({ kind: "not-found", named: "nowhere" })
  })
})

test("from loopback the token is optional", async () => {
  await withRoute(async ({ post }) => {
    // No Authorization at all — the `.mcp.json` HTTP client. Loopback is
    // who you are, and that is the whole of the authentication.
    const response = await post(initialize, { authorization: "" })
    expect(response.status).toBe(200)
    const body = await response.json() as { result?: { serverInfo?: { name?: string } } }
    expect(body.result?.serverInfo?.name).toBe("olai")
  })
})

test("from loopback a token is accepted, not required", async () => {
  await withRoute(async ({ post }) => {
    // The chat keeps sending the one it was handed. Harmless either way.
    const response = await post(initialize)
    expect(response.status).toBe(200)
  })
})

test("from loopback a wrong token is still accepted", async () => {
  await withRoute(async ({ post }) => {
    const response = await post(initialize, { authorization: "Bearer wrong" })
    expect(response.status).toBe(200)
  })
})

test("releasing a node ticket closes it without changing arbitrary loopback tokens", async () => {
  await withRoute(async ({ mintTicket, post, root }) => {
    await post(initialize)
    await post({ jsonrpc: "2.0", method: "notifications/initialized" })

    const ticket = mintTicket()
    const call = (id: number, key: string, bearer: string) =>
      post({
        jsonrpc: "2.0",
        id,
        method: "tools/call",
        params: { name: "outlines_prop", arguments: { id: "kitchen", key, value: "yes" } },
      }, { authorization: `Bearer ${bearer}` })

    const active = await call(20, "active-ticket", ticket.bearer)
    expect((await active.json() as { error?: unknown }).error).toBeUndefined()
    ticket.release()

    const stale = await call(21, "stale-ticket", ticket.bearer)
    const refused = await stale.json() as {
      result?: { isError?: boolean; structuredContent?: { reason?: string } }
    }
    expect(refused.result?.isError).toBe(true)
    expect(refused.result?.structuredContent?.reason).toContain("conversation has been reaped")

    // The old local-client affordance is a different namespace and remains
    // unfenced; recognizing stale node tickets must not redefine it.
    const local = await call(22, "local-token", "arbitrary-local-token")
    expect((await local.json() as { error?: unknown }).error).toBeUndefined()

    const contents = fs.readFileSync(path.join(root, "house.olai"), "utf8")
    expect(contents).toContain("active-ticket")
    expect(contents).not.toContain("stale-ticket")
    expect(contents).toContain("local-token")
  })
})

/**
 * THE THREE VERBS A PLUGIN'S AUTHOR HAS, ON THE WIRE — because being on the
 * FACE turned out not to be the same thing as being reachable.
 *
 * `faces.test.ts` pins `plugins.inspect`, `plugins.run` and `plugins.stop` on
 * the agent face, and that gates what a caller may CALL. What an ACP engine is
 * OFFERED is the tool list, which is a different table — so the doc's first
 * instruction to an author, *read `plugins.inspect` before writing code*, named
 * something no agent could reach, and a node agent working on this branch found
 * it by trying (juspay/olai#506).
 *
 * So the question is asked here rather than one layer up: through the route, as
 * a `tools/call`, on a node ticket, which is exactly what a session holds.
 */
test("a node ticket can list and call the three plugin verbs", async () => {
  await withRoute(async ({ mintTicket, post }) => {
    await post(initialize)
    await post({ jsonrpc: "2.0", method: "notifications/initialized" })

    const ticket = mintTicket()
    const bearer = { authorization: `Bearer ${ticket.bearer}` }

    // ADVERTISED, which is the half a face gate says nothing about.
    const listed = await (await post({ jsonrpc: "2.0", id: 40, method: "tools/list" }, bearer))
      .json() as { result?: { tools?: ReadonlyArray<{ name: string }> } }
    const names = (listed.result?.tools ?? []).map((one) => one.name)
    expect(names).toContain("vault-plugins_guide")
    expect(names).toContain("vault-plugins_inspect")
    expect(names).toContain("vault-plugins_write")
    expect(names).toContain("vault-plugins_run")
    expect(names).toContain("vault-plugins_stop")

    // ...and answered. The catalog is read off the live registry, so the
    // assertion is that it names the things a half is written against rather
    // than that it names any particular one.
    const inspected = await (await post({
      jsonrpc: "2.0",
      id: 41,
      method: "tools/call",
      params: { name: "vault-plugins_inspect", arguments: {} },
    }, bearer)).json() as { result?: { structuredContent?: Record<string, unknown> } }
    const said = inspected.result?.structuredContent
    expect(said?.modules).toEqual(["@olai/plugin-api", "effect", "solid-js"])
    expect(said?.services).toContainEqual({ key: "kinds", half: "server", availability: "core" })
    expect((said?.slots as ReadonlyArray<{ name: string }>).map((one) => one.name))
      .toContain("outline.row.chip")
    expect(said?.layout).toEqual({
      folder: "plugins/",
      readme: "README.md",
      server: "server.ts",
      browser: "browser.tsx",
      settings: {
        file: "_olai/Settings.olai",
        schema: "Config",
        properties: "a node titled after the plugin's word in _olai/Settings.olai; its properties are the Config leaves and child nodes hold schema sections",
        reserved: ["approved", "on", "checked"],
      },
    })

    // ...AND THE GUIDE, which is the one answer an agent in a vault with no
    // olai checkout cannot get any other way: the page a person reads, shipped
    // inside the binary.
    const guided = await (await post({
      jsonrpc: "2.0",
      id: 43,
      method: "tools/call",
      params: { name: "vault-plugins_guide", arguments: {} },
    }, bearer)).json() as { result?: { structuredContent?: { text?: string; folder?: string } } }
    expect(guided.result?.structuredContent?.folder).toBe("plugins/")
    expect(guided.result?.structuredContent?.text ?? "").toContain("@olai/plugin-api")

    // ...and the feedback loop, on a word this vault does not define: a refusal
    // that says what a definition IS, which is the sentence an author who has
    // not written one yet needs.
    const ran = await (await post({
      jsonrpc: "2.0",
      id: 42,
      method: "tools/call",
      params: { name: "vault-plugins_run", arguments: { name: "swatch" } },
    }, bearer)).json() as {
      result?: { isError?: boolean; structuredContent?: { reason?: string } }
    }
    expect(ran.result?.isError).toBe(true)
    expect(ran.result?.structuredContent?.reason).toContain("defines no plugin")
    expect(ran.result?.structuredContent?.reason).toContain("server.ts")
  })
})

/**
 * A SESSION MAY NOT APPROVE THE PLUGIN IT WROTE — through the route, on a real
 * ticket, because that is the layer the hole was in.
 *
 * `plugins.approve` is on the browser face and no other, and `faces.test.ts`
 * pins that as an exact set. What that does not cover is the FACT the verb
 * guards: an approval is an ordinary custom property on an ordinary node, a
 * definition an agent wrote is inside that agent's own subtree by construction,
 * and `outlines_prop` writes any custom key that is not spelled like a field. So the
 * agent could approve itself through a door it already held.
 *
 * The door's forbidden table is what closes it (`olai-plugin-mcp`'s `tickets.ts`), and this is
 * the test that asks the question the way an agent would: the same call, the
 * same bearer, one key apart. The one that lands is what makes the refusal
 * about THAT KEY rather than about the subtree.
 */
for (const definitions of [true, false]) test(`a node ticket cannot write approval with vault policy ${definitions ? "present" : "absent"}`, async () => {
  await withRoute(async ({ mintTicket, post, root }) => {
    await post(initialize)
    await post({ jsonrpc: "2.0", method: "notifications/initialized" })

    const ticket = mintTicket()
    const call = (id: number, key: string) =>
      post({
        jsonrpc: "2.0",
        id,
        method: "tools/call",
        params: { name: "outlines_prop", arguments: { id: "kitchen", key, value: "always" } },
      }, { authorization: `Bearer ${ticket.bearer}` })

    const ordinary = await call(30, "some-other-key")
    expect((await ordinary.json() as { error?: unknown }).error).toBeUndefined()

    const approval = await call(31, "approved")
    const refused = await approval.json() as {
      result?: { isError?: boolean; structuredContent?: { reason?: string } }
    }
    expect(refused.result?.isError).toBe(true)
    expect(refused.result?.structuredContent?.reason).toContain("may not write")
    expect(refused.result?.structuredContent?.reason).toContain("the plugin's own page")

    const contents = fs.readFileSync(path.join(root, "house.olai"), "utf8")
    expect(contents).toContain("some-other-key")
    expect(contents).not.toContain("approved")
  }, {host:"127.0.0.1", definitions})
})

/**
 * Off loopback the bearer is still the gate.
 *
 * Bound to every interface so a request can arrive from an address that is
 * not 127.0.0.1; fetched at that address so the kernel reports it as the
 * peer. A machine with no non-loopback IPv4 cannot pose the question, and
 * says so rather than passing a test that never ran.
 */
test("off loopback the bearer is still required", async () => {
  const peer = nonLoopbackIPv4()
  if (peer === undefined) {
    throw new Error(
      "off-loopback /mcp auth needs a non-loopback IPv4 to connect from — " +
        "this machine has none",
    )
  }

  await withRoute(async ({ url }) => {
    const port = Number(new URL(url).port)
    // Bind the CLIENT to the non-loopback address. Fetching the LAN IP
    // from the same host often hairpins via 127.0.0.1, which would
    // silently test the wrong thing.
    for (const where of [MCP_PATH, MCP_JOINTLESS_PATH]) {
      const response = await postFrom(peer, port, initialize, where)
      expect(response.status).toBe(401)
      expect(response.body).toBe("unauthorized")
    }
  }, { host: "0.0.0.0" })
})

test("loopback is exactly 127.0.0.1, ::1, and the IPv4-mapped form", () => {
  expect(fromLoopback("127.0.0.1")).toBe(true)
  expect(fromLoopback("::1")).toBe(true)
  expect(fromLoopback("::ffff:127.0.0.1")).toBe(true)
  expect(fromLoopback("10.0.0.4")).toBe(false)
  expect(fromLoopback("192.168.1.10")).toBe(false)
  expect(fromLoopback("8.8.8.8")).toBe(false)
})

test("mcpAllowed skips the bearer only on a known loopback peer", () => {
  const token = "secret"
  expect(mcpAllowed(Option.some("127.0.0.1"), undefined, token)).toBe(true)
  expect(mcpAllowed(Option.some("127.0.0.1"), "Bearer secret", token)).toBe(true)
  expect(mcpAllowed(Option.some("10.0.0.4"), undefined, token)).toBe(false)
  expect(mcpAllowed(Option.some("10.0.0.4"), "Bearer secret", token)).toBe(true)
  expect(mcpAllowed(Option.some("10.0.0.4"), "Bearer wrong", token)).toBe(false)
  // Unknown peer — refuse rather than guess.
  expect(mcpAllowed(Option.none(), undefined, token)).toBe(false)
})

/** First non-internal IPv4, if this machine has one. */
const nonLoopbackIPv4 = (): string | undefined => {
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const addr of addrs ?? []) {
      if (addr.family === "IPv4" && !addr.internal) return addr.address
    }
  }
  return undefined
}

/** POST one of this server's two paths from a specific local address, so the
 *  kernel reports that peer. */
const postFrom = (
  localAddress: string,
  port: number,
  message: unknown,
  where: string = MCP_PATH,
): Promise<{ readonly status: number; readonly body: string }> =>
  new Promise((resolve, reject) => {
    const req = http.request({
      host: localAddress,
      port,
      path: where,
      method: "POST",
      localAddress,
      headers: { "content-type": "application/json", accept: "application/json" },
    }, (res) => {
      const chunks: Buffer[] = []
      res.on("data", (chunk: Buffer) => chunks.push(chunk))
      res.on("end", () =>
        resolve({
          status: res.statusCode ?? 0,
          body: Buffer.concat(chunks).toString("utf8"),
        }))
    })
    req.on("error", reject)
    req.end(JSON.stringify(message))
  })

test("the SSE half is refused, because this face pushes nothing", async () => {
  await withRoute(async ({ url }) => {
    const response = await fetch(url, {
      method: "GET",
      headers: { authorization: `Bearer ${TOKEN}` },
    })
    expect(response.status).toBe(405)
  })
})

/**
 * Garbage in, an ANSWER out — not silence.
 *
 * A body that parses as JSON but is not a message (`null`, `42`, `[]`) reaches
 * the SDK's `Protocol` as something it reports to `onerror` and never replies
 * to. Through a half-duplex transport that is indistinguishable from a
 * notification: 202, no frame, and a client that expected one waits forever.
 * The hand-rolled dispatch this replaced judged the shape itself and answered
 * `-32600`, so the judgement stays at the edge where it always was.
 *
 * Not the chat path — no real client sends these — which is exactly why it is
 * worth a test: nothing else would ever notice it break.
 */
test("a body that is not a JSON-RPC message is refused, not silently accepted", async () => {
  await withRoute(async ({ post }) => {
    for (const garbage of [null, 42, [], "a string"]) {
      const response = await post(garbage)
      expect(response.status).toBe(400)
      const body = await response.json() as { error?: { code?: number } }
      expect(body.error?.code).toBe(-32600)
    }
  })
})


/**
 * The waiter table, driven directly.
 *
 * Through HTTP this would be a race: `search_nodes` answers in microseconds, so
 * two POSTs sharing an id would almost never actually overlap and the test
 * would pass without exercising anything. Driving the transport with an
 * `onmessage` that never answers makes the collision certain.
 *
 * What it guards: the second `ask` used to `set` over the first's resolver,
 * which dropped it on the floor — that POST then hung until the process died.
 * A client reusing an id is a client bug; a request that never comes back was
 * ours.
 */
test("an id already in flight is answered rather than overwriting its waiter", async () => {
  const transport = mcpTransport()
  // Nothing answers, so the first request stays in flight for the whole test.
  transport.onmessage = () => {}

  const first = transport.ask({ jsonrpc: "2.0", id: 7, method: "tools/list" })
  const second = await transport.ask({ jsonrpc: "2.0", id: 7, method: "tools/list" }) as {
    id?: number
    error?: { code?: number }
  }

  expect(second.id).toBe(7)
  expect(second.error?.code).toBe(-32600)

  // And the FIRST is still waiting for its real answer rather than having been
  // resolved or forgotten — which is the half that used to break.
  let settled = false
  void first.then(() => {
    settled = true
  })
  await new Promise((resolve) => setTimeout(resolve, 10))
  expect(settled).toBe(false)

  // Closed rather than left pending: `close` answers its waiters so a shutdown
  // cannot strand one.
  await transport.close()
  expect(await first).toBeNull()
})

/**
 * WHO A WRITE IS ATTRIBUTED TO IS A FACT ABOUT THE REQUEST, not about the face.
 *
 * The face behind this route is built once, at boot, with one transport and one
 * set of handlers. The login is not: a reverse proxy injects it per request, and
 * two people can be behind one proxy. So it travels beside the request in an
 * `AsyncLocalStorage` (`./route.ts`'s `WHOSE`) rather than bound into the face
 * — and the reason it is that and not a field is exactly what the second case
 * below measures. A field would be a race whose failure mode is a capture
 * attributed to the wrong person, silently, and permanently, in a file.
 */
test("a capture is recorded as the login the proxy named on THAT request", async () => {
  await withRoute(async ({ post, root }) => {
    await post(initialize)
    await post({ jsonrpc: "2.0", method: "notifications/initialized" })

    await post(
      {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "capture_add", arguments: { title: "from the tailnet" } },
      },
      { "Tailscale-User-Login": "srid@github" },
    )
    // …and one with no proxy in front of it at all, which is what a direct
    // loopback call is. The ruling: a door that knows nobody writes NO
    // attribution rather than a made-up one.
    await post({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "capture_add", arguments: { title: "from nobody" } },
    })

    const inbox = fs.readFileSync(path.join(root, "_olai", "Inbox.olai"), "utf8")
    const rows = inbox.trim().split("\n").map((line) => JSON.parse(line) as {
      title?: string
      custom?: Record<string, string>
    })
    expect(rows.find((row) => row.title === "from the tailnet")?.custom).toEqual({
      "captured-by": "srid@github",
    })
    expect(rows.find((row) => row.title === "from nobody")?.custom).toBeUndefined()
  })
})

test("…and two people behind one proxy do not get each other's", async () => {
  // Two calls in flight at once, through one face, one transport and one set of
  // handlers — because two people behind one proxy is the ordinary case for the
  // deployment this door is reached through, and a capture attributed to the
  // wrong person is not a crash, not a refusal, and not discoverable
  // afterwards: it is a file that quietly says the wrong thing.
  //
  // WHAT THIS DOES NOT PROVE, said out loud because it was measured: it does not
  // demonstrate that the `AsyncLocalStorage` is load-bearing. Swapping it for a
  // plain module-level field leaves this case green, because the login is read
  // SYNCHRONOUSLY at the top of the handler (`../mcp/tools.ts`), on the
  // request's own stack, before anything can yield to the other request — and
  // that is what actually makes it right. The storage is the structural half of
  // the same guarantee: it survives a handler that starts reading it later,
  // which a field would not, and it is what makes "read it later" a safe thing
  // for the next person to write rather than a trap.
  await withRoute(async ({ post, root }) => {
    await post(initialize)
    await post({ jsonrpc: "2.0", method: "notifications/initialized" })

    const capture = (id: number, title: string, login: string) =>
      post(
        {
          jsonrpc: "2.0",
          id,
          method: "tools/call",
          params: { name: "capture_add", arguments: { title } },
        },
        { "Tailscale-User-Login": login },
      )

    await Promise.all([
      capture(10, "ada's line", "ada@example.com"),
      capture(11, "grace's line", "grace@example.com"),
    ])

    const inbox = fs.readFileSync(path.join(root, "_olai", "Inbox.olai"), "utf8")
    const rows = inbox.trim().split("\n").map((line) => JSON.parse(line) as {
      title?: string
      custom?: Record<string, string>
    })
    expect(rows.find((row) => row.title === "ada's line")?.custom).toEqual({
      "captured-by": "ada@example.com",
    })
    expect(rows.find((row) => row.title === "grace's line")?.custom).toEqual({
      "captured-by": "grace@example.com",
    })
  })
})


test("releasing a ticket closes a retained client and the delayed next step of a tool", async () => {
  await withRoute(async ({ retainedTicket, root }) => {
    const { ticket, client } = retainedTicket()
    // THROUGH THE ROW THAT DECLARES IT. It was `client.surface.ops.run(…)` on
    // one flat client over an un-prefixed namespace; a ticketed door is a
    // bundle now (juspay/kolu#2234) and `ops.run` is four rows' member, so the
    // caller says which one it means. What is being asked is unchanged — the
    // rule
    // rides the writer, per call, on whichever client the caller holds.
    const run = (title: string) =>
      client.clients!["outlines"]!.surface.ops!.run!({ op: "title", id: "kitchen", title })
    await Effect.runPromise(run("accepted before release"))
    // A multi-step tool can already hold both the client and its next lazy
    // Effect when its owning session is released. It must recheck the fence.
    const next = run("forbidden delayed write")
    ticket.release()
    ticket.release()
    await expect(Effect.runPromise(next)).rejects.toThrow("conversation has been reaped")
    await expect(Effect.runPromise(run("forbidden retained write"))).rejects.toThrow("conversation has been reaped")
    const contents = fs.readFileSync(path.join(root, "house.olai"), "utf8")
    expect(contents).toContain("accepted before release")
    expect(contents).not.toContain("forbidden")
  })
})
