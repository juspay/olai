/**
 * MAIL'S WRITES — archive, Trash and back, labels, read and unread, many
 * threads at once, and drafts — over Google's Gmail tools (`label_thread`,
 * `unlabel_thread`, `update_message_labels`, `trash_thread`, `untrash_thread`,
 * `create_draft`, `update_draft`). A restore is two calls: `untrash_thread`,
 * then `label_thread` with `INBOX`.
 *
 * Nothing sends mail (`send_message`, `reply` and `forward` are not wrapped),
 * nothing deletes for good, a write refused before it is sent changes nothing,
 * a label that does not exist refuses the write, and writes to one thread run
 * one at a time. Many at once has no Trash: use google_mail_trash, one thread
 * at a time.
 */

import { createHash } from "node:crypto"

import { Effect, Schema } from "effect"

import { isRecord } from "../json.ts"
import { Refused, type Result } from "../calls.ts"
import { described, own, refused, type ToolContext } from "../service.ts"
import { CONTROL, type EnclosureArgs, readEnclosures } from "./enclosures.ts"
import { ACCEPTS, gmail, labelIdsOf, labels, serialized, type Standing, standing } from "./mailbox.ts"
import { QUERY, threadId } from "./tools.ts"

/** The most threads one many-at-once call acts on. */
export const BULK_LIMIT = 50

type Action = "archive" | "trash" | "untrash" | "read" | "unread" | "label"

/** One write resolved before any thread is touched. */
interface Plan {
  readonly action: Action
  readonly add: ReadonlyArray<string>
  readonly remove: ReadonlyArray<string>
  readonly added: ReadonlyArray<string>
  readonly removed: ReadonlyArray<string>
}

const refuse = (reason: string) => Effect.fail(new Refused(reason))

const planOf = (context: ToolContext, action: Action, named: { readonly add?: ReadonlyArray<string>; readonly remove?: ReadonlyArray<string> }) =>
  Effect.gen(function*() {
    if (action === "label" && !named.add?.length && !named.remove?.length) return yield* refuse("supply at least one label to add or remove")
    // System labels have their names for ids; only a person's labels are looked up.
    const added = action === "unread" ? ["UNREAD"] : action === "label" ? named.add ?? [] : []
    const removed = action === "archive" ? ["INBOX"] : action === "read" ? ["UNREAD"] : action === "label" ? named.remove ?? [] : []
    const book = labels(context)
    const add = action === "label" ? yield* book.resolve(added) : added
    const remove = action === "label" ? yield* book.resolve(removed) : removed
    if (add.some((id) => remove.includes(id))) return yield* refuse("a label cannot be both added and removed")
    return { action, add, remove, added, removed } satisfies Plan
  })

/** Is the thread already where the write would put it? */
const settled = (plan: Plan, thread: Standing): boolean =>
  thread.messages.every((ids) =>
    plan.action === "trash" ? ids.includes("TRASH")
    : plan.action === "untrash" ? !ids.includes("TRASH")
    : plan.add.every((id) => ids.includes(id)) && !plan.remove.some((id) => ids.includes(id))
  )

/** The Gmail calls a plan makes for one thread: one, or two when a label write both adds and removes, and two for a restore. */
const send = (context: ToolContext, plan: Plan, thread: string): Effect.Effect<void, Refused> =>
  Effect.gen(function*() {
    if (plan.action === "trash") return yield* Effect.asVoid(gmail(context, "trash_thread", { threadId: thread }, ACCEPTS.trash))
    if (plan.action === "untrash") {
      yield* gmail(context, "untrash_thread", { threadId: thread }, ACCEPTS.trash)
      // Google's untrash_thread page: leaving Trash is not returning to the inbox.
      yield* Effect.mapError(
        gmail(context, "label_thread", { threadId: thread, labelIds: ["INBOX"] }, ACCEPTS.label),
        (refused) => new Refused(`the thread left Trash, but adding INBOX failed, so it did not reach the inbox: ${refused.reason}`, refused.about),
      )
      return
    }
    if (plan.add.length > 0) yield* gmail(context, "label_thread", { threadId: thread, labelIds: plan.add }, ACCEPTS.label)
    if (plan.remove.length > 0) {
      yield* Effect.mapError(
        gmail(context, "unlabel_thread", { threadId: thread, labelIds: plan.remove }, ACCEPTS.label),
        (refused) => plan.add.length > 0 ? new Refused(`the labels were added, but removing failed: ${refused.reason}`, refused.about) : refused,
      )
    }
  })

