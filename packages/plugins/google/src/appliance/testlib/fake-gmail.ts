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

const ME = "alice@olai.example.com"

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
  /** Google's short preview, when it is not the plain text's start: a mail
   *  with no plain text still has one. */
  readonly snippet?: string
  readonly attachments: ReadonlyArray<FakeAttachment>
  /** The labels this message carries. A message added without any takes its
   *  thread's; a thread's own `labelIds` are the union of its messages'. */
  labelIds?: Array<string>
}

export interface FakeThread {
  readonly id: string
  /** Every label any message carries, once each, in first-seen order. */
  readonly labelIds: ReadonlyArray<string>
  readonly messages: Array<FakeMessage>
}

/** One label the mailbox has, as Google's `Label` names it. */
export interface FakeLabel {
  labelId: string
  name: string
  labelType: "SYSTEM" | "USER"
  colorPreset?: string
}

/** Gmail's 21 contrast-safe colour tiles, as Google's `LabelColorPreset` names them. */
const PRESETS = [
  "BLACK", "DARK_GRAY", "GRAY", "LIGHT_GRAY", "WHITE", "RED", "ORANGE", "YELLOW", "GREEN", "MINT", "TEAL",
  "BLUE", "PURPLE", "PINK", "DARK_RED", "DARK_ORANGE", "DARK_GREEN", "DARK_BLUE", "DARK_PURPLE", "DARK_PINK", "BROWN",
].map((one) => `LABEL_COLOR_PRESET_${one}`)

/** A thread with per-message labels, and its own as their union. */
const asThread = (seed: { readonly id: string; readonly labelIds: ReadonlyArray<string>; readonly messages: ReadonlyArray<FakeMessage> }): FakeThread => {
  const messages = seed.messages.map((one) => ({ ...one, labelIds: [...(one.labelIds ?? seed.labelIds)] }))
  return {
    id: seed.id,
    messages,
    get labelIds(): ReadonlyArray<string> {
      return [...new Set(messages.flatMap((one) => one.labelIds ?? []))]
    },
  }
}

const message = (id: string, subject: string, sender: string, date: string, body: string, over: Partial<FakeMessage> = {}): FakeMessage => ({
  id, subject, sender, toRecipients: [ME], date, plaintextBody: body, attachments: [], ...over,
})

/** The quote's bytes, so a test can hold the saved file to them. */
export const QUOTE_PDF = new TextEncoder().encode("%PDF-1.4 the worktop quote, invented for olai's tests\n")

