/**
 * THE FAKE'S MAILBOX — an invented Gmail mailbox, read the way Google's Gmail
 * tool pages say (`search_threads`, `get_thread`), with the one Gmail API
 * route saving an attachment needs (`users.messages.attachments.get`).
 *
 * Reading a thread whose sender is outside `olai.example.com` asks first, as
 * Google's elicitation page says reading mail owned by somebody outside the
 * organization does by default. Everything is invented, from the docs' cast;
 * the one sender outside is on `example.org`, a domain reserved for examples.
 */

import type { ToolTable } from "./fake-mcp.ts"

export const ME = "alice@olai.example.com"

export interface FakeAttachment {
  readonly id: string
  readonly filename: string
  readonly mimeType: string
  readonly partId: string
  readonly data: Uint8Array
  /** The size Gmail reports, when it differs from the bytes held. */
  readonly size?: number
}

export interface FakeMessage {
  readonly id: string
  readonly subject: string
  readonly sender: string
  readonly toRecipients: ReadonlyArray<string>
  readonly date: string
  readonly plaintextBody: string
  readonly htmlBody?: string
  readonly attachments: ReadonlyArray<FakeAttachment>
}

export interface FakeThread {
  readonly id: string
  labelIds: Array<string>
  readonly messages: Array<FakeMessage>
}

const message = (id: string, subject: string, sender: string, date: string, body: string, over: Partial<FakeMessage> = {}): FakeMessage => ({
  id, subject, sender, toRecipients: [ME], date, plaintextBody: body, attachments: [], ...over,
})

/** The quote's bytes, so a test can hold the saved file to them. */
export const QUOTE_PDF = new TextEncoder().encode("%PDF-1.4 the worktop quote, invented for olai's tests\n")

export const seedThreads = (): FakeThread[] => [
  {
    id: "t-quote",
    labelIds: ["INBOX", "UNREAD"],
    messages: [message("m-quote", "worktop quote", "bob@olai.example.com", "2026-08-12T08:15:00Z", "The quote for the worktop is attached.", {
      attachments: [{ id: "att-quote", filename: "quote.pdf", mimeType: "application/pdf", partId: "1", data: QUOTE_PDF }],
    })],
  },
  {
    id: "t-delivery",
    labelIds: ["INBOX"],
    messages: [message("m-delivery", "cabinets delivery", "bob@olai.example.com", "2026-08-11T17:00:00Z", "The cabinets arrive at two.")],
  },
  {
    id: "t-plans",
    labelIds: ["INBOX", "UNREAD"],
    messages: [message("m-plans", "kitchen plans", "carol@olai.example.com", "2026-08-11T09:30:00Z", "Plans attached; see cabinets.md for the widths.", {
      htmlBody: "<p>Plans attached; see <b>cabinets.md</b> for the widths.</p>",
      attachments: [{ id: "att-plans", filename: "plans.zip", mimeType: "application/zip", partId: "1", data: new TextEncoder().encode("PK"), size: 60 * 1024 * 1024 }],
    })],
  },
  {
    id: "t-joiner",
    labelIds: ["INBOX"],
    messages: [message("m-joiner", "fitting date", "joiner@example.org", "2026-08-10T12:00:00Z", "Can we fit the worktop on the twelfth?")],
  },
  {
    id: "t-old",
    labelIds: [],
    messages: [message("m-old", "old newsletter", "news@olai.example.com", "2026-07-01T08:00:00Z", "Last month's news.")],
  },
]

const READ = ["https://mail.google.com/", "https://www.googleapis.com/auth/gmail.messages", "https://www.googleapis.com/auth/gmail.messages.readonly", "https://www.googleapis.com/auth/gmail.modify", "https://www.googleapis.com/auth/gmail.readonly"]
const text = (value: unknown): string | undefined => typeof value === "string" && value !== "" ? value : undefined
const outside = (sender: string): boolean => !sender.endsWith("@olai.example.com")

/** Does a thread match one term of a Gmail query: `in:inbox`, `is:unread`,
 *  `from:`, `label:`, or words in its subject or bodies. */
