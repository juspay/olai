/**
 * THE FAKE'S DOCS — the Google documents among the fake Drive's files (same
 * ids, same not-found and ineligible sentences), read and changed the way
 * Google's Docs tool pages say (`read_doc`, `update_doc`).
 *
 * A DOCUMENT IS TABS OF RUNS OF TEXT, each paragraph ending in its `\n`: the
 * first tab `t.0`, and any more a fixture names. A read computes Google's
 * shape from them: in each tab a section break at 0, text from 1, indexes in
 * UTF-16 code units; and the `revisionId`, which a document marked not
 * editable leaves out, as Google does where the person cannot edit. With
 * `commentsIncluded`, the comment and suggestion threads. A range or a
 * location names its tab by `tabId`, the first tab when it names none, as
 * Google's Request reference says.
 *
 * `update_doc` is all or nothing: a stale `requiredRevisionId`, an unknown
 * thread, a bad range or a request kind this fake does not serve answers an
 * error and changes nothing. `insertComment` records a thread quoting the
 * range's text; `addCommentReply` appends a post, and `RESOLVE` resolves.
 * `insertText` and `deleteContentRange` are served ONLY under `writeMode:
 * "SUGGEST"`: they mark runs as suggested, and the text as it stands (every
 * suggestion still waiting) stays. Without it the fake refuses, which is how a
 * test proves olai never edits a document directly. An `insertText` and the
 * `deleteContentRange` that ends where it inserted are recorded as one
 * suggestion: this fake's own choice, since Google's pages do not say whether
 * Google Docs shows one replacement as one suggestion or two. A text change
 * moves the `revisionId`.
 *
 * Ids are serial (`c-1`, `s-1`) so a feature can name them. A document marked
 * shared asks before any update, as Google asks before "updating a shared
 * document". Everything is invented, from the docs' cast; sentences this fake
 * makes up start `fake-google:`.
 */

import { isRecord } from "../../json.ts"
import type { FakeDrive } from "./fake-drive.ts"
import type { ToolTable } from "./fake-mcp.ts"

/** Each paragraph without its `\n`: one run, or runs of different styles. */
export type Paragraphs = ReadonlyArray<string | ReadonlyArray<string>>

/** A Google document as a fixture writes it. */
export interface FakeDocument {
  /** The first tab's paragraphs (`t.0`). */
  readonly paragraphs: Paragraphs
  /** Further tabs, in order after the first. */
  readonly extraTabs?: ReadonlyArray<{ readonly tabId: string; readonly paragraphs: Paragraphs }>
  /** Shared with others: Google asks before an update. */
  readonly shared?: boolean
  /** `false`: the person may only view it, and a read carries no `revisionId`. */
  readonly editable?: boolean
  /** Threads already on it, by somebody else. */
  readonly comments?: ReadonlyArray<CommentThread>
}

export interface Post {
  readonly postId: string
  readonly content: string
  readonly author: { readonly displayName: string; readonly me: boolean }
  readonly createTime: string
  readonly deleted: boolean
  readonly commentAction?: "RESOLVE" | "REOPEN"
}

export interface CommentThread {
  readonly commentId: string
  readonly anchorId: string
  readonly headPost: Post
  readonly replies: ReadonlyArray<Post>
  readonly status: "OPEN" | "RESOLVED"
  readonly plainTextQuote: string
}

export interface SuggestionThread {
  readonly suggestionId: string
  readonly headPost: Post
  readonly replies: ReadonlyArray<Post>
  readonly status: "OPEN" | "ACCEPTED" | "REJECTED"
  readonly summaryText: string
}

interface Run {
  readonly text: string
  readonly style: number
  readonly inserted?: string
  readonly deleted?: string
}

/** Where a comment was anchored: its tab and range. */
export interface Anchor {
  readonly tabId: string
  readonly startIndex: number
  readonly endIndex: number
}

interface Tab {
  readonly tabId: string
  readonly runs: ReadonlyArray<Run>
}

interface Held {
  tabs: ReadonlyArray<Tab>
  anchors: Readonly<Record<string, Anchor>>
  revision: number
  comments: ReadonlyArray<CommentThread>
  suggestions: ReadonlyArray<SuggestionThread>
}

