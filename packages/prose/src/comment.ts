/**
 * OBSIDIAN'S COMMENT, `%%words%%`, read inside the parser — what an author
 * writes for themselves and nobody reads. It holds no words, no links, no
 * wikilinks, no tags and no headings, which is the rule an HTML comment
 * already has (`./read.ts`), and it is drawn as nothing.
 *
 * TWO CONSTRUCTS, one node, `comment`, which carries nothing at all — not
 * even its words, so no reader of the tree can find them by accident:
 *
 *   - IN A LINE, `before %%words%% after`: from a `%%` to the next `%%`, which
 *     may be on a later line of the same paragraph. An escaped `%`, a code
 *     span and a code block are text by the parser's own rule, as they are for
 *     a wikilink (`./obsidian.ts`).
 *   - AS A BLOCK, a line that opens with `%%` and the lines down to the next
 *     `%%`, whatever is between: blank lines, headings, lists, fences. Words
 *     after that closing `%%` are a paragraph of their own. A line that is
 *     only a comment is a block too, so it leaves no empty paragraph behind.
 *     A block starts wherever such a line stands, straight under a
 *     paragraph's line too, as a code fence does. A comment opening and
 *     closing on one line, with words after it or under a paragraph's line,
 *     is that line's: a paragraph holding a comment.
 *
 * NEVER CLOSED, only its two characters are text: everything after them
 * reads as it would without them. Obsidian hides everything after it
 * instead; here no text vanishes because a `%%` was mistyped.
 *
 * A BLOCK KNOWS AS IT OPENS THAT IT WILL CLOSE. It is concrete — what is
 * inside it opens no list and no quote — and a construct that ran concrete
 * and then gave way has kept the lines it crossed from every container, so
 * the list under an unclosed `%%` would read as a paragraph. So the parse
 * hands the block the text it is reading (`./parse.ts`, {@link commentBlocks})
 * and the block opens only when a `%%` follows. A block in a quote or an item
 * whose container ends before that `%%` still gives way at the container's
 * end, the one shape where a `- ` line inside it is read as words.
 *
 * Each construct reads a character once: a comment ends at the first `%%`
 * after its own, so the next one starts past it, and one that finds no close
 * has read to an end no later opener can read past again.
 */
import type { Node } from "mdast"
import type { CompileContext, Extension as FromMarkdownExtension, Token as FromMarkdownToken } from "mdast-util-from-markdown"
import { markdownLineEnding, markdownSpace } from "micromark-util-character"
import type { Construct, Effects, Extension, State, TokenizeContext } from "micromark-util-types"

/** A comment as the tree holds it: its place, and nothing else. */
export interface CommentNode extends Node {
  readonly type: "comment"
}

declare module "mdast" {
  interface PhrasingContentMap {
    comment: CommentNode
  }
  interface BlockContentMap {
    comment: CommentNode
  }
  interface RootContentMap {
    comment: CommentNode
  }
}

declare module "micromark-util-types" {
  interface TokenTypeMap {
    comment: "comment"
    commentMarker: "commentMarker"
    commentValue: "commentValue"
    commentSpace: "commentSpace"
    commentAfter: "commentAfter"
  }
}

const PERCENT = 37

/** The closing `%%`: tried at every `%` inside a comment. */
const closing: Construct = {
  partial: true,
  tokenize(effects: Effects, ok: State, nok: State): State {
    const second: State = (code) => {
      if (code !== PERCENT) return nok(code)
      effects.consume(code)
      effects.exit("commentMarker")
      return ok
    }
    return (code) => {
      effects.enter("commentMarker")
      effects.consume(code)
      return second
    }
  },
}

/** A line ending, and a next line that is not lazy — the container the
 *  comment opened in goes on. Only ever asked as a check. micromark's own,
 *  which `code-fenced.js` keeps to itself. */
const nonLazyLine: Construct = {
  partial: true,
  tokenize(this: TokenizeContext, effects: Effects, ok: State, nok: State): State {
    const self = this
    const lineStart: State = (code) => self.parser.lazy[self.now().line] ? nok(code) : ok(code)
    return (code) => {
      effects.enter("lineEnding")
      effects.consume(code)
      effects.exit("lineEnding")
      return lineStart
    }
  },
}

/**
 * The words of a comment, from after its opening `%%` to its closing one,
 * then `after`. A block's comment hands `crossed`, told of every line it
 * crosses: its line endings are a flow's, each checked for a container that
 * ended. A line's are its paragraph's own.
 */
