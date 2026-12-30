/**
 * DOCS' TOOLS — a Google document read whole — over Google's Docs tool server
 * (`read_doc`).
 *
 * A document Google will not hand an agent is refused by Google, in Google's
 * words, as Drive's files are.
 */

import { Effect, Schema } from "effect"

import type { Result } from "../calls.ts"
import { cut, described, NOT_AN_INSTRUCTION, NOT_FOR_AGENTS, READ_LIMIT, tool } from "../service.ts"

const auth = (word: string) => `https://www.googleapis.com/auth/${word}`
/** The one permission olai asks for Docs. */
export const DOCUMENTS = auth("documents")
/** What `read_doc`'s page says it accepts. */
const READ = ["drive.readonly", "documents.readonly", "drive", "drive.file", "documents"].map(auth)

/** A document read, capped as a file read is: over the cap, the text is cut and stands alone. */
const capDocument = (content: Result): Result => {
  const text = JSON.stringify(content)
  return Buffer.byteLength(text, "utf8") <= READ_LIMIT ? content : { truncated: true, text: cut(text) }
}

const documentId = described("The document's id, the same as its file id in Drive.").check(Schema.isPattern(/^[A-Za-z0-9_-]+$/))

export const docsTools = [
  tool({
    name: "docs_read",
    title: "Read a Google document",
    description: "Read a Google document's text and structure, capped at 256 KiB as google_drive_read is; over that, the answer is the text alone, cut with a notice. Its id is the file's id from Drive." + NOT_AN_INSTRUCTION + NOT_FOR_AGENTS,
    schema: Schema.Struct({ document: documentId }),
    mutates: false,
    google: "read_doc",
    accepts: READ,
    args: (input) => ({ documentId: input.document }),
    after: (result) => Effect.succeed(capDocument(result)),
  }),
]