export interface FakeDocs {
  readonly tools: ToolTable
  /** The comment threads a document holds now. */
  readonly comments: (id: string) => ReadonlyArray<CommentThread>
  /** The suggestion threads a document holds now. */
  readonly suggestions: (id: string) => ReadonlyArray<SuggestionThread>
  /** Where a comment was anchored: its tab and range. */
  readonly anchorOf: (id: string, commentId: string) => Anchor | undefined
  /** One tab's text as it stands (the first tab's by default): every suggestion still waiting. */
  readonly text: (id: string, tabId?: string) => string
  /** One tab's text as it would be with every suggestion accepted. */
  readonly accepted: (id: string, tabId?: string) => string
  /** The revision a read would answer now. */
  readonly revision: (id: string) => string
  /** A person types `words` at the end of the first tab's last paragraph, as
   *  another device's edit arriving: the text and the revision move. */
  readonly type: (id: string, words: string) => void
  /** Run `change` once, right after the next `read_doc` is answered: a
   *  document changed between an agent's read and its write. */
  readonly afterNextRead: (change: () => void) => void
}

const scope = (word: string) => `https://www.googleapis.com/auth/${word}`
const READ = ["drive.readonly", "documents.readonly", "drive", "drive.file", "documents"].map(scope)
const WRITE = ["drive", "drive.file", "documents"].map(scope)
const ME = { displayName: "Alice", me: true } as const
const TAB = "t.0"
const VIEWS = ["DEFAULT_FOR_CURRENT_ACCESS", "SUGGESTIONS_INLINE", "PREVIEW_SUGGESTIONS_ACCEPTED", "PREVIEW_WITHOUT_SUGGESTIONS"]

const isIndex = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value)

class Refusal {
  constructor(readonly sentence: string) {}
}
const refuse = (sentence: string): never => {
  throw new Refusal(`fake-google: ${sentence}`)
}

const runsOf = (paragraphs: Paragraphs): ReadonlyArray<Run> =>
  paragraphs.flatMap((paragraph) => {
    const pieces = typeof paragraph === "string" ? [paragraph] : paragraph
    return pieces.map((text, at) => ({ text: at === pieces.length - 1 ? `${text}\n` : text, style: at }))
  })

const joined = (runs: ReadonlyArray<Run>): string => runs.map((run) => run.text).join("")

/** The runs a view shows. */
const viewed = (runs: ReadonlyArray<Run>, view: string): ReadonlyArray<Run> => {
  if (view === "PREVIEW_SUGGESTIONS_ACCEPTED") return runs.filter((run) => run.deleted === undefined).map(({ text, style }) => ({ text, style }))
  if (view === "PREVIEW_WITHOUT_SUGGESTIONS") return runs.filter((run) => run.inserted === undefined).map(({ text, style }) => ({ text, style }))
  return runs
}

/** Google's body for these runs: a section break at 0, then paragraphs from 1. */
const bodyOf = (runs: ReadonlyArray<Run>) => {
  const content: Array<Record<string, unknown>> = [{ endIndex: 1, sectionBreak: { sectionStyle: { sectionType: "CONTINUOUS" } } }]
  let at = 1
  let elements: Array<Record<string, unknown>> = []
  let from = 1
  for (const run of runs) {
    for (const piece of run.text.split(/(?<=\n)/)) {
      if (piece === "") continue
      elements.push({
        startIndex: at,
        endIndex: at + piece.length,
        textRun: {
          content: piece,
          textStyle: run.style === 0 ? {} : { bold: true },
          ...(run.inserted === undefined ? {} : { suggestedInsertionIds: [run.inserted] }),
          ...(run.deleted === undefined ? {} : { suggestedDeletionIds: [run.deleted] }),
        },
      })
      at += piece.length
      if (piece.endsWith("\n")) {
        content.push({ startIndex: from, endIndex: at, paragraph: { elements, paragraphStyle: { namedStyleType: "NORMAL_TEXT" } } })
        elements = []
        from = at
      }
    }
  }
  return { content }
}

/** The runs with a boundary at `offset` (0 is index 1), and the position of the run starting there. */
const splitAt = (runs: ReadonlyArray<Run>, offset: number): { readonly runs: ReadonlyArray<Run>; readonly at: number } => {
  let seen = 0
  for (let at = 0; at < runs.length; at++) {
    const run = runs[at]!
    if (seen === offset) return { runs, at }
    if (offset < seen + run.text.length) {
      const cut = offset - seen
      return { runs: [...runs.slice(0, at), { ...run, text: run.text.slice(0, cut) }, { ...run, text: run.text.slice(cut) }, ...runs.slice(at + 1)], at: at + 1 }
    }
    seen += run.text.length
  }
  return { runs, at: runs.length }
}