const body = (effects: Effects, after: State, nok: State, crossed?: () => void): State => {
  let open = false
  const close = (): void => {
    if (open) effects.exit("commentValue")
    open = false
  }
  const inside: State = (code) => {
    if (code === null) return nok(code)
    if (markdownLineEnding(code)) {
      close()
      if (crossed !== undefined) return effects.check(nonLazyLine, lineEnding, nok)(code)
      return lineEnding(code)
    }
    if (code === PERCENT) {
      close()
      return effects.attempt(closing, after, value)(code)
    }
    return value(code)
  }
  const value: State = (code) => {
    if (!open) effects.enter("commentValue")
    open = true
    effects.consume(code)
    return inside
  }
  const lineEnding: State = (code) => {
    crossed?.()
    effects.enter("lineEnding")
    effects.consume(code)
    effects.exit("lineEnding")
    return inside
  }
  return inside
}

/** The opening `%%`, then `next`. */
const opening = (effects: Effects, next: State, nok: State): State => {
  const second: State = (code) => {
    if (code !== PERCENT) return nok(code)
    effects.consume(code)
    effects.exit("commentMarker")
    return next
  }
  return (code) => {
    effects.enter("comment")
    effects.enter("commentMarker")
    effects.consume(code)
    return second
  }
}

/** `%%words%%` in a line. */
const commentText: Construct = {
  name: "commentText",
  tokenize(effects: Effects, ok: State, nok: State): State {
    const done: State = (code) => {
      effects.exit("comment")
      return ok(code)
    }
    return opening(effects, body(effects, done, nok), nok)
  },
}

/** Whether a `%%` starts at or after an offset of the text being read. */
type ClosesAfter = (offset: number) => boolean

/** A block between a line that opens `%%` and the next `%%`, in a text whose
 *  closes `closesAfter` answers for. */
const commentFlow = (closesAfter: ClosesAfter): Construct => ({
  name: "commentFlow",
  // What is inside is no container's business: a `- ` in a comment opens no
  // list.
  concrete: true,
  tokenize(this: TokenizeContext, effects: Effects, ok: State, nok: State): State {
    const self = this
    let lines = 0
    const opened: State = (code) => {
      if (!closesAfter(self.now().offset)) return nok(code)
      return self.interrupt === true ? interrupting(code) : body(effects, closed, nok, () => lines++)(code)
    }
    // ASKED WHETHER IT ENDS THE PARAGRAPH ABOVE: it does, unless it closes on
    // the line it opened on, and that is all this line has to say.
    let open = false
    const interrupting: State = (code) => {
      if (code === null || markdownLineEnding(code)) {
        if (open) effects.exit("commentValue")
        effects.exit("comment")
        return ok(code)
      }
      if (code === PERCENT) {
        if (open) effects.exit("commentValue")
        open = false
        return effects.attempt(closing, nok, interruptingValue)(code)
      }
      return interruptingValue(code)
    }
    const interruptingValue: State = (code) => {
      if (!open) effects.enter("commentValue")
      open = true
      effects.consume(code)
      return interrupting
    }
    const closed: State = (code) => {
      if (!markdownSpace(code)) return end(code)
      effects.enter("commentSpace")
      return spaces(code)
    }
    const spaces: State = (code) => {
      if (markdownSpace(code)) {
        effects.consume(code)
        return spaces
      }
      effects.exit("commentSpace")
      return end(code)
    }
    const end: State = (code) => {
      if (code === null || markdownLineEnding(code)) {
        effects.exit("comment")
        return ok(code)
      }
      // Words after a comment on its own line: that line is a paragraph
      // holding the comment, which the line construct reads.
      if (lines === 0) return nok(code)
      effects.exit("comment")
      effects.enter("commentAfter")
      effects.enter("chunkText", { contentType: "text" })
      return rest(code)
    }
    const rest: State = (code) => {
      if (code === null || markdownLineEnding(code)) {
        effects.exit("chunkText")
        effects.exit("commentAfter")
        return ok(code)
      }
      effects.consume(code)
      return rest
    }
    return opening(effects, opened, nok)
  },
})

/** The micromark half every text shares: a comment in a line. */
export const commentSyntax: Extension = {
  text: { [PERCENT]: commentText },
}

/** The micromark half for one text: its block comments, which know where
 *  the text's last `%%` is. */
export const commentBlocks = (text: string): Extension => {
  const last = text.lastIndexOf("%%")
  return { flow: { [PERCENT]: commentFlow((offset) => last >= offset) } }
}

/** The tree half: one empty `comment` node per comment, and the words after a
 *  block comment's close as the paragraph they are. Its line endings are
 *  nobody's text. */
export const commentFromMarkdown: FromMarkdownExtension = {
  enter: {
    comment(this: CompileContext, token: FromMarkdownToken): undefined {
      this.enter({ type: "comment" }, token)
    },
    commentAfter(this: CompileContext, token: FromMarkdownToken): undefined {
      this.enter({ type: "paragraph", children: [] }, token)
    },
  },
  exit: {
    comment(this: CompileContext, token: FromMarkdownToken): undefined {
      this.exit(token)
    },
    commentAfter(this: CompileContext, token: FromMarkdownToken): undefined {
      this.exit(token)
    },
  },
}