const seedThreads = (): Array<{ readonly id: string; readonly labelIds: ReadonlyArray<string>; readonly messages: ReadonlyArray<FakeMessage> }> => [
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
 *  `from:`, `label:`, or words in its subject or bodies; `-` before a term negates it. */
const matches = (thread: FakeThread, term: string): boolean => {
  if (term.startsWith("-")) return !matches(thread, term.slice(1))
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
const snippetOf = (message: FakeMessage): string => message.snippet ?? message.plaintextBody.slice(0, 80)

const summaryOf = (thread: FakeThread) => {
  const first = thread.messages[0]!
  return {
    id: thread.id,
    messages: [{ id: first.id, snippet: snippetOf(first), subject: first.subject, sender: first.sender, toRecipients: first.toRecipients, date: first.date, labelIds: first.labelIds ?? [] }],
  }
}

const fullOf = (thread: FakeThread) => ({
  id: thread.id,
  messageCount: thread.messages.length,
  messages: thread.messages.map((one) => ({
    id: one.id, threadId: thread.id, subject: one.subject, sender: one.sender, toRecipients: one.toRecipients, date: one.date,
    snippet: snippetOf(one), plaintextBody: one.plaintextBody, ...(one.htmlBody === undefined ? {} : { htmlBody: one.htmlBody }),
    labelIds: one.labelIds ?? [], attachmentIds: one.attachments.map((a) => a.id), attachments: metadataOf(one),
  })),
})

export interface FakeDraft {
  readonly id: string
  readonly threadId: string
  readonly to: ReadonlyArray<string>
  readonly cc: ReadonlyArray<string>
  readonly bcc: ReadonlyArray<string>
  readonly subject: string
  readonly body: string
  readonly replyTo?: string
  readonly attachments: ReadonlyArray<{ readonly filename: string; readonly mimeType: string; readonly bytes: Uint8Array }>
}

/** Does a draft match one term of a Gmail query: `subject:`, `to:`, `cc:`,
 *  `bcc:`, `has:attachment`, or words in its subject and body. */
const draftMatches = (draft: FakeDraft, term: string): boolean => {
  if (term.startsWith("-")) return !draftMatches(draft, term.slice(1))
  const [key, value] = term.includes(":") ? [term.slice(0, term.indexOf(":")), term.slice(term.indexOf(":") + 1)] : ["", term]
  switch (key.toLowerCase()) {
    case "subject": return draft.subject.toLowerCase().includes(value.toLowerCase())
    case "to": return draft.to.some((one) => one.toLowerCase().includes(value.toLowerCase()))
    case "cc": return draft.cc.some((one) => one.toLowerCase().includes(value.toLowerCase()))
    case "bcc": return draft.bcc.some((one) => one.toLowerCase().includes(value.toLowerCase()))
    case "from": return ME.toLowerCase().includes(value.toLowerCase())
    case "has": return value.toLowerCase() === "attachment" && draft.attachments.length > 0
    default: return [draft.subject, draft.body, ...draft.to, ...draft.cc, ...draft.bcc].join(" ").toLowerCase().includes(term.toLowerCase())
  }
}

export interface FakeGmail {
  readonly tools: ToolTable
  readonly threads: () => ReadonlyArray<FakeThread>
  /** Put one more thread in the mailbox, as mail arriving. */
  readonly add: (thread: { readonly id: string; readonly labelIds: ReadonlyArray<string>; readonly messages: ReadonlyArray<FakeMessage> }) => void
  /** The drafts written, in order. */
  readonly drafts: () => ReadonlyArray<FakeDraft>
  /** The labels the mailbox has now, as Google's `list_labels` shows them. */
  readonly labels: () => ReadonlyArray<FakeLabel>
  /** Gmail no longer holds this attachment: the route answers 404 for it. */
  readonly lose: (message: string, attachment: string) => void
  /** Google asks before every read of this thread, its subject and labels too, as its own rules may. */
  readonly askOnEveryRead: (thread: string) => void
  /** Google asks before every search of the mailbox, as its own rules may. */
  readonly askOnEverySearch: () => void
  /** The next searches are answered with these, one each, in turn, whatever
   *  the mailbox holds; a string is answered as prose. The searches after
   *  them read the mailbox. */
  readonly answerSearchesWith: (...answers: ReadonlyArray<unknown>) => void
  /** Google's answer to a search of the mailbox as it is now, to replay
   *  later through {@link answerSearchesWith}: a search that lags. */
  readonly searched: (query: string) => unknown
  /** The attachments route, as `/gmail/v1/users/me/messages/{m}/attachments/{a}`. */
  readonly attachment: (message: string, id: string) => { readonly size: number; readonly data: string } | undefined
  /** The permissions the attachments route accepts. */
  readonly attachmentScopes: ReadonlyArray<string>
}

const MODIFY_LABELS = ["https://www.googleapis.com/auth/gmail.messages", "https://www.googleapis.com/auth/gmail.messages.modify", "https://www.googleapis.com/auth/gmail.modify"]
const TRASH_SCOPES = ["https://www.googleapis.com/auth/gmail.messages", "https://www.googleapis.com/auth/gmail.messages.delete", "https://www.googleapis.com/auth/gmail.modify"]
const DRAFT_SCOPES = ["https://www.googleapis.com/auth/gmail.compose", "https://www.googleapis.com/auth/gmail.drafts", "https://www.googleapis.com/auth/gmail.drafts.create", "https://www.googleapis.com/auth/gmail.modify"]
const LIST_DRAFT_SCOPES = ["https://mail.google.com/", "https://www.googleapis.com/auth/gmail.modify", "https://www.googleapis.com/auth/gmail.compose", "https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/gmail.drafts", "https://www.googleapis.com/auth/gmail.drafts.readonly"]
const LABEL_SCOPES = ["https://www.googleapis.com/auth/gmail.labels", "https://www.googleapis.com/auth/gmail.labels.readonly", "https://www.googleapis.com/auth/gmail.metadata", "https://www.googleapis.com/auth/gmail.modify", "https://www.googleapis.com/auth/gmail.readonly"]
const CREATE_LABEL_SCOPES = ["https://mail.google.com/", "https://www.googleapis.com/auth/gmail.labels", "https://www.googleapis.com/auth/gmail.labels.create", "https://www.googleapis.com/auth/gmail.modify"]
const UPDATE_LABEL_SCOPES = ["https://mail.google.com/", "https://www.googleapis.com/auth/gmail.labels", "https://www.googleapis.com/auth/gmail.modify"]
const MODIFY_MESSAGE_LABELS = ["https://mail.google.com/", "https://www.googleapis.com/auth/gmail.messages", "https://www.googleapis.com/auth/gmail.messages.modify", "https://www.googleapis.com/auth/gmail.modify"]
const PLAIN = /^[^\s@<>,;"()]+@[^\s@<>,;"()]+\.[^\s@<>,;"()]+$/
const list = (value: unknown): ReadonlyArray<string> => Array.isArray(value) ? value.filter((one): one is string => typeof one === "string") : []

/** The labels a mailbox starts with: Gmail's system ones, named as their ids, and two of the person's. */
const seedLabels = (): Array<FakeLabel> => [
  ...["INBOX", "UNREAD", "STARRED", "IMPORTANT", "TRASH", "SENT", "DRAFT"].map((id) => ({ labelId: id, name: id, labelType: "SYSTEM" as const })),
  { labelId: "Label_1", name: "waiting", labelType: "USER" },
  { labelId: "Label_2", name: "kitchen", labelType: "USER" },
]

export const makeGmail = (): FakeGmail => {
  const threads = seedThreads().map(asThread)
  const labels = seedLabels()
  let serial = 2
  const drafts: Array<FakeDraft> = []
  const lost = new Set<string>()
  const askEvery = new Set<string>()
  let askSearch = false
  const searchAnswers: unknown[] = []
  const threadOf = (args: Readonly<Record<string, unknown>>) => threads.find((one) => one.id === text(args["threadId"]))
  const labelById = (id: string) => labels.find((one) => one.labelId === id)
  const labelNamed = (name: string) => labels.find((one) => one.name.toLowerCase() === name.toLowerCase())
  const missing = { run: () => ({ error: "Requested entity was not found." }) }
  /** A label write: every id must be a label the mailbox has. */
  const relabel = (scopes: ReadonlyArray<string>, change: (thread: FakeThread, ids: ReadonlyArray<string>) => void) => ({
    accepts: scopes,
    plan: (args: Readonly<Record<string, unknown>>) => {
      const thread = threadOf(args)
      if (thread === undefined) return missing
      const ids = list(args["labelIds"])
      const unknown = ids.find((id) => labelById(id) === undefined)
      if (unknown !== undefined) return { run: () => ({ error: `Invalid label: ${unknown}` }) }
      return { run: () => {
        change(thread, ids)
        return { output: {} }
      } }
    },
  })
  const minimal = (thread: FakeThread) => ({
    id: thread.id,
    messages: thread.messages.map((one) => ({ id: one.id, threadId: thread.id, subject: one.subject, sender: one.sender, toRecipients: one.toRecipients, date: one.date, snippet: snippetOf(one), labelIds: one.labelIds ?? [] })),
  })
  /** A draft from create_draft's or update_draft's arguments, over what it was. */
  const drafted = (args: Readonly<Record<string, unknown>>, was: FakeDraft | undefined, id: string, threadId: string): FakeDraft | string => {
    const addresses = [...list(args["to"]), ...list(args["cc"]), ...list(args["bcc"])]
    const wrong = addresses.find((one) => !PLAIN.test(one))
    if (wrong !== undefined) return `Invalid email address: ${wrong}`
    const carried = Array.isArray(args["attachments"]) ? args["attachments"] : []
    const pick = (key: "to" | "cc" | "bcc") => list(args[key]).length > 0 ? list(args[key]) : was?.[key] ?? []
    return {
      id,
      threadId,
      to: pick("to"),
      cc: pick("cc"),
      bcc: pick("bcc"),
      subject: text(args["subject"]) ?? was?.subject ?? "",
      body: text(args["body"]) ?? was?.body ?? "",
      ...(was?.replyTo === undefined ? text(args["replyToMessageId"]) === undefined ? {} : { replyTo: text(args["replyToMessageId"])! } : { replyTo: was.replyTo }),
      // update_draft's page: attachments left out or empty remove the ones there were.
      attachments: carried.flatMap((one: unknown) =>
        typeof one === "object" && one !== null && "content" in one && typeof one.content === "string"
          ? [{ filename: "filename" in one && typeof one.filename === "string" ? one.filename : "", mimeType: "mimeType" in one && typeof one.mimeType === "string" ? one.mimeType : "application/octet-stream", bytes: new Uint8Array(Buffer.from(one.content, "base64")) }]
          : []),
    }
  }
  const draftOutput = (draft: FakeDraft) => ({
    id: draft.id, threadId: draft.threadId, subject: draft.subject, toRecipients: draft.to, ccRecipients: draft.cc, bccRecipients: draft.bcc,
    plaintextBody: draft.body, sender: ME, messageId: `m-${draft.id}`, labelIds: ["DRAFT"],
  })
  /** What olai must never call: each answers an error, and its count is what a test holds at zero. */
  const never = { accepts: READ, plan: () => ({ run: () => ({ error: "fake-google: olai never sends mail" }) }) }
  /** One search of the mailbox as it is now, as `search_threads` answers it. */
  const search = (args: Readonly<Record<string, unknown>>) => {
    const terms = (text(args["query"]) ?? "").split(/\s+/).filter(Boolean)
    const trash = args["includeTrash"] === true
    const found = threads
      .filter((thread) => trash || !thread.labelIds.includes("TRASH"))
      .filter((thread) => terms.every((term) => matches(thread, term)))
    const size = Math.min(typeof args["pageSize"] === "number" ? args["pageSize"] : 20, 50)
    const from = Number(text(args["pageToken"]) ?? "0") || 0
    const slice = found.slice(from, from + size)
    return { threads: slice.map(summaryOf), resultCountEstimate: String(found.length), ...(from + size < found.length ? { nextPageToken: String(from + size) } : {}) }
  }
  const tools: ToolTable = {
    search_threads: {
      accepts: READ,
      plan: (args) => ({
        ...(askSearch ? { ask: { message: `**Search your mail**  \n${text(args["query"]) ?? ""}`, verb: "to search your mail" } } : {}),
        run: () => ({ output: searchAnswers.length > 0 ? searchAnswers.shift() : search(args) }),
      }),
    },
    get_thread: {
      accepts: READ,
      plan: (args) => {
        const thread = threadOf(args)
        if (thread === undefined) return missing
        // Only a read of the mail itself asks; a subject and labels do not.
        const sender = thread.messages[0]?.sender ?? ""
        if (args["messageFormat"] === "MINIMAL" || args["messageFormat"] === "METADATA_ONLY") {
          return { ...(askEvery.has(thread.id) ? { ask: { message: `**${thread.messages[0]?.subject ?? ""}**  \nFrom ${sender}`, owner: sender, verb: "to read mail from this sender" } } : {}), run: () => ({ output: minimal(thread) }) }
        }
        return {
          ...(outside(sender) ? { ask: { message: `**${thread.messages[0]?.subject ?? ""}**  \nFrom ${sender}`, owner: sender, verb: "to read mail from this sender" } } : {}),
          run: () => ({ output: fullOf(thread) }),
        }
      },
    },
    get_message: {
      accepts: READ,
      plan: (args) => {
        const thread = threads.find((one) => one.messages.some((message) => message.id === text(args["messageId"])))
        const found = thread?.messages.find((message) => message.id === text(args["messageId"]))
        if (thread === undefined || found === undefined) return missing
        return { run: () => ({ output: { id: found.id, threadId: thread.id, subject: found.subject, sender: found.sender, toRecipients: found.toRecipients, date: found.date, labelIds: found.labelIds ?? [] } }) }
      },
    },
    list_labels: { accepts: LABEL_SCOPES, plan: () => ({ run: () => ({ output: { labels: labels.map((one) => ({ ...one })) } }) }) },
    create_label: {
      accepts: CREATE_LABEL_SCOPES,
      plan: (args) => {
        const displayName = text(args["displayName"])
        if (displayName === undefined) return { run: () => ({ error: "displayName is required" }) }
        if (labelNamed(displayName) !== undefined) return { run: () => ({ error: `A label named ${displayName} already exists.` }) }
        return { run: () => {
          const parts = displayName.split("/")
          let made: FakeLabel | undefined
          for (let depth = 1; depth <= parts.length; depth++) {
            const name = parts.slice(0, depth).join("/")
            let label = labelNamed(name)
            if (label === undefined) {
              serial += 1
              label = { labelId: `Label_${serial}`, name, labelType: "USER" }
              labels.push(label)
            }
            if (depth === parts.length) made = label
          }
          return { output: { ...made! } }
        } }
      },
    },
    update_label: {
      accepts: UPDATE_LABEL_SCOPES,
      plan: (args) => {
        const label = labelById(text(args["labelId"]) ?? "")
        if (label === undefined) return missing
        if (label.labelType === "SYSTEM") return { run: () => ({ error: `Cannot update the system label ${label.labelId}.` }) }
        const displayName = text(args["displayName"])
        const colorPreset = text(args["colorPreset"])
        if (displayName !== undefined) {
          const held = labelNamed(displayName)
          if (held !== undefined && held.labelId !== label.labelId) return { run: () => ({ error: `A label named ${displayName} already exists.` }) }
        }
        if (colorPreset !== undefined && !PRESETS.includes(colorPreset)) return { run: () => ({ error: `Invalid color preset: ${colorPreset}` }) }
        return { run: () => {
          if (displayName !== undefined) label.name = displayName
          if (colorPreset !== undefined) label.colorPreset = colorPreset
          return { output: { ...label } }
        } }
      },
    },
    update_message_labels: {
      accepts: MODIFY_MESSAGE_LABELS,
      plan: (args) => {
        const messageId = text(args["messageId"])
        if (messageId === undefined) return { run: () => ({ error: "messageId is required" }) }
        const message = threads.flatMap((thread) => thread.messages).find((one) => one.id === messageId)
        if (message === undefined) return missing
        const add = list(args["addLabelIds"])
        const remove = list(args["removeLabelIds"])
        if (add.length === 0 && remove.length === 0) return { run: () => ({ error: "addLabelIds or removeLabelIds is required" }) }
        const unknown = [...add, ...remove].find((id) => labelById(id) === undefined)
        if (unknown !== undefined) return { run: () => ({ error: `Invalid label: ${unknown}` }) }
        const forbidden = [...add, ...remove].find((id) => id === "TRASH" || id === "SPAM")
        if (forbidden !== undefined) return { run: () => ({ error: `Invalid label: ${forbidden} cannot be set with update_message_labels` }) }
        return { run: () => {
          const both = new Set([...(message.labelIds ?? []), ...add])
          for (const id of remove) both.delete(id)
          message.labelIds = [...both]
          return { output: { messageId, labelIds: [...message.labelIds] } }
        } }
      },
    },
    label_thread: relabel(MODIFY_LABELS, (thread, ids) => {
      for (const one of thread.messages) for (const id of ids) if (!(one.labelIds ?? []).includes(id)) (one.labelIds ??= []).push(id)
    }),
    unlabel_thread: relabel(MODIFY_LABELS, (thread, ids) => {
      for (const one of thread.messages) one.labelIds = (one.labelIds ?? []).filter((id) => !ids.includes(id))
    }),
    trash_thread: {
      accepts: TRASH_SCOPES,
      plan: (args) => {
        const thread = threadOf(args)
        if (thread === undefined) return missing
        return {
          ask: { message: `**${thread.messages[0]?.subject ?? ""}**  \nMove this thread to Trash`, destructive: true, verb: "to move this thread to Trash" },
          run: () => {
            for (const one of thread.messages) one.labelIds = [...(one.labelIds ?? []).filter((id) => id !== "INBOX" && id !== "TRASH"), "TRASH"]
            return { output: {} }
          },
        }
      },
    },
    untrash_thread: {
      accepts: TRASH_SCOPES,
      plan: (args) => {
        const thread = threadOf(args)
        if (thread === undefined) return missing
        return { run: () => {
          for (const one of thread.messages) one.labelIds = (one.labelIds ?? []).filter((id) => id !== "TRASH")
          return { output: {} }
        } }
      },
    },
    create_draft: {
      accepts: DRAFT_SCOPES,
      plan: (args) => {
        const reply = text(args["replyToMessageId"])
        const thread = reply === undefined ? undefined : threads.find((one) => one.messages.some((message) => message.id === reply))
        if (reply !== undefined && thread === undefined) return missing
        return { run: () => {
          const draft = drafted(args, undefined, `d-${drafts.length + 1}`, thread?.id ?? `t-draft-${drafts.length + 1}`)
          if (typeof draft === "string") return { error: draft }
          drafts.push(draft)
          return { output: draftOutput(draft) }
        } }
      },
    },
    update_draft: {
      accepts: DRAFT_SCOPES.filter((scope) => !scope.endsWith("drafts.create")),
      plan: (args) => {
        const at = drafts.findIndex((one) => one.id === text(args["draftId"]))
        if (at < 0) return missing
        return { run: () => {
          const draft = drafted(args, drafts[at], drafts[at]!.id, drafts[at]!.threadId)
          if (typeof draft === "string") return { error: draft }
          drafts[at] = draft
          return { output: draftOutput(draft) }
        } }
      },
    },
    list_drafts: {
      accepts: LIST_DRAFT_SCOPES,
      plan: (args) => ({
        run: () => {
          const terms = (text(args["query"]) ?? "").split(/\s+/).filter(Boolean)
          const matching = drafts.filter((draft) => terms.every((term) => draftMatches(draft, term)))
          const size = Math.min(typeof args["pageSize"] === "number" ? args["pageSize"] : 20, 50)
          const from = Number(text(args["pageToken"]) ?? "0") || 0
          const slice = matching.slice(from, from + size)
          const full = args["view"] === "DRAFT_VIEW_FULL"
          return { output: {
            drafts: slice.map((draft) => ({
              id: draft.id, threadId: draft.threadId, toRecipients: draft.to, ccRecipients: draft.cc, bccRecipients: draft.bcc,
              date: "2026-08-12T10:00:00Z",
              ...(full ? { subject: draft.subject, plaintextBody: draft.body } : {}),
            })),
            ...(from + size < matching.length ? { nextPageToken: String(from + size) } : {}),
          } }
        },
      }),
    },
    send_message: never,
    reply: never,
    forward: never,
  }
  return {
    tools,
    threads: () => threads,
    add: (thread) => {
      threads.push(asThread(thread))
    },
    drafts: () => drafts,
    labels: () => labels.map((one) => ({ ...one })),
    lose: (message, attachment) => {
      lost.add(`${message}/${attachment}`)
    },
    askOnEveryRead: (thread) => {
      askEvery.add(thread)
    },
    askOnEverySearch: () => {
      askSearch = true
    },
    searched: (query) => search({ query }),
    answerSearchesWith: (...answers) => {
      searchAnswers.push(...answers)
    },
    attachment: (messageId, id) => {
      if (lost.has(`${messageId}/${id}`)) return undefined
      const found = threads.flatMap((thread) => thread.messages).find((one) => one.id === messageId)?.attachments.find((one) => one.id === id)
      return found === undefined ? undefined : { size: found.size ?? found.data.length, data: Buffer.from(found.data).toString("base64url") }
    },
    attachmentScopes: [READ[0]!, READ[3]!, READ[4]!],
  }
}