/** ONE THREAD'S WRITE, answered with the thread's labels after it. */
const writeOne = (context: ToolContext, action: Action, thread: string, named: { readonly add?: ReadonlyArray<string>; readonly remove?: ReadonlyArray<string> } = {}) =>
  serialized(context, thread, Effect.gen(function*() {
    const plan = yield* planOf(context, action, named)
    // A restore is for a thread in Trash: any other would only be moved to the inbox.
    if (action === "untrash" && settled(plan, yield* standing(context, thread))) {
      return yield* refuse("this thread is not in Trash, so there is nothing to restore")
    }
    yield* send(context, plan, thread)
    const read = yield* Effect.result(standing(context, thread))
    if (read._tag === "Failure") {
      return yield* Effect.fail(new Refused(`the write was sent, but the thread could not be read after it; check it before trying again: ${read.failure.reason}`))
    }
    const after = read.success
    return {
      action,
      thread,
      subject: after.subject,
      labels: labels(context).names(labelIdsOf(after)),
      added: plan.added,
      removed: plan.removed,
    } as Result
  }))

/** ONE MESSAGE'S LABEL WRITE, answered from Google's answer with no read-back. */
const labelMessage = (context: ToolContext, message: string, named: { readonly add?: ReadonlyArray<string>; readonly remove?: ReadonlyArray<string> }) =>
  serialized(context, `message:${message}`, Effect.gen(function*() {
    const plan = yield* planOf(context, "label", named)
    const answer = yield* gmail(context, "update_message_labels", {
      messageId: message,
      ...(plan.add.length === 0 ? {} : { addLabelIds: plan.add }),
      ...(plan.remove.length === 0 ? {} : { removeLabelIds: plan.remove }),
    }, ACCEPTS.messageLabel)
    const ids = Array.isArray(answer["labelIds"]) ? answer["labelIds"].filter((one): one is string => typeof one === "string") : []
    return { action: "label", message, labels: labels(context).names(ids), added: plan.added, removed: plan.removed } as Result
  }))

const threadArgs = Schema.Struct({ thread: threadId })
const names = Schema.Array(Schema.String.check(Schema.isMinLength(1))).check(Schema.isMinLength(1), Schema.isMaxLength(10))
const NEVER = " Never deletes mail for good."
const MANY = " For many threads use google_mail_bulk."

export const BULK_DESCRIPTION = `Apply one action to up to ${BULK_LIMIT} threads in one call: archive, untrash (restore from Trash to the inbox), read, unread or label. Name them by \`threads\` (ids, applied at once) or by \`query\` (a Gmail query). ` +
  "A `query` call without `confirm` writes nothing: it answers how many threads it covers (`matched`), whether the query matches more (`more`), each covered thread with its subject, sender and snippet, and a `confirm` code. " +
  "Show that preview to the person; once they agree, call again with the same arguments plus `confirm`. If the matching threads changed in between, the call is refused and nothing is written. " +
  "A call that writes answers one row per thread, with its subject, its labels before the write, and an `outcome`: applied; unchanged (already in place, so not written); failed, with a `reason`; or skipped, because the run stopped on a failure that is not about one thread, which `stopped` names. " +
  "When `more` is true, preview again; for an action that leaves threads matching, such as adding a label, make the query exclude what is done (-label:waiting, in:inbox, is:unread). " +
  "Moving to Trash is not here: use google_mail_trash, one thread at a time." + NEVER + QUERY

interface BulkArgs {
  readonly action: Exclude<Action, "trash">
  readonly threads?: ReadonlyArray<string>
  readonly query?: string
  readonly includeTrash?: boolean
  readonly max?: number
  readonly confirm?: string
  readonly add?: ReadonlyArray<string>
  readonly remove?: ReadonlyArray<string>
}

