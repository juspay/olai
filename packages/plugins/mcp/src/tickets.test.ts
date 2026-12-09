/**
 * A RELEASED TICKET STAYS FENCED — over a rooted bundle, which is the only part
 * of this case that changed.
 *
 * The claim is exactly what it was: a door minted for a session goes on
 * refusing after that session is released, even when the provider behind it
 * RETURNS with fresh handlers, because the session rule rides the writer and is read
 * per call rather than captured when the door was built. What used to hold it
 * was one flat client (`liveClient`) over bare tags and a `route` handed into
 * `ticketing`. juspay/kolu#2234 replaced both: the door is a
 * `RootedSurfaceClients` with one client per standing row, and `ticketing` takes
 * `rows` so a ticketed bundle carries a client for exactly the siblings the
 * unticketed one does. So the call is
 * `panel.clients!.outlines!.surface.ops.run(…)` rather than
 * `panel.surface.ops.run(…)` — a member is addressed through the row that
 * declares it now, and there is no un-prefixed namespace left to address it in.
 */
import { expect, test } from "bun:test"
import { defineSurface } from "@kolu/surface/define"
import { exposeRootedFaces, type FaceExposure } from "@kolu/surface/expose"
import { implementRootedSurfaces } from "@kolu/surface/server"
import type { RootedSurfaceClients } from "@kolu/surface/client"
import { Effect, Schema } from "effect"
import { RequestAuthority } from "@olai/plugin-api/authority"
import { liveOps, type SessionRule } from "@olai/ops"
import { ticketing } from "./tickets.ts"
import { clientsFor, type Row } from "./bundle.ts"
import type { Bound } from "./authority.ts"

/** One row's STANDALONE spec, mounted under the key its client is built for. */
const contract = defineSurface({ procedures: { ops: { run: { input: Schema.Unknown, output: Schema.Unknown } } } })
/** No core — core's members are on no agent face. */
const core = defineSurface({})
const ROW = "outlines"

/** A generation that either serves the row or does not, so "the row left" is a
 *  roster the bundle is read out of rather than a flag. */
const generation = (name: string, mounted: boolean) => {
  const invoked: string[] = []
  const runtime = implementRootedSurfaces(core, {}, {})
  if (mounted) {
    runtime.mount(ROW, contract, {
      procedures: { ops: { run: () => Effect.gen(function*() {
        const authority = yield* RequestAuthority
        if ((authority.rule as SessionRule)._tag === "closed") return yield* Effect.die(new Error("released credential"))
        invoked.push(`${name}:${authority.writer}`)
        return {}
      }) } },
    })
  }
  const expose = mounted
    ? exposeRootedFaces(core, {}, { [ROW]: contract }, { [ROW]: { "ops.run": "tool" } })
    : exposeRootedFaces(core, {}, {}, {})
  return {
    invoked,
    close: () => runtime.close(),
    /** The rows this generation is standing — what `ticketing` mints a bundle
     *  from, and what makes a departed row ABSENT from `clients` rather than
     *  present and unserved. Nothing here publishes a `surface://` resource. */
    rows: (): ReadonlyArray<Row> =>
      mounted ? [{ name: ROW, surface: contract, resources: {}, tools: [] }] : [],
    bound: (): Bound & { readonly expose: FaceExposure } => ({
      group: runtime.group,
      handlers: runtime.handlers,
      // Scoped, as the composition root scopes a row's declared writes.
      writes: mounted ? [`surface/${ROW}/ops/run`] : [],
      expose,
    }),
  }
}

/** The one call every step below makes, through whichever door it was handed. */
const run = (door: RootedSurfaceClients, title: string) =>
  door.clients![ROW]!.surface.ops!.run!({ op: "title", id: "seat", title })

