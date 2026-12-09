/** Per-node session credentials. The ticket registry owns the remaining write
 * rule, so releasing a node scope drops its whole MCP footprint at once. */
import { Schema } from "effect"
import { type AgentItem, Writer } from "@olai/format"
import type { FaceExposure } from "@kolu/surface/expose"
import type { CalledFrom, Confinement, SessionRule, Ops } from "@olai/ops"
import { randomBytes } from "node:crypto"

import { type Bound } from "./authority.ts"
import type { RootedSurfaceClients } from "@kolu/surface/client"
import { clientsFor, type Row } from "./bundle.ts"
import type { Reading } from "./live-client.ts"
import { opened } from "./restriction.ts"
import type { Restricted } from "@olai/plugin-api/services"

/**
 * THE WORDS NO SESSION MAY WRITE, whatever node it is on.
 *
 * ## The hole this closes
 *
 * Phase 12 draws its boundary on a surface member: `plugins.approve` is on the
 * BROWSER face and no other, and `faces.test.ts` pins that as an exact set. But
 * the STATE that member guards is an ordinary custom property on an ordinary
 * node — `approved`, on the plugin's own row in `_olai/Settings.olai`, where
 * every other row's consent already lives — and `set_prop` writes any custom
 * key that is not spelled like a field. A node agent's door writes the vault,
 * and the settings file is a file in it. So:
 *
 *     set_prop {"id": "<the plugin's settings node>", "key": "approved", "value": "always"}
 *
 * is a legal write through a door the agent already held, the revision
 * publishes, the approval reads true, and code an agent wrote mounts with the
 * process's authority having been read by nobody. The verb was closed and the
 * fact was not: the boundary was drawn on one member of a face and reached
 * around through another.
 *
 * ## Why it is closed HERE
 *
 * Because this is the one place that holds both halves. `@olai/ops` may not
 * know what a plugin is; `olai-plugin-chat` supplies the keys a SESSION is
 * seated on, with its own sentence for them, and has no business knowing phase
 * 12's words; and the remaining rule is minted right here, per session, by the
 * MCP activation. So the ticket's forbidden table is the union of what the
 * session contributed and what this build's own vocabulary reserves — each
 * half carrying the clause its own author wrote.
 *
 * IT IS EVERY NODE AND NOT ONLY A PLUGIN'S, deliberately. An agent that could
 * write `approved` onto a node nothing reads yet could write the folder
 * afterwards and be approved from the first revision it was a plugin — so a
 * rule that asked "is this the settings node of a plugin right now" would be a
 * rule about the order of two writes. The word is core's
 * ([website/docs/dynamic-plugins.md]), and a word core claims is one a session's door
 * does not write.
 *
 * A PERSON'S face is untouched: `plugins.approve` runs under this runtime's own
 * writer with no session rule at all, which is the same shape a keystroke has.
 */

export interface Ticket {
  readonly bearer: string
  readonly release: () => void
}

export interface Tickets {
  readonly mint: (
    forbidden: () => ReadonlyArray<{ readonly key: string; readonly says: string }>,
    writer: string,
    /** The item the session is seated on — see `@olai/plugin-api`'s `Tools.ticket`. */
    about: AgentItem,
    /** The fence, read per call — see `@olai/plugin-api`'s `Tools.ticket`. */
    confined?: () => Confinement | null,
    /** ...AND WHETHER THIS SESSION CHANGES ANYTHING AT ALL, read per call
     *  beside the fence. A read-only ticket's rule is `closed` for every vault
     *  write — there is no key-by-key arm to this one, because the whole write
     *  door is the thing being withheld — and `./tools.ts` reads the same
     *  answer back off {@link Tickets.readOnlyAt} to refuse another row's
     *  mutating tool, which never reaches that door at all. */
    readOnly?: () => Restricted | null,
  ) => Ticket
  readonly doorAt: (held: RootedSurfaceClients) => RootedSurfaceClients
  /** WHICH CONVERSATION THIS REQUEST COMES FROM: the item its ticket was minted
   *  for, or `null` for the loopback door, a released ticket and any token this
   *  mint did not issue. Read on the request's own stack, as `doorAt` is. */
  readonly callerAt: () => CalledFrom | null
  /**
   * WHAT THE CALLER OF THIS REQUEST MAY NOT CHANGE — the restriction on the
   * bearer the route resolved, or `null` for every other caller.
   *
   * BESIDE {@link doorAt} AND NOT INSIDE IT, because the two rules land in
   * different places: the vault's is enforced by `@olai/ops` behind the bundle
   * this hands out, and a mail archive or a terminal is a tool call that never
   * touches a write gate — so the one place both can be judged is the tool
   * handler, and it asks this.
   */
  readonly readOnlyAt: () => Restricted | null
}

