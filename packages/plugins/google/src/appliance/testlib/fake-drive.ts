/**
 * THE FAKE'S DRIVE — invented files, read the way Google's Drive tool pages
 * say (`search_files`, `list_recent_files`, `read_file_content`,
 * `download_file_content`, `get_file_metadata`). The Google documents among
 * them are the fake Docs' too (`./fake-docs.ts`), found by the same id.
 *
 * One file is one Google will not hand an agent (Drive's eligibility page: a
 * file under rights management): lists leave it out, and a call about it alone
 * answers Google's sentence. Everything is invented, from the docs' cast.
 */

import type { FakeDocument } from "./fake-docs.ts"
import type { ToolTable } from "./fake-mcp.ts"

export const DOCUMENT = "application/vnd.google-apps.document"

export interface FakeFile {
  readonly id: string
  readonly title: string
  readonly mimeType: string
  readonly modifiedTime: string
  /** The bytes a download answers (a Google document's text export). */
  readonly bytes: Uint8Array
  /** The size Drive reports, when it differs from the bytes held. */
  readonly fileSize?: number
  /** Drive's text of it, for `read_file_content`; a file Drive cannot read as text has none. */
  readonly text?: string
  /** For a Google document: what the fake Docs holds of it. */
  readonly document?: FakeDocument
  /** Under rights management: Google will not hand it to an agent. */
  readonly ineligible?: boolean
}

const encode = (text: string) => new TextEncoder().encode(text)

export const CABINETS = "# cabinets\n\nThe widths are 60 cm, 60 cm and 40 cm.\n"
/** The paragraphs of the document `kitchen plan`, which only Alice edits. */
export const PLAN = ["Cabinets along the north wall; the worktop over them.", "The worktop is oak, 40 mm thick."]
/** The paragraphs of `kitchen order`, shared with Bob: Google asks before an update. */
export const ORDER = ["Order the cabinets on Monday."]
/** What exporting the plan as a PDF answers, so a test can hold the saved file to it. */
export const PLAN_PDF = encode("%PDF-1.4 the kitchen plan, exported for olai's tests\n")

const seedFiles = (): FakeFile[] => [
  { id: "f-cabinets", title: "cabinets.md", mimeType: "text/markdown", modifiedTime: "2026-08-12T08:00:00Z", bytes: encode(CABINETS), text: CABINETS },
  {
    id: "f-plan", title: "kitchen plan", mimeType: DOCUMENT, modifiedTime: "2026-08-11T18:00:00Z",
    bytes: encode(`kitchen plan\n${PLAN.join("\n")}`),
    text: `kitchen plan\n${PLAN.join("\n")}`,
    document: { paragraphs: PLAN },
  },
  {
    id: "f-order", title: "kitchen order", mimeType: DOCUMENT, modifiedTime: "2026-08-01T09:00:00Z",
    bytes: encode(`kitchen order\n${ORDER.join("\n")}`),
    text: `kitchen order\n${ORDER.join("\n")}`,
    document: { paragraphs: ORDER, shared: true },
  },
  { id: "f-photo", title: "worktop.jpg", mimeType: "image/jpeg", modifiedTime: "2026-08-10T12:00:00Z", bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]) },
  { id: "f-survey", title: "survey.zip", mimeType: "application/zip", modifiedTime: "2026-08-09T09:00:00Z", bytes: encode("PK"), fileSize: 60 * 1024 * 1024 },
  { id: "f-contract", title: "worktop contract", mimeType: "application/pdf", modifiedTime: "2026-08-12T09:30:00Z", bytes: encode("%PDF"), ineligible: true },
]

const scope = (word: string) => `https://www.googleapis.com/auth/${word}`
const LISTS = ["drive", "drive.appdata", "drive.file", "drive.meet.readonly", "drive.metadata", "drive.metadata.readonly", "drive.photos.readonly", "drive.readonly"].map(scope)
const CONTENT = ["drive", "drive.file", "drive.readonly"].map(scope)
const text = (value: unknown): string | undefined => typeof value === "string" && value !== "" ? value : undefined

