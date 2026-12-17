import { usePaneId } from "olai-plugin-navigation/routing"
/**
 * WHAT POINTS AT THIS DOCUMENT, under its heading — the reverse reading a
 * `.md` could not have.
 *
 * Every reference points ONE WAY on disk: a note writes `[the plan](notes/plan.md)`, another document links it in its
 * prose — and the plan's own file says nothing about any of them. A node's page
 * has had the reverse since the outlines plugin's backlinks; a document's could
 * not, because a document had no identity below the file and nothing carried
 * what a file points AT (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/first-class-documents.md).
 *
 * It does now: every document travels with its FACE (`@olai/format`'s
 * `Face`), and the ONE reading answers who points where — the same
 * `referencesOf` the node page's backlinks ask, over the set the server
 * holds. Nothing here walks the corpus or fetches a second body.
 *
 * THE SECTION ITSELF IS THE SHARED ONE (`@olai/markdown-ui`'s
 * `ReferrersSection`), which both this page and a node's page draw — the same
 * wire shape, the same collapse, the same labels, the same rows, and the same
 * open-state memory: ONE store, minted by THIS plugin's activation and
 * offered behind `olai-plugin-markdown/contract`'s `referrerMemory`. This
 * page's own caller hands the value in as a prop — a document's page reads
 * its own activation's copy (`./memory.ts`), and a body page's host names
 * the service and passes it through `<BodyPage>`. What is left HERE is what
 * only this page knows:
 *
 *   - WHICH references to draw, off the page's own reading —
 *     `@olai/format`'s `referencesOf`, answered by the server as
 *     `shows.document.referrers` (one entry per source, with the ways it
 *     refers — a record linked from its note or title, a document linked in
 *     its prose);
 *   - the ROWS, shaped per way — a record opens its node page, a document
 *     opens its file, and the two are different routes this plugin knows how
 *     to spell (`olai-plugin-navigation`);
 *   - the testids each row answers to (the labels are the shared section's);
 *   - the KEY this section remembers its open state under — (pane, file).
 *
 * TWO KINDS OF ROW, because there are two kinds of referrer and they are not
 * the same claim (`@olai/format`'s `referencesOf`): a RECORD that linked this
 * document in its title or note, drawn as the node it is and opening its
 * page; and a DOCUMENT whose body links here, drawn as the file it is. Saying
 * "house.olai points here" where the honest answer is "the node `kitchen`
 * links it" would be the coarser answer offered because it was the easier
 * one.
 *
 * THE WHOLE FILE is what it asks about, never one heading of it: what points
 * at `README.md#install` is pointing at this document, and a section that
 * split the two would answer half the question twice (`referencesOf` reads it
 * that way round).
 */
import type { PageReading, Reference } from "@olai/format"
import type { AskTable } from "@olai/markdown-ui/table.ts"
import { createMemo, Show, untrack, type Accessor } from "solid-js"
import { TESTID } from "olai-plugin-markdown/testids"

import { makeReferrerWays, referrerRowOf, ReferrersSection, type ReferrerRow } from "@olai/markdown-ui/ReferrersSection.tsx"
import { only } from "@olai/web/client/narrow.ts"
import { atFile, atNode, type Route } from "olai-plugin-navigation/routes"
import type { ReferrerMemory } from "@olai/ui-primitives/referrer-memory.ts"

export function Referrers(props: {
  /** The document this page is about — read for the KEY below rather than for
   *  a lookup: who points here rides on the page's own reading, which is a
   *  reading OF this file. */
  readonly file: string
  readonly reading: Accessor<PageReading | undefined>
  readonly table: AskTable | undefined
  readonly memory: ReferrerMemory | undefined
  readonly href: (route: Route) => string
  /** A heading over the section, drawn only when there is at least one link. */
  readonly heading?: string
  /** The shut summary's words; the shared sentence when absent. */
  readonly summary?: (total: number) => string
}) {
  const reading = props.reading
  const found = createMemo(() => {
    const shows = reading()?.shows
    // A page whose reading has not arrived draws no section rather than
    // waiting, which is the same nothing the `<Show>` below already means.
    return (shows === undefined ? undefined : only(shows, "document")?.referrers) ?? []
  })
  return (
    // ONE `<Show>`, keyed on the file while there is anything to say about it.
    // It carries both rules at once: a file nobody points at draws NOTHING
    // (the absence is the answer, as it is for every relation row on this
    // page), and a page reused from one document to another gets a NEW
    // element rather than the reader's answer about the first.
    <Show when={found().length > 0 ? props.file : undefined} keyed>
      {(file) => <>
        <Show when={props.heading}>{(heading) => <h2 class="m-0 text-label font-semibold text-muted">{heading()}</h2>}</Show>
        <Section file={file} found={found} table={props.table} href={props.href} reading={reading} memory={props.memory} summary={props.summary} />
      </>}
    </Show>
  )
}

/** The section, its own component so that the open state is MINTED WITH IT:
 *  a signal declared one level up would outlive the keyed block and carry
 *  one document's answer onto the next, which is the very thing the key is
 *  for. */
function Section(props: {
  readonly file: string
  readonly found: () => ReadonlyArray<Reference>
  readonly table: AskTable | undefined
  readonly href: (route: Route) => string
  readonly reading: Accessor<PageReading | undefined>
  readonly memory: ReferrerMemory | undefined
  readonly summary?: (total: number) => string
}) {
  // THE KEY IS READ WHERE IT IS USED (the prop below). Which pane this
  // section is drawn in is a reading like any other: taken once in this body
  // it would key the memory to whichever pane happened to be focused as the
  // section mounted, and never follow.
  const here = usePaneId()
  const key = () => JSON.stringify([here(), `referrers:${props.file}`])
  const stillShown = () => {
    const shows = untrack(props.reading)?.shows
    const doc = shows === undefined ? undefined : only(shows, "document")
    return doc !== undefined && doc.file === props.file && props.found().length > 0
  }
  return (
    <ReferrersSection
      found={props.found()}
      table={props.table}
      ways={makeReferrerWays({
        see: TESTID.documentSeeRefs,
        mention: TESTID.documentMentionRefs,
        link: TESTID.documentLinkRefs,
        property: TESTID.documentPropertyRefs,
      })}
      row={(one) => referrerRowOf(one, { file: (path) => props.href(atFile(path)), node: (id) => props.href(atNode(id)) })}
      stillShown={stillShown}
      memoryKey={key()}
      testid={TESTID.documentReferrers}
      summaryTestid={TESTID.documentReferrersSummary}
      linkTestid={TESTID.documentReferrer}
      memory={props.memory}
      summaryLabel={props.summary}
    />
  )
}