export const ticketing = (options: {
  readonly reservations: ReadonlyArray<{ readonly key: string; readonly says: string; readonly file?: string }>
  readonly bound: Pick<Bound, "group" | "handlers" | "writes"> | (() => Pick<Bound, "group" | "handlers" | "writes">)
  readonly face: FaceExposure | (() => FaceExposure)
  readonly ops: Ops
  readonly currentTicket: () => string | null
  readonly token: string
  /** Which rows are standing, so a ticketed bundle carries a client for exactly
   *  the siblings the unticketed one does. Read afresh for each generation of
   *  the served bundle, because a ticket outlives a recompose. */
  readonly rows: () => ReadonlyArray<Row>
}): Tickets => {
  const prefix = "olai-node-"
  /** A live ticket: its bundle, and the item it was minted for. Released, it is gone. */
  const tickets = new Map<string, { readonly at: () => RootedSurfaceClients; readonly about: AgentItem }>()
  /** ...AND WHAT EACH OF THEM MAY NOT CHANGE OUTSIDE THE VAULT, keyed the same
   *  way and dropped in the same breath. A second map rather than a field on
   *  the bundle above, because what a tool handler asks is a question about the
   *  CALLER and not about the clients: the bundle is the write face, and a
   *  mutating tool that writes nothing in the vault never reaches it. */
  const restrictions = new Map<string, () => Restricted | null>()

  /** ONE BUNDLE PER RULE, and every sibling client in it carries that rule. It
   *  was one flat client until juspay/kolu#2234 gave the adapter a rooted
   *  bundle; what a caller is narrowed to is unchanged, because the rule rides
   *  the writer on each row's dispatch exactly as it did on the one. */
  const reading: Reading = () => ({
    ...(typeof options.bound === "function" ? options.bound() : options.bound),
    expose: typeof options.face === "function" ? options.face() : options.face,
  })
  const composed = (rule: SessionRule, writer: Writer): RootedSurfaceClients =>
    clientsFor(options.rows(), reading, { writer, rule })

  // A lifetime may gain content after boot. Cache per composed generation,
  // not per request or forever: newly arriving siblings need their clients.
  // That holds for a ticket as much as for the loopback door: a conversation
  // outlives a recompose, and a bundle minted before a row was switched on
  // carries no client for it, so a call to a tool `tools/list` already offers
  // would find its row "not standing".
  const perGeneration = (rule: SessionRule, writer: Writer): (() => RootedSurfaceClients) => {
    let group: ReturnType<Reading>["group"] | undefined
    let clients: RootedSurfaceClients | undefined
    return () => {
      const now = reading().group
      if (clients === undefined || group !== now) {
        clients = composed(rule, writer)
        group = now
      }
      return clients
    }
  }

  // EVERY RESERVATION, and not only the file-scoped ones. A build's reserved
  // words are reserved against the AGENT FACE, not against one credential: a
  // terminal talking to `/mcp` with the loopback token holds the same write
  // door a session does, and a key-wide reservation that only a ticket carried
  // was a fence with a gate beside it — `approved` could be written, and a
  // conversation re-seated, by the one caller that never had to ask chat for a
  // ticket. A person's own face is untouched: a keystroke runs under the
  // runtime's writer with no session rule at all.
  const reserved = perGeneration({ _tag: "open", forbidden: new Map(options.reservations.map((one) => [one.key, one.file === undefined ? one.says : { says: one.says, file: one.file }] as const)) }, "mcp")
  const closed = perGeneration({ _tag: "closed" }, "mcp")

  return {
    mint: (forbidden, writer, about, confined, readOnly) => {
      const bearer = `${prefix}${randomBytes(24).toString("hex")}`
      let released = false
      /** The restriction as it stands right now — read per call like the fence
       *  beside it, and `null` once the ticket is released, which is a bearer
       *  nothing resolves any more. */
      const restriction = (): Restricted | null =>
        released || readOnly === undefined ? null : readOnly()
      const rule = {
        // ...AND A READ-ONLY CONVERSATION IS `closed` FOR THE WHOLE VAULT, which
        // is the same arm a released ticket takes and is deliberately not a
        // forbidden-key table: what a read-only chat may not do is WRITE, not
        // write these words, so a rule listing keys would be a fence with the
        // whole directory beside it.
        //
        // ...UNLESS THE TURN IS THE PERSON'S OWN, which the provider answers on
        // the restriction itself (`@olai/plugin-api`'s `Restricted`): an
        // update changes no note and no mail, and the person who opened this turn asked. The
        // MCP face reads the same answer for the tools a list names in `acts`,
        // and neither widens the other.
        get _tag(): SessionRule["_tag"] {
          if (released) return "closed"
          const held = restriction()
          // AN UNRESTRICTED CONVERSATION has no rule to answer; a restricted one
          // is open only where {@link opened} says a person's turn may change.
          return held !== null && !opened(held) ? "closed" : "open"
        },
        // READ PER CALL, like the table above it: the fence is up exactly while
        // the caller's own work is, and the ticket outlives that.
        get confined(): Confinement | null {
          return released || confined === undefined ? null : confined()
        },
        get forbidden() {
          return new Map(
            [...forbidden(), ...options.reservations].map((one) => [one.key, "file" in one && one.file !== undefined ? { says: one.says, file: one.file } : one.says] as const),
          )
        },
      } as SessionRule
      tickets.set(bearer, { at: perGeneration(rule, Schema.decodeUnknownSync(Writer)(writer)), about })
      restrictions.set(bearer, restriction)
      return {
        bearer,
        release: () => {
          if (released) return
          released = true
          tickets.delete(bearer)
          restrictions.delete(bearer)
        },
      }
    },
    readOnlyAt: () => {
      const bearer = options.currentTicket()
      return bearer === null ? null : restrictions.get(bearer)?.() ?? null
    },
    doorAt: (held) => {
      const bearer = options.currentTicket()
      if (bearer === null || bearer === options.token) return options.reservations.length > 0 ? reserved() : held
      const ticket = tickets.get(bearer)
      // Preserve the route's existing loopback affordance for arbitrary tokens.
      if (ticket !== undefined) return ticket.at()
      // A released (or forged) node-shaped credential stays closed without a
      // tombstone per historical token. Other arbitrary loopback tokens keep
      // the route's longstanding loopback behaviour.
      return bearer.startsWith(prefix) ? closed() : options.reservations.length > 0 ? reserved() : held
    },
    callerAt: () => {
      const bearer = options.currentTicket()
      const ticket = bearer === null ? undefined : tickets.get(bearer)
      return ticket === undefined ? null : { about: ticket.about }
    },
  }
}
