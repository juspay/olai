/** An optional scoped mint. Consumers resolve the service per call, so unload
 * withdraws new credentials and reload supplies a fresh table. */
import { serviceTag } from "@olai/plugin-api/contracts"
import type { AgentItem } from "@olai/format"
import type { Confinement } from "@olai/ops"
import type { Restricted } from "@olai/plugin-api/services"

export interface TicketMint {
  readonly mint: (
    forbidden: () => readonly { readonly key: string; readonly says: string }[],
    writer: string,
    /** The item the session is seated on — see `@olai/plugin-api`'s `Tools.ticket`. */
    about: AgentItem,
    /** The fence, read per call — see `@olai/plugin-api`'s `Tools.ticket`. THE
     *  SAME TYPE the mint's own implementation takes (`./tickets.ts`), because a
     *  structural copy of a shape that grows a field is a copy that stops
     *  matching it. */
    confined?: () => Confinement | null,
    /** ...and whether this session changes anything at all, read the same way
     *  — see `@olai/plugin-api`'s `Tools.ticket` and `Restricted`. */
    readOnly?: () => Restricted | null,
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
