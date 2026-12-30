/**
 * FINDING A PASSAGE IN A GOOGLE DOCUMENT — pure, no I/O: from `read_doc`'s
 * answer (read with `suggestionsViewMode: "SUGGESTIONS_INLINE"`, the one mode
 * whose indexes a later write may use) to the places a passage stands, as the
 * ranges a write names.
 *
 * WHAT IS SEARCHED: the body of every tab, child tabs after their parent, text
 * inside tables and tables of contents included; headers, footers and
 * footnotes are not. When no tab carries a body, the legacy top-level `body`
 * (the first tab, with no `tabId`).
 *
 * A STRETCH is text whose indexes run on without a gap: a run whose
 * `startIndex` is not where the last one ended, a non-text element (an inline
 * picture, a person chip, a page break), a section break, a table or a table
 * of contents starts a new one. A passage never matches across two, so a match
 * is always one range of plain text. Indexes are UTF-16 code units, which is
 * what a JS string's offsets are.
 *
 * COUNTED AS `markdown_edit` COUNTS: overlapping occurrences count, and the
 * places every one would be replaced at are found left to right, each after
 * the last. Exact text, no normalising.
 *
 * FAIL CLOSED: a document not in the documented shape, or a text run whose
 * `endIndex - startIndex` is not its `content.length`, is unreadable as a
 * whole. A run is never skipped, because a skipped run could hide a second
 * occurrence.
 */

import { isRecord } from "../json.ts"

/** One place a passage stands, as a write's `range` names it. */
export interface Place {
  readonly startIndex: number
  readonly endIndex: number
  readonly tabId?: string
}

/** Where a passage stands: how many times (overlaps counted), and the places
 *  every one would be replaced at, left to right. */
export interface Located {
  readonly count: number
  readonly every: ReadonlyArray<Place>
}

export type Readable =
  | { readonly kind: "readable"; readonly revisionId: string; readonly locate: (passage: string) => Located }
  /** Google gave no `revisionId`: it gives one only where the person can edit. */
  | { readonly kind: "no-revision" }
  /** The answer is not in the shape Google's pages document. */
  | { readonly kind: "unreadable" }

interface Stretch {
  readonly tabId: string | undefined
  readonly start: number
  text: string
}

class Unreadable {}

const array = (value: unknown): ReadonlyArray<unknown> => {
  if (!Array.isArray(value)) throw new Unreadable()
  return value
}

const record = (value: unknown): Record<string, unknown> => {
  if (!isRecord(value)) throw new Unreadable()
  return value
}

const index = (value: unknown): number => {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Unreadable()
  return value
}

/** Every stretch of one body's text, in order. */
const stretchesOf = (body: unknown, tabId: string | undefined): ReadonlyArray<Stretch> => {
  const found: Stretch[] = []
  let open: Stretch | undefined
  const close = (): void => {
    open = undefined
  }
  const text = (start: number, content: string): void => {
    if (open !== undefined && open.start + open.text.length === start) {
      open.text += content
      return
    }
    open = { tabId, start, text: content }
    found.push(open)
  }
  const elements = (content: unknown): void => {
    for (const each of array(content)) {
      const element = record(each)
      if (element["paragraph"] !== undefined) {
        for (const part of array(record(element["paragraph"])["elements"])) {
          const piece = record(part)
          if (piece["textRun"] === undefined) {
            close()
            continue
          }
          const run = record(piece["textRun"])
          const start = index(piece["startIndex"])
          const end = index(piece["endIndex"])
          const words = run["content"]
          if (typeof words !== "string" || end - start !== words.length) throw new Unreadable()
          text(start, words)
        }
      } else if (element["table"] !== undefined) {
        close()
        for (const row of array(record(element["table"])["tableRows"])) {
          for (const cell of array(record(row)["tableCells"])) {
            close()
            elements(record(cell)["content"])
          }
        }
        close()
      } else if (element["tableOfContents"] !== undefined) {
        close()
        elements(record(element["tableOfContents"])["content"])
        close()
      } else if (element["sectionBreak"] !== undefined) {
        record(element["sectionBreak"])
        close()
      } else {
        throw new Unreadable()
      }
    }
  }
  elements(record(body)["content"])
  return found
}

/** The tabs in reading order, child tabs after their parent. */
const flatTabs = (tabs: ReadonlyArray<unknown>): ReadonlyArray<Record<string, unknown>> =>
  tabs.flatMap((tab) => {
    const one = record(tab)
    return [one, ...(one["childTabs"] === undefined ? [] : flatTabs(array(one["childTabs"])))]
  })

const stretchesOfDocument = (document: Record<string, unknown>): ReadonlyArray<Stretch> => {
  const tabs = document["tabs"] === undefined ? [] : flatTabs(array(document["tabs"]))
  if (tabs.some((tab) => isRecord(tab["documentTab"]) && tab["documentTab"]["body"] !== undefined)) {
    return tabs.flatMap((tab) => {
      const id = record(tab["tabProperties"])["tabId"]
      if (typeof id !== "string" || id === "") throw new Unreadable()
      return stretchesOf(record(tab["documentTab"])["body"], id)
    })
  }
  return stretchesOf(document["body"], undefined)
}

/** How many places `passage` starts in `text`, overlaps counted. */
const overlapping = (text: string, passage: string): number => {
  let count = 0
  for (let at = text.indexOf(passage); at !== -1; at = text.indexOf(passage, at + 1)) count++
  return count
}

/** Where every one would be replaced, left to right, each after the last. */
const successive = (text: string, passage: string): ReadonlyArray<number> => {
  const found: number[] = []
  for (let at = text.indexOf(passage); at !== -1; at = text.indexOf(passage, at + passage.length)) found.push(at)
  return found
}

/** `read_doc`'s answer, `{ content: <Document> }`, read for its passages. */
export const readable = (answer: unknown): Readable => {
  let stretches: ReadonlyArray<Stretch>
  let document: Record<string, unknown>
  try {
    document = record(record(answer)["content"])
    stretches = stretchesOfDocument(document)
  } catch (error) {
    if (error instanceof Unreadable) return { kind: "unreadable" }
    throw error
  }
  const revisionId = document["revisionId"]
  if (typeof revisionId !== "string" || revisionId === "") return { kind: "no-revision" }
  return {
    kind: "readable",
    revisionId,
    locate: (passage) => {
      if (passage === "") return { count: 0, every: [] }
      return {
        count: stretches.reduce((sum, stretch) => sum + overlapping(stretch.text, passage), 0),
        every: stretches.flatMap((stretch) =>
          successive(stretch.text, passage).map((at) => ({
            startIndex: stretch.start + at,
            endIndex: stretch.start + at + passage.length,
            ...(stretch.tabId === undefined ? {} : { tabId: stretch.tabId }),
          }))
        ),
      }
    },
  }
}
