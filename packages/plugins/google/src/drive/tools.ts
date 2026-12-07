/**
 * DRIVE'S AND DOCS' TOOLS — reads only: search, recent files, a file as text,
 * a download, one file's details, and a Google document — over Google's Drive
 * tool server (`search_files`, `list_recent_files`, `read_file_content`,
 * `download_file_content`, `get_file_metadata`) and its Docs tool server
 * (`read_doc`).
 *
 * Nothing here writes to Drive. A file Google will not hand an agent (Drive's
 * eligibility rules: rights management, client-side encryption, spam) is left
 * out of lists by Google and refused by Google for one file, in Google's words.
 */

import { Effect, Schema } from "effect"

import { isRecord } from "../json.ts"
import { idDigest, MAX_FILE, safeFilename } from "../saved.ts"
import { Refused, type Result } from "../questions.ts"
import { own, tool, type ToolContext } from "../service.ts"

/** The one permission olai asks for Drive and Docs. */
export const DRIVE_READ = "https://www.googleapis.com/auth/drive.readonly"
const drive = (word: string) => `https://www.googleapis.com/auth/${word}`
/** What each page says its tool accepts. */
const LISTS = ["drive", "drive.appdata", "drive.file", "drive.meet.readonly", "drive.metadata", "drive.metadata.readonly", "drive.photos.readonly", "drive.readonly"].map(drive)
const CONTENT = ["drive", "drive.file", "drive.readonly"].map(drive)
const DOCS = ["drive.readonly", "documents.readonly", "drive", "drive.file", "documents"].map(drive)

/** A read's cap, and the words added where one was cut. */
export const READ_LIMIT = 256 * 1024
export const READ_NOTICE = "\n[content truncated at 256 KiB]"

/** Text cut to {@link READ_LIMIT} bytes on a character boundary, with the notice. */
export const cut = (text: string): string => {
  const bytes = Buffer.from(text, "utf8")
  if (bytes.length <= READ_LIMIT) return text
  let end = READ_LIMIT
  while (end > 0 && ((bytes[end] ?? 0) & 0xc0) === 0x80) end--
  return bytes.subarray(0, end).toString("utf8") + READ_NOTICE
}

const described = (description: string) => Schema.String.annotate({ description })
const fileId = described("The file's id, from google_drive_search or google_drive_recent.").check(Schema.isPattern(/^[A-Za-z0-9_-]+$/))
const max = Schema.optionalKey(Schema.Number.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 50 })).annotate({ description: "At most this many files, 1 to 50." }))
const page = Schema.optionalKey(described("The nextPageToken of the previous answer, for the next page.").check(Schema.isMinLength(1)))
const optional = <A>(key: string, value: A | undefined): Record<string, A> => value === undefined ? {} : { [key]: value }

/** A result whose structured content is `kept`, its text the same. */
const restated = (result: Result, kept: Readonly<Record<string, unknown>>): Result => ({ ...result, structuredContent: kept, content: [{ type: "text", text: JSON.stringify(kept) }] })

/** A file read, its text capped. */
const capFile = (result: Result): Result => {
  const content = result["structuredContent"]
  if (!isRecord(content) || typeof content["fileContent"] !== "string") return result
  return restated(result, { ...content, fileContent: cut(content["fileContent"]) })
}

/** A document read, capped as a file read is: over the cap, the text is cut and stands alone. */
const capDocument = (result: Result): Result => {
  const content = result["structuredContent"]
  if (!isRecord(content)) return result
  const text = JSON.stringify(content)
  return Buffer.byteLength(text, "utf8") <= READ_LIMIT ? result : restated(result, { truncated: true, text: cut(text) })
}

const NOT_FOR_AGENTS = " Google leaves out, or refuses, a file it will not hand an agent: one under rights management, encrypted on the client, or marked as spam."

