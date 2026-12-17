import { createDoneRows } from "./pruning.ts"
import { FocusProvider, focusedNode } from "./focus.ts"
import { FrontContext } from "./front.ts"
import { usePaneId } from "olai-plugin-navigation/routing"
import { EditorMemoryProvider, editorMemory, resetEditorMemory } from "./edit/memory.ts"
import { Dynamic, type JSX } from "@solidjs/web"
import { PAGE_SUBJECT } from "olai-plugin-navigation/contract"
/**
 * ONE pane's page: the same chrome a lone view has always drawn.
 *
 * A pane is a route. This is that route, resolved and drawn — breadcrumbs,
 * filter box, the page itself — not a stripped copy. The app holds the
 * store, the clock and the directory; this holds the reading of ONE
 * address against them.
 *
 * Dismissal and completion stay where they were: each composer, each
 * editor, each pane. Nothing here shares a stack with its neighbour.
 */
import { TESTID as IDS_NAVIGATION } from "olai-plugin-navigation/testids"
import { TESTID as IDS_UI_PRIMITIVES } from "@olai/ui-primitives/testids.ts"
import { shownIn } from "olai-plugin-navigation/address/address.ts"
import { nameOf } from "./routing.ts"
import { useUndo } from "./edit/undoing.ts"
import { createEffect, createMemo, createSignal, Match, onSettled, Show, Switch } from "solid-js"

import { parseFilter, samePageRequest, type Row } from "@olai/format"

import { CLEARANCE, PAGE_INSET } from "olai-plugin-layout/clearance"
import { Empty } from "@olai/web/client/Empty.tsx"
import { Broken } from "olai-plugin-vault/errors/Broken.tsx"
import { createAsked } from "./filter/asking.ts"
import { FilterBar } from "./filter/FilterBar.tsx"
import { NarrowedProvider } from "./filter/narrowed.tsx"
import { createNarrowing } from "./filter/narrowing.ts"
import { tagPressed } from "@olai/markdown-ui/tag-contract.ts"
import { only } from "@olai/web/client/narrow.ts"
import { useToday } from "./clock.ts"
import { NodePage } from "./NodePage.tsx"
import { Nothing } from "./Nothing.tsx"
import { drawnBy, requestFor, fileOf, sameDrawn } from "./page.ts"
import { createReading, ReadingProvider, useReadings } from "./reading.tsx"
import { OutlinePage } from "./OutlinePage.tsx"
import { useHere, useHereRoute, useLanding, useRouter } from "olai-plugin-navigation/routing"
import type { MountedNodePage } from "olai-plugin-navigation/routes"
import { HOME_ROUTE } from "olai-plugin-navigation/routes"
import { TESTID } from "../testids.ts"
import { filterOf, hrefOf, narrowable, narrowedTo, routeFace, samePage } from "./routing.ts"
import { panesOf } from "olai-plugin-navigation/workspace"
import { pageFileOf, doneHiddenOn } from "./settings/done.ts"
import { createDeclared } from "./declared.ts"
import { revealChain } from "./fold/landing.ts"

/** Nobody's ask has been lost — one value, because a fresh empty set per pane
 *  would be a new answer for every page that never lost one. */
const NO_LOST: ReadonlySet<string> = new Set()

const rowNodeId = (row: Row): string =>
  row.kind === "node" || row.kind === "mirror" ? row.shows.node.id : row.at.node.id

const findRow = (rows: ReadonlyArray<Row>, key: string): Row | undefined => {
  for (const row of rows) {
    if (row.key === key) return row
    const under = findRow(row.children, key)
    if (under !== undefined) return under
  }
  return undefined
}

/** Are these the same places to spare? The reveal is rebuilt from the page on
 *  every revision, and a fresh set of the same keys would wake the sweep — and
 *  every row under it — for a frame that spared exactly what it spared before
 *  (Solid says so, UNSTABLE_MEMO_OUTPUT). */
const sameKeys = (
  before: ReadonlySet<string> | undefined,
  after: ReadonlySet<string> | undefined,
): boolean => {
  if (before === after) return true
  if (before === undefined || after === undefined) return false
  if (before.size !== after.size) return false
  for (const key of before) if (!after.has(key)) return false
  return true
}

