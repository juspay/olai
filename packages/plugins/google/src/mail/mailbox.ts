/**
 * WHAT MAIL'S WRITES SHARE — one call of a Gmail tool, the mailbox's labels by
 * the name Gmail shows, a thread's labels as they stand, and one write at a
 * time per thread.
 *
 * The labels and the per-thread permits are held by the activation
 * (`ToolContext.held`), so they go when the plugin stops. A label list is read
 * once and read again when a name is not in it; a name still missing refuses
 * the write before anything is sent, and no label is ever created.
 *
 * A read made only to answer a write (the thread's labels after it) is asked
 * of Google under its own tool name, `<tool> (read)`, so it never voids a
 * question the write itself is waiting on.
 */

import { Effect, Semaphore } from "effect"

import { isRecord } from "../json.ts"
import { Refused, type Result } from "../questions.ts"
import type { ToolContext } from "../service.ts"
import { MODIFY } from "./tools.ts"

const scope = (word: string) => `https://www.googleapis.com/auth/gmail.${word}`

/** The permissions each Gmail tool's page says it accepts. */
export const ACCEPTS = {
  labels: [scope("labels"), scope("labels.readonly"), scope("metadata"), MODIFY, scope("readonly")],
  read: ["https://mail.google.com/", scope("messages"), scope("messages.readonly"), MODIFY, scope("readonly")],
  label: [scope("messages"), scope("messages.modify"), MODIFY],
  trash: [scope("messages"), scope("messages.delete"), MODIFY],
  draft: [scope("compose"), scope("drafts"), scope("drafts.create"), MODIFY],
  update: [scope("compose"), scope("drafts"), MODIFY],
} as const

/** ONE CALL of Google's Gmail tool `name`, for the olai tool `tool`. */
export const gmail = (context: ToolContext, tool: string, name: string, args: Readonly<Record<string, unknown>>, accepts: ReadonlyArray<string>): Effect.Effect<Result, Refused> =>
  context.google.call({ tool, host: context.service.host, name, arguments: args, accepts, service: context.service.label })

const structured = (result: Result): Readonly<Record<string, unknown>> => {
  const content = result["structuredContent"]
  return isRecord(content) ? content : {}
}

interface Label {
  readonly id: string
  readonly name: string
}

const labelsOf = (content: Readonly<Record<string, unknown>>): ReadonlyArray<Label> =>
  (Array.isArray(content["labels"]) ? content["labels"] : []).flatMap((one: unknown) =>
    isRecord(one) && typeof one["labelId"] === "string" && typeof one["name"] === "string" ? [{ id: one["labelId"], name: one["name"] }] : []
  )

/** THE MAILBOX'S LABELS, for one activation. */
export const labels = (context: ToolContext, tool: string) => {
  const held = context.held("mail.labels", () => ({ permit: Semaphore.makeUnsafe(1), list: undefined as ReadonlyArray<Label> | undefined }))
  const refresh = Effect.map(gmail(context, `${tool} (read)`, "list_labels", {}, ACCEPTS.labels), (result) => {
    held.list = labelsOf(structured(result))
  })
  const find = (name: string) => held.list?.find((one) => one.name.toLowerCase() === name.toLowerCase())
  return {
    /** Label ids for names, or a refusal naming the first that does not exist. */
    resolve: (names: ReadonlyArray<string>): Effect.Effect<ReadonlyArray<string>, Refused> =>
      names.length === 0 ? Effect.succeed([]) : held.permit.withPermit(Effect.gen(function*() {
        if (held.list === undefined || names.some((name) => find(name) === undefined)) yield* refresh
        const missing = names.find((name) => find(name) === undefined)
        if (missing !== undefined) {
          return yield* Effect.fail(new Refused(`this mailbox has no label ${JSON.stringify(missing)}; it has: ${(held.list ?? []).map((one) => one.name).join(", ")}`))
        }
        return names.map((name) => find(name)!.id)
      })),
    /** The names Gmail shows for ids; an id this list does not hold stays itself. */
    names: (ids: ReadonlyArray<string>): ReadonlyArray<string> => ids.map((id) => held.list?.find((one) => one.id === id)?.name ?? id),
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
export const standing = (context: ToolContext, tool: string, thread: string): Effect.Effect<Standing, Refused> =>
  Effect.map(gmail(context, `${tool} (read)`, "get_thread", { threadId: thread, messageFormat: "MINIMAL" }, ACCEPTS.read), (result) => {
    const content = structured(result)
    const messages = (Array.isArray(content["messages"]) ? content["messages"] : []).filter(isRecord)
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