/** Google's sentence for a file it will not hand an agent, from Drive's eligibility page. */
export const ineligible = (id: string) => `Item metadata cannot be retrieved for item ${id} because it is ineligible to be used in generative AI contexts.`

/** Does a file match Google's query: `title contains '…'`, `fullText contains '…'`, or words in its title. */
const matches = (file: FakeFile, query: string): boolean => {
  const clause = /^(title|fullText) contains '([^']*)'$/.exec(query.trim())
  const needle = (clause?.[2] ?? query).toLowerCase()
  const haystack = clause?.[1] === "fullText" ? `${file.title} ${file.text ?? ""}` : file.title
  return haystack.toLowerCase().includes(needle)
}

const metadataOf = (file: FakeFile) => ({
  id: file.id, title: file.title, mimeType: file.mimeType, modifiedTime: file.modifiedTime,
  fileSize: String(file.fileSize ?? file.bytes.length), contentSnippet: (file.text ?? "").slice(0, 80),
})

export interface FakeDrive {
  readonly drive: ToolTable
  /** Put one more file in Drive. */
  readonly add: (file: FakeFile) => void
  /** One file by id, or the sentence Google answers for a missing or ineligible one. */
  readonly find: (id: string) => { readonly error: string } | { readonly file: FakeFile }
}

export const makeDrive = (): FakeDrive => {
  const files = seedFiles()
  const listed = () => files.filter((file) => file.ineligible !== true)
  const find = (id: string): { readonly error: string } | { readonly file: FakeFile } => {
    const file = files.find((each) => each.id === id)
    if (file === undefined) return { error: "Requested entity was not found." }
    if (file.ineligible === true) return { error: ineligible(id) }
    return { file }
  }
  const one = (args: Readonly<Record<string, unknown>>) => find(text(args["fileId"]) ?? "")
  const paged = (found: ReadonlyArray<FakeFile>, args: Readonly<Record<string, unknown>>) => {
    const size = Math.min(typeof args["pageSize"] === "number" ? args["pageSize"] : 10, 100)
    const from = Number(text(args["pageToken"]) ?? "0") || 0
    return { files: found.slice(from, from + size).map(metadataOf), ...(from + size < found.length ? { nextPageToken: String(from + size) } : {}) }
  }
  const drive: ToolTable = {
    search_files: {
      accepts: LISTS,
      plan: (args) => ({ run: () => ({ output: paged(listed().filter((file) => matches(file, text(args["query"]) ?? "")), args) }) }),
    },
    list_recent_files: {
      accepts: LISTS,
      plan: (args) => ({ run: () => ({ output: paged([...listed()].sort((a, b) => b.modifiedTime.localeCompare(a.modifiedTime)), args) }) }),
    },
    get_file_metadata: {
      accepts: LISTS,
      plan: (args) => {
        const found = one(args)
        return { run: () => "error" in found ? { error: found.error } : { output: metadataOf(found.file) } }
      },
    },
    read_file_content: {
      accepts: CONTENT,
      plan: (args) => {
        const found = one(args)
        if ("error" in found) return { run: () => ({ error: found.error }) }
        const file = found.file
        return { run: () => ({ output: file.text === undefined ? { title: file.title, fileContent: "", textFormattingNotSupported: true } : { title: file.title, fileContent: file.text } }) }
      },
    },
    download_file_content: {
      accepts: CONTENT,
      plan: (args) => {
        const found = one(args)
        if ("error" in found) return { run: () => ({ error: found.error }) }
        const file = found.file
        const exported = file.mimeType === DOCUMENT && text(args["exportMimeType"]) === "application/pdf"
        return {
          run: () => ({
            output: {
              id: file.id,
              title: file.title,
              mimeType: exported ? "application/pdf" : file.mimeType === DOCUMENT ? "text/plain" : file.mimeType,
              content: Buffer.from(exported ? PLAN_PDF : file.bytes).toString("base64"),
            },
          }),
        }
      },
    },
  }
  return {
    drive,
    add: (file) => {
      files.push(file)
    },
    find,
  }
}
