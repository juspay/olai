/**
 * WHAT MAIL'S WRITES SHARE — one call of a Gmail tool, the mailbox's labels by
 * the name Gmail shows, a thread's labels as they stand, and one write at a
 * time per thread.
 *
 * The labels and the per-thread permits are held by the activation
 * (`ToolContext.held`), so they go when the plugin stops. A label list is read
 * once and read again when a name is not in it; a name still missing refuses
 * the write before anything is sent, and the sentence says how to make one.
 * Gmail's own Trash, spam and draft labels are refused here, before a call.
 */

import { Effect, Semaphore } from "effect"

import { isRecord } from "../json.ts"
import { Refused, type Result } from "../calls.ts"
import type { ToolContext } from "../service.ts"
import { MODIFY } from "./tools.ts"

const scope = (word: string) => `https://www.googleapis.com/auth/gmail.${word}`

/** The permissions each Gmail tool's page says it accepts. */
export const ACCEPTS = {
  labels: [scope("labels"), scope("labels.readonly"), scope("metadata"), MODIFY, scope("readonly")],
  create: ["https://mail.google.com/", scope("labels"), scope("labels.create"), MODIFY],
  labelUpdate: ["https://mail.google.com/", scope("labels"), MODIFY],
  read: ["https://mail.google.com/", scope("messages"), scope("messages.readonly"), MODIFY, scope("readonly")],
  label: [scope("messages"), scope("messages.modify"), MODIFY],
  messageLabel: ["https://mail.google.com/", scope("messages"), scope("messages.modify"), MODIFY],
  trash: [scope("messages"), scope("messages.delete"), MODIFY],
  draft: [scope("compose"), scope("drafts"), scope("drafts.create"), MODIFY],
  update: [scope("compose"), scope("drafts"), MODIFY],
} as const

/** ONE CALL of Google's Gmail tool `name`, for the context's service. */
export const gmail = (context: ToolContext, name: string, args: Readonly<Record<string, unknown>>, accepts: ReadonlyArray<string>): Effect.Effect<Result, Refused> =>
  context.google.call({ host: context.service.host, name, arguments: args, accepts, service: context.service.label })

interface Label {
  readonly id: string
  readonly name: string
  /** Google's `labelType`, `SYSTEM` or `USER`, when Google says it. */
  readonly type?: string
}

const labelsOf = (content: Readonly<Record<string, unknown>>): ReadonlyArray<Label> =>
  (Array.isArray(content["labels"]) ? content["labels"] : []).flatMap((one: unknown) =>
    isRecord(one) && typeof one["labelId"] === "string" && typeof one["name"] === "string"
      ? [{
        id: one["labelId"],
        name: one["name"],
        ...(typeof one["labelType"] === "string" ? { type: one["labelType"] } : {}),
      }]
      : []
  )

/** Gmail's ids that are labels of their own, resolvable without the list. */
const SYSTEM = new Set([
  "INBOX", "UNREAD", "STARRED", "IMPORTANT",
  "CATEGORY_PERSONAL", "CATEGORY_SOCIAL", "CATEGORY_PROMOTIONS", "CATEGORY_UPDATES", "CATEGORY_FORUMS",
])

/** Is this one of Gmail's own labels? `labelType` is optional on Google's page, so Gmail's reserved ids count too. */
export const isSystem = (label: { readonly id: string; readonly type?: string }): boolean =>
  label.type === "SYSTEM" || SYSTEM.has(label.id) || Object.hasOwn(REFUSALS, label.id) || label.id === "CHAT"

/** The ids Gmail owns and no label write may set, each with what to do instead. */
const REFUSALS: Readonly<Record<string, string>> = {
  TRASH: `"TRASH" is Gmail's Trash, not a label. Move a thread there with google_mail_trash, and restore it with google_mail_untrash.`,
  SPAM: `"SPAM" is Gmail's spam, not a label: olai cannot mark or unmark spam.`,
  DRAFT: `"DRAFT" is Gmail's own label for drafts and cannot be set on a thread or message.`,
  SENT: `"SENT" is Gmail's own label for mail you send and cannot be set on a thread or message.`,
}

