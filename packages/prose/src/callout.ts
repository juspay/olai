/**
 * OBSIDIAN'S CALLOUT, read inside the parser: a block quote whose opening line
 * is `[!type]`, then an optional `+` or `-`, then an optional title.
 *
 *     > [!tip]- A title with **marks**
 *     > The body, any Markdown at all.
 *
 * THE QUOTE READS ITS OWN HEAD. The marker can only stand on a quote's first
 * line, so it is read where only that line is known: by the quote construct as
 * it opens, straight after its `>`, before anything of the line reaches the
 * quote's content. A `[!note]` on a later line, outside a quote, or in a code
 * block is the text it is, by the parser's own rule; so is `> [!]`. The title
 * is phrasing, read as a heading's words are.
 *
 * One node, `callout`, carrying the `kind` as written and the `fold` (`+` for
 * open, `-` for folded, `null` for neither), whose first child is the
 * `calloutTitle` — its words, empty when none were written — and whose other
 * children are the quote's body, parsed as the quote's body always was.
 *
 * {@link calloutFamily} says which of Obsidian's thirteen types, aliases
 * included, a kind names — in any capitals, and `note` for a kind it does not
 * know — and {@link calloutShown} the title drawn when none was written.
 */
import type { BlockContent, DefinitionContent, Parent, PhrasingContent } from "mdast"
import type { CompileContext, Extension as FromMarkdownExtension, Token as FromMarkdownToken } from "mdast-util-from-markdown"
import { blockQuote } from "micromark-core-commonmark"
import { factorySpace } from "micromark-factory-space"
import { markdownLineEnding, markdownSpace } from "micromark-util-character"
import type { Construct, Effects, Extension, State, TokenizeContext } from "micromark-util-types"

/** A callout's title line: the words written after its marker. */
export interface CalloutTitleNode extends Parent {
  readonly type: "calloutTitle"
  children: Array<PhrasingContent>
}

/** A callout as the tree holds it. */
export interface CalloutNode extends Parent {
  readonly type: "callout"
  /** The type as written between `[!` and `]`. */
  readonly kind: string
  /** `+` open and foldable, `-` folded, `null` not foldable. */
  readonly fold: "+" | "-" | null
  children: [CalloutTitleNode, ...Array<BlockContent | DefinitionContent>]
}

declare module "mdast" {
  interface BlockContentMap {
    callout: CalloutNode
  }
  interface RootContentMap {
    callout: CalloutNode
    calloutTitle: CalloutTitleNode
  }
}

declare module "micromark-util-types" {
  interface TokenTypeMap {
    calloutHead: "calloutHead"
    calloutMarker: "calloutMarker"
    calloutKind: "calloutKind"
    calloutFold: "calloutFold"
    calloutTitle: "calloutTitle"
  }
}

/** Obsidian's types, each with its aliases. */
const FAMILIES: Readonly<Record<string, ReadonlyArray<string>>> = {
  note: [],
  abstract: ["summary", "tldr"],
  info: [],
  todo: [],
  tip: ["hint", "important"],
  success: ["check", "done"],
  question: ["help", "faq"],
  warning: ["caution", "attention"],
  failure: ["fail", "missing"],
  danger: ["error"],
  bug: [],
  example: [],
  quote: ["cite"],
}

const FAMILY_OF: ReadonlyMap<string, string> = new Map(
  Object.entries(FAMILIES).flatMap(([family, aliases]) => [family, ...aliases].map((kind) => [kind, family] as const)),
)

/** The type a kind names, in any capitals; `note` for one Obsidian does not
 *  have. */
export const calloutFamily = (kind: string): string => FAMILY_OF.get(kind.toLowerCase()) ?? "note"

/** The title a callout with none written draws: its kind, capitalised as a
 *  word is (`[!NOTE]` draws `Note`). */
export const calloutShown = (kind: string): string => kind.charAt(0).toUpperCase() + kind.slice(1).toLowerCase()

const OPEN = 91
const CLOSE = 93
const BANG = 33
const PLUS = 43
const DASH = 45
const UNDERSCORE = 95

/** A letter, a digit, `-` or `_`: what a kind is spelled in. */
const kindCode = (code: number | null): boolean =>
  code !== null && (code === DASH || code === UNDERSCORE || (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122))