test("a released retained ticket remains closed when a provider returns with fresh handlers", async () => {
  const first = generation("first", true)
  const second = generation("second", true)
  const absent = generation("absent", false)
  let live = first
  let bearer: string | null = null
  const tickets = ticketing({
    reservations: [],
    bound: () => live.bound(),
    face: () => live.bound().expose,
    ops: liveOps(() => undefined),
    token: "operator",
    currentTicket: () => bearer,
    rows: () => live.rows(),
  })
  const panel = () => clientsFor(live.rows(), () => live.bound(), { writer: "mcp" })
  const one = tickets.mint(() => [], "chat-agent", { kind: "node", id: "seat" })
  bearer = one.bearer
  // RETAINED ACROSS EVERY GENERATION BELOW, which is the whole point: the door
  // is built once, here, and each of the three claims is about what it does
  // afterwards.
  const retained = tickets.doorAt(panel())
  try {
    await Effect.runPromise(run(retained, "change"))

    // The row leaves. Its client is still IN the retained bundle — that is what
    // "retained" means — but the generation it dispatches into serves nothing at
    // that tag, so the refusal is the absent capability's.
    live = absent
    await first.close()
    await expect(Effect.runPromise(run(retained, "change"))).rejects.toThrow("capability")

    // The ticket is released and the provider RETURNS. Fresh handlers, the same
    // held door — and the rule, read per call off the writer, is what refuses.
    one.release()
    live = second
    await expect(Effect.runPromise(run(retained, "change"))).rejects.toThrow("released credential")

    // ...and a NEW ticket over the same live generation writes, so the refusal
    // above was about the released credential rather than about anything having
    // gone stale.
    const next = tickets.mint(() => [], "chat-agent", { kind: "node", id: "seat" })
    bearer = next.bearer
    await Effect.runPromise(run(tickets.doorAt(panel()), "fresh"))
    expect([...first.invoked, ...second.invoked]).toEqual(["first:chat-agent", "second:chat-agent"])
    next.release()
  } finally {
    await Promise.all([first.close(), second.close(), absent.close()])
  }
})

/**
 * A READ-ONLY CONVERSATION'S TICKET IS `closed` FOR EVERY VAULT WRITE, and it
 * is READ PER CALL.
 *
 * The rule is the whole of this feature's vault half: a conversation a plugin
 * opened to READ something holds a credential whose answer at the write gate
 * is the same one a released ticket gives — not a list of forbidden keys,
 * which would be a fence with the rest of the directory beside it. Per call,
 * because the restriction is written just before the chat is started and the
 * ticket outlives both.
 *
 * The same registry answers `readOnlyAt` for the bearer the route resolved,
 * which is what `./tools.ts` turns a mutating tool down on.
 */
test("a read-only ticket is closed for every write, and names the plugin it keeps", async () => {
  const only = generation("only", true)
  let bearer: string | null = null
  let rule: { readonly keeps: string } | null = null
  const tickets = ticketing({
    reservations: [],
    bound: () => only.bound(),
    face: () => only.bound().expose,
    ops: liveOps(() => undefined),
    token: "operator",
    currentTicket: () => bearer,
    rows: () => only.rows(),
  })
  const panel = () => clientsFor(only.rows(), () => only.bound(), { writer: "mcp" })
  const ticket = tickets.mint(() => [], "chat-agent", { kind: "node", id: "seat" }, undefined, () => rule === null ? null : { rule, person: false })
  bearer = ticket.bearer
  try {
    // Unrestricted while the vault says nothing: the credential is an ordinary
    // session's.
    await Effect.runPromise(run(tickets.doorAt(panel()), "change"))
    expect(tickets.readOnlyAt()).toBe(null)

    rule = { keeps: "dashboard" }
    await expect(Effect.runPromise(run(tickets.doorAt(panel()), "change"))).rejects.toThrow("released credential")
    expect(tickets.readOnlyAt()).toEqual({ rule: { keeps: "dashboard" }, person: false })
    expect(only.invoked).toEqual(["only:chat-agent"])

    // ...and the bearer is forgotten with the seat, so nothing resolves it.
    ticket.release()
    expect(tickets.readOnlyAt()).toBe(null)
  } finally {
    await only.close()
  }
})

