import { Schema } from "effect"
import type { AppPage } from "olai-plugin-navigation/slots"
import type { AppRouteClaim } from "olai-plugin-navigation/slots"
import {
type Address,
type Claims,
DocumentPath,
NodeId,
addressOf,
fileKind,
type PageReading,
nameOf,
type PageRequest,
parseAddress,
type Shown,
type Split,
splitAddress,
SOURCE_LINE,
writtenAddress,
} from "@olai/format"

import { type Accessor } from "solid-js"
import type { JSX } from "@solidjs/web"

import type { Drawn } from "olai-plugin-outlines/page"


const APP_ROUTE = Symbol("olai app route")
const APP_PAGE = Symbol("olai app page")

/** The grammar every plugin page shares, whoever draws it: the URL words it
 * claims, its two readings of a path and a value, its breadcrumb, and whether
 * it takes a `?q=`. Plugin API's heterogeneous positions are narrowed to this
 * once, by {@link defineAppRoute} or {@link defineSelfDrawnRoute}, rather than
 * cast independently by every consumer. */
interface PageGrammar {
  readonly [APP_ROUTE]: true
  readonly claims: ReadonlyArray<AppRouteClaim>
  readonly parse: (pathname: string) => unknown | null
  readonly href: (page: unknown) => string
  readonly breadcrumb: (page: unknown) => string
  readonly narrowable: boolean
  /** The mark a page of this grammar wears where a place is named — a chat
   *  about it in the sidebar, or the palette. Absent wears the address mark
   *  every other address does. */
  readonly glyph?: () => JSX.Element
  /** AN ADDRESS THAT ANSWERS WITH ANOTHER: the page this one's value and
   *  filter now live at, or `undefined` to be drawn here. Honoured only while
   *  the answer is served — a plugin page whose tenant has left is not an
   *  answer — so the claim's own face stands in for it then. */
  readonly answersWith?: (page: unknown, filter: string | undefined) => Route | undefined
}

/** The NODE-page protocol: a value that becomes a document-format request and
 * a stream that answers it. Outlines hosts it. */
export interface NodePageRoute extends PageGrammar {
  readonly kind: "node"
  readonly request: (page: unknown, today: string) => PageRequest
  readonly stream: {
    readonly use: (input: Accessor<PageRequest | null>) => PageAnswer
  }
}

/** The SELF-DRAWN-page protocol: the grammar and nothing else. Navigation
 * mounts its face over the route's own value; no reading, no format types. */
export interface SelfDrawnPageRoute extends PageGrammar {
  readonly kind: "self-drawn"
}

/** Either kind — what a plugin route's `source` is. */
export type PageRoute = NodePageRoute | SelfDrawnPageRoute

export interface PageAnswer {
  (): PageReading | undefined
  /** Present for streams that can fail; pure local page accessors cannot. */
  readonly error?: () => Error | undefined
  readonly changed?: (handler: () => void) => () => void
}

export interface MountedNodePage {
  readonly kind: "node"
  readonly route: NodePageRoute
  readonly face: (props: {
    readonly page: Shown
    readonly drawn: Drawn
    readonly today: string
  }) => JSX.Element
}

export interface MountedSelfDrawnPage {
  readonly kind: "self-drawn"
  readonly route: SelfDrawnPageRoute
  readonly face: (props: {
    readonly value: unknown
    readonly filter: string
    readonly narrow: (filter: string) => void
  }) => JSX.Element
}

/** A mounted tenant's page, of either kind. Who hosts it is read off `kind`:
 * outlines takes `node`, navigation takes `self-drawn`. */
export type MountedAppPage = MountedNodePage | MountedSelfDrawnPage

export type Route =
  /**
   * A PLACE in the served directory — one address, and `null` for the front
   * page, which names none ("whichever outline was found first", the bare
   * `/`).
   *
   * ONE ARM, where there were three: an outline, a document and a node. That
   * was three spellings of what the address grammar already has three
   * constructors for, and it stored a thing this module can DERIVE — which
   * PAGE an address opens is the suffix's answer (`@olai/format`'s
   * `fileKind`), asked where the page is picked (`./page.ts`) rather than
   * frozen into the route by whoever built it. Two answers to that question is
   * a link that opens a different page from the sidebar row beside it, which
   * is exactly the class of bug the addresses PR removed the prefixes for
   * (PR #256's deferral, taken here).
   *
   * A HEADING rides in the address like everything else: `README.md#install`
   * is one `AtHeading`, and it used to be a `file` with an `at` beside it on
   * the document arm alone.
   */
  | { readonly kind: "at"; readonly address: Address | null; readonly reveal?: true; readonly filter?: string }
  /** What was put away: every `_olai/Trash.olai` under the directory, read-only.
   *  It spells no file for the reason `/agenda` spells no horizon — which
   *  archives exist is the set's answer, and an address that named one would
   *  mean something different the day a subdirectory gets its own. */
  | { readonly kind: "trash"; readonly filter?: string }
  /** A page whose grammar and face are owned by a mounted plugin — a NODE
   *  page (outlines hosts its reading) or a SELF-DRAWN one (navigation mounts
   *  its face), as `source.kind` says. The kind rides on the source itself,
   *  so it is known even after the tenant has left. */
  | {
    readonly kind: "plugin"
    readonly source: PageRoute
    readonly value: unknown
    readonly filter?: string
  }