const textOf = (value: unknown, what: string): string => {
  if (typeof value !== "string") return refuse(`${what} must be a string`)
  return value
}

export const makeDocs = (drive: FakeDrive): FakeDocs => {
  const held = new Map<string, Held>()
  /** The last id handed out, by kind: `c`, `s`, `p`. */
  let serials: Readonly<Record<string, number>> = {}
  let minute = 0
  let readHook: (() => void) | undefined
  const next = (prefix: string): string => {
    const serial = (serials[prefix] ?? 0) + 1
    serials = { ...serials, [prefix]: serial }
    return `${prefix}-${serial}`
  }
  const stamp = (): string => `2026-08-12T10:${String(++minute % 60).padStart(2, "0")}:00Z`

  /** A document by id, with its fixture, or the sentence Google answers. */
  const found = (id: unknown): { readonly error: string } | { readonly document: FakeDocument; readonly state: Held; readonly title: string } => {
    const file = drive.find(typeof id === "string" ? id : "")
    if ("error" in file) return file
    const document = file.file.document
    if (document === undefined) return { error: "The document is not a Google Docs document." }
    let state = held.get(file.file.id)
    if (state === undefined) {
      state = {
        tabs: [{ tabId: TAB, runs: runsOf(document.paragraphs) }, ...(document.extraTabs ?? []).map((tab) => ({ tabId: tab.tabId, runs: runsOf(tab.paragraphs) }))],
        anchors: {},
        revision: 1,
        comments: document.comments ?? [],
        suggestions: [],
      }
      held.set(file.file.id, state)
    }
    return { document, state, title: file.file.title }
  }

  const must = (id: string): Held => {
    const one = found(id)
    if ("error" in one) throw new Error(one.error)
    return one.state
  }

  const revisionOf = (state: Held): string => `rev-${state.revision}`

  /** One tab's runs, for what a test reads back. */
  const runsIn = (state: Held, tabId: string): ReadonlyArray<Run> => {
    const tab = state.tabs.find((each) => each.tabId === tabId)
    if (tab === undefined) throw new Error(`fake-google: no tab ${tabId}`)
    return tab.runs
  }

  /** The tab a range or location names: the first when it names none. */
  const tabAt = (state: Held, tabId: unknown): number => {
    const at = tabId === undefined ? 0 : state.tabs.findIndex((tab) => tab.tabId === tabId)
    if (at === -1) refuse(`there is no tab ${String(tabId)} in this document`)
    return at
  }

  /** A tab's runs replaced. */
  const withRuns = (state: Held, at: number, runs: ReadonlyArray<Run>): void => {
    state.tabs = state.tabs.map((tab, each) => each === at ? { ...tab, runs } : tab)
  }

  /** The range a request names, checked against its tab's text (the last `\n` is never in one). */
  const rangeOf = (value: unknown, state: Held): { readonly tab: number; readonly start: number; readonly end: number } => {
    if (!isRecord(value)) return refuse("a range must carry startIndex and endIndex")
    const { startIndex, endIndex, tabId } = value
    const tab = tabAt(state, tabId)
    const length = joined(state.tabs[tab]!.runs).length
    if (!isIndex(startIndex) || !isIndex(endIndex) || startIndex < 1 || endIndex <= startIndex || endIndex > length) {
      refuse(`the range ${String(startIndex)} to ${String(endIndex)} is not inside the tab's text`)
    }
    return { tab, start: startIndex as number, end: endIndex as number }
  }

  const post = (content: string, extra: { readonly commentAction?: "RESOLVE" | "REOPEN" } = {}): Post => ({
    postId: next("p"), content, author: ME, createTime: stamp(), deleted: false, ...extra,
  })

  /** One request, applied to a copy, answering its reply. `batch` carries
   *  what the request before it inserted, and whether the text changed. */
  const apply = (state: Held, request: unknown, suggest: boolean, batch: { inserted?: { readonly tab: number; readonly at: number; readonly id: string }; changed?: true }): unknown => {
    if (!isRecord(request) || Object.keys(request).length !== 1) return refuse("each request must name exactly one kind")
    const [kind, body] = Object.entries(request)[0]!
    if (!isRecord(body)) return refuse(`${kind} must be an object`)
    const previous = batch.inserted
    batch.inserted = undefined
    switch (kind) {
      case "insertComment": {
        const content = textOf(body["content"], "insertComment.content")
        if (content === "" || Buffer.byteLength(content, "utf8") > 2048) refuse("a comment's content must be 1 to 2048 UTF-8 bytes")
        const { tab, start, end } = rangeOf(body["range"], state)
        const commentId = next("c")
        const thread: CommentThread = {
          commentId, anchorId: `kix.${commentId}`, headPost: post(content), replies: [], status: "OPEN",
          plainTextQuote: joined(state.tabs[tab]!.runs).slice(start - 1, end - 1),
        }
        state.comments = [...state.comments, thread]
        state.anchors = { ...state.anchors, [commentId]: { tabId: state.tabs[tab]!.tabId, startIndex: start, endIndex: end } }
        return { insertComment: { commentThread: thread } }
      }
      case "addCommentReply": {
        const commentId = body["commentId"]
        const suggestionId = body["suggestionId"]
        if ((commentId === undefined) === (suggestionId === undefined)) refuse("addCommentReply names one of commentId and suggestionId")
        const given = isRecord(body["post"]) ? body["post"] : refuse("addCommentReply must carry a post")
        const content = given["content"] === undefined ? "" : textOf(given["content"], "post.content")
        const action = given["commentAction"]
        if (action !== undefined && action !== "RESOLVE" && action !== "REOPEN") refuse(`${String(action)} is not a comment action`)
        if (content === "" && action === undefined) refuse("a post must carry content or a comment action")
        const reply = post(content, action === undefined ? {} : { commentAction: action as "RESOLVE" | "REOPEN" })
        if (commentId !== undefined) {
          const thread = state.comments.find((one) => one.commentId === commentId)
          if (thread === undefined) return refuse(`there is no comment ${String(commentId)} in this document`)
          const status = action === "RESOLVE" ? "RESOLVED" : action === "REOPEN" ? "OPEN" : thread.status
          state.comments = state.comments.map((one) => one === thread ? { ...thread, replies: [...thread.replies, reply], status } : one)
        } else {
          const thread = state.suggestions.find((one) => one.suggestionId === suggestionId)
          if (thread === undefined) return refuse(`there is no suggestion ${String(suggestionId)} in this document`)
          if (action !== undefined) refuse("a suggestion is accepted or rejected, not resolved")
          state.suggestions = state.suggestions.map((one) => one === thread ? { ...thread, replies: [...thread.replies, reply] } : one)
        }
        return { addCommentReply: { post: { postId: reply.postId } } }
      }
      case "insertText": {
        if (!suggest) refuse("this fake serves insertText only as a suggestion (writeControl.writeMode SUGGEST)")
        const words = textOf(body["text"], "insertText.text")
        if (words === "") refuse("insertText.text must not be empty")
        const location = isRecord(body["location"]) ? body["location"] : refuse("insertText must carry a location")
        const tab = tabAt(state, location["tabId"])
        const runs = state.tabs[tab]!.runs
        const index = location["index"]
        if (!isIndex(index) || index < 1 || index > joined(runs).length) refuse(`the index ${String(index)} is not inside the tab's text`)
        const id = next("s")
        const split = splitAt(runs, (index as number) - 1)
        withRuns(state, tab, [...split.runs.slice(0, split.at), { text: words, style: 0, inserted: id }, ...split.runs.slice(split.at)])
        state.suggestions = [...state.suggestions, { suggestionId: id, headPost: post(""), replies: [], status: "OPEN", summaryText: `Add: "${words}"` }]
        batch.inserted = { tab, at: index as number, id }
        batch.changed = true
        return {}
      }
      case "deleteContentRange": {
        if (!suggest) refuse("this fake serves deleteContentRange only as a suggestion (writeControl.writeMode SUGGEST)")
        const { tab, start, end } = rangeOf(body["range"], state)
        const runs = state.tabs[tab]!.runs
        const gone = joined(runs).slice(start - 1, end - 1)
        // ONE REPLACEMENT, as this fake records it: a delete ending where the
        // request before it inserted, in the same tab.
        const id = previous !== undefined && previous.tab === tab && previous.at === end ? previous.id : next("s")
        const first = splitAt(runs, start - 1)
        const second = splitAt(first.runs, end - 1)
        withRuns(state, tab, second.runs.map((run, at) => at >= first.at && at < second.at ? { ...run, deleted: id } : run))
        if (id === previous?.id) {
          state.suggestions = state.suggestions.map((one) => one.suggestionId === id ? { ...one, summaryText: `Replace: "${gone}" with ${one.summaryText.slice("Add: ".length)}` } : one)
        } else {
          state.suggestions = [...state.suggestions, { suggestionId: id, headPost: post(""), replies: [], status: "OPEN", summaryText: `Delete: "${gone}"` }]
        }
        batch.changed = true
        return {}
      }
      default:
        return refuse(`this fake does not serve the request ${kind}`)
    }
  }

  const tools: ToolTable = {
    read_doc: {
      accepts: READ,
      plan: (args) => {
        const one = found(args["documentId"])
        return {
          run: () => {
            if ("error" in one) return { error: one.error }
            const view = args["suggestionsViewMode"] ?? "DEFAULT_FOR_CURRENT_ACCESS"
            if (typeof view !== "string" || !VIEWS.includes(view)) return { error: `fake-google: ${String(view)} is not a suggestions view mode` }
            const comments = args["commentsIncluded"] === true
            if (comments && view.startsWith("PREVIEW_")) return { error: "fake-google: comments cannot be included with a preview of suggestions" }
            const { state, document, title } = one
            const output = {
              content: {
                documentId: args["documentId"],
                title,
                ...(document.editable === false ? {} : { revisionId: revisionOf(state) }),
                tabs: state.tabs.map((tab, index) => ({ tabProperties: { tabId: tab.tabId, title: `Tab ${index + 1}`, index }, documentTab: { body: bodyOf(viewed(tab.runs, view)) } })),
                ...(comments ? { comments: state.comments, suggestions: state.suggestions } : {}),
              },
            }
            const hook = readHook
            readHook = undefined
            hook?.()
            return { output }
          },
        }
      },
    },
    update_doc: {
      accepts: WRITE,
      plan: (args) => {
        const one = found(args["documentId"])
        if ("error" in one) return { run: () => ({ error: one.error }) }
        return {
          ...(one.document.shared === true
            ? { ask: { message: `**Update a shared document**  \n${one.title}`, verb: "to update this shared document", resource: String(args["documentId"]) } }
            : {}),
          run: () => {
            const control = isRecord(args["writeControl"]) ? args["writeControl"] : {}
            const required = control["requiredRevisionId"]
            if (required !== undefined && required !== revisionOf(one.state)) {
              return { error: `fake-google: the document has changed since ${String(required)}; nothing was applied` }
            }
            if (!Array.isArray(args["requests"]) || args["requests"].length === 0) return { error: "fake-google: requests must name at least one request" }
            // ALL OR NOTHING: the requests run on a copy, and a refusal puts
            // back the ids and times they took.
            const copy: Held = { ...one.state }
            const batch: { changed?: true } = {}
            const taken = { serials, minute }
            try {
              const replies = args["requests"].map((request: unknown) => apply(copy, request, control["writeMode"] === "SUGGEST", batch))
              if (batch.changed) copy.revision += 1
              Object.assign(one.state, copy)
              return { output: { documentId: args["documentId"], replies, writeControl: { requiredRevisionId: revisionOf(one.state) } } }
            } catch (error) {
              if (!(error instanceof Refusal)) throw error
              serials = taken.serials
              minute = taken.minute
              return { error: error.sentence }
            }
          },
        }
      },
    },
  }

  return {
    tools,
    comments: (id) => must(id).comments,
    suggestions: (id) => must(id).suggestions,
    anchorOf: (id, commentId) => must(id).anchors[commentId],
    text: (id, tabId = TAB) => joined(runsIn(must(id), tabId).filter((run) => run.inserted === undefined)),
    accepted: (id, tabId = TAB) => joined(runsIn(must(id), tabId).filter((run) => run.deleted === undefined)),
    revision: (id) => revisionOf(must(id)),
    type: (id, words) => {
      const state = must(id)
      const runs = [...state.tabs[0]!.runs]
      const end = runs.at(-1)!
      runs[runs.length - 1] = { ...end, text: `${end.text.slice(0, -1)}${words}\n` }
      withRuns(state, 0, runs)
      state.revision += 1
    },
    afterNextRead: (change) => {
      readHook = change
    },
  }
}