test("a read-only ticket is open for the vault only while the person's own turn runs", async () => {
  const only = generation("only", true)
  let bearer: string | null = null
  let held: { readonly rule: { readonly keeps: string; readonly reads?: "lists" }; readonly person: boolean } | null = null
  const tickets = ticketing({
    reservations: [],
    bound: () => only.bound(),
    face: () => only.bound().expose,
    ops: liveOps(() => undefined),
    token: "operator",
    currentTicket: () => bearer,
    rows: () => only.rows(),
  })
  const panel = () => clientsFor(only.rows(), () => only.bound(), { writer: "mcp" })
  const ticket = tickets.mint(() => [], "chat-agent", { kind: "node", id: "seat" }, undefined, () => held)
  bearer = ticket.bearer
  try {
    // An update's turn: closed, in the same arm a released credential takes.
    held = { rule: { keeps: "dashboard" }, person: false }
    await expect(Effect.runPromise(run(tickets.doorAt(panel()), "change"))).rejects.toThrow("released credential")
    // ...the person's own turn of a chat that reads the lists: open, and read
    // on THIS call rather than at mint.
    held = { rule: { keeps: "dashboard", reads: "lists" }, person: true }
    await Effect.runPromise(run(tickets.doorAt(panel()), "change"))
    expect(only.invoked).toEqual(["only:chat-agent"])
    // ...and the next call, after that turn ended, is closed again.
    held = { rule: { keeps: "dashboard" }, person: false }
    await expect(Effect.runPromise(run(tickets.doorAt(panel()), "change"))).rejects.toThrow("released credential")
    // A plain read-only chat has no turn that may change: the person's own
    // leaves its write door closed.
    held = { rule: { keeps: "dashboard" }, person: true }
    await expect(Effect.runPromise(run(tickets.doorAt(panel()), "change"))).rejects.toThrow("released credential")
    // A released credential stays closed whatever the turn now says.
    ticket.release()
    held = { rule: { keeps: "dashboard", reads: "lists" }, person: true }
    await expect(Effect.runPromise(run(tickets.doorAt(panel()), "change"))).rejects.toThrow("released credential")
  } finally {
    await only.close()
  }
})

test("a ticket minted before a row was switched on reaches that row once it stands", async () => {
  const absent = generation("absent", false)
  const arrived = generation("arrived", true)
  let live = absent
  let bearer: string | null = null
  const tickets = ticketing({
    reservations: [],
    bound: () => live.bound(),
    face: () => live.bound().expose,
    ops: liveOps(() => undefined),
    token: "operator",
    currentTicket: () => bearer,
    rows: () => live.rows(),
  })
  const panel = () => clientsFor(live.rows(), () => live.bound(), { writer: "mcp" })
  const one = tickets.mint(() => [], "chat-agent", { kind: "node", id: "seat" })
  bearer = one.bearer
  try {
    expect(tickets.doorAt(panel()).clients![ROW]).toBeUndefined()
    // The conversation keeps its ticket while the row is switched on.
    live = arrived
    await Effect.runPromise(run(tickets.doorAt(panel()), "arrived"))
    expect(arrived.invoked).toEqual(["arrived:chat-agent"])
    one.release()
  } finally {
    await Promise.all([absent.close(), arrived.close()])
  }
})

test("a call names the conversation its ticket was minted for; the loopback door, an unknown token and a released ticket name none", async () => {
  const live = generation("live", true)
  let bearer: string | null = null
  const tickets = ticketing({
    reservations: [],
    bound: () => live.bound(),
    face: () => live.bound().expose,
    ops: liveOps(() => undefined),
    token: "operator",
    currentTicket: () => bearer,
    rows: () => live.rows(),
  })
  try {
    const node = tickets.mint(() => [], "chat-agent", { kind: "node", id: "kitchen" })
    const note = tickets.mint(() => [], "chat-agent", { kind: "note", path: "notes/plan.md" })
    bearer = node.bearer
    expect(tickets.callerAt()).toEqual({ about: { kind: "node", id: "kitchen" } })
    bearer = note.bearer
    expect(tickets.callerAt()).toEqual({ about: { kind: "note", path: "notes/plan.md" } })
    bearer = null
    expect(tickets.callerAt()).toBeNull()
    bearer = "operator"
    expect(tickets.callerAt()).toBeNull()
    bearer = "olai-node-forged"
    expect(tickets.callerAt()).toBeNull()
    node.release()
    bearer = node.bearer
    expect(tickets.callerAt()).toBeNull()
    note.release()
  } finally {
    await live.close()
  }
})