/**
 * EVERY ARM THIS APP'S OWN GRAMMAR SPELLS WHOLE — the union minus the one a
 * mounted plugin owns.
 *
 * It exists so that "this route needs no roster" is a fact the COMPILER holds
 * rather than a sentence somebody keeps true: {@link hrefOfPlain} takes one,
 * the three constructors answer one, and a caller that spells
 * `hrefOfPlain(atNode(id))` is statically proved not to be asking about a
 * tenant. A caller holding a `Route` that may be a plugin's cannot reach that
 * function at all, and goes through the {@link Routing} capability instead.
 */
export type PlainRoute = Exclude<Route, { readonly kind: "plugin" }>

/** What both definers answer: the typed grammar, plus the two ways between a
 * value and a {@link Route}. */
interface DefinedGrammar<Value, Source extends PageRoute> {
  readonly source: Source
  readonly to: (value: Value) => Route
  readonly value: (route: Route) => Value | null
  /** Kept for the route grammar's own focused tests. */
  readonly parse: (pathname: string) => Value | null
  readonly href: (value: Value) => `/${string}`
  readonly breadcrumb: (value: Value) => string
}

interface GrammarSpec<Value> {
  readonly claims: ReadonlyArray<AppRouteClaim>
  readonly parse: (pathname: string) => Value | null
  readonly href: (value: Value) => `/${string}`
  readonly breadcrumb: (value: Value) => string
  readonly narrowable: boolean
  readonly glyph?: () => JSX.Element
  readonly answersWith?: (value: Value, filter: string | undefined) => Route | undefined
}

/** The grammar half, erased — shared by both definers so the one cast of a
 * value per field is written once. */
const erasedGrammar = <Value>(spec: GrammarSpec<Value>): PageGrammar => ({
  [APP_ROUTE]: true,
  claims: spec.claims,
  parse: spec.parse as (pathname: string) => unknown | null,
  href: (value) => spec.href(value as Value),
  breadcrumb: (value) => spec.breadcrumb(value as Value),
  narrowable: spec.narrowable,
  ...(spec.glyph === undefined ? {} : { glyph: spec.glyph }),
  ...(spec.answersWith === undefined ? {} : { answersWith: (value, filter) => spec.answersWith!(value as Value, filter) }),
})

const definedOver = <Value, Source extends PageRoute>(source: Source, spec: GrammarSpec<Value>): DefinedGrammar<Value, Source> => ({
  source,
  to: (value) => ({ kind: "plugin", source, value }),
  value: (route) =>
    route.kind === "plugin" && route.source === source ? route.value as Value : null,
  parse: spec.parse,
  href: spec.href,
  breadcrumb: spec.breadcrumb,
})

export interface DefinedAppRoute<Value, Request extends PageRequest> extends DefinedGrammar<Value, NodePageRoute> {
  readonly request: (value: Value, today: string) => Request
}

/** Define one typed node-page grammar. This is the sole erasure point between
 * a tenant's value/request types and the heterogeneous route slot. */
export const defineAppRoute = <Value, Request extends PageRequest>(spec: GrammarSpec<Value> & {
  readonly request: (value: Value, today: string) => Request
  readonly stream: {
    readonly use: (input: Accessor<Request | null>) => PageAnswer
  }
}): DefinedAppRoute<Value, Request> => {
  const source: NodePageRoute = {
    ...erasedGrammar(spec),
    kind: "node",
    request: (value, today) => spec.request(value as Value, today),
    stream: {
      use: (input) => spec.stream.use(input as Accessor<Request | null>),
    },
  }
  return { ...definedOver(source, spec), request: spec.request }
}

/** The slot entry both page definers build: already in the shape it is
 * mounted in, so the settled page IS the registered value (a re-settle keeps
 * every face's identity), and its `kind` is copied from the route, the one
 * place a page's kind is decided. */
const pageOf = (source: PageRoute, face: unknown): AppPage => {
  const page = { [APP_PAGE]: true, kind: source.kind, route: source, face }
  return page as unknown as AppPage
}

/** Join a typed route to the face mounted in the same plugin scope. */
export const defineAppPage = <Value, Request extends PageRequest>(
  route: DefinedAppRoute<Value, Request>,
  face: (props: {
    readonly page: Extract<Shown, { readonly kind: Request["kind"] }>
    readonly drawn: Drawn
    readonly today: string
  }) => JSX.Element,
): AppPage => pageOf(route.source, face)

export type DefinedSelfDrawnRoute<Value> = DefinedGrammar<Value, SelfDrawnPageRoute>

/** Define one typed SELF-DRAWN page grammar: the same claims, parse, href,
 * breadcrumb and narrowing a node page has, and no request or stream. The
 * sole erasure point for this kind, as {@link defineAppRoute} is for the
 * other. */
export const defineSelfDrawnRoute = <Value>(spec: GrammarSpec<Value>): DefinedSelfDrawnRoute<Value> =>
  definedOver<Value, SelfDrawnPageRoute>({ ...erasedGrammar(spec), kind: "self-drawn" }, spec)

/** Join a self-drawn route to the component that draws it. Navigation mounts
 * the face in the pane, handing it the route's value, its `?q=` (always `""`
 * unless the route is narrowable) and `narrow`, which replaces this pane's
 * address with the same page narrowed by a new filter — the verb outlines'
 * filter box spends, so a self-drawn page may draw a box of its own. */