/** Up to {@link BULK_LIMIT} threads, each under its own thread permit: one read,
 *  then the write unless the thread is already in place. A failure Google gave
 *  about one thread fails that row alone; any other stops the run, and the
 *  threads not started are skipped. */
const apply = (context: ToolContext, ids: ReadonlyArray<string>, plan: Plan) =>
  Effect.gen(function*() {
    const halt: { reason: string | null } = { reason: null }
    const book = labels(context)
    const failed = (refused: Refused) => {
      if (refused.about === "all" && halt.reason === null) halt.reason = refused.reason
      return { outcome: "failed" as const, reason: refused.reason }
    }
    type Row = { readonly id: string; readonly outcome: "applied" | "unchanged" | "failed" | "skipped"; readonly subject?: string; readonly labels?: ReadonlyArray<string>; readonly reason?: string }
    const one = (id: string): Effect.Effect<Row, Refused> =>
      Effect.suspend((): Effect.Effect<Row, Refused> => {
        if (halt.reason !== null) return Effect.succeed({ id, outcome: "skipped" })
        return serialized(context, id, Effect.gen(function*() {
          const read = yield* Effect.result(standing(context, id))
          if (read._tag === "Failure") return { id, ...failed(read.failure) }
          const row = { id, subject: read.success.subject, labels: book.names(labelIdsOf(read.success)) }
          if (settled(plan, read.success)) return { ...row, outcome: "unchanged" as const }
          const wrote = yield* Effect.result(send(context, plan, id))
          if (wrote._tag === "Failure") return { ...row, ...failed(wrote.failure) }
          return { ...row, outcome: "applied" as const }
        }))
      })
    const threads = yield* Effect.forEach(ids, one, { concurrency: 4 })
    const counts = { applied: 0, unchanged: 0, failed: 0, skipped: 0 }
    for (const row of threads) counts[row.outcome] += 1
    return { action: plan.action, threads, counts, stopped: halt.reason }
  })

const summaries = (content: Result) => {
  const threads = Array.isArray(content["threads"]) ? content["threads"].filter(isRecord) : []
  return {
    more: typeof content["nextPageToken"] === "string",
    threads: threads.flatMap((thread) => {
      if (typeof thread["id"] !== "string") return []
      const first = Array.isArray(thread["messages"]) && isRecord(thread["messages"][0]) ? thread["messages"][0] : {}
      const text = (key: string) => typeof first[key] === "string" ? first[key] : ""
      return [{ id: thread["id"], subject: text("subject"), sender: text("sender"), snippet: text("snippet") }]
    }),
  }
}

/** By ids: applied at once. By query: a preview that writes nothing and answers
 *  a code over the action, its labels and the matched ids; then the same call
 *  with that code, searched again and applied only if the code still matches.
 *  Nothing is kept between the two calls. */
const bulk = (args: BulkArgs, context: ToolContext) =>
  Effect.gen(function*() {
    if ((args.threads === undefined) === (args.query === undefined)) return yield* refuse("supply either `threads`, a list of thread ids, or `query`, a Gmail query, and not both")
    if (args.threads !== undefined && (args.confirm !== undefined || args.max !== undefined || args.includeTrash !== undefined)) {
      return yield* refuse("`confirm`, `max` and `includeTrash` go with `query`; a list of thread ids is applied at once")
    }
    if (args.action !== "label" && (args.add !== undefined || args.remove !== undefined)) return yield* refuse("`add` and `remove` go only with the action label")
    const plan = yield* planOf(context, args.action, args)
    if (args.threads !== undefined) return yield* apply(context, [...new Set(args.threads)], plan)
    const query = args.query!
    const max = args.max ?? BULK_LIMIT
    const listed = summaries(yield* gmail(context, "search_threads", { query, pageSize: max, ...(args.includeTrash === undefined ? {} : { includeTrash: args.includeTrash }) }, ACCEPTS.read))
    const ids = listed.threads.map((thread) => thread.id)
    const found = { query, matched: ids.length, more: listed.more }
    const code = createHash("sha256").update(JSON.stringify([args.action, plan.add, plan.remove, [...ids].sort()])).digest("hex").slice(0, 16)
    if (args.confirm === undefined) return { ...found, action: args.action, preview: true, threads: listed.threads, ...(ids.length > 0 ? { confirm: code } : {}) }
    if (ids.length === 0) return yield* refuse("nothing matches this query now, so there is nothing to confirm")
    if (args.confirm !== code) return yield* refuse("the matching threads changed since the preview; call again without confirm to see them")
    return { ...found, ...yield* apply(context, ids, plan) }
  })

