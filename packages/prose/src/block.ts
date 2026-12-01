/**
 * OBSIDIAN'S BLOCK ID, `^fact1`, read inside the parser: the name a block is
 * given so a link can land on it, `[[Dog#^fact1]]`.
 *
 * An id is letters, digits and dashes after a `^`, standing where a word
 * starts — after a space, at a line's start — and ending its paragraph:
 *
 *   - `A paragraph. ^fact1` names that paragraph;
 *   - `- an item ^item-1` names the item, not the paragraph inside it;
 *   - `^the-list` on a line of its own, a block of its own, names the block
 *     above it — a list, a quote, a callout, a table, a fence — and is not
 *     drawn; with no block above it, it is the text it is.
 *
 * Anywhere else — `x^2`, `a ^ b`, `^word` in the middle of a line, a `^` in
 * code, a heading, a table cell or a callout's title — it is the characters it
 * is, by the parser's own rule.
 *
 * In the tree the id is a `blockId` node where it was written, which draws
 * nothing and holds no word, and the block it names carries the id in its
 * `data` — `blockId`, and `hProperties.id` as `^fact1`, the element id the
 * page lands on. A block's place in an address is `#^fact1`, which no
 * heading's can be: a slug never holds a `^` (`./slug.ts`).
 */
import type { Data, Node, Nodes, Parent } from "mdast"
import type { CompileContext, Extension as FromMarkdownExtension, Token as FromMarkdownToken } from "mdast-util-from-markdown"
import { markdownLineEndingOrSpace, markdownSpace } from "micromark-util-character"
import type { Construct, Effects, Extension, State, TokenizeContext } from "micromark-util-types"

/** A block id where it was written. */
export interface BlockIdNode extends Node {
  readonly type: "blockId"
  /** The name, without its `^`. */
  readonly id: string
}

declare module "mdast" {
  interface PhrasingContentMap {
    blockId: BlockIdNode
  }
  interface RootContentMap {
    blockId: BlockIdNode
  }
  interface Data {
    /** The id of the block this node is, without its `^` (`./block.ts`). */
    blockId?: string
  }
}

declare module "micromark-util-types" {
  interface TokenTypeMap {
    blockId: "blockId"
    blockIdMarker: "blockIdMarker"
    blockIdName: "blockIdName"
    blockIdSpace: "blockIdSpace"
  }
}

const CARET = 94
const DASH = 45

/** A letter, a digit or `-`: what an id is spelled in. */
const idCode = (code: number | null): boolean =>
  code !== null && (code === DASH || (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122))

/** `^name` where a word starts, then nothing but spaces to the end of the
 *  text it is in. */
const blockId: Construct = {
  name: "blockId",
  tokenize(this: TokenizeContext, effects: Effects, ok: State, nok: State): State {
    const previous = this.previous
    let size = 0
    const name: State = (code) => {
      if (idCode(code)) {
        size++
        effects.consume(code)
        return name
      }
      if (size === 0) return nok(code)
      effects.exit("blockIdName")
      return after(code)
    }
    // The spaces after the name are a token of their own: a construct only
    // ever consumes inside a token it has open, which micromark's
    // development build — the client's — checks.
    const after: State = (code) => {
      if (!markdownSpace(code)) return end(code)
      effects.enter("blockIdSpace")
      return space(code)
    }
    const space: State = (code) => {
      if (markdownSpace(code)) {
        effects.consume(code)
        return space
      }
      effects.exit("blockIdSpace")
      return end(code)
    }
    const end: State = (code) => {
      if (code !== null) return nok(code)
      effects.exit("blockId")
      return ok(code)
    }
    return (code) => {
      if (previous !== null && !markdownLineEndingOrSpace(previous)) return nok(code)
      effects.enter("blockId")
      effects.enter("blockIdMarker")
      effects.consume(code)
      effects.exit("blockIdMarker")
      effects.enter("blockIdName")
      return name
    }
  },
}

/** The micromark half. */
export const blockIdSyntax: Extension = {
  text: { [CARET]: blockId },
}

/** The id a node names, set on its `data`: `hProperties` is what
 *  `mdast-util-to-hast` writes onto the element the node becomes. */
const named = (node: Nodes, id: string): void => {
  const data = (node.data ?? {}) as Data & { readonly hProperties?: Readonly<Record<string, unknown>> }
  node.data = { ...data, blockId: id, hProperties: { ...data.hProperties, id: `^${id}` } } as Data
}

/** The `blockId` that ends `holder`, read where an id does not stand: the
 *  characters it is, joined to the text before it. */
const asText = (holder: Parent): void => {
  const node = holder.children.pop() as BlockIdNode
  const before = holder.children.at(-1)
  const written = `^${node.id}`
  if (before?.type === "text") Object.assign(before, { value: before.value + written })
  else holder.children.push({ type: "text", value: written, ...(node.position === undefined ? {} : { position: node.position }) } as never)
}

const top = (context: CompileContext, depth = 1): Nodes | undefined =>
  context.stack[context.stack.length - depth] as Nodes | undefined

/** The tree half: the node where it was written, and — once the tree is
 *  whole — the id on the block it names. Decided by a TRANSFORM over the
 *  finished tree rather than as each paragraph closes: a paragraph's exit
 *  belongs to GitHub's task list too (a task's `[x] ` comes off its words
 *  there), and a handler registered for it would take its place. */
export const blockIdFromMarkdown: FromMarkdownExtension = {
  enter: {
    blockId(this: CompileContext, token: FromMarkdownToken): undefined {
      this.enter({ type: "blockId", id: "" } as never, token)
    },
  },
  exit: {
    blockIdName(this: CompileContext, token: FromMarkdownToken): undefined {
      Object.assign(top(this) as Node, { id: this.sliceSerialize(token) })
    },
    blockId(this: CompileContext, token: FromMarkdownToken): undefined {
      this.exit(token)
      const holder = top(this)
      const last = holder !== undefined && "children" in holder ? holder.children.at(-1) : undefined
      if (holder !== undefined && holder.type !== "paragraph" && last?.type === "blockId") asText(holder as Parent)
    },
  },
  transforms: [(tree) => { nameBlocks(tree as Parent & Nodes) }],
}

/**
 * Each paragraph that ends in an id, in document order: its words name the
 * paragraph, or the item whose first words they are; an id on a line of its
 * own names the block above it and is not drawn — unless that block has an
 * id already, or there is none, and then it is the text it is.
 */
const nameBlocks = (parent: Parent & Nodes): void => {
  let at = 0
  while (at < parent.children.length) {
    const child = parent.children[at] as Nodes
    const last = child.type === "paragraph" ? child.children.at(-1) : undefined
    if (child.type === "paragraph" && last?.type === "blockId") {
      const id = (last as BlockIdNode).id
      const alone = child.children.every((one) => one.type === "blockId" || (one.type === "text" && one.value.trim() === ""))
      if (!alone) named(parent.type === "listItem" && at === 0 ? parent : child, id)
      else {
        const above = parent.children[at - 1] as Nodes | undefined
        if (above === undefined || above.data?.blockId !== undefined) asText(child)
        else {
          named(above, id)
          parent.children.splice(at, 1)
          continue
        }
      }
    }
    if ("children" in child) nameBlocks(child as Parent & Nodes)
    at++
  }
}