export const defineSelfDrawnPage = <Value>(
  route: DefinedSelfDrawnRoute<Value>,
  face: (props: {
    readonly value: Value
    readonly filter: string
    readonly narrow: (filter: string) => void
  }) => JSX.Element,
): AppPage => pageOf(route.source, face)

/** The front page: the address that names no place at all, and what every
 *  string this cannot read comes back as. */
const HOME = "/"

/**
 * THE PAGES THIS APP CLAIMS BY NAME, as ONE table read in both directions.
 *
 * They were three constants printed in {@link hrefOfIn} and compared again in
 * {@link routeNamedIn} — two lists of the same fact, which is the shape where a
 * page can end up printed and not parsed: a link the app writes, that loads as
 * the front page. Nothing fails when they disagree, which is why it is worth
 * making impossible rather than watching for.
 *
 * Core's table is deliberately small: journal's volatile address vocabulary
 * now arrives through `app.route`. The `satisfies` is the socket:
 * a kind named in {@link Named} and missing here is a compile error at the one
 * place the app says which words it has taken.
 *
 * NOT its own module, though it is the volatile part: the seam that matters is
 * this table, it has exactly one consumer, and a file per twenty lines is
 * decomposition by size rather than by what changes together.
 */
type Named = Extract<Route, { readonly kind: "trash" }>["kind"]

const NAMED = {
  trash: "/trash",
} as const satisfies { readonly [K in Named]: `/${string}` }

/** The same table read backwards — spelling to page — built once rather than
 *  per parse. */
const NAMED_AT = new Map<string, Named>(
  Object.entries(NAMED).map(([kind, at]) => [at, kind as Named]),
)

/** Whether a route is a core page that spells a word — asked of the table
 *  itself, so its kind is not written out a second time and the answer
 *  narrows the type rather than casting it away. */
const isNamed = (kind: Route["kind"]): kind is Named => Object.hasOwn(NAMED, kind)

/**
 * The query key the FILTER rides in — the one thing in an address here that is
 * not a path.
 *
 * It is in the address for the reason everything else is: a narrowed outline is
 * a link somebody can send, and the back button is the browser's history rather
 * than something this app keeps. A signal beside the route would be a second
 * answer to "what is on screen", free to disagree with the URL the moment a
 * `popstate` lands.
 *
 * On every route but the DOCUMENT's. It was the two tree routes for one
 * release, and the three that were left out were left out on a guess that did
 * not survive being written down: a day and the agenda are date questions, but
 * a filter over one is "which of the things on this day", which is a narrowing
 * of the answer rather than a second question about it — and the trash is
 * read-only, which is a fact about its VERBS and not about whether a pile of
 * archived rows can be looked through. What stays out is the one page whose
 * content the grammar has nothing to say about: a document is prose, and this
 * grammar selects nodes.
 */
const FILTER_KEY = "q"

/**
 * The address a route names, or `null` for one that names no place.
 *
 * A FIELD READ rather than a correspondence to maintain, which is what the arm
 * collapse bought: a content route IS an address, so there is nothing here to
 * get wrong and nothing that could disagree with the grammar. The computed
 * pages name no place at all, and neither does the front page.
 */
const addressNamed = (route: Route): Address | null =>
  route.kind === "at" ? route.address : null

const mountedPage = (page: AppPage): MountedAppPage => {
  if (!(APP_PAGE in page) || !(APP_ROUTE in page.route)) {
    throw new Error("app.route entries must be built with defineAppRoute and defineAppPage, or defineSelfDrawnRoute and defineSelfDrawnPage")
  }
  return page as unknown as MountedAppPage
}

const overlaps = (a: AppRouteClaim, b: AppRouteClaim): boolean => {
  if (a.kind === "exact" && b.kind === "exact") return a.path === b.path
  if (a.kind === "prefix" && b.kind === "prefix") {
    return a.path.startsWith(b.path) || b.path.startsWith(a.path)
  }
  const exact = a.kind === "exact" ? a.path : b.path
  const prefix = a.kind === "prefix" ? a.path : b.path
  return exact.startsWith(prefix)
}

interface RoutePage {
  readonly plugin: string
  readonly page: MountedAppPage
}

const printedClaim = (claim: AppRouteClaim): string => `${claim.kind} ${claim.path}`

/** Settle one snapshot of mounted route claims. Earlier plugins keep their
 * claims; a later colliding page is omitted as a whole and named in one log
 * sentence, so a bad tenant cannot turn a parse into a blank application. */
export const settleRoutePages = (
  entries: ReadonlyArray<{ readonly plugin: string; readonly face: AppPage }>,
  report: (message: string) => void = console.error,
): ReadonlyArray<RoutePage> => {
  const pages: Array<RoutePage> = []
  const claimed: Array<{ readonly owner: string; readonly claim: AppRouteClaim }> = [
    { owner: "core", claim: { kind: "exact", path: "/trash" } },
  ]
  for (const { plugin, face } of entries) {
    let page: MountedAppPage
    try {
      page = mountedPage(face)
    } catch (error) {
      report(`app route from ${plugin} was dropped: ${String(error)}`)
      continue
    }
    const own: Array<{ readonly owner: string; readonly claim: AppRouteClaim }> = []
    let collision: { readonly owner: string; readonly claim: AppRouteClaim } | undefined
    let colliding: AppRouteClaim | undefined
    for (const claim of page.route.claims) {
      collision = [...claimed, ...own].find((one) => overlaps(one.claim, claim))
      if (collision !== undefined) {
        colliding = claim
        break
      }
      own.push({ owner: plugin, claim })
    }
    if (collision !== undefined && colliding !== undefined) {
      report(
        `app route ${printedClaim(colliding)} from ${plugin} overlaps ` +
          `${collision.owner}'s ${printedClaim(collision.claim)}; keeping ` +
          `${collision.owner} and dropping ${plugin}`,
      )
      continue
    }
    claimed.push(...own)
    pages.push({ plugin, page })
  }
  return pages
}

