import { usePaneId } from "olai-plugin-navigation/routing"
/**
 * WHAT REFERS TO THIS NODE, under a zoomed node's heading — the one place in
 * this app a reference is read backwards.
 *
 * The section itself is the shared one (`@olai/markdown-ui`'s
 * `ReferrersSection`), which both this page and a document's page draw — the
 * same wire shape, the same collapse, the same labels, the same rows, and the
 * same open-state memory: ONE store, minted by the MARKDOWN plugin's
 * activation, offered behind `markdown.referrer-memory`, and read here
 * through this package's own copy of it (`./memory.ts`), installed by
 * `../browser.tsx`'s `backlinks` component — which sits `waiting` while that
 * row is off, so an outline with no markdown row draws the section without
 * its memory rather than this page turning off with it.
 *
 * What is left HERE is what only this page knows:
 *
 *   - WHICH references to draw, off the node page's own reading —
 *     `@olai/format`'s `referencesOf`, answered by the server as
 *     `shows.node.backlinks` (one entry per source, with the ways it refers);
 *   - the ROWS, shaped per way — a record opens its node page, a body opens
 *     its file, and the two are different routes this plugin knows how to
 *     spell (`olai-plugin-navigation`);
 *   - the testids each row answers to (`../contracts/referrings.ts` is gone —
 *     the labels are the shared section's, and only the testids are this
 *     page's);
 *   - the KEY this section remembers its open state under — (pane, node) —
 *     and the "still shown" answer that decides the forget.
 *
 * DERIVED, and therefore READ-ONLY: there is no `×` here, for `../NodeRefs.tsx`'s
 * own reason — half of these entries are words in somebody else's sentence, and
 * an affordance that could not take those back would be an affordance that did
 * nothing for half the list. What removes a reference is editing the record
 * that makes it, which is one click away on every row.
 */
import { TESTID } from "olai-plugin-outlines/testids"
import { type Reference } from "@olai/format"
import { createMemo, Show, untrack } from "solid-js"
import { only } from "@olai/web/client/narrow.ts"
import type { PageReading } from "@olai/format"

import {
  makeReferrerWays,
  referrerRowOf,
  ReferrersSection,
  type ReferrerRow,
} from "@olai/markdown-ui/ReferrersSection.tsx"
import { backlinksMemory } from "./memory.ts"
import { useReading } from "../reading.tsx"
import { useHere } from "olai-plugin-navigation/routing"
import { atFile, atNode } from "olai-plugin-navigation/routes"
import { hrefOf } from "../routing.ts"
import { servedDirectory } from "../vault.ts"

export function Backlinks(props: {
  /** The node the page is about — canonical, since a zoom resolves a mirror's
   *  chain before it draws anything (`@olai/format`'s `zoom`). Read for the
   *  KEY below rather than for the lookup: what refers to it rides on this
   *  page's own reading, which is a reading OF that node. */
  readonly id: string
  /** A heading over the section, drawn only when there is at least one link. */
  readonly heading?: string
  /** The shut summary's words; the shared sentence when absent. */
  readonly summary?: (total: number) => string
}) {
  const reading = useReading()
  const found = createMemo(() => {
    const shows = reading()?.shows
    return (shows === undefined ? undefined : only(shows, "node")?.backlinks) ?? []
  })

  return (
    // ONE `<Show>`, keyed on the node while there is anything to say about it.
    // It carries both rules at once: a node nobody refers to draws NOTHING (the
    // absence is the answer, as it is for every relation row on this page), and
    // a page reused from `/#a` to `/#b` gets a NEW element rather than the
    // reader's answer about the first node.
    <Show when={found().length > 0 ? props.id : undefined} keyed>
      {(id) => <>
        <Show when={props.heading}>{(heading) => <h2 class="m-0 text-label font-semibold text-muted">{heading()}</h2>}</Show>
        <Section id={id} found={found} reading={reading} summary={props.summary} />
      </>}
    </Show>
  )
}

/** The section, its own component so that the open state is MINTED WITH IT:
 *  a signal declared one level up would outlive the keyed block and carry
 *  one node's answer onto the next, which is the very thing the key is for. */
function Section(props: {
  readonly id: string
  readonly found: () => ReadonlyArray<Reference>
  readonly reading: () => PageReading | undefined
  readonly summary?: (total: number) => string
}) {
  const paneId = usePaneId()
  // Stable pane id plus node: reorder and closing a neighbour preserve this
  // visit, while two panes reading the same node keep independent toggles.
  // A FUNCTION, read in the JSX below: which pane this is drawn in is an
  // answer about the mounted workspace, and read in this body it could never
  // update (Solid's STRICT_READ_UNTRACKED).
  const key = () => JSON.stringify([paneId(), `backlinks:${props.id}`])
  // The memory is read in the JSX below, which is where it is SPENT: it is a
  // service this row holds, and a read in this body is one that could never
  // hear the markdown row arrive or leave (Solid's STRICT_READ_UNTRACKED).
  // The "still shown" answer the shared section's own forget rule reads at the
  // leaving moment, untracked: the same node is still zoomed AND it still has
  // references (a rebuild in place keeps the reader's answer), or the answer
  // goes.
  const stillShown = () => {
    const shows = untrack(props.reading)?.shows
    const page = shows === undefined ? undefined : only(shows, "node")
    const zoomed = page?.zoomed
    return zoomed !== undefined && zoomed.kind === "node" && zoomed.shows.node.id === props.id && props.found().length > 0
  }
  return (
    <ReferrersSection
      found={props.found()}
      table={servedDirectory()?.asked}
      ways={makeReferrerWays({
        see: TESTID.backlinkSeeRefs,
        mention: TESTID.backlinkMentionRefs,
        link: TESTID.backlinkLinkRefs,
        property: TESTID.backlinkPropertyRefs,
      })}
      row={(one) => referrerRowOf(one, { file: (path) => hrefOf(atFile(path)), node: (id) => hrefOf(atNode(id)) })}
      stillShown={stillShown}
      memoryKey={key()}
      testid={TESTID.backlinks}
      summaryTestid={TESTID.backlinksSummary}
      linkTestid={TESTID.nodeRef}
      memory={backlinksMemory.read()}
      summaryLabel={props.summary}
    />
  )
}