/** `[!kind]`, a fold, and a title, to the line's end. */
const head: Construct = {
  partial: true,
  tokenize(effects: Effects, ok: State, nok: State): State {
    let size = 0
    const bang: State = (code) => {
      if (code !== BANG) return nok(code)
      effects.consume(code)
      effects.exit("calloutMarker")
      effects.enter("calloutKind")
      return kind
    }
    const kind: State = (code) => {
      if (kindCode(code)) {
        size++
        effects.consume(code)
        return kind
      }
      if (code !== CLOSE || size === 0) return nok(code)
      effects.exit("calloutKind")
      effects.enter("calloutMarker")
      effects.consume(code)
      effects.exit("calloutMarker")
      return fold
    }
    const fold: State = (code) => {
      if (code === PLUS || code === DASH) {
        effects.enter("calloutFold")
        effects.consume(code)
        effects.exit("calloutFold")
        return before
      }
      return before(code)
    }
    const before: State = (code) => markdownSpace(code) ? factorySpace(effects, title, "whitespace")(code) : title(code)
    const title: State = (code) => {
      if (code === null || markdownLineEnding(code)) {
        effects.exit("calloutHead")
        return ok(code)
      }
      effects.enter("calloutTitle")
      effects.enter("chunkText", { contentType: "text" })
      return words(code)
    }
    const words: State = (code) => {
      if (code === null || markdownLineEnding(code)) {
        effects.exit("chunkText")
        effects.exit("calloutTitle")
        effects.exit("calloutHead")
        return ok(code)
      }
      effects.consume(code)
      return words
    }
    return (code) => {
      if (code !== OPEN) return nok(code)
      effects.enter("calloutHead")
      effects.enter("calloutMarker")
      effects.consume(code)
      return bang
    }
  },
}

/** The indent CommonMark lets a container's next line start with: up to a
 *  tab's width, unless indented code is switched off. */
export const indentOf = (self: TokenizeContext): number | undefined =>
  self.parser.constructs.disable.null?.includes("codeIndented") ? undefined : 4

/**
 * A quote's next line, as CommonMark goes on to it: an indent, then the quote
 * construct `quote` names, attempted again. Named rather than the construct
 * itself because the attempt asks for the construct the parser has switched
 * on — this one, or the bounded one around it (`./bounded.ts`).
 */
export const quoteContinuation = (quote: () => Construct): Construct => ({
  tokenize(this: TokenizeContext, effects: Effects, ok: State, nok: State): State {
    const next: State = (code) => effects.attempt(quote(), ok, nok)(code)
    return (code) => markdownSpace(code) ? factorySpace(effects, next, "linePrefix", indentOf(this))(code) : next(code)
  },
})

/** CommonMark's block quote, which reads a callout's head as it opens — and
 *  only then: a quote going on to its next line has opened already. */
export const calloutQuote: Construct = {
  ...blockQuote,
  name: "calloutQuote",
  tokenize(this: TokenizeContext, effects: Effects, ok: State, nok: State): State {
    if (this.containerState?.open === true) return blockQuote.tokenize.call(this, effects, ok, nok)
    const after: State = (code) => effects.attempt(head, ok, ok)(code)
    return blockQuote.tokenize.call(this, effects, after, nok)
  },
  continuation: quoteContinuation(() => calloutQuote),
}

/** The micromark half: the quote in place of CommonMark's. */
export const calloutSyntax: Extension = {
  disable: { null: ["blockQuote"] },
  document: { 62: calloutQuote },
}

/** The node a callout's head is building, while the head is read. */
const titleOf = (context: CompileContext): CalloutTitleNode & { kind?: string; fold?: "+" | "-" } =>
  context.stack[context.stack.length - 1] as CalloutTitleNode

/** The tree half: a quote whose first child is a head is a callout. */
export const calloutFromMarkdown: FromMarkdownExtension = {
  enter: {
    calloutHead(this: CompileContext, token: FromMarkdownToken): undefined {
      this.enter({ type: "calloutTitle", children: [] } as never, token)
    },
  },
  exit: {
    calloutKind(this: CompileContext, token: FromMarkdownToken): undefined {
      titleOf(this).kind = this.sliceSerialize(token)
    },
    calloutFold(this: CompileContext, token: FromMarkdownToken): undefined {
      titleOf(this).fold = this.sliceSerialize(token) as "+" | "-"
    },
    calloutHead(this: CompileContext, token: FromMarkdownToken): undefined {
      this.exit(token)
    },
    blockQuote(this: CompileContext, token: FromMarkdownToken): undefined {
      const quote = this.stack[this.stack.length - 1] as Parent & { type: string }
      const first = quote.children[0] as (CalloutTitleNode & { kind?: string; fold?: "+" | "-" }) | undefined
      if (first?.type === "calloutTitle") {
        const { kind = "", fold = null } = first
        delete first.kind
        delete first.fold
        Object.assign(quote, { type: "callout", kind, fold })
      }
      this.exit(token)
    },
  },
}