/**
 * THE ROUTES THE MOUNTED PLUGINS CLAIM, as this grammar is handed them.
 *
 * It was a module variable here, with a `holdRoutePages` beside it that
 * navigation's renderer integration called — so five other packages parsed and
 * printed URLs against a live table nobody had declared a dependency on, and a
 * serve whose renderer had not yet contributed answered a DIFFERENT grammar
 * (`/d/2026-09-07` becomes a vault file rather than a day) with nothing saying
 * so. That is the audit's §2 and §12, in the one module every package in this
 * tree spells an address with.
 *
 * The table travels as an ARGUMENT now. The pure half of the grammar — the
 * constructors, the address reading, the narrowing — is exported as it always
 * was; the four operations that genuinely read the roster are exported as pure
 * functions OVER it, and {@link routingOver} binds them into the {@link Routing}
 * capability `Navigation` carries. A consumer that prints or parses a plugin
 * URL names `navigation.state` and is handed that capability; a consumer whose
 * routes are this app's own keeps {@link hrefOfPlain}, which needs no roster
 * because there is no tenant in it.
 */
export type MountedPages = ReturnType<typeof settleRoutePages>

/** No plugin claims a URL — the honest reading before a renderer has
 *  contributed anything, and the one a bench starts from. */
export const NO_PAGES: MountedPages = []

const claims = (route: PageRoute, pathname: string): boolean =>
  route.claims.some((claim) =>
    claim.kind === "exact" ? pathname === claim.path : pathname.startsWith(claim.path)
  )

/** The mounted tenant for a plugin route, or null after that tenant left. */
export const routeFaceIn = (pages: MountedPages, route: Route): MountedAppPage | null => {
  if (route.kind !== "plugin") return null
  return pages.find((one) => one.page.route === route.source)?.page ?? null
}

/** The front page: the address that names no place. One value, since it is
 *  only ever read. */
export const HOME_ROUTE: PlainRoute = { kind: "at", address: null }

/**
 * WHERE AN ADDRESS OPENS.
 *
 * The one constructor for a content route, so that no caller assembles the arm
 * itself — which is what makes "the page kind is derived" true rather than
 * merely intended. `null` is the front page, and it is what an unnameable
 * pair falls back to, on {@link routeOfIn}'s own kindness: a route that names
 * nothing is the page that names nothing.
 */
const atAddress = (address: Address | null): Extract<Route, { kind: "at" }> => ({ kind: "at", address })

/** The page a served FILE opens — an outline drawn as a tree, a body drawn
 *  whole, and which of those is nobody's decision here (`./page.ts` asks the
 *  registry when it picks the page). */
export const atFile = (file: string): Extract<Route, { kind: "at" }> => atAddress({ kind: "document", path: DocumentPath.make(file) })

/** The source-line fragment grammar, shared by result routes and document
 *  pages: `@olai/format`'s `SOURCE_LINE`, which a standard link lands by too. */
export const lineFragment = (line: number): string => `L${line}`
export const lineAt = (fragment: string | undefined): number | undefined => {
  if (fragment === undefined || !SOURCE_LINE.test(fragment)) return undefined
  const line = Number(fragment.slice(1))
  return Number.isSafeInteger(line) ? line : undefined
}

const sourceLanding = (route: PlainRoute): boolean => {
  const address = addressNamed(route)
  return address !== null && address.kind === "heading" && lineAt(address.slug) !== undefined
}

/** One node's page, by the id that is the whole of its address: bare, global,
 *  and right about where the node lives after every move short of a delete. */
export const zoomNode = (id: string): Extract<Route, { kind: "at" }> => atAddress({ kind: "node", id: NodeId.make(id) })
export const atNode = (id: string): Extract<Route, { kind: "at" }> => ({ ...zoomNode(id), reveal: true })

/** A place INSIDE a file — a heading of a body, or a node of an outline, which
 *  is the grammar's own reading of what a `#` after a path means. */
export const atElement = (table: Claims, file: string, element: string | null): Extract<Route, { kind: "at" }> =>
  atAddress(addressOf(table, file, element))

/**
 * The URL a route is at: a PLACE, and what it is NARROWED by.
 *
 * Both halves of that sentence are visible in the shape of this function. The
 * place is either an address ({@link addressNamed}) or one of the computed
 * pages, which spell a word instead; the narrowing is a query, and it goes
 * where a URL keeps one — after the path and BEFORE any fragment, which is
 * why the address is written in halves ({@link writtenAddress}) rather than
 * whole and cut back open here.
 */
export const hrefOfPlain = (route: PlainRoute): string => {
  const narrowed = narrowing(sourceLanding(route) ? route.filter : filterOfPlain(route))
  if (isNamed(route.kind)) return NAMED[route.kind] + narrowed
  const address = addressNamed(route)
  if (address === null) return HOME + narrowed
  const { path, element } = writtenAddress(address)
  return (address.kind === "node" && route.kind === "at" && !route.reveal ? "/zoom/" : HOME) + path + narrowed + (element === undefined ? "" : `#${element}`)
}