const matches = (thread: FakeThread, term: string): boolean => {
  const [key, value] = term.includes(":") ? [term.slice(0, term.indexOf(":")), term.slice(term.indexOf(":") + 1)] : ["", term]
  switch (key.toLowerCase()) {
    case "in": return value.toLowerCase() === "anywhere" || thread.labelIds.includes(value.toUpperCase())
    case "is": return thread.labelIds.includes(value.toUpperCase())
    case "label": return thread.labelIds.map((one) => one.toLowerCase()).includes(value.toLowerCase())
    case "from": return thread.messages.some((one) => one.sender.toLowerCase().includes(value.toLowerCase()))
    default: return thread.messages.some((one) => `${one.subject} ${one.plaintextBody}`.toLowerCase().includes(term.toLowerCase()))
  }
}

const metadataOf = (message: FakeMessage) => message.attachments.map((one) => ({ id: one.id, mimeType: one.mimeType, filename: one.filename, partId: one.partId }))

const summaryOf = (thread: FakeThread) => {
  const first = thread.messages[0]!
  return {
    id: thread.id,
    messages: [{ id: first.id, snippet: first.plaintextBody.slice(0, 80), subject: first.subject, sender: first.sender, toRecipients: first.toRecipients, date: first.date, labelIds: thread.labelIds }],
  }
}

const fullOf = (thread: FakeThread) => ({
  id: thread.id,
  messageCount: thread.messages.length,
  messages: thread.messages.map((one) => ({
    id: one.id, threadId: thread.id, subject: one.subject, sender: one.sender, toRecipients: one.toRecipients, date: one.date,
    snippet: one.plaintextBody.slice(0, 80), plaintextBody: one.plaintextBody, ...(one.htmlBody === undefined ? {} : { htmlBody: one.htmlBody }),
    labelIds: thread.labelIds, attachmentIds: one.attachments.map((a) => a.id), attachments: metadataOf(one),
  })),
})

export interface FakeGmail {
  readonly tools: ToolTable
  readonly threads: () => ReadonlyArray<FakeThread>
  /** Put one more thread in the mailbox, as mail arriving. */
  readonly add: (thread: FakeThread) => void
  /** The attachments route, as `/gmail/v1/users/me/messages/{m}/attachments/{a}`. */
  readonly attachment: (message: string, id: string) => { readonly size: number; readonly data: string } | undefined
  /** The permissions the attachments route accepts. */
  readonly attachmentScopes: ReadonlyArray<string>
}

export const makeGmail = (): FakeGmail => {
  const threads = seedThreads()
  const tools: ToolTable = {
    search_threads: {
      accepts: READ,
      plan: (args) => ({
        run: () => {
          const terms = (text(args["query"]) ?? "").split(/\s+/).filter(Boolean)
          const trash = args["includeTrash"] === true
          const found = threads
            .filter((thread) => trash || !thread.labelIds.includes("TRASH"))
            .filter((thread) => terms.every((term) => matches(thread, term)))
          const size = Math.min(typeof args["pageSize"] === "number" ? args["pageSize"] : 20, 50)
          const from = Number(text(args["pageToken"]) ?? "0") || 0
          const slice = found.slice(from, from + size)
          return { output: { threads: slice.map(summaryOf), resultCountEstimate: String(found.length), ...(from + size < found.length ? { nextPageToken: String(from + size) } : {}) } }
        },
      }),
    },
    get_thread: {
      accepts: READ,
      plan: (args) => {
        const thread = threads.find((one) => one.id === text(args["threadId"]))
        if (thread === undefined) return { run: () => ({ error: "Requested entity was not found." }) }
        const sender = thread.messages[0]?.sender ?? ""
        return {
          ...(outside(sender) ? { ask: { message: `**${thread.messages[0]?.subject ?? ""}**  \nFrom ${sender}`, owner: sender, verb: "to read mail from this sender" } } : {}),
          run: () => ({ output: fullOf(thread) }),
        }
      },
    },
  }
  return {
    tools,
    threads: () => threads,
    add: (thread) => {
      threads.push(thread)
    },
    attachment: (messageId, id) => {
      const found = threads.flatMap((thread) => thread.messages).find((one) => one.id === messageId)?.attachments.find((one) => one.id === id)
      return found === undefined ? undefined : { size: found.size ?? found.data.length, data: Buffer.from(found.data).toString("base64url") }
    },
    attachmentScopes: [READ[0]!, READ[3]!, READ[4]!],
  }
}
