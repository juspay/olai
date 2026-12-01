/**
 * OBSIDIAN'S HIGHLIGHT, `==words==`, read inside the parser as GitHub's `~~`
 * is: a run of exactly two `=` that may open where a word starts and close
 * where one ends, nesting with emphasis either way. So `a == b and c == d`, a
 * lone `=` and a `===` are the characters they are, and a `==` in a code span
 * or after a backslash is text by the parser's own rule. One node,
 * `highlight`, whose children are the phrasing it marks.
 *
 * A HIGHLIGHT HOLDS NO HIGHLIGHT, as Obsidian draws none: a closer pairs with
 * the last opener before it, and the openers before that one are the
 * characters they are. That is also what keeps the pairing linear — no
 * closer searches back, as GitHub's `~~` does from every one, and no pair is
 * read again by a pair around it (`./bounded.test.ts`).
 */
import type { Parent, PhrasingContent } from "mdast"
import type { CompileContext, Extension as FromMarkdownExtension, Token as FromMarkdownToken } from "mdast-util-from-markdown"
import { splice } from "micromark-util-chunked"
import { classifyCharacter } from "micromark-util-classify-character"
import { resolveAll } from "micromark-util-resolve-all"
import type { Construct, Effects, Event, Extension, Resolver, State, Token, TokenizeContext } from "micromark-util-types"

/** A highlight as the tree holds it. */
export interface HighlightNode extends Parent {
  readonly type: "highlight"
  children: Array<PhrasingContent>
}

declare module "mdast" {
  interface PhrasingContentMap {
    highlight: HighlightNode
  }
  interface RootContentMap {
    highlight: HighlightNode
  }
}

declare module "micromark-util-types" {
  interface TokenTypeMap {
    highlight: "highlight"
    highlightSequence: "highlightSequence"
    highlightSequenceTemporary: "highlightSequenceTemporary"
    highlightText: "highlightText"
  }
}

const EQUALS = 61
/** `classifyCharacter`'s answer for punctuation. */
const PUNCTUATION = 2

/** Each closer, paired with the last opener since the last pair; what is
 *  between them resolved as a span's inside is, so emphasis cannot cross the
 *  pair. Every sequence left over is the characters it is. */
const resolveAllHighlight: Resolver = (events, context) => {
  // The exit of the last opener since the last pair, or none.
  let open = -1
  let index = -1
  while (++index < events.length) {
    const [kind, token] = events[index] as Event
    if (token.type !== "highlightSequenceTemporary") continue
    if (kind === "enter" && token._close === true && open !== -1) {
      const opener = (events[open] as Event)[1]
      opener.type = "highlightSequence"
      token.type = "highlightSequence"
      const highlight: Token = { type: "highlight", start: { ...opener.start }, end: { ...token.end } }
      const text: Token = { type: "highlightText", start: { ...opener.end }, end: { ...token.start } }
      const next: Array<Event> = [["enter", highlight, context], ["enter", opener, context], ["exit", opener, context], ["enter", text, context]]
      const insideSpan = context.parser.constructs.insideSpan.null
      splice(next, next.length, 0, insideSpan === undefined ? events.slice(open + 1, index) : resolveAll(insideSpan, events.slice(open + 1, index), context))
      splice(next, next.length, 0, [["exit", text, context], ["enter", token, context], ["exit", token, context], ["exit", highlight, context]])
      splice(events, open - 1, index - open + 3, next)
      index = open + next.length - 2
      open = -1
      continue
    }
    if (kind === "exit" && token._open === true) open = index
  }
  for (const [, token] of events) if (token.type === "highlightSequenceTemporary") token.type = "data"
  return events
}

/** A run of `=`: a sequence when it is exactly two, which may open, close,
 *  or both, by what stands either side of it. */
function tokenizeHighlight(this: TokenizeContext, effects: Effects, ok: State, nok: State): State {
  const previous = this.previous
  const events = this.events
  let size = 0
  const more: State = (code) => {
    if (code === EQUALS) {
      if (size > 1) return nok(code)
      effects.consume(code)
      size++
      return more
    }
    if (size < 2) return nok(code)
    const token = effects.exit("highlightSequenceTemporary")
    const before = classifyCharacter(previous)
    const after = classifyCharacter(code)
    token._open = after === undefined || (after === PUNCTUATION && before !== undefined)
    token._close = before === undefined || (before === PUNCTUATION && after !== undefined)
    return ok(code)
  }
  return (code) => {
    // The second `=` of a run is never where one starts.
    if (previous === EQUALS && events[events.length - 1]?.[1].type !== "characterEscape") return nok(code)
    effects.enter("highlightSequenceTemporary")
    return more(code)
  }
}

const highlight: Construct = { name: "highlight", tokenize: tokenizeHighlight, resolveAll: resolveAllHighlight }

/** The micromark half. Inside a span, so emphasis resolves the highlights it
 *  holds; and an attention marker, so `**` beside `==` opens and closes as it
 *  does beside a word. */
export const highlightSyntax: Extension = {
  text: { [EQUALS]: highlight },
  insideSpan: { null: [highlight] },
  attentionMarkers: { null: [EQUALS] },
}

/** The tree half. A line ending inside a highlight is its text, as inside
 *  emphasis. */
export const highlightFromMarkdown: FromMarkdownExtension = {
  canContainEols: ["highlight"],
  enter: {
    highlight(this: CompileContext, token: FromMarkdownToken): undefined {
      this.enter({ type: "highlight", children: [] }, token)
    },
  },
  exit: {
    highlight(this: CompileContext, token: FromMarkdownToken): undefined {
      this.exit(token)
    },
  },
}
