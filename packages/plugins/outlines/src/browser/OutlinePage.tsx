import { rowElements } from "./row-elements.ts"
import { usePane } from "olai-plugin-navigation/pane"
import { useRouter, useShown } from "olai-plugin-navigation/routing"
/**
 * One whole outline: the roots of a file, expanded.
 *
 * The tree it draws is the same `<Tree>` a zoomed node draws, over rows from
 * the same derivation and the same store — a file is just the widest zoom
 * there is.
 *
 * The LANDING (below) is the outline arm of what the markdown face draws for
 * `#heading`: an address like `/house.olai#install` asking this page to arrive
 * at the row it names. The act is the small half the browser cannot do: the
 * row is a place in the tree, not an element id — and the address may name
 * one inside a branch this reader has folded, which the tree answers with its
 * own expand vocabulary (`./fold/landing.ts` argues why expanding beats
 * pointing at the nearest visible ancestor) — or one hidden by the page's own
 * DONE PICK, which the same act answers with the pick's sweep spared for the
 * places on the way: the reveal (`./settings/done.ts`), spent for the visit
 * and never stored.
 */
import { TESTID as IDS_NAVIGATION } from "olai-plugin-navigation/testids"
import { TESTID as IDS_OUTLINES } from "olai-plugin-outlines/testids"
import { basenameOf, nameOf, type Row, shownRecord } from "@olai/format"
import { createEffect, createSignal, Show } from "solid-js"
import { READING_TITLE } from "@olai/web/client/look.ts"
import { createWide, PageWideContext } from "@olai/ui-primitives/wide.ts"
import { Breadcrumbs } from "./Breadcrumbs.tsx"
import { servedDirectory } from "./vault.ts"
import { useInFront } from "./front.ts"
import { PluginPageMargin, pageMarginHolds } from "./PageFaces.tsx"
import { Backlinks } from "./backlinks/Backlinks.tsx"

import type { Declared } from "./declared.ts"
import { openFolds } from "./fold/memory.ts"
import { aim, failedSays, foldsAlong, missedSays, NO_FOLDS } from "./fold/landing.ts"
import { Editable } from "./edit/Editable.tsx"
import { DeleteFile } from "./files.tsx"
import { StartLine } from "./edit/StartLine.tsx"
import { useNarrowed } from "./filter/narrowed.tsx"
import { unfiltered } from "./filter/why.ts"
import { bringOntoScreen, selectNode } from "./focus.ts"
import { useHere, useLanding } from "olai-plugin-navigation/routing"
import { SaidLine } from "@olai/web/client/SaidLine.tsx"
import { createSaying } from "@olai/web/client/saying.ts"


import { Tree } from "./Tree.tsx"