/**
 * ...AND THE SAME QUESTION ABOUT A ROUTE THAT MAY BE A PLUGIN'S, which needs
 * the roster.
 *
 * A PLUGIN ROUTE WHOSE TENANT HAS LEFT SPELLS THE FRONT PAGE, and that is a
 * product contract rather than an implementation detail: a saved link to a
 * page nobody serves any more takes a reader somewhere that exists.
 * `routes.test.ts` holds it, together with the other half of the same
 * sentence — {@link samePageIn} still tells that route APART from the front
 * page, so the router's own reinterpretation is not suppressed by the URL it
 * happens to print.
 *
 * The presence check is `route.source` looked up in the roster BY IDENTITY, so
 * a replacement provider's page is a different route rather than the same one
 * (`samePageIn`'s third case).
 */
export const hrefOfIn = (table: Claims | undefined, pages: MountedPages, route: Route): string => {
  if (route.kind !== "plugin") return hrefOfPlain(route)
  return (routeFaceIn(pages, route)?.route.href(route.value) ?? HOME) + narrowing(filterOfIn(table, pages, route))
}

/**
 * ...AND THE ADDRESS A ROUTE THE APP IS HOLDING SPELLS OF ITSELF — the same
 * string, asked of the route's OWN grammar rather than of the roster.
 *
 * WHAT IT IS FOR IS A PANE, which keeps its address and reads a route back out
 * of it (`./pane/state.ts`), and the bar that address is written to
 * (`./workspace.ts`). A print that goes through the mounted table is lossy in
 * exactly one case, and it is not the one {@link hrefOfIn} is written for: a
 * tenant that has not mounted YET. A tab reloaded onto a plugin's page docks
 * a conversation the moment chat's door is there, and chat's own page face
 * settles a flush or two later — so `/chat/notes/plan.md` printed through the
 * roster is `/`, and the pane that keeps that string has lost the page rather
 * than shown it a frame late. The grammar rides on the route (`source`), so
 * the route can always say where it is.
 *
 * THE FRONT-PAGE FALLBACK STAYS WHERE IT BELONGS: a LINK offered to a reader
 * for a page nobody serves must land somewhere that exists ({@link hrefOfIn}).
 * An address a pane holds must instead stay readable, because what it means is
 * read again under every claim table that comes — which is the whole of why a
 * pane keeps the address and not the route.
 *
 * The filter is the route's own declaration for the same reason: an unmounted
 * tenant cannot be asked, and dropping `?q=` would lose half the address.
 */
export const hrefHeld = (route: Route): string => {
  if (route.kind !== "plugin") return hrefOfPlain(route)
  return route.source.href(route.value) + narrowing(route.source.narrowable ? route.filter : undefined)
}

/** The `?q=…` a filtered page wears — and nothing at all for an unfiltered
 *  one, so the ordinary address is exactly the address it always was. Whitespace
 *  becomes `+` through `URLSearchParams`, which reads better in the bar than
 *  `%20` and decodes back identically. */
const narrowing = (filter: string | undefined): string =>
  filter === undefined || filter.trim() === ""
    ? ""
    : `?${new URLSearchParams({ [FILTER_KEY]: filter }).toString()}`

/**
 * What a query NARROWS a route by, as the fields to spread onto one — `{}` for
 * a query that narrows nothing.
 *
 * The spread rather than the string, because every caller wanted the same two
 * lines around it and a blank filter has to be ABSENT rather than empty: two
 * routes for one unfiltered page would be two strings in the bar and two
 * entries in the history. One reading, so the parser, the front-page fallback
 * and anything that later wants it cannot disagree about a blank one.
 */
const narrowedBy = (search: string): { readonly filter?: string } => {
  // The common address carries no query at all — every title-borne address,
  // every link in a note — and `URLSearchParams` is a parser to build for a
  // string that has nothing in it.
  if (search === "") return UNNARROWED
  const value = new URLSearchParams(search).get(FILTER_KEY)
  return value === null || value.trim() === "" ? UNNARROWED : { filter: value }
}

/** The narrowing of a page nothing narrows — one object, since it is only ever
 *  spread and never held. */
const UNNARROWED: { readonly filter?: string } = {}

/**
 * The file a route names, for the two that name one — what a link publishes as
 * `data-file`, and the sidebar's own answer to "is this entry the page I am
 * on". Read off the route rather than passed beside it: the two could disagree,
 * and the route is the one a click follows.
 *
 * IT READS THE ADDRESS, which is now a field read rather than a walk: the
 * route HOLDS the address since the arms collapsed, so this costs a property
 * access on a path called once per `<Link>` per frame (`./router.tsx`,
 * `data-file`). The measured objection to asking the grammar — that it walked
 * the path and minted an `Address` to hand back a field the route already had
 * — is gone with the field it was about.
 */
export const fileNamed = (route: Route): string | undefined => {
  const address = addressNamed(route)
  return address === null || address.kind === "node" ? undefined : address.path
}

/** Parse a root-relative page href; the owned workspace reader normalizes absolute URLs. */
export const routeInIn = (table: Claims | undefined, pages: MountedPages, href: string): Route | null =>
  href.startsWith("/") ? routeNamedIn(table, pages, splitAddress(href)) : null

