/**
 * ROW HEADINGS — one signpost per group of contiguous rows, shared by the
 * root list and an open group level so both draw a group the same way.
 */
import { type Accessor, createProjection } from "solid-js"
import { TESTID } from "olai-plugin-navigation/testids"

/**
 * WHICH ROWS START A SECTION — a heading per row id, kept per key.
 *
 * A row's heading depends on the row before it, so asking it of the whole
 * list from inside every row woke every row whenever the list moved. A
 * projection builds the next table instead and leaves alone every id whose
 * heading has not changed, so a filter that leaves a row's heading alone
 * leaves that row asleep.
 */
export const createHeadings = (rows: Accessor<ReadonlyArray<{ readonly id: string; readonly section?: string }>>) => {
  const headings = createProjection<Record<string, string | undefined>>((all) => {
    const next = new Map<string, string | undefined>()
    let before: string | undefined
    for (const row of rows()) {
      next.set(row.id, row.section !== undefined && row.section !== before ? row.section : undefined)
      before = row.section
    }
    for (const id of Object.keys(all)) if (!next.has(id)) delete all[id]
    for (const [id, heading] of next) {
      if (heading === undefined) { if (all[id] !== undefined) delete all[id] }
      else if (all[id] !== heading) all[id] = heading
    }
  }, {})
  return (id: string) => headings[id]
}

/**
 * THE LIST AS ENTRIES: a heading entry before the first row of each contiguous
 * section, then the row itself, each with a KEY OF ITS OWN. Kept as one list
 * rather than a heading inside the first row because the first row of a section
 * changes as results arrive: the heading stays the same node (keyed by its
 * section) instead of being torn down on the old row and drawn again on the
 * new one.
 */
export type Sectioned<A> =
  | { readonly key: string; readonly heading: string; readonly item?: undefined; readonly index?: undefined }
  | { readonly key: string; readonly item: A; readonly index: number; readonly heading?: undefined }

export const withSections = <A extends { readonly id: string; readonly section?: string }>(
  items: ReadonlyArray<A>,
): ReadonlyArray<Sectioned<A>> => {
  const out: Array<Sectioned<A>> = []
  let before: string | undefined
  items.forEach((item, index) => {
    if (item.section !== undefined && item.section !== before) {
      out.push({ key: `section:${item.section}`, heading: item.section })
    }
    before = item.section
    out.push({ key: item.id, item, index })
  })
  return out
}

export const SectionHeading = (heading: { readonly text: string }) => (
  <p
    class="m-0 px-3 pb-0.5 pt-2 text-caption font-semibold uppercase tracking-wider text-muted"
    data-testid={TESTID.paletteSection}
    role="presentation"
  >
    {heading.text}
  </p>
)
