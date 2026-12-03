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
 * - {@link ALLOWANCES} and {@link isAllowed}: the allowance ledger. A finding
 *   it does not name fails the test or the scenario that raised it.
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
 * ONE ROW OF THE LEDGER. Three kinds, and nothing else passes:
 *
 * - a MEASUREMENT: an effect that reads a fact outside the graph (geometry,
 *   focus, time) and writes it in, so the tear a reader sees is the cost of
 *   measuring. Named by the relaying effect and the node it wrote.
 * - a THIRD-PARTY FINDING: raised inside a library's own component, named by
 *   the code, the owner path ending in that component, and the upstream issue.
 * - the OWNER'S NAMED EXCEPTION: a finding olai's own code raises on purpose,
 *   kept by the owner's decision, named by the code and the functions that
 *   raise it, with the issue whose fix removes it.
 */
export type Allowance =
  | {
    readonly kind: "measurement"
    readonly relay: string
    readonly wrote: string
    readonly outside: "geometry" | "focus" | "time"
    readonly measures: string
  }
  | {
    readonly kind: "third-party"
    readonly code: string
    readonly ownerTail: ReadonlyArray<string>
    readonly issue: string
  }
  | {
    readonly kind: "owner-exception"
    readonly code: string
    /** The functions that raise it: a finding is allowed only when one of
     *  them is on the stack it was raised from. */
    readonly raisedIn: ReadonlyArray<string>
    readonly where: string
    readonly issue: string
    readonly goes: string
  }

/** THE LEDGER. Adding a row is a decision, made here with its reason. */
export const ALLOWANCES: ReadonlyArray<Allowance> = [
  {
    kind: "owner-exception",
    code: "FLUSH_IN_EFFECT_CALLBACK",
    raisedIn: ["rememberFocus", "rememberSubFocus"],
    where:
      "the row menu's two focus handlers, `rememberFocus` (the dropdown) and `rememberSubFocus` (a " +
      "submenu's content): the two `flush()` calls that let Kobalte's list read the item focus moved " +
      "to. When Kobalte moves focus from one of its own effects, the call runs inside that effect, does " +
      "nothing, and Solid says so.",
    issue: "kobaltedev/kobalte#826",
    goes: "with the two lines, when a Kobalte release carries kobaltedev/kobalte#827",
  },
  {
    // Kobalte registers each menu item into its list from an effect of the
    // item's own polymorphic element, writing the list that effect's inputs
    // read: one relay per opened menu, `Array(n) → Array(n + 1)`, from inside
    // the library's component, at every olai menu alike. Named down to the
    // menu item, so the polymorphic element of any other Kobalte part (where
    // olai's own ref and props are applied too) is not passed by it.
    kind: "third-party",
    code: "EFFECT_WRITES_OWN_SOURCE",
    ownerTail: ["<MenuItemBase>", "<provider>", "computed", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "effect"],
    issue: "kobaltedev/kobalte#824",
  },
  {
    // The same registration, from a submenu's trigger.
    kind: "third-party",
    code: "EFFECT_WRITES_OWN_SOURCE",
    ownerTail: ["<DropdownMenu.SubTrigger>", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "effect"],
    issue: "kobaltedev/kobalte#824",
  },
  {
    // The menu item's registration effect, run twice for one write when
    // another of Kobalte's own effects relays the item list it registers into.
    kind: "third-party",
    code: "EFFECT_RELAY_TEAR",
    ownerTail: ["<MenuItemBase>", "<provider>", "computed", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "effect"],
    issue: "kobaltedev/kobalte#824",
  },
  {
    // Kobalte's list state, created in `Menu`'s body, clears its focused key
    // from an effect whose compute reads that key, when the focused item has
    // left the collection (a menu closed and reopened, its rows redrawn). The
    // props olai passes take no part; the selection state is Kobalte's own.
    kind: "third-party",
    code: "EFFECT_WRITES_OWN_SOURCE",
    ownerTail: ["<MenuRoot>", "<provider>", "computed", "<Menu>", "effect"],
    issue: "kobaltedev/kobalte#828",
  },
  {
    // The same list state, in the `Menu` a submenu creates.
    kind: "third-party",
    code: "EFFECT_WRITES_OWN_SOURCE",
    ownerTail: ["<DropdownMenu.Sub>", "<Menu>", "effect"],
    issue: "kobaltedev/kobalte#828",
  },
  {
    // Kobalte's menu item derives its data attributes in a memo that builds a
    // new object every run and has no equality, so its gate never closes. It
    // reads none of the props olai passes the item.
    kind: "third-party",
    code: "UNSTABLE_MEMO_OUTPUT",
    ownerTail: ["<DropdownMenu.Item>", "<MenuItemBase>", "computed"],
    issue: "kobaltedev/kobalte#829",
  },
  {
    // The same memo, run twice for one write: once for the change and again
    // after Kobalte's item registration (kobaltedev/kobalte#824) writes the
    // item list.
    kind: "third-party",
    code: "EFFECT_RELAY_TEAR",
    ownerTail: ["<DropdownMenu.Item>", "<MenuItemBase>", "computed"],
    issue: "kobaltedev/kobalte#829",
  },
]

/** Does `stack` hold a frame of the function `name`? A frame names its
 *  function before the place, in both Chromium's and Bun's stacks. The
 *  owner's exception is matched by it, and so is the one finding the browser
 *  suite raises on purpose. */
export const raisedFrom = (stack: string, name: string): boolean =>
  new RegExp(`\\bat (?:[\\w$.<>]+\\.)?${name} \\(`).test(stack)

/** IS THIS FINDING ONE THE LEDGER NAMES? Every judge asks this one question.
 *  `stack` is the stack the finding was raised on, which an owner's exception
 *  is matched against. */
export const isAllowed = (event: DiagnosticFields, stack: string | undefined): boolean =>
  ALLOWANCES.some((row) => {
    switch (row.kind) {
      case "measurement": {
        if (event.code !== "EFFECT_RELAY_TEAR" || event.severity !== "info") return false
        const data = event.data as { readonly relay?: unknown; readonly wrote?: unknown } | undefined
        return data?.relay === row.relay && data?.wrote === row.wrote
      }
      case "third-party": {
        const path = event.ownerPath
        return event.code === row.code && Array.isArray(path) && path.length >= row.ownerTail.length
          && row.ownerTail.every((owner, at) => path[path.length - row.ownerTail.length + at] === owner)
      }
      case "owner-exception":
        return event.code === row.code && stack !== undefined && row.raisedIn.some((name) => raisedFrom(stack, name))
    }
  })
