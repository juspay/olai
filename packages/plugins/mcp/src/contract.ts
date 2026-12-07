/** An optional scoped mint. Consumers resolve the service per call, so unload
 * withdraws new credentials and reload supplies a fresh table. */
import { serviceTag } from "@olai/plugin-api/contracts"
import type { Confinement } from "@olai/ops"
/**
 * A CONVERSATION THAT CHANGES NOTHING, and the one plugin it keeps.
 *
 * `keeps` is the row whose own changing tools a read-only session may still
 * call — the row that asked for the conversation and has something for it to
 * do. Everything else that mutates is refused: the vault write door is
 * `closed` for the whole ticket, and `./tools.ts` turns down any other row's
 * mutating tool in a sentence the agent can act on.
 */
export interface Restriction {
  readonly keeps: string
  /** `"directory"`: besides the kept plugin's own tools, only the tools that read
   *  the served directory answer; any other plugin's tool is refused, whether
   *  or not it changes anything. */
  readonly reads?: "directory"
}

export interface TicketMint {
  readonly mint: (
    forbidden: () => readonly { readonly key: string; readonly says: string }[],
    writer: string,
    /** The fence, read per call — see `@olai/plugin-api`'s `Tools.ticket`. THE
     *  SAME TYPE the mint's own implementation takes (`./tickets.ts`), because a
     *  structural copy of a shape that grows a field is a copy that stops
     *  matching it. */
    confined?: () => Confinement | null,
    /** ...and whether this session changes anything at all, read the same way
     *  — see `@olai/plugin-api`'s `Tools.ticket` and {@link Restriction}. */
    readOnly?: () => Restriction | null,
  ) => { readonly bearer: string; readonly release: () => void }
}
export const ticketMint = serviceTag<TicketMint>("mcp.ticket-mint")

/** One served tool and the plugin whose table it came from. */
export interface Advertised { readonly title: string; readonly owner: string }
export interface Catalogue {
  /** Null for another server or a tool no standing row serves. */
  readonly advertised: (server: string, tool: string) => Advertised | null
}
export const catalogue = serviceTag<Catalogue>("mcp.catalogue")