export function OutlinePage(props: {
  /** Which file this is — needed by exactly one thing, and it is the one
   *  place a browser names a path: an outline with no rows has no anchor to
   *  put a first one after. */
  readonly file: string
  readonly rows: ReadonlyArray<Row>
  /** The rows the outline HOLDS before this page's pick — and any filter —
   *  prunes any. ONE answer asks this value now: whether the file really IS
   *  empty ({@link props.rows} cannot say it, since hidden finished work and
   *  a filter both take rows out, and `hidden` is the DEFAULT now, so an
   *  empty file and a fully-hidden one would be indistinguishable). The
   *  landing's reveal used to be the other, and is the page view's own memo
   *  over these very rows now (`./PageView.tsx`'s `spared`), so by the time
   *  the act below runs a done-hidden row the address named is DRAWN. */
  readonly held: ReadonlyArray<Row>
  /** THE SET'S DOOR for "what does this id name", this pane's own and made
   *  where the reveal is (`./PageView.tsx`): the act asks through it and
   *  reads the three-state answer (`./declared.ts`'s `told`), and the memo
   *  that spares the pick's sweep reads the same answers. */
  readonly declared: Declared
  /** The ids whose ASK the wire lost — kept beside the asker that lost them,
   *  so this page can SAY the failure in the line's own voice instead of
   *  hiding it behind a connected pill ({@link failedSays}). */
  readonly lost: ReadonlySet<string>
}) {
  const router = useRouter()
  const narrowed = useNarrowed()
  const pane = usePane()
  const shown = useShown()
  const here = useHere()
  const landing = useLanding(() => props.file)
  const name = (): string => {
    const directory = servedDirectory()
    return directory === undefined ? basenameOf(props.file) : nameOf(directory.claims(), props.file)
  }
  const [root, setRoot] = createSignal<HTMLElement>()
  const wide = createWide(root, 56)
  const inFront = useInFront()
  const margin = () => wide() && inFront() !== undefined

  /**
   * LAND at the row the address named, once there is a page to land in — the
   * outline's half of the act the markdown face performs for headings
   * (`olai-plugin-markdown`’s `browser/document/Rendered.tsx`), with the same rules in the same order:
   *
   *   - an EFFECT rather than a call, because the rows arrive on their own
   *     schedule: the reading can sit a revision behind the navigation that
   *     minted the landing, and re-running is how the arrival eventually
   *     lands — through `props.rows`, which is also the reason a page
   *     REPUBLISHED underfoot does not re-land a reader (the mark below);
   *   - NOTHING FOUND IS NOTHING DONE — but it IS said, which is where this
   *     arm's inheritance of the document arm's sentence ends (the ruling
   *     `./fold/landing.ts`'s header writes down): the file half of a row
   *     address can go stale exactly as a heading's slug can, and a landing
   *     that finds its row on no revision opens a whole page — with ONE
   *     alarm line on it saying what was asked and that nothing by that name
   *     is drawn here ({@link ./fold/landing.ts}'s `missedSays`), so a dead
   *     link no longer looks exactly like a working one. Still kept UNspent:
   *     a page that starts showing the row again — a filter let it back in,
   *     a done it was about vanished — pays the arrival it was owed, and
   *     takes the line down on the way;
   *   - spent ON THE SCROLL rather than on the attempt, for the markdown
   *     face's reason: giving up the first time the row was absent would give
   *     up on the frame before the rows had arrived at all.
   *
   * What changes is the ACT, and it is the emphasis of this page: folding is
   * the reader's own memory — the row is found in the READING regardless
   * (`./fold/landing.ts`, which asks `props.rows`, not the memory-pruned
   * draw), so a collapsed ancestor is unshut with the tree's own expand verb
   * before the row is selected and brought on screen, instead of the reader
   * being left pointing at somewhere they cannot see.
   *
   * The id asked OF THE SET when the rows answer nothing, because a fragment
   * may spell a PLACEMENT: the mirror's own record id, which `outlines_read`
   * reports in `mirrors` and an agent citing a row naturally spells
   * (`./fold/landing.ts`'s `answer`). A placement the page draws is found
   * with no wire crossed; one it does not keeps its target in a row of some
   * other file, so the act asks the set what the id names — through
   * `./declared.ts`, the tab's one door for the question (`nodes.named`
   * itself is queried by NOBODY but that module): asked once per landing
   * and remembered, never asked into a dead socket and asked again when it
   * returns. And ONLY THEN concludes: the answer re-runs this effect through
   * the door's known-map, and a miss is said once the answer confirms the
   * page really draws nothing by that name, never while the set is still
   * being asked — the third state `./declared.ts`'s `told` keeps for
   * exactly this scope. An id the answer says nothing about, or whose target
   * this page also does not draw, is the certain half — in two honestly
   * different degrees of it, the name nothing declares and the name this
   * page only does not draw ({@link ./fold/landing.ts}'s `missedSays` says
   * which, because a hidden live row is not a dead link either). Said in
   * the alarm mood, ONCE per owed landing, cleared the way every transient
   * line in this client clears (`./saying.ts`) or the moment the arrival
   * pays after all.
   *
   * The fold half NAMES the chain and asks the memory nothing: which of those
   * ancestors is shut is read at the write (`./fold/memory.ts`'s `openFolds`),
   * because the memory is what the write moves — an effect that asked it here
   * would re-run on its own answer with the folded frame drawn in between
   * (Solid says so, EFFECT_WRITES_OWN_SOURCE). The one page where the act
   * writes NOTHING is a NARROWED one: the reading has already suspended every
   * collapse there while the memory still names the reader's real ones, so a
   * landing that wrote would un-collapse branches nobody was hiding from it —
   * which is the promise `./fold/reading.ts`'s header is for, kept here on the
   * same reading the tree, the editor, the selection and the drag ask
   * (`unfiltered(narrowed)`, which is that reading's own gate).
   */
  const saying = createSaying()
  /** THE SET'S ANSWERS, through the pane's one asker ({@link props.declared}):
   *  the batching, the ask-once-and-remember, the dead-socket ruling and the
   *  ask-again-when-it-returns are `./declared.ts`'s, and this page is one
   *  more scope the same batches answer. It is the PAGE VIEW that owns the
   *  scope now, because the reveal that spares the pick's sweep asks the same
   *  question one memo above the pruning (`./PageView.tsx`) — one door per
   *  pane rather than one per reader of its answer. */
  /** THE STRETCH OF OWING this page is in, and whether the alarm for it has
   *  been drawn — ONE place, because the two halves are one fact: an alarm
   *  belongs to a stretch of contiguous owing of the same id on the same
   *  FILE, the stretch ends whenever what is owed changes (paying the
   *  landing is one of those changes), and nothing else about one may be
   *  remembered across the other — not even the LINE it drew: this site
   *  does not remount across outline-to-outline navigation, so a stretch
   *  that is not taken down would hang its line over the next page's tree
   *  for the rest of its six seconds, attributed to a page nobody asked.
   *  Said once per stretch, never once per revision going on not drawing
   *  the row: navigate away and back to the same dead address and the miss
   *  is news again, and a busy page does not spend the six seconds twice. */
  let owing: {
    readonly file: string | undefined
    readonly id: string | undefined
    said: undefined | "failure" | "miss"
  } = { file: undefined, id: undefined, said: undefined }
  createEffect(
    () => {
      const at = landing.owed()
      const file = props.file
      if (at === undefined || !shown()) return { kind: "idle" as const, at, file }
      // THE REVEAL IS ALREADY SPENT, one memo above this page: a row the pick
      // hides and the address names is in `props.rows` by the time this runs
      // (`./PageView.tsx`'s `spared`), so the act asks the drawn rows and
      // nothing else. What the gate below is still for is the FOLDS: under a
      // filter the reading has suspended every collapse while the memory
      // still names the reader's real ones, so an act that wrote there would
      // un-collapse branches nobody was hiding from it (`./fold/reading.ts`).
      const typed = !unfiltered(narrowed)
      const aimAt = aim(props.rows, at, props.declared.told)
      // ASK, and only then: a page that answers the id by itself never has
      // the `told` read — `aim` short-circuits on the chain before the set
      // is spoken to at all. The same holds for every read below: each arm
      // subscribes to what its own answer is made of and to nothing else.
      if (aimAt.kind === "ask") return { kind: "ask" as const, at, file, lost: props.lost.has(at) }
      if (aimAt.kind === "miss") return { kind: "miss" as const, at, file, target: aimAt.target }
      // THE ROWS ARE READ HERE, where the reads are tracked, and what the
      // effect below is handed is the words it spends: a row off the wire is a
      // store, so `row.key` and the record a chain's last placement shows are
      // reactive reads — taken in the callback they would be reads that never
      // update (Solid's STRICT_READ_UNTRACKED) and the scroll would answer for
      // whatever the row said on the frame the landing opened.
      const last = aimAt.chain.at(-1)
      return {
        kind: "chain" as const,
        at,
        file,
        // WHICH ROWS THE ACT OPENS — the chain's own ancestors, read here
        // where the rows are tracked. WHICH OF THEM IS SHUT is the memory's
        // question and is asked at the write (`./fold/memory.ts`'s
        // `openFolds`): asked here, this effect would be reading what its own
        // callback writes — re-run on its own answer, with the still-folded
        // frame drawn in between (Solid says so, EFFECT_WRITES_OWN_SOURCE).
        opens: typed ? NO_FOLDS : foldsAlong(aimAt.chain),
        // The accent answers for the NODE the row landed on shows, not the id
        // as spelled: the two differ only when the address named a placement,
        // and the row that wears it (`./focus.ts`'s `data-focused` is matched
        // on the shown id) is the mirror row then. The scroll is the row as
        // the document files it, which is the other id.
        accent: last === undefined ? undefined : shownRecord(last).node.id,
        record: last?.at.node.id,
      }
    },
    (now) => {
      if (now.at !== owing.id || now.file !== owing.file) {
        // The line belongs to the stretch that said it: the boundary takes
        // it down, wherever that stretch's six seconds stand.
        if (owing.said !== undefined) saying.say(null)
        owing = { file: now.file, id: now.at, said: undefined }
      }
      if (now.kind === "idle") return
      if (now.kind === "ask") {
        props.declared.want([now.at])
        // The ask may never arrive even on a live socket — and then the
        // pre-landing silence comes back exactly where the sentence promises
        // it cannot: the failure is said in the voice too, once per stretch.
        // It is NOT the miss: nothing has ruled the id out.
        //
        // And the `want` above is NOT a retry of it: a want ridden on the
        // very failure finds the id still inside the door's own `asking` —
        // cleared only after the promise settles — so the re-ask that
        // happens is the next revision's, incidental as the spans',
        // (`./declared.ts` rules its own span re-asks no sooner). A
        // REAL retry policy would be the door's to grow, for every scope at
        // once — this page's contract is only that the ask's loss never goes
        // untold, which the line above pays in full.
        if (now.lost && owing.said !== "failure") {
          owing.said = "failure"
          saying.say({ tone: "alarm", text: failedSays(now.at) })
        }
        return
      }
      if (now.kind === "miss") {
        if (owing.said !== "miss") {
          owing.said = "miss"
          saying.say({ tone: "alarm", text: missedSays(now.at, now.target) })
        }
        return
      }
      saying.say(null)
      openFolds(now.opens)
      // The chain's last placement is the row both the accent and the scroll
      // answer for, read once in the frame above and named twice here.
      if (now.accent === undefined || now.record === undefined) return
      selectNode(now.accent)
      const record = now.record
      const frame = requestAnimationFrame(() => {
        // The landing belongs to THIS pane: the SAME outline can sit in two
        // columns, and the scroll is the pane whose address named the row.
        if (!shown()) return
        const row = rowElements.read()?.find(pane?.id, record, "record")
        if (row === undefined) return
        bringOntoScreen(row)
        landing.landed(now.at)
      })
      return () => cancelAnimationFrame(frame)
    },
  )

  return (
    <PageWideContext value={wide}>
    <div
      ref={setRoot}
      class={wide() ? "grid grow grid-cols-[minmax(0,1fr)_20rem] gap-6" : "flex grow flex-col"}
    >
      <div class={wide() ? "flex min-w-0 flex-col" : "contents"}>
      {/* THE FILE'S OWN NAME, above the tree: the crumb that leads back to
          the file, and the name it is called by without the suffix its kind
          claimed. Not sticky — it is the page's heading, not chrome. */}
      <header class="mb-3">
        <Breadcrumbs file={props.file} trail={[]} />
        <h1 class={READING_TITLE} data-testid={IDS_OUTLINES.outlinePageTitle}>{name()}</h1>
      </header>
      {/* WHAT THE LANDING COULD NOT DO, above the tree it could not land in —
          the same placement rule `olai-plugin-hypertext`’s `browser/Hypertext.tsx` states for its
          refused click: the reader's eyes are on the page the address just
          opened, so the line sits at the top of it, where the row they were
          promised would have been — and OUTSIDE `Editable`'s sweep surface
          (`./edit/Editable.tsx`'s `data-sweep`), which would otherwise read
          a press on the line as a begun sweep, the one thing the reader's
          waiting eyes on this sentence can receive as an answer. */}
      <Show when={saying.said()}>
        {(said) => (
          <SaidLine
            said={said()}
            class="mb-2 text-body leading-snug"
            testid={IDS_OUTLINES.landingSaid}
          />
        )}
      </Show>
      {/* A whole outline is drawn inside nothing, which is the answer rather
          than the absence of one (`./drag/fields.ts`). */}
      <Editable rows={() => props.rows} file={props.file} within={[]}>
        <Tree rows={props.rows} />
        {/* An outline that holds nothing still has to be startable, and a
            tree of no rows offers nowhere to press a key. Asked of the FILE
            rather than of the reading (`held`, above): rows can also be
            missing because this page is hiding what is done — or because a
            FILTER matched nothing — and "write its first line" would be a
            lie over a tree that is one pick from coming back. The filter bar
            says what happened in that case. */}
        <Show when={unfiltered(narrowed) && props.held.length === 0}>
          <StartLine
            at={{ kind: "first", file: props.file }}
            label="This outline is empty. Write the first line."
          />
          {/* …OR RETIRE IT. The same emptiness that offers a first line is
              the only condition under which the op may take the FILE — an
              outline with records has no delete affordance anywhere in this
              app, by design (`./file/DeleteFile.tsx` argues the door's
              rule), so the two branches of one truth sit on one page: where
              an arrow would suggest one, the other is one press away. */}
          <div class="mt-2">
            <DeleteFile file={props.file} />
          </div>
        </Show>
      </Editable>
      </div>
      <Show when={margin() && inFront() !== undefined && pageMarginHolds(inFront()!) ? inFront() : undefined}>
        {(id) => (
          <aside
            aria-label="Margin"
            data-testid={IDS_OUTLINES.pageMargin}
            class="sticky top-[var(--height-chrome)] self-start overflow-y-auto" style={{ "max-height": "calc(100dvh - var(--height-chrome))" }}
          >
            <PluginPageMargin node={id()} />
          </aside>
        )}
      </Show>
    </div>
    </PageWideContext>
  )
}