/** Save one file's bytes, at most 50 MB: Google's size first when it gives one, then the bytes themselves. */
const download = (input: { readonly file: string; readonly as?: string; readonly filename?: string }, context: ToolContext) =>
  Effect.gen(function*() {
    const details = yield* context.google.call({
      tool: "google_drive_download (read)",
      host: context.service.host,
      name: "get_file_metadata",
      arguments: { fileId: input.file, excludeContentSnippets: true },
      accepts: LISTS,
      service: context.service.label,
    })
    const about = isRecord(details["structuredContent"]) ? details["structuredContent"] : {}
    if (Number(about["fileSize"] ?? 0) > MAX_FILE) return yield* Effect.fail(new Refused("This file is over 50 MB, so olai did not download it."))
    const answered = yield* context.google.call({
      tool: "google_drive_download",
      host: context.service.host,
      name: "download_file_content",
      arguments: { fileId: input.file, ...optional("exportMimeType", input.as) },
      accepts: CONTENT,
      service: context.service.label,
    })
    const got = isRecord(answered["structuredContent"]) ? answered["structuredContent"] : {}
    if (typeof got["content"] !== "string") return yield* Effect.fail(new Refused("Google answered with no file content"))
    const bytes = Buffer.from(got["content"], "base64")
    if (bytes.length > MAX_FILE) return yield* Effect.fail(new Refused("This file is over 50 MB, so olai did not download it."))
    const title = typeof got["title"] === "string" ? got["title"] : typeof about["title"] === "string" ? about["title"] : input.file
    const filename = safeFilename(input.filename ?? title)
    const path = yield* Effect.mapError(
      context.saved.write("drive", `${idDigest(input.file)}-${filename}`, bytes),
      (error) => new Refused(`olai could not write the file: ${error.message}`),
    )
    return { path, filename, mimeType: typeof got["mimeType"] === "string" ? got["mimeType"] : "application/octet-stream", bytes: bytes.length } as Result
  })

export const driveTools = [
  tool({
    name: "drive_search",
    title: "Search Drive",
    description: "Search the files in Drive with Google's query, passed as written, such as title contains 'cabinets' or fullText contains 'worktop'. Answers each file's id, title, type and a snippet." + NOT_FOR_AGENTS,
    schema: Schema.Struct({ query: described("Google's Drive query, passed as written.").check(Schema.isPattern(/\S/)), max, page }),
    mutates: false,
    google: "search_files",
    accepts: LISTS,
    args: (input) => ({ query: input.query, ...optional("pageSize", input.max), ...optional("pageToken", input.page) }),
  }),
  tool({
    name: "drive_recent",
    title: "List recent Drive files",
    description: "List the files in Drive used most recently." + NOT_FOR_AGENTS,
    schema: Schema.Struct({ max, page }),
    mutates: false,
    google: "list_recent_files",
    accepts: LISTS,
    args: (input) => ({ ...optional("pageSize", input.max), ...optional("pageToken", input.page) }),
  }),
  tool({
    name: "drive_read",
    title: "Read a Drive file as text",
    description: "Read one file's content as text, capped at 256 KiB with a notice where it was cut. A file Google cannot turn into text answers empty with textFormattingNotSupported; download it instead." + NOT_FOR_AGENTS,
    schema: Schema.Struct({ file: fileId }),
    mutates: false,
    google: "read_file_content",
    accepts: CONTENT,
    args: (input) => ({ fileId: input.file }),
    after: (result) => Effect.succeed(capFile(result)),
  }),
  own({
    name: "drive_download",
    title: "Download a Drive file",
    description: "Save one file to this plugin's temporary directory, outside the served directory and removed when the plugin stops, and answer its path. At most 50 MB. A Google document, sheet or presentation is exported: give its type in `as`, such as application/pdf; text when left out." + NOT_FOR_AGENTS,
    schema: Schema.Struct({
      file: fileId,
      as: Schema.optionalKey(described("For Google's own documents, sheets and presentations: the type to export to, such as application/pdf or text/plain.").check(Schema.isPattern(/^[A-Za-z0-9.+-]+\/[A-Za-z0-9.+-]+$/))),
      filename: Schema.optionalKey(described("The name to save it under; defaults to the file's title, kept to safe characters and 120 of them.")),
    }),
    mutates: false,
    call: download,
  }),
  tool({
    name: "drive_file",
    title: "Read a Drive file's details",
    description: "One file's details: title, type, size, where it lives, when it changed, and a snippet." + NOT_FOR_AGENTS,
    schema: Schema.Struct({ file: fileId }),
    mutates: false,
    google: "get_file_metadata",
    accepts: LISTS,
    args: (input) => ({ fileId: input.file }),
  }),
  tool({
    name: "docs_read",
    title: "Read a Google document",
    description: "Read a Google document's text and structure, capped at 256 KiB as google_drive_read is; over that, the answer is the text alone, cut with a notice. Its id is the file's id from Drive." + NOT_FOR_AGENTS,
    schema: Schema.Struct({ document: described("The document's id, the same as its file id in Drive.").check(Schema.isPattern(/^[A-Za-z0-9_-]+$/)) }),
    mutates: false,
    google: "read_doc",
    host: "docsmcp",
    accepts: DOCS,
    args: (input) => ({ documentId: input.document }),
    after: (result) => Effect.succeed(capDocument(result)),
  }),
]