// ── drafts ────────────────────────────────────────────────────────────

/** A plain address, as Google's draft tool asks: no display name, no list. */
const ADDRESS = /^[^\s@<>,;"()]+@[^\s@<>,;"()]+\.[^\s@<>,;"()]+$/
const BODY_MAX = 256 * 1024
const MAX_RECIPIENTS = 50

const address = (description: string) => Schema.Array(Schema.String.annotate({ description }))
const attachments = Schema.Array(Schema.Struct({
  path: Schema.String.annotate({ description: "An absolute path to the file." }),
  filename: Schema.optionalKey(Schema.String.annotate({ description: "The name it arrives under; the file's own when left out." })),
  type: Schema.optionalKey(Schema.String.annotate({ description: "Its content type, such as application/pdf; read from the name when left out." })),
})).annotate({ description: "Files to attach, up to 10, 25 MB in total and each; every path absolute. A path that is missing, unreadable or not a regular file refuses the whole draft before anything is sent." })

const draftFields = {
  to: Schema.optionalKey(address("A plain email address, such as bob@olai.example.com. Required for new mail; a reply goes to the sender of the message it answers, or to that message's recipients if you sent it.")),
  cc: Schema.optionalKey(address("A plain email address to copy.")),
  bcc: Schema.optionalKey(address("A plain email address to copy blind.")),
  subject: Schema.optionalKey(Schema.String.annotate({ description: "Required for new mail; a reply defaults to Re: and the original subject." })),
  attachments: Schema.optionalKey(attachments),
  // Google's own names for what olai does not send: HTML and the signature.
  ...refused("htmlBody", "includeSignature"),
}

interface DraftArgs {
  readonly to?: ReadonlyArray<string>
  readonly cc?: ReadonlyArray<string>
  readonly bcc?: ReadonlyArray<string>
  readonly subject?: string
  readonly body?: string
  readonly attachments?: ReadonlyArray<EnclosureArgs>
}

/** Every refusal a draft's own arguments can earn, before anything is read or sent. */
const checkDraft = (args: DraftArgs, replying: boolean) =>
  Effect.gen(function*() {
    const recipients = [...args.to ?? [], ...args.cc ?? [], ...args.bcc ?? []]
    if (recipients.length + (replying && args.to === undefined ? 1 : 0) > MAX_RECIPIENTS) return yield* refuse(`mail drafts allow at most ${MAX_RECIPIENTS} recipients`)
    const wrong = recipients.find((one) => !ADDRESS.test(one))
    if (wrong !== undefined) return yield* refuse(`recipients are plain email addresses, such as bob@olai.example.com: ${JSON.stringify(wrong)} is not one`)
    if (args.subject !== undefined && CONTROL.test(args.subject)) return yield* refuse("a subject cannot contain CR, LF or control characters")
    if (args.body !== undefined && args.body.trim() === "") return yield* refuse("mail draft body cannot be empty")
    if (args.body !== undefined && Buffer.byteLength(args.body, "utf8") > BODY_MAX) return yield* refuse("mail draft body exceeds 256 KiB")
    if (args.to !== undefined && args.to.length === 0) return yield* refuse("mail drafts need at least one To recipient when `to` is given")
  })

/** The carried, read and encoded as Google's `attachments`. */
const enclosed = (list: ReadonlyArray<EnclosureArgs> | undefined) =>
  Effect.map(readEnclosures(list), (read) => read.map((one) => ({ filename: one.filename, mimeType: one.type, content: one.data.toString("base64") })))

const copies = (args: DraftArgs) => ({
  ...(args.cc === undefined ? {} : { cc: args.cc }),
  ...(args.bcc === undefined ? {} : { bcc: args.bcc }),
})

const draft = (args: DraftArgs & { readonly body: string; readonly reply?: string }, context: ToolContext) =>
  Effect.gen(function*() {
    yield* checkDraft(args, args.reply !== undefined)
    if (args.reply === undefined && (!args.to?.length || args.subject === undefined)) return yield* refuse("new mail drafts require `to` and `subject`; a reply names the message it answers in `reply`")
    // Read before anything is asked of Google: an unreadable file is a refusal
    // the caller earns with nothing sent.
    const carried = yield* enclosed(args.attachments)
    let to = args.to
    let subject = args.subject
    if (args.reply !== undefined) {
      const message = yield* gmail(context, "get_message", { messageId: args.reply, messageFormat: "MINIMAL" }, ACCEPTS.read)
      const strings = (key: string) => Array.isArray(message[key]) ? message[key].filter((one: unknown): one is string => typeof one === "string") : []
      const mine = strings("labelIds").includes("SENT")
      if (to === undefined) {
        const sender = typeof message["sender"] === "string" ? message["sender"] : ""
        to = mine ? strings("toRecipients") : sender === "" ? [] : [sender]
        if (to.length === 0) return yield* refuse("this message names no one to reply to; pass `to`")
      }
      const original = typeof message["subject"] === "string" ? message["subject"] : ""
      subject ??= /^re:/i.test(original) ? original : `Re: ${original}`
    }
    return yield* gmail(context, "create_draft", {
      to,
      ...copies(args),
      subject,
      body: args.body,
      ...(args.reply === undefined ? {} : { replyToMessageId: args.reply }),
      ...(carried.length === 0 ? {} : { attachments: carried }),
    }, ACCEPTS.draft)
  })

const draftUpdate = (args: DraftArgs & { readonly draft: string }, context: ToolContext) =>
  serialized(context, `draft:${args.draft}`, Effect.gen(function*() {
    yield* checkDraft(args, false)
    if ([args.to, args.cc, args.bcc, args.subject, args.body, args.attachments].every((one) => one === undefined)) {
      return yield* refuse("supply at least one of `to`, `cc`, `bcc`, `subject`, `body` or `attachments` to change")
    }
    const carried = args.attachments === undefined ? undefined : yield* enclosed(args.attachments)
    return yield* gmail(context, "update_draft", {
      draftId: args.draft,
      ...(args.to === undefined ? {} : { to: args.to }),
      ...copies(args),
      ...(args.subject === undefined ? {} : { subject: args.subject }),
      ...(args.body === undefined ? {} : { body: args.body }),
      ...(carried === undefined ? {} : { attachments: carried }),
    }, ACCEPTS.update)
  }))

const body = Schema.String.annotate({ description: "Plain text only, nonempty, at most 256 KiB. No HTML and no Markdown; send a document as an attachment instead." })
const DRAFTS = " The draft waits in Gmail Drafts for the person to review and send; olai cannot send mail. At most 50 recipients, and at most 10 attachments totalling 25 MB."

export const writeTools = [
  own({
    name: "mail_archive",
    title: "Archive a mail thread",
    description: "Take a thread out of the inbox (remove INBOX)." + NEVER + MANY,
    schema: threadArgs,
    mutates: true,
    call: (input, context) => writeOne(context, "archive", input.thread),
  }),
  own({
    name: "mail_trash",
    title: "Move a mail thread to Trash",
    description: "Move a thread to Gmail's Trash, from where google_mail_untrash restores it. It moves at once." + NEVER,
    schema: threadArgs,
    mutates: true,
    call: (input, context) => writeOne(context, "trash", input.thread),
  }),
  own({
    name: "mail_untrash",
    title: "Restore a mail thread from Trash",
    description: "Restore a thread from Gmail's Trash to the inbox." + NEVER + MANY,
    schema: threadArgs,
    mutates: true,
    call: (input, context) => writeOne(context, "untrash", input.thread),
  }),
  own({
    name: "mail_label",
    title: "Label a mail thread or one message",
    description: "Add or remove existing labels by the name Gmail shows, on a whole thread or on one message. Supply exactly one of `thread` or `message`, and at least one list; a label that does not exist refuses the whole write before anything is sent, and none is ever created (use google_mail_label_create)." + MANY + QUERY,
    schema: Schema.Struct({
      thread: Schema.optionalKey(threadId),
      message: Schema.optionalKey(described("One message's id, from google_mail_thread, to label that message alone.").check(Schema.isPattern(/^[A-Za-z0-9_-]+$/))),
      add: Schema.optionalKey(names.annotate({ description: "Existing label names or ids to add, 1 to 10." })),
      remove: Schema.optionalKey(names.annotate({ description: "Existing label names or ids to remove, 1 to 10." })),
    }),
    mutates: true,
    call: (input, context) =>
      (input.thread === undefined) === (input.message === undefined)
        ? Effect.fail(new Refused("supply exactly one of `thread` or `message`"))
        : input.message === undefined
          ? writeOne(context, "label", input.thread!, input)
          : labelMessage(context, input.message, input),
  }),
  own({
    name: "mail_read",
    title: "Mark a mail thread read or unread",
    description: "Set whether a thread is read." + MANY,
    schema: Schema.Struct({ thread: threadId, read: Schema.Boolean.annotate({ description: "True marks read; false marks unread." }) }),
    mutates: true,
    call: (input, context) => writeOne(context, input.read ? "read" : "unread", input.thread),
  }),
  own({
    name: "mail_bulk",
    title: "Act on many mail threads",
    description: BULK_DESCRIPTION,
    schema: Schema.Struct({
      action: Schema.Literals(["archive", "untrash", "read", "unread", "label"]).annotate({ description: "archive removes INBOX; untrash restores from Trash to the inbox; read and unread mark; label adds `add` and removes `remove`." }),
      threads: Schema.optionalKey(Schema.Array(threadId).check(Schema.isMinLength(1), Schema.isMaxLength(BULK_LIMIT)).annotate({ description: `Thread ids, 1 to ${BULK_LIMIT}; applied at once. Supply this or query.` })),
      query: Schema.optionalKey(Schema.String.check(Schema.isPattern(/\S/)).annotate({ description: "A Gmail query, passed as written. Supply this or threads." })),
      includeTrash: Schema.optionalKey(Schema.Boolean.annotate({ description: "With query only: include threads in Trash." })),
      max: Schema.optionalKey(Schema.Number.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: BULK_LIMIT })).annotate({ description: `With query only: the most threads this call covers, 1 to ${BULK_LIMIT}; ${BULK_LIMIT} when left out.` })),
      confirm: Schema.optionalKey(Schema.String.check(Schema.isPattern(/^[0-9a-f]{16}$/)).annotate({ description: "With query only: the code from this query's preview. Leave it out to preview." })),
      add: Schema.optionalKey(names.annotate({ description: "With action label only: existing label names to add, 1 to 10." })),
      remove: Schema.optionalKey(names.annotate({ description: "With action label only: existing label names to remove, 1 to 10." })),
      ...refused("includeSpamTrash"),
    }),
    mutates: true,
    call: (input, context) => Effect.map(bulk(input, context), (answer) => answer as Result),
  }),
  own({
    name: "mail_draft",
    title: "Draft mail",
    description: "Write a draft: new mail, or a reply to one message, which Google puts in that message's thread." + DRAFTS,
    schema: Schema.Struct({
      ...draftFields,
      body,
      reply: Schema.optionalKey(Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]+$/)).annotate({ description: "The id of the message this answers, from google_mail_thread. Google adds the original below the body." })),
    }),
    mutates: true,
    call: draft,
  }),
  own({
    name: "mail_draft_update",
    title: "Change a mail draft",
    description: "Change a draft made by google_mail_draft. Google keeps every other field left out as it was, but not attachments: any change without `attachments` removes the ones the draft had, so send them again with every change." + DRAFTS,
    schema: Schema.Struct({
      ...draftFields,
      body: Schema.optionalKey(body),
      draft: Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]+$/)).annotate({ description: "The draft's id, from google_mail_draft or google_mail_drafts." }),
    }),
    mutates: true,
    call: draftUpdate,
  }),
]