/**
 * Anything this does not recognise is the default outline: an unknown path is
 * a reader who typed something, and the app they wanted is the one at `/`.
 *
 * It takes the whole ADDRESS — path, query and fragment — rather than the
 * pathname, because both of the others are part of what a URL means here and a
 * parser handed one of them could only ever answer part of one. Callers pass
 * `location.pathname + location.search + location.hash`; a bare path parses
 * exactly as it did before.
 *
 * The reading itself is {@link routeNamedIn}'s, which answers `null` where this
 * answers the front page — one grammar, read once, with the KINDNESS added
 * here rather than baked into it.
 */
export const routeOfIn = (table: Claims | undefined, pages: MountedPages, address: string): Route => {
  const parts = splitAddress(address)
  const named = routeNamedIn(table, pages, parts)
  if (named !== null) return named
  /** What an address this does not recognise means, and — since {@link spelled}
   *  — what one it cannot READ means too. The kindness is the same either way:
   *  somebody typed something, and the app they wanted is the one at `/`. It
   *  keeps whatever the address was NARROWED by, because a query is read by
   *  `URLSearchParams`, which is lenient where a path is not. */
  return { ...HOME_ROUTE, ...narrowedBy(parts.search) }
}

/**
 * The route an address NAMES, or `null` for a string that names no page of
 * this app — the whole of the grammar, and the only place it is read.
 *
 * The `null` is what {@link routeInIn} needs and what {@link routeOfIn} spends: a
 * parser that answered the front page for everything could never say whether
 * it had recognised anything, and both callers want that answer for opposite
 * reasons.
 *
 * PLUGIN AND CORE COMPUTED PAGES ARE READ FIRST. A plugin claim reserves its
 * whole exact word or prefix, including malformed paths its parser refuses;
 * those paths do not silently become vault-file addresses. Claims are checked
 * against every other computed-page claim before one is read.
 */
const routeNamedIn = (table: Claims | undefined, pages: MountedPages, parts: Split): Route | null => {
  const { pathname, search, fragment } = parts
  if (pathname === "/zoom/" && fragment !== undefined) {
    const node = routeNamedIn(table, pages, { ...parts, pathname: "/" })
    return node?.kind === "at" && node.address?.kind === "node" ? { ...node, reveal: undefined } : null
  }
  const narrowed = narrowedBy(search)

  const tenant = pages.find((one) => claims(one.page.route, pathname))?.page
  if (tenant !== undefined) {
    const value = tenant.route.parse(pathname)
    if (value === null) return null
    const answer = answerOfIn(pages, tenant.route, value, narrowed.filter)
    if (answer !== undefined) return answer
    return {
      kind: "plugin",
      source: tenant.route,
      value,
      ...(tenant.route.narrowable ? narrowed : UNNARROWED),
    }
  }

  const word = NAMED_AT.get(pathname)
  if (word !== undefined) return { kind: word, ...narrowed }
  if (!pathname.startsWith(HOME)) return null
  // The front page names no file — "whichever outline was found first" — which
  // is a page of this app and not a fallback, so a link may be written to it.
  if (pathname === HOME) {
    if (fragment === undefined) return { ...HOME_ROUTE, ...narrowed }
    if (!fragment) return null
    try { return { ...atNode(decodeURIComponent(fragment)), ...narrowed } } catch { return null }
  }

  const named = table === undefined ? null : parseAddress(
    table,
    pathname.slice(HOME.length) + (fragment === undefined ? "" : `#${fragment}`),
  )
  if (named === null) {
    let path: string
    try { path = decodeURIComponent(pathname.slice(HOME.length)) } catch { return null }
    const name = path.slice(path.lastIndexOf("/") + 1)
    return /\.[^./]+$/.test(name) && Schema.is(DocumentPath)(path) ? atFile(path) : null
  }
  // WHICH PAGE it opens is not decided here and is not stored: an address is a
  // place, and what is drawn at that place is the suffix's answer, asked once
  // where the page is picked (`./page.ts`). That is the whole of the arm
  // collapse — an address and a sidebar click cannot open two different pages
  // for one file, because neither of them says which page.
  const route = atAddress(named)
  return narrowablePlain(table, route) || sourceLanding(route) ? { ...route, ...narrowed } : route
}

/**
 * WHAT A CLAIM ANSWERS WITH — the other page this one's value and filter now
 * live at, or `undefined` for a claim that is drawn where it stands.
 *
 * An answer is honoured only while the page it names is SERVED: a route of a
 * tenant that has left spells the front page, so handing a reader there would
 * lose the address instead of answering it, and the claim's own face is what
 * stands in then.
 */
const answerOfIn = (
  pages: MountedPages,
  route: PageRoute,
  value: unknown,
  filter: string | undefined,
): Route | undefined => {
  const answer = route.answersWith?.(value, route.narrowable ? filter : undefined)
  return answer === undefined
    || (answer.kind === "plugin" && !pages.some((one) => one.page.route === answer.source))
    ? undefined
    : answer
}

/**
 * THE ADDRESS AN ADDRESS ANSWERS WITH — `undefined` for one that answers for
 * itself, which is every address but a handed-over claim's.
 *
 * {@link routeNamedIn} already reads the answer, and a reader of an answered
 * address is looking at the other page's own drawing; what this adds is the
 * SPELLING of it, which is what the bar has to say so that the address on
 * screen is the page on screen. The router replaces its location with it
 * (`./router.tsx`), and it is a replace rather than a push because the handing
 * over is not a place anybody went: Back from an answered address is wherever
 * the reader was before it.
 */