/** THE MAILBOX'S LABELS, for one activation. */
export const labels = (context: ToolContext) => {
  const held = context.held("mail.labels", () => ({ permit: Semaphore.makeUnsafe(1), list: undefined as ReadonlyArray<Label> | undefined }))
  const find = (name: string) => held.list?.find((one) => one.name.toLowerCase() === name.toLowerCase())
  const byId = (id: string) => held.list?.find((one) => one.id === id)
  const pull = gmail(context, "list_labels", {}, ACCEPTS.labels)
  const missing = (name: string) =>
    new Refused(`this mailbox has no label ${JSON.stringify(name)}; it has: ${(held.list ?? []).map((one) => one.name).join(", ")}; make one with google_mail_label_create.`)
  /** Read the list afresh, as the permit's holder. */
  const refresh = Effect.map(pull, (result) => {
    held.list = labelsOf(result)
    return result
  })
  /** One label by the name Gmail shows or by its id, refusing a system id and a missing name. */
  const lookup = (name: string): Effect.Effect<Label, Refused> =>
    held.permit.withPermit(Effect.gen(function*() {
      const refused = REFUSALS[name.toUpperCase()]
      if (refused !== undefined) return yield* Effect.fail(new Refused(refused))
      if (held.list === undefined || (find(name) === undefined && byId(name) === undefined)) yield* refresh
      const found = find(name) ?? byId(name)
      if (found === undefined) return yield* Effect.fail(missing(name))
      return found
    }))
  return {
    /** Label ids for names or ids, or a refusal naming the first that does not exist. */
    resolve: (names: ReadonlyArray<string>): Effect.Effect<ReadonlyArray<string>, Refused> =>
      names.length === 0 ? Effect.succeed([]) : held.permit.withPermit(Effect.gen(function*() {
        for (const name of names) {
          const refused = REFUSALS[name.toUpperCase()]
          if (refused !== undefined) return yield* Effect.fail(new Refused(refused))
        }
        const needsList = names.some((name) => !SYSTEM.has(name.toUpperCase()) && find(name) === undefined && byId(name) === undefined)
        if (held.list === undefined || needsList) yield* refresh
        const absent = names.find((name) => !SYSTEM.has(name.toUpperCase()) && find(name) === undefined && byId(name) === undefined)
        if (absent !== undefined) return yield* Effect.fail(missing(absent))
        return names.map((name) => SYSTEM.has(name.toUpperCase()) ? name.toUpperCase() : (find(name)?.id ?? byId(name)!.id))
      })),
    /** One label by its name or id, as Google's list describes it. */
    lookup,
    /** The names Gmail shows for ids; an id this list does not hold stays itself. */
    names: (ids: ReadonlyArray<string>): ReadonlyArray<string> => ids.map((id) => held.list?.find((one) => one.id === id)?.name ?? id),
    /** The list as it was last read. */
    list: (): ReadonlyArray<Label> | undefined => held.list,
    /** Read the list afresh from Google, and hold it. */
    read: held.permit.withPermit(refresh),
    /** Forget the list, so the next write reads it again. */
    forget: (): void => {
      held.list = undefined
    },
  }
}

/** A thread as a write sees it: its subject and the labels any message carries. */
export interface Standing {
  readonly id: string
  readonly subject: string
  readonly sender: string
  /** Label ids per message. */
  readonly messages: ReadonlyArray<ReadonlyArray<string>>
}

/** Read a thread's subject and labels (`get_thread`, `MINIMAL`). */
export const standing = (context: ToolContext, thread: string): Effect.Effect<Standing, Refused> =>
  Effect.map(gmail(context, "get_thread", { threadId: thread, messageFormat: "MINIMAL" }, ACCEPTS.read), (result) => {
    const messages = (Array.isArray(result["messages"]) ? result["messages"] : []).filter(isRecord)
    const first = messages[0]
    return {
      id: thread,
      subject: typeof first?.["subject"] === "string" ? first["subject"] : "",
      sender: typeof first?.["sender"] === "string" ? first["sender"] : "",
      messages: messages.map((one) => Array.isArray(one["labelIds"]) ? one["labelIds"].filter((id: unknown): id is string => typeof id === "string") : []),
    }
  })

/** Every label any message of the thread carries, once each. */
export const labelIdsOf = (thread: Standing): ReadonlyArray<string> => [...new Set(thread.messages.flat())]

/** ONE WRITE AT A TIME PER THREAD (or per draft), for the activation. */
export const serialized = <A>(context: ToolContext, key: string, work: Effect.Effect<A, Refused>): Effect.Effect<A, Refused> => {
  const writes = context.held("mail.writes", () => new Map<string, { readonly permit: Semaphore.Semaphore; users: number }>())
  return Effect.acquireUseRelease(
    Effect.sync(() => {
      let entry = writes.get(key)
      if (entry === undefined) {
        entry = { permit: Semaphore.makeUnsafe(1), users: 0 }
        writes.set(key, entry)
      }
      entry.users += 1
      return entry
    }),
    (entry) => entry.permit.withPermit(work),
    (entry) =>
      Effect.sync(() => {
        entry.users -= 1
        if (entry.users === 0) writes.delete(key)
      }),
  )
}
