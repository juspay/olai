/**
 * SOLID'S DIAGNOSTICS, AS EVERY JUDGE OF THEM SEES THEM — the one module the
 * development client, the browser suite's judge and the unit tests' judge all
 * read, so none of them can drift from the others. It imports nothing: the
 * client evaluates it before any module of the app.
 *
 * - {@link SOLID_OBSERVE_GLOBAL}: where the development client hands Solid's
 *   diagnostics channel to the page (`./client/solid-diagnostics.dev.ts`), and
 *   where the browser suite's init script subscribes to it
 *   (`packages/tests/support/solid_diagnostics.ts`).
 * - {@link SOLID_ATTRIBUTION_OPTIONS}: the one judged set every judge turns
 *   Solid's attribution engine on with.
 * - {@link ALLOWANCES} and {@link isAllowed}: the allowance ledger, findings
 *   raised inside a library's own components. A finding it does not name
 *   fails the test or the scenario that raised it.
 */

/** The global the development client writes Solid's `OBSERVE` to. A
 *  production client never writes it, and its build check refuses a client
 *  whose scripts carry this name (`./solid-runtime.ts`). */
export const SOLID_OBSERVE_GLOBAL = "__OLAI_SOLID_OBSERVE__"

/**
 * THE JUDGED SET: the options Solid's attribution engine is enabled with, by
 * the development client and by the unit tests alike.
 *
 * Off: the checks that judge the machine's clock rather than the code — a
 * scope's runs or time per second, a recompute's cost, a write held for a
 * wall-clock time, an async waterfall's latency — and the console print, since
 * every finding still reaches `OBSERVE.diagnostics`, which is what the judges
 * read. On: everything that judges the graph a change built.
 */
export const SOLID_ATTRIBUTION_OPTIONS = {
  log: false,
  hotRuns: false,
  hotTime: false,
  wastedRecompute: false,
  holds: false,
  longHolds: false,
  waterfalls: false,
} as const

/** The fields of a diagnostic the ledger reads, held loosely so one ledger
 *  serves the page's JSON copy of an event and the unit judge's own. */
export interface DiagnosticFields {
  readonly code?: unknown
  readonly severity?: unknown
  readonly nodeName?: unknown
  readonly ownerPath?: unknown
  readonly data?: unknown
}

/**
 * ONE ROW OF THE LEDGER: a THIRD-PARTY FINDING, raised inside a library's own
 * component, named by the code, the owner path ending in that component, and
 * the upstream issue. Nothing else passes.
 */
export interface Allowance {
  readonly code: string
  readonly ownerTail: ReadonlyArray<string>
  readonly issue: string
}

/** THE LEDGER. Adding a row is a decision, made here with its reason. */
export const ALLOWANCES: ReadonlyArray<Allowance> = [
  {
    // Kobalte's menu item derives its data attributes in a memo that builds a
    // new object every run and has no equality, so its gate never closes. It
    // reads none of the props olai passes the item.
    code: "UNSTABLE_MEMO_OUTPUT",
    ownerTail: ["<DropdownMenu.Item>", "<MenuItemBase>", "computed"],
    issue: "kobaltedev/kobalte#829",
  },
]

/** IS THIS FINDING ONE THE LEDGER NAMES? Every judge asks this one question:
 *  a row passes its code when the finding's owner path ends in the row's
 *  tail. */
export const isAllowed = (event: DiagnosticFields): boolean =>
  ALLOWANCES.some((row) => {
    const path = event.ownerPath
    return event.code === row.code && Array.isArray(path) && path.length >= row.ownerTail.length
      && row.ownerTail.every((owner, at) => path[path.length - row.ownerTail.length + at] === owner)
  })