export const answeredByIn = (pages: MountedPages, address: string): string | undefined => {
  const { pathname, search } = splitAddress(address)
  const tenant = pages.find((one) => claims(one.page.route, pathname))?.page
  if (tenant?.route.answersWith === undefined) return undefined
  const value = tenant.route.parse(pathname)
  if (value === null) return undefined
  const answer = answerOfIn(pages, tenant.route, value, narrowedBy(search).filter)
  if (answer === undefined) return undefined
  const href = hrefHeld(answer)
  return href === address ? undefined : href
}

/**
 * Which addresses may be narrowed — every one but a document's, and the one
 * place that list is written down.
 *
 * It was said three times before it was a function: once in the arms that carry
 * a `filter`, once in {@link narrowedToIn}'s guard and once in {@link filterOfIn}'s.
 * Three spellings of the same list is three edits the day another page grows a
 * filter, and two of them are easy to miss because nothing fails when they
 * disagree — the filter simply goes nowhere. The day a day page grew one, this
 * was the only line that changed.
 *
 * Written as the ONE EXCLUSION rather than as a list of five, because that is
 * the shape of the rule now: a filter selects nodes, and a document is the one
 * page here that is not made of them.
 *
 * IT IS A DERIVATION SINCE THE ARMS COLLAPSED, and that is the same move the
 * page kind made: which page an address opens is the registry's answer, so
 * "does this page hold nodes" is too. It used to be an arm that had no
 * `filter` field, which was the rule spelled in the TYPE — a stronger promise,
 * and one the type could only make while the route stored what it drew. What
 * replaces it is that nothing can build a document route with a filter without
 * going through {@link narrowedToIn}, which asks this.
 */
export const narrowablePlain = (table: Claims | undefined, route: PlainRoute): boolean => {
  const address = addressNamed(route)
  return address === null || address.kind === "node" ||
    table !== undefined && table.byKind.get(fileKind(table, address.path) ?? "")?.holds === "nodes"
}

/** ...and the same question about a route that may be a plugin's, where the
 *  answer is the TENANT'S own declaration and a departed tenant narrows
 *  nothing. */
export const narrowableIn = (table: Claims | undefined, pages: MountedPages, route: Route): boolean =>
  route.kind === "plugin"
    ? routeFaceIn(pages, route)?.route.narrowable ?? false
    : narrowablePlain(table, route)

/**
 * The same page, narrowed — or not, when `filter` is blank.
 *
 * Here rather than at the call site because a filter typed on a document page
 * has nowhere to go, and a caller that spread it onto the route anyway would
 * mint an address {@link hrefOfIn} silently drops and {@link routeOfIn} never
 * returns.
 */
export const narrowedToIn = (table: Claims | undefined, pages: MountedPages, route: Route, filter: string): Route => {
  if (!narrowableIn(table, pages, route)) return route
  return { ...route, filter: filter.trim() === "" ? undefined : filter }
}

/** The filter text carried by the URL's structural value. Printing preserves
 * it without a live table; consumers use filterOfIn to admit narrowing against
 * the current claim and mounted page. */
export const filterOfPlain = (route: PlainRoute): string =>
  route.filter ?? ""

/** ...and the same reading of a route that may be a plugin's. */
export const filterOfIn = (table: Claims | undefined, pages: MountedPages, route: Route): string =>
  (narrowableIn(table, pages, route) ? route.filter : undefined) ?? ""

/**
 * The same PAGE, whatever it is narrowed by.
 *
 * What it is for is the one thing a filter must NOT do: a query typed one
 * character at a time mints a fresh `Route` per keystroke, and everything
 * downstream of "which page is open" — resolving the id, walking the tree,
 * minting a row per node — would be redone for each of them. Asked through the
 * bijection rather than field by field, so it cannot go stale against a route
 * arm added later.
 */
export const samePageIn = (table: Claims | undefined, pages: MountedPages, a: Route, b: Route): boolean =>
  a.kind === b.kind
  && (a.kind !== "plugin" || b.kind !== "plugin" || a.source === b.source)
  && hrefOfIn(table, pages, narrowedToIn(table, pages, a, "")) === hrefOfIn(table, pages, narrowedToIn(table, pages, b, ""))

/**
 * THE SAME READING — the same page, narrowed the same way, read off the same
 * tenant. {@link samePageIn} without the one thing that one forgives.
 *
 * What asks it is a pane, which keeps its ADDRESS and reads a route back out
 * of it (`./pane/state.ts`): the question "has this address come to mean
 * something else" has to notice a filter the way it notices a plugin arriving,
 * because `?q=` is part of what a page IS to the page drawing it. Two routes
 * of DEPARTED tenants both spell the front page, so the tenant is compared by
 * identity beside the address — the same third case `samePageIn` keeps, and
 * for the same reason.
 */
export const sameReading = (routes: Routing, a: Route, b: Route): boolean =>
  a === b
  || (a.kind === b.kind
    && (a.kind !== "plugin" || b.kind !== "plugin" || a.source === b.source)
    && routes.href(a) === routes.href(b))