export function OutlinePageView(props: {readonly render?: (props: import("../index.ts").PageBodyProps) => JSX.Element} = {}) {
  const route = useHereRoute()
  const source = createMemo(() => routeFace(route()))
  return (
    <FocusProvider><PageAt source={source() ?? null} render={props.render} /></FocusProvider>
  )
}

function PageAt(props: { readonly source: MountedNodePage | null; readonly render?: (props: import("../index.ts").PageBodyProps) => JSX.Element }) {
  const router = useRouter()
  const here = useHere()
  const today = useToday()
  const route = useHereRoute()
  const opened = createMemo(route, { equals: samePage, name: "page.opened" })
  const memory = editorMemory()
  const missing = createMemo(() => props.source === null && opened().kind === "plugin", { name: "page.missing" })

  /**
   * THIS PANE'S OWN QUESTION, and its own subscription to the answer
   * (`../reading.tsx`).
   *
   * `opened` rather than `route()`, which is the same memo the pane has always
   * held and now decides a subscription rather than a re-render: a stream
   * re-opens whenever its input NOTIFIES, and `samePage` is what says a change
   * that was only the `?q=` is not a different page. Without it every keystroke
   * in the filter box would tear this stream down and re-ask the server for the
   * page it is already drawing.
   *
   * The DAY is the tab's own clock (`../clock.ts`), because `/today` names the
   * day it IS and `/agenda` counts against the day the reader is standing on.
   */
  // BY VALUE, which is what keeps the subscription open across a navigation
  // that did not change which page this is: `opened` moves for a link to a
  // heading inside the document already on screen, and the request it produces
  // is the same one (`../page.ts`'s `requestFor`). A memo comparing by
  // reference would re-open the stream for it, blank the pane and unmount the
  // body the reader was being scrolled into.
  const request = createMemo(() => {
    const open = opened()
    if (props.source !== null && open.kind === "plugin") {
      return props.source.route.request(open.value, today())
    }
    return requestFor(open)
  }, {
    name: "page.request",
    equals: (before, after) =>
      before === null || after === null ? before === after : samePageRequest(before, after),
  })
  /**
   * THE BOX, READ ONCE — and both things made of it built off that one value:
   * what the page says about the query (`filter/narrowing.ts`) and the question
   * that goes to the server (`filter/asking.ts`). Two parses would be one
   * grammar asked twice about one string, which is a drift the same function
   * called twice cannot fix.
   *
   * The DAY is the tab's own (`../clock.ts`) and it is what the relative words
   * count from HERE — the words to light, the refusals, whether there is a
   * query at all. What the server matches by counts from the server's clock,
   * exactly as the ⌘K palette and an agent's `search_nodes` already do; the two
   * differ only for a tab left open across midnight or sitting in another time
   * zone, and one answer about what day it is beats a query resolved twice.
   *
   * A DURATION (`created:1h`) is the sharpest case of that split and is not a
   * new one. The grammar reads a bare day as midnight on it, so the bound this
   * parse mints for an hour ago is an hour before midnight — a value nothing
   * here selects by, because nothing here selects. What this parse OWES the
   * duration is that it PARSE: a box that drew a refusal under a query the
   * server was busy answering would be the app disagreeing with itself in
   * front of the reader. Reading a ticking clock to mint a bound no one uses
   * would buy nothing and cost the tab its one answer about what time it is.
   */
  const filter = createMemo(() => filterOf(route()), { name: "page.filter" })
  const query = createMemo(() => parseFilter(filter(), today()), { name: "page.query" })

  /**
   * WHICH NODES the query selects on this page — a second subscription beside
   * the page's own, debounced on the keystroke and live on the revision
   * (`filter/asking.ts`).
   *
   * IT IS HANDED THE PARSE AND THE PAGE, not conditions written here: whether
   * there is a question at all is one predicate over one parsed value, and
   * which page these words narrow is the request this pane already asks its
   * rows with. A second spelling of either would be a second answer to it.
   *
   * THE REQUEST rather than what the page DRAWS, which is the shape of
   * `filter-ask-carries-revision`: the server holds the page, so this names it
   * instead of describing it. What used to be handed over was the drawn page —
   * to read one boolean off it (are these rows put-away ones) and a generation
   * beside it (has the set moved under the answer). Both are the server's now,
   * asked of the page it is already computing per revision.
   */
  const asked = createAsked({
    query,
    text: () => filterOf(route()),
    page: request,
    // WHICH PAGE these words narrow, as an identity that moves exactly when the
    // reader went somewhere else — the same memo this pane's subscription is
    // opened on, so "a navigation" means here what it means there. It is what
    // tells a keystroke from an arrival (`filter/asking.ts`'s settle).
    opened,
  })

  /**
   * ...AND THE PAGE ITSELF, held until the answer above is about it.
   *
   * THE ORDER IS NOT PROMISED, which is why the join has two halves. Two
   * subscriptions opened in one tick and read on one pulse arrive in whatever
   * order the socket and the two walks produce, and drawn as each arrives EITHER
   * order lies: the page first shows a `?q=` address WHOLE for a frame before
   * its own query takes rows off it, and the answer first prunes the page BEFORE
   * by ids that name nothing on it, which empties the pane.
   *
   * The first is the one that happens — it is what `pin_to_sidebar.feature`'s
   * "the node `demo` was never drawn" caught when this join did not exist — and
   * `awaiting` covers it (`../reading.tsx`'s `holding`: what was on screen stays,
   * and a pane with nothing on screen yet draws its `Reading…` line, the beat §5a
   * licenses for a navigation). {@link together} covers the other, which is
   * measured NOT to happen; what it buys is that the page below may assert so.
   */
  const reading = createReading(request, asked.awaiting, () => props.source?.route.stream)
  // The old page and its editor stand until the requested subject arrives.
  const answered = createMemo((previous = opened()) => reading.pending() ? previous : opened(), { equals: samePage, name: "page.answered" })
  createEffect(() => answered(), () => { resetEditorMemory(memory) }, { defer: true })
  // …and the pane joins the workspace's register with it, so the chrome outside
  // the panes can read whichever one is focused — the page AND the names table
  // derived beside it (`../App.tsx`).
  const readings = useReadings()
  const pane = usePaneId()
  onSettled(() => {
    const leave = readings.join(pane, reading)
    return leave
  })
  const navigation = useRouter() as import("olai-plugin-navigation/contract").Navigation
  // History owns explicit inverse edits. Pending readings block subject actions,
  // while history keeps its existing file boundary and empty-stack feedback.
  const undo = useUndo()
  onSettled(navigation.report(here, () => ({ pending: reading.pending(), failure: reading.failure()?.message, history: undo, title: nameOf(route(), shownIn(reading.names(), route())), file: reading.page() === undefined ? undefined : fileOf(reading.page()!.shows) })))

  const page = createMemo(() => reading.page()?.shows, { name: "page.shows" })

  const allDrawn = createMemo(() => drawnBy(page()), { equals: sameDrawn, name: "page.drawn" })

  // Done-visibility is the PAGE's own pick, so the pruning needs to know which
  // page these rows are — the outline's file; a zoom's canonical file, since a
  // zoomed view is the same page (../settings/done.ts).
  const pageFile = createMemo(() => pageFileOf(page()), { name: "page.file" })
  const treeRows = createMemo(() => { const drawn = allDrawn(); return drawn.kind === "tree" ? drawn.rows : [] }, { name: "page.rows" })
  /**
   * THE LANDING'S REVEAL, DERIVED — the places this pane's address asks the
   * pick to spare, as a function of the address and the page it opened.
   *
   * A row the pick hides is as present as one a fold hides, so an address that
   * names it is owed it (`./fold/landing.ts`'s header argues the courtesy).
   * What makes it a MEMO rather than the act's own write is that it is
   * derivable: the fragment is the route's, the chain is the UNPRUNED page's,
   * and the two gates are the pick and the box — nothing here is measured and
   * nothing is remembered. The act used to write it into a table the sweep
   * read, which drew the page once against the old table and again after the
   * write landed (Solid says so, EFFECT_RELAY_TEAR); derived here, one frame
   * answers.
   *
   * ...and the LIFETIME comes with the shape: the reveal stands while the
   * address still names the row — a PAID landing's reveal belongs to the page
   * being read, so it is `at` rather than `owed` — and goes when the page, the
   * pane or either gate does, with nothing to take down. A query typed over it
   * ends it because the reader's question is then the page itself, which is
   * the same discipline the fold half keeps (`./fold/reading.ts`).
   *
   * THE SET is asked by the act, not here: this reads the answer it got
   * (`./declared.ts`'s `told`, through the one asker this pane owns), so a
   * placement the page does not draw is revealed on the frame its answer
   * lands and never asked about twice.
   */
  const landing = useLanding(() => pageFile() ?? "")
  /** The ids whose ASK the wire lost — the landing's own word for a call that
   *  said the socket was up and then did not arrive, kept beside the asker it
   *  belongs to so the act can SAY it (`./OutlinePage.tsx`'s `failedSays`)
   *  instead of hiding it behind a connected pill. */
  const [lost, setLost] = createSignal<ReadonlySet<string>>(NO_LOST)
  /**
   * THIS PANE'S ONE DOOR for "what does the set say this id names" — made
   * here, spent twice: by the reveal below, which is upstream of the pick's
   * sweep, and by the act itself (`./OutlinePage.tsx`), which asks through it.
   * One asker rather than two, because a second would be the same question
   * asked twice about one landing and remembered in two places
   * (`./declared.ts` rules the batching, the remembering and the dead wire).
   */
  const declared = createDeclared((message, ids) => {
    console.warn(
      "olai: could not ask the set what the landing names, so the arrival is still owed —",
      message,
    )
    setLost((before) => {
      const next = new Set(before)
      for (const id of ids) next.add(id)
      return next
    })
  })
  /** DO THE COURTESY'S GATES HOLD — the pick is what hides the row, and a
   *  typed query is the reader's own question over the page, which the act
   *  never writes over (`./fold/reading.ts`). */
  const gates = createMemo(() => {
    const file = pageFile()
    return file !== undefined && doneHiddenOn(file) && query().kind === "nothing"
  }, { name: "page.gates" })
  /**
   * ...AND IS THE COURTESY STILL STANDING: its gates are its law while it
   * stands, not only at the arrival. The moment either stops holding the row
   * answers its own words again — and it does NOT come back when the gate
   * does: the courtesy's moment was the arrival's, and only the NEXT arrival
   * stands it up again (`zoom_and_navigate.feature`'s "The reveal dies with
   * its gates").
   *
   * A memo over its own last value, which is how this file's doors keep a
   * fact about a stretch without an effect writing one (`filter/asking.ts`'s
   * session is the same shape): a FRESH arrival — another fragment, or this
   * one owed again by a navigation that re-asked for it — arms it, and every
   * frame after that can only take it down.
   */
  const standing = createMemo<{
    readonly at: string | undefined
    readonly owed: boolean
    readonly alive: boolean
  }>((was = { at: undefined, owed: false, alive: false }) => {
    const at = landing.at()
    const owed = landing.owed() !== undefined
    if (at === undefined) return { at, owed, alive: false }
    const arrived = at !== was.at || (owed && !was.owed)
    return { at, owed, alive: (arrived || was.alive) && gates() }
  }, {
    name: "page.standing",
    equals: (before, after) =>
      before.at === after.at && before.owed === after.owed && before.alive === after.alive,
  })
  const spared = createMemo(() => {
    const now = standing()
    if (!now.alive || now.at === undefined) return undefined
    const chain = revealChain(treeRows(), now.at, declared.told)
    return chain === undefined ? undefined : new Set(chain.map((row) => row.key))
  }, { equals: sameKeys, name: "page.spared" })
  const doneRows = createDoneRows(treeRows,
    () => { const file = pageFile(); return file !== undefined && doneHiddenOn(file) },
    spared)
  const shownDrawn = createMemo(() => {
    const drawn = allDrawn()
    return drawn.kind === "tree" ? { ...drawn, rows: doneRows() } : drawn
  }, { equals: sameDrawn, name: "page.shown" })

  /**
   * ARE THE TWO READINGS ABOUT THE SAME PAGE?
   *
   * The join, from the side `asked.awaiting` cannot reach. That one holds the
   * PAGE while its narrowing is behind; this is the opposite order — the answer
   * for the page being navigated TO, landing while the pane is still drawing the
   * page before. Spent there it prunes by ids that name nothing on screen, and
   * every row goes.
   *
   * WHAT IS MEASURED, so the reason this exists is not overstated: the page
   * lands first, every time — six runs of the scenario below with this gate
   * bypassed and none of them emptied. That is not something either member
   * PROMISES, though. Two subscriptions opened in one tick and read on one pulse
   * arrive in whatever order the socket and the two walks happen to produce, and
   * nothing in the design fixes it. So the gate is what makes the invariant a
   * property of this code rather than of that ordering — and the scenario can
   * assert it without becoming a canary for scheduling.
   *
   * An answer is spent only where it is ABOUT the page being drawn. Until they
   * agree the page draws whole and the bar says `filtering…`, which is the state
   * `filter/narrowing.ts` already defines for "nothing has answered this query
   * yet" rather than a fifth one invented here.
   */
  const together = createMemo(() => {
    const drawn = reading.about()
    const answered = asked.about()
    return drawn !== null && answered !== null && samePageRequest(drawn, answered)
  })

  const narrowing = createNarrowing({
    query,
    text: () => filterOf(route()),
    all: allDrawn,
    visible: shownDrawn,
    matched: () => (together() ? asked.matched() : undefined),
    answering: () => (together() ? asked.answering() : null),
  })

  const rows = () => only(narrowing.drawn(), "tree")?.rows ?? []
  const trash = () => only(narrowing.drawn(), "trash")
  const [editingReader, setEditingReader] = createSignal<{ readonly read: () => string | undefined } | undefined>(
    undefined,
    { ownedWrite: true },
  )
  const inFront = createMemo(() => {
    const place = editingReader()?.read()
    if (place !== undefined) {
      const row = findRow(rows(), place)
      if (row !== undefined) return rowNodeId(row)
    }
    const focused = focusedNode()
    if (focused !== null) return focused
    const shows = page()
    if (shows?.kind === "node" && shows.zoomed.kind === "node") return shows.zoomed.shows.node.id
    return undefined
  })
  const front = {
    inFront,
    reportPlace: (read: (() => string | undefined) | undefined) => setEditingReader(read === undefined ? undefined : { read }),
  }

  const narrow = (text: string): void => {
    router.replaceIn(here(), narrowedTo(route(), text))
  }

  return (
    <main
      class={[
        "relative flex min-w-0 flex-1 flex-col overflow-x-clip",
        PAGE_INSET,
        // WHAT THIS PAGE PADS AT ITS FOOT, said once as the property a foot
        // pinned in it reaches through (`olai-plugin-layout/clearance`'s
        // `PAGE_FOOT`): the clearance on a phone, a roomier `1.5rem` from `md`.
        CLEARANCE,
        "md:[--page-foot:1.5rem]",
      ]}
      data-testid={IDS_NAVIGATION.pane}
      data-pane={String(here())}
      data-pane-focused={here() === router.focusIndex() ? "true" : undefined}
      data-href={hrefOf(route())}
      /**
       * WHICH PAGE THIS PANE IS DRAWING — which is not the same fact as
       * {@link data-href}, and the difference is the whole reason this exists.
       *
       * `data-href` is what the pane has been ASKED for: it moves the frame a
       * link is clicked. What is on screen until the answer lands is the page
       * that was already there (the `<Show when={page()}>` below, and the
       * paragraph above it on why a later navigation swaps rather than tears
       * down). So a reader — or a suite — asking "has the destination arrived"
       * off the href is asking a question the href answers too early.
       *
       * This says what {@link page} IS, by the file it stands in. A suite waits
       * on it rather than on a row's `data-file`: rows carry the file of the
       * RECORD they draw, and a mirror pulls another outline's records into
       * this one, so a row of `garden.olai` is on screen while `house.olai` is
       * the page (`@olai/tests`' `outline_list_steps.ts`, and the review that
       * found the wait it made vacuous).
       */
      data-drawn-file={pageFileOf(page())}
      data-narrowable={narrowable(route()) ? "true" : undefined}
      onPointerDown={() => router.focus(here())}
      onClick={(event) => {
        const tag = narrowable(route()) ? tagPressed(event) : null
        if (tag !== null) {
          event.preventDefault()
          narrow(tag)
          return
        }
      }}
    >
      <EditorMemoryProvider value={memory}><ReadingProvider reading={reading}>
      <FrontContext value={front}>
      <NarrowedProvider narrowed={narrowing}>
        {/* THE BOX BELONGS TO THE ADDRESS, so it is drawn on what the ADDRESS
            says: every page but a document's may carry a `?q=` (`../routes.ts`'s
            `narrowable`, the one place that list is written down), and that is
            true the frame the link is clicked rather than a round trip later.
            Asked of the page's own rows instead, it was drawn on a value that
            collapses to `none` while a navigation is in flight — so the bar and
            the `<input>` somebody was typing in unmounted and were built again
            on every click (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/reactivity-after-the-flip.md
            §3.1's 1.4). */}
        <Show when={narrowable(route())}>
          {/* The flip gets this page's file, if the page is one the pick
              reaches — the bar knows nothing of routes, so the file
              question is asked here, once (../settings/done.ts). */}
          <FilterBar
            narrowing={narrowing}
            asked={asked}
            onType={narrow}
            doneAt={reading.pending() ? undefined : pageFileOf(page())}
          />
        </Show>
        <Show when={reading.pending() && page() !== undefined}>
          <p class="pointer-events-none absolute top-0 m-0 text-muted" role="status">
            {reading.failure() === undefined ? "Loading…" : `Could not load page: ${reading.failure()!.message}`}
          </p>
        </Show>
        <div class="contents" {...{ [PAGE_SUBJECT]: String(here()) }} aria-busy={reading.pending() ? "true" : "false"}>
        {/* NOTHING YET, AND ONLY EVER ONCE PER PANE: navigation asks the server
            (the design's §5a ruling — round-tripping is acceptable and nothing
            is cached), so there is one honest beat between an address and the
            first page a pane ever draws. The line is minimal on purpose: a
            loopback answer arrives inside a frame, and a spinner for a
            millisecond is a flicker rather than news.

            EVERY LATER NAVIGATION SWAPS instead. §5a accepted a WAIT, not a
            teardown, and a pane that fell back here on each one tore its page
            down to this line and built the next from nothing — filter bar,
            editors and scroll included. What is on screen while the next answer
            is in flight is the page that is on screen, and the reading holds it
            (`../reading.tsx`); this arm is what a pane with nothing behind it
            draws. */}
        <Show
          when={page()}
          fallback={
            <Show
              when={missing()}
              fallback={<p class="m-0 py-8 text-muted">Loading…</p>}
            >
              <Empty
                testid={IDS_UI_PRIMITIVES.nothing}
                line="Page not found"
                action={{ label: "Go home", href: router.routes.href(HOME_ROUTE), testid: TESTID.missingGoHome }}
              />
            </Show>
          }
        >
          {(open) => (
            <Switch>
              {/* The body is read INSIDE the JSX, which is where a flow
                  callback's argument is a tracked read at all: the callback
                  body is an owner and not a tracking scope, so a plugin's face
                  called at the top of it would be the face this pane was built
                  on for the rest of the pane's life (Solid says so,
                  STRICT_READ_UNTRACKED). */}
              <Match when={props.render}>{render => <>{render()({get page() { return open() }, get drawn() { return narrowing.drawn() }, get held() { return allDrawn() }, get today() { return today() }})}</>}</Match>
              <Match when={props.source}>
                {(source) => <Dynamic component={source().face} page={open()} drawn={narrowing.drawn()} today={today()} />}
              </Match>
              <Match when={only(open(), "broken")}>
                {(file) => <Broken file={file().file} />}
              </Match>
              <Match when={only(open(), "node")}>
                {(node) => <NodePage zoomed={node().zoomed} rows={rows()} />}
              </Match>
              <Match when={only(open(), "outline")}>
                {(outline) => (
                  <OutlinePage
                    file={outline().file}
                    rows={rows()}
                    held={only(allDrawn(), "tree")?.rows ?? []}
                    declared={declared}
                    lost={lost()}
                  />
                )}
              </Match>
              <Match when={only(open(), "nothing")}>
                {(nothing) => (
                  <Nothing
                    sought={nothing().sought}
                    requested={nothing().requested}
                  />
                )}
              </Match>
            </Switch>
          )}
        </Show>
        </div>
      </NarrowedProvider>
      </FrontContext>
      </ReadingProvider></EditorMemoryProvider>
    </main>
  )
}