/**
 * THE FOUR OPERATIONS THAT READ THE ROSTER, BOUND — what `Navigation` carries
 * and what a consumer that prints or parses a plugin URL is handed.
 *
 * A FACTORY over an accessor rather than a snapshot: the roster moves while a
 * tab is open, and a capability holding the table as it stood when the row
 * applied would print a departed tenant's URL for the life of the page. The
 * accessor is navigation's own, fed by the renderer integration that declares
 * `Faces` — so the dependency the audit is about is declared once, by the row
 * that brokers it, and every consumer names that row.
 */
export interface Routing {
  /** The mounted tenant for a plugin route, or `null` after it left. */
  readonly face: (route: Route) => MountedAppPage | null
  /** Whether a page takes a filter at all — the tenant's own declaration where
   *  the page is a plugin's. */
  readonly narrowable: (route: Route) => boolean
  /** The same page, narrowed — or not, where it takes no filter. */
  readonly narrowedTo: (route: Route, filter: string) => Route
  /** What a page is narrowed BY. */
  readonly filterOf: (route: Route) => string
  /** The URL a route is at — the front page for a departed tenant. */
  readonly href: (route: Route) => string
  /** The route a link on the page names, or `null` for an address this app
   *  should let the browser have. */
  readonly routeIn: (href: string) => Route | null
  /** ...and the address bar's kinder reading, which falls back to the front
   *  page rather than answering nothing. */
  readonly routeOf: (address: string) => Route
  /** The address an address HANDS ITS READER TO, where a claim answers with
   *  another page — `undefined` for every address that answers for itself.
   *  {@link answeredByIn}. */
  readonly answeredBy: (address: string) => string | undefined
  /** The same PAGE, whatever it is narrowed by. */
  readonly samePage: (a: Route, b: Route) => boolean
  /** A short name for a page — a pane's header, a tab's title before its page
   *  has reported one. {@link labelIn}. */
  readonly label: (route: Route) => string
  /** What a page on a whole DOCUMENT is called where a strip of names is
   *  drawn — a tab. {@link nameIn}. */
  readonly name: (route: Route) => string | undefined
}

/**
 * A short name for a page — the rail, the pane header, a tab.
 *
 * Asked of the route rather than of the page, so a label is available before
 * the set has been read and does not change meaning when a file fails to parse.
 * A zoomed node is named by its id; a file by its whole PATH, because two panes
 * on `a/x.olai` and `b/x.olai` have to be tellable apart; a plugin's page by its
 * tenant's own breadcrumb, which is why this reads the roster.
 *
 * It was `olai-plugin-layout`'s `labelOf`, over a holder of this row's routing;
 * it moved here when a second row (`olai-plugin-tabs`) needed the same name, so
 * both read it off `navigation.state`.
 */
export const labelIn = (pages: MountedPages, route: Route): string => {
  if (route.kind === "at") {
    const address = route.address
    if (address === null) return "Home"
    return address.kind === "node" ? address.id : address.path
  }
  if (route.kind === "plugin") return routeFaceIn(pages, route)?.route.breadcrumb(route.value) ?? "Page"
  return "Trash"
}

/**
 * THE NAME A FILE GOES BY — the files sidebar's word for it, so a tab and the
 * sidebar row it was opened from cannot disagree: `@olai/format`'s `nameOf`
 * over the same claims (`garden.olai` is `garden`, `art/report.pdf` is
 * `report.pdf`).
 *
 * Only for an address that opens a claimed file WHOLE or at a heading of it:
 * a node, a row and a plugin page are named by what they show, which is the
 * page's own report. `undefined` for those, and before the claims have been
 * read.
 *
 * Two open documents can share a stem (`notes.md` beside `notes.olai`,
 * `a/x.olai` beside `b/x.olai`); telling them apart is the caller's, which
 * falls back to {@link labelIn}'s whole path for exactly those.
 */
export const nameIn = (table: Claims | undefined, route: Route): string | undefined => {
  if (table === undefined || route.kind !== "at") return undefined
  const address = route.address
  if (address === null || (address.kind !== "document" && address.kind !== "heading")) return undefined
  return fileKind(table, address.path) === null ? undefined : nameOf(table, address.path)
}

export const routingOver = (claims: () => Claims | undefined, pages: () => MountedPages): Routing => ({
  face: (route) => routeFaceIn(pages(), route),
  narrowable: (route) => narrowableIn(claims(), pages(), route),
  narrowedTo: (route, filter) => narrowedToIn(claims(), pages(), route, filter),
  filterOf: (route) => filterOfIn(claims(), pages(), route),
  // THE ADDRESS OF A PLAIN ROUTE IS PRINTED WITHOUT THE TABLE AT ALL — which
  // is what {@link hrefOfPlain} is, and what {@link hrefOfIn} answers for one
  // anyway. Asked of the accessors regardless, every `<Link>` to `/notes.md`
  // and every address this router writes would be a subscriber to the claim
  // table and the roster, waking on a mounting that cannot change its answer.
  href: (route) => route.kind === "plugin" ? hrefOfIn(claims(), pages(), route) : hrefOfPlain(route),
  routeIn: (href) => routeInIn(claims(), pages(), href),
  routeOf: (address) => routeOfIn(claims(), pages(), address),
  answeredBy: (address) => answeredByIn(pages(), address),
  samePage: (a, b) => samePageIn(claims(), pages(), a, b),
  label: (route) => labelIn(pages(), route),
  name: (route) => nameIn(claims(), route),
})
