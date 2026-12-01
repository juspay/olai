/**
 * The markdown machinery — and the one module of this app that is NOT in the
 * bundle the first paint waits for.
 *
 * Everything about the pipeline itself is here: the plugins, the order they run
 * in, the grammars a fence may name. ./render.ts is what CALLS it — the memo,
 * the ids, the tree walks — and it holds none of these imports, which is the
 * whole point. `unified` + remark + rehype + `highlight.js`'s common grammars
 * are ~390 KB of the client (~95 KB brotli), and an outline is titles,
 * checkboxes and badges: rows that need a markdown parser only when one of them
 * turns out to have markdown in it.
 *
 * So this file is a CHUNK of its own, and ./chunk.ts's `import("./pipeline.ts")`
 * is the whole of what asks for that: the bundler reads the specifier, splits
 * this graph out of the entry, and hashes it into the same immutable `/_olai/assets/`
 * dir (`pipeline-<hash>.js`). The specifier used to be a VARIABLE, deliberately,
 * to defeat a bundler that had splitting hardcoded off and would otherwise have
 * inlined this here — deferred in evaluation, identical on the wire. That is
 * `buildSurfaceClient`'s job now (kolu#2159), so the literal is what does the
 * work.
 *
 * The stages, and why each is where it is:
 *
 *   0. **as written** — nothing rewrites the text before the parse. A
 *      wikilink and an address holding a space are constructs OF the parser
 *      (`@olai/prose`'s `obsidian.ts`), so a `[[…]]` in a code span is text by
 *      the parser's own rule.
 *   1. **parse**, with GFM — `@olai/prose`'s `parse.ts`, the one parse this
 *      app makes. GFM is what brings footnotes (and tables, task lists and
 *      strikethrough) into the same dialect an agent and a reader already
 *      write.
 *
 *      **AND WITHOUT FRONTMATTER, deliberately.** A `---` block at the top of a
 *      `.md` is that FILE's own record and is kept off its page — but it is
 *      taken off by the caller that knows its source is a whole file
 *      (`@olai/format`'s `proseIn`, spent by the Markdown page,
 *      the journal row’s `browser/day/DayNote.tsx`), never here.
 *      `remark-frontmatter` in this pipeline was tried and is wrong for the
 *      reason the header above gives: this is ONE pipeline for every piece of
 *      markdown the app draws, and a plugin here changes the dialect for all
 *      four subjects. A NOTE is not a file — `@olai/prose`'s `read` reads a
 *      leading `---` in one as the thematic break markdown
 *      says it is — so hiding it here would have made a note's own words
 *      vanish off the screen while the index went on reading them. Two
 *      readings of one block, which is the thing that work exists to end.
 *   2. **to HTML**, with footnote ids left bare (`clobberPrefix: ""`). They are
 *      re-minted by ./render.ts against the block they are in, so a prefix here
 *      would only be a second one to strip.
 *   3. **anchor the headings** — an `id` per heading and a link beside it
 *      pointing at it, which is what makes a section a place a reader can jump
 *      to and hand to somebody else. Before the sanitiser, not after: the id is
 *      made out of a heading somebody WROTE, so what it produces is checked by
 *      the allowlist rather than trusted for having arrived late. ./anchors.ts
 *      is that decision.
 *   4. **sanitise**, which is what makes the result safe to hand to
 *      `innerHTML`: these files are written by people, by agents and by git
 *      merges, and a note is not a place a `<script>` may appear. The allowlist
 *      is ./sanitise.ts — the security boundary, in one file, with everything
 *      this app has ever added to it named there.
 *   5. **highlight**, and then ./render.ts's own walk. Highlighting runs AFTER
 *      the sanitiser deliberately: the `hljs-` spans are ours, produced from
 *      the code's own text, so they need no allowlist entry — while
 *      `language-…` on a `<code>`, which is the reader's, is on the sanitiser's
 *      default allowlist and survives to be read here. The highlighter is
 *      `rehype-highlight`, SHIPPED BY THIS SERVER: it is in `bun.lock`, so
 *      `bun.nix` fetches it into the Nix build, and no page ever asks a CDN for
 *      the code that renders someone's private outline. Being a second file on
 *      this server's own `/_olai/assets/` does not change that — it is the same
 *      origin, the same immutable pin, the same bytes CI built.
 *
 * The pipeline is built ONCE, when this module is evaluated — which is now the
 * moment the chunk lands rather than the moment the app starts.
 * `rehype-highlight` registers three dozen languages as it is attached, and a
 * pipeline rebuilt per note would pay for that on every row of every frame.
 */

import nix from "highlight.js/lib/languages/nix"
import { common } from "lowlight"
import type { Options as RemarkRehype } from "remark-rehype"
import { toString } from "mdast-util-to-string"
import rehypeAutolinkHeadings from "rehype-autolink-headings"
import rehypeHighlight from "rehype-highlight"
import rehypeSanitize from "rehype-sanitize"
import rehypeStringify from "rehype-stringify"
import remarkRehype, { defaultHandlers } from "remark-rehype"
import { unified } from "unified"
import { calloutFamily, type CalloutNode, calloutShown } from "@olai/prose/callout.ts"
import type { WikilinkNode } from "@olai/prose/obsidian.ts"
import { guarded, parse, type Refusal } from "@olai/prose/parse.ts"
import { sizedWords, sizeOf } from "@olai/prose/size.ts"
import { type Read, readTree } from "@olai/prose/read.ts"
import { type Part, partOf } from "@olai/prose/section.ts"
import type { Element, ElementContent, Root } from "hast"
import type { Nodes as MdastNodes, Root as MdastRoot } from "mdast"

import { AUTOLINK } from "./anchors.ts"
import { SANITISE } from "./sanitise.ts"
import { TESTID } from "./testids.ts"

/**
 * The grammars a fence may name: `lowlight`'s common set, plus Nix.
 *
 * Spelled out because the option REPLACES the default rather than adding to
 * it — `rehype-highlight` builds its lowlight from whatever `languages` says,
 * so `{ nix }` alone would be a client that had forgotten TypeScript.
 *
 * Nix is the one addition, and it is not a preference: this repository is
 * built and run through Nix, its own `docs/` are what `just serve` serves with
 * no arguments, and a ```nix fence there came out as grey text while the one
 * above it was coloured. An unregistered language is not an error — the block
 * is drawn as plain text, which is what ./render.test.ts pins — so this is the
 * difference between a fence that reads and one that merely survives.
 */
const languages = { ...common, nix }

/** One `mdast-util-to-hast` handler, as `remark-rehype` takes it. */
type Handler = NonNullable<NonNullable<RemarkRehype["handlers"]>["wikilink"]>

/**
 * A WIKILINK as the page first draws it: an `<a>` holding the words it shows,
 * and — on the element's `data`, which no attribute can spell and the
 * sanitiser carries through untouched — the name it looks up and, for an
 * embed, the size it asks for. Which page it opens depends on the directory,
 * so `./wikilinks.ts` draws that after the sanitiser, from this, in the
 * rewrite's walk and again in the page as files arrive. Only the parser's node
 * makes one, so nothing a note writes can.
 */
const wikilinkElement: Handler = (state, wikilink): Element => {
  const node = wikilink as WikilinkNode
  const size = node.embed ? sizeOf(node.alias) : undefined
  const element: Element = {
    type: "element",
    tagName: "a",
    properties: {},
    children: [{ type: "text", value: node.children[0].value }],
    data: {
      wikilink: {
        link: { target: node.target, fragments: node.fragments },
        embed: node.embed,
        ...(size === undefined ? {} : { size }),
      },
    },
  }
  state.patch(node, element)
  return element
}

/**
 * A STANDARD PICTURE with a size after its words' bar, `![the handle|100](…)`
 * or `![100](…)`, as Obsidian writes one: drawn with the words before the bar
 * as its alternative text, and the size on the element's `data`, which the
 * walk after the sanitiser writes as its width and height
 * (./rewrite/pictures.ts) when the picture is drawn at all.
 */
const sized = (drawn: Handler): Handler => (state, node, parent) => {
  const picture = node as Extract<MdastNodes, { type: "image" | "imageReference" }>
  const { words, size } = sizedWords(picture.alt ?? "")
  const result = drawn(state, { ...picture, alt: words } as never, parent)
  if (size === undefined || result === undefined || Array.isArray(result) || result.type !== "element") return result
  return { ...result, data: { ...result.data, pictureSize: size } }
}

/** A HIGHLIGHT, `==words==`, is a `<mark>` holding what it marks — the one
 *  tag this app adds to the sanitiser's list (./sanitise.ts), and with no
 *  attribute: a search's own hit is a `mark` too, and only its class, written
 *  after the sanitiser, tells the two apart. */
const highlightElement: Handler = (state, node): Element => {
  const element: Element = { type: "element", tagName: "mark", properties: {}, children: state.all(node) }
  state.patch(node, element)
  return state.applyData(node, element)
}

/** A COMMENT, `%%words%%`, is drawn as nothing — no element, no word. So is
 *  a BLOCK ID, `^fact1`: the block it names carries it as its element's id. */
const nothing: Handler = () => undefined

/** A CALLOUT is a box holding its title line and, when it has one, its body
 *  (./callouts.ts says what is drawn after the sanitiser). One that folds is a
 *  `<details>` titled by its `<summary>`. A callout with no title written
 *  draws its kind as one: `[!note]` is `Note`. */
const calloutElement: Handler = (state, callout): Element => {
  const node = callout as CalloutNode
  const [title, ...body] = node.children
  const folds = node.fold !== null
  const words: Array<ElementContent> = title.children.length === 0
    ? [{ type: "text", value: calloutShown(node.kind) }]
    : state.all(title)
  const children: Array<ElementContent> = [{ type: "element", tagName: folds ? "summary" : "div", properties: {}, children: words }]
  if (body.length > 0) {
    children.push({ type: "element", tagName: "div", properties: {}, children: state.wrap(state.all({ type: "blockquote", children: body }), true) })
  }
  const element: Element = {
    type: "element",
    tagName: folds ? "details" : "div",
    properties: {},
    children,
    data: { callout: { family: calloutFamily(node.kind), open: node.fold === "+" } },
  }
  state.patch(node, element)
  return state.applyData(node, element)
}

/** Everything after the parse: the tree `@olai/prose` made, turned into HTML,
 *  anchored, sanitised and highlighted. */
const rendering = unified()
  .use(remarkRehype, {
    clobberPrefix: "",
    handlers: {
      wikilink: wikilinkElement,
      highlight: highlightElement,
      comment: nothing,
      blockId: nothing,
      callout: calloutElement,
      image: sized(defaultHandlers.image),
      imageReference: sized(defaultHandlers.imageReference),
    },
  })
  .use(rehypeAutolinkHeadings, AUTOLINK)
  .use(rehypeSanitize, SANITISE)
  .use(rehypeHighlight, { detect: false, languages })
  .use(rehypeStringify)

/**
 * What the rest of the app is allowed to know about the pipeline: a source in
 * (twice — the tree it renders to, and the text it reads in it) and a tree
 * back out as HTML.
 *
 * Narrow on purpose. This is the shape ./chunk.ts hands out once the file has
 * arrived, so it is also the surface a test installs and the thing a reader
 * has to hold in mind to follow ./render.ts. A `Processor` with its own plugin
 * API would invite a second `.use()` somewhere else, and then the pipeline
 * would be built in two places again.
 */
export interface Pipeline {
  /** Source → the sanitised, highlighted HAST, before anything of ours has
   *  walked it. `inline` for a title, which is one line and has no blocks, so
   *  a block id in it is the text it is. */
  readonly treeOf: (source: string, inline: boolean) => Root
  /**
   * Source → THE TEXT MARKDOWN READS IN IT, which is not the text the render
   * draws and is the whole point: this is the same parse one step earlier,
   * before `remark-rehype` and the sanitiser have dropped anything of it.
   *
   * One caller, one question — ./title.ts asks how much text a title accounts
   * for, so it can tell a rendering that LOST words from one that never had
   * them. Raw HTML is the case that matters: `<Component>` is characters in
   * the source and nothing at all in the tree above, and the only way to know
   * that without re-implementing markdown is to ask markdown.
   *
   * SOURCE is in the name and stays there: ./anchors.ts's `textOf` is an
   * ELEMENT and the text it reads as, which is the drawn half of the very
   * comparison this is the other half of. ./title.ts renamed its own twin
   * (`renderedText`) for that reason; one word answering both sides of a
   * check is how the two get read as the same number.
   */
  readonly sourceTextOf: (source: string) => string
  /**
   * Whether a source is all comment (`%%…%%`): text its author hid whole,
   * which draws as nothing ON PURPOSE. ./title.ts asks, so a title that is
   * one comment is drawn empty rather than as its source — the fallback that
   * would put the hidden words on the row.
   */
  readonly hiddenWhole: (source: string) => boolean
  /** A tree that pipeline ran → the HTML string an element may be given. */
  readonly htmlOf: (tree: Root) => string
  /** What a note embed shows of a note's prose (`@olai/prose`'s
   *  `section.ts`): here because it reads the parse's positions, and the
   *  parser arrives with this file. */
  readonly partOf: (prose: string, fragments: ReadonlyArray<string>) => Part
  /** The ids of the blocks a text names, without their `^` — its reading's
   *  own list (`@olai/prose`'s `read.ts`), which a card asks before it starts
   *  at one. A text the parser could not read names none. */
  readonly blockIdsOf: (source: string) => ReadonlyArray<string>
}

/**
 * The page's tree of a source: the guarded parse (`@olai/prose`'s `parse.ts`),
 * each heading given the id `read` made for it — the one slug the face lists
 * too, numbered once — and the rest of the pipeline run over it. A text the
 * parser could not read is drawn as the words it is, with one sentence saying
 * why: the index read it as plain words too. A TITLE has no blocks to land
 * on, so a block id in one is drawn as the characters it is.
 */
export const treeOf = (source: string, inline: boolean): Root => {
  const parsed = guarded(source)
  if (parsed.refused !== undefined) return refusedTree(source, parsed.refused)
  headingIds(parsed.tree, readTree(parsed.tree))
  if (inline) blockIdsWritten(parsed.tree)
  return rendering.runSync(parsed.tree) as Root
}

/** Each block id of a tree as the text it was written as. */
const blockIdsWritten = (node: MdastNodes): void => {
  if (!("children" in node)) return
  node.children.forEach((child, at) => {
    if (child.type === "blockId") node.children[at] = { type: "text", value: `^${child.id}` }
    else blockIdsWritten(child)
  })
}

/** Each heading of a tree, in document order, given the slug its reading
 *  holds — the order `read` walks, so the two lists are one list. */
const headingIds = (tree: MdastRoot, said: Read): void => {
  let at = 0
  const visit = (node: MdastNodes): void => {
    if (node.type === "heading") {
      const slug = said.headings[at++]?.slug
      if (slug !== null && slug !== undefined) node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id: slug } }
    }
    if ("children" in node) for (const child of node.children) visit(child)
  }
  visit(tree)
}

declare module "hast" {
  interface RootData {
    /** The text could not be parsed and is drawn as the words it is
     *  (`refusedTree`): its reading holds no tags, so neither does its
     *  drawing (`./render.ts`). */
    refused?: boolean
  }
}

/** A refused text as the page draws it: its words, and the sentence. */
export const refusedTree = (source: string, refusal: Refusal): Root => ({
  type: "root",
  data: { refused: true },
  children: [
    { type: "element", tagName: "p", properties: { className: ["olai-refused"] }, children: [{ type: "text", value: source }] },
    {
      type: "element",
      tagName: "p",
      properties: { className: ["text-xs", "text-muted"], dataTestid: TESTID.refusedText },
      children: [{ type: "text", value: refusedSaying(refusal) }],
    },
  ],
})

/** What the page says under a text it could not format, one sentence for
 *  each way that happens. */
export const refusedSaying = (refusal: Refusal): string =>
  refusal.kind === "depth"
    ? "olai did not format this text: it nests deeper than olai's Markdown reader can follow."
    : `olai could not format this text: its Markdown reader failed on it (${String(refusal.cause)}).`

/**
 * `mdast-util-to-string`'s DEFAULTS are the two decisions this needs, which is
 * why they are not spelled: `includeHtml` keeps a raw `<Component>`'s
 * characters (the loss the caller is hunting), and `includeImageAlt` keeps a
 * picture's words (a title is phrasing only — ./inline.ts drops the picture
 * itself, so the alt would otherwise go quietly). It is remark's own utility,
 * already in the lockfile under `mdast-util-from-markdown` (which is how
 * `remark-parse` reads a document at all); the walk was written out here once
 * and was this function line for line. A refused text accounts for itself.
 */
export const sourceTextOf = (source: string): string => {
  const parsed = guarded(source)
  return parsed.refused === undefined ? toString(parsed.tree) : source
}

export const hiddenWhole = (source: string): boolean => {
  const parsed = guarded(source)
  if (parsed.refused !== undefined) return false
  const hidden = (node: MdastNodes): boolean =>
    node.type === "comment" ||
    (node.type === "text" && node.value.trim() === "") ||
    (node.type === "paragraph" && node.children.every(hidden))
  // A paragraph is never empty, so one that is all hidden holds a comment.
  return parsed.tree.children.length > 0 && parsed.tree.children.every(hidden)
}

export const htmlOf = (tree: Root): string => rendering.stringify(tree)

export { partOf }

export const blockIdsOf = (source: string): ReadonlyArray<string> => {
  const parsed = guarded(source)
  return parsed.refused === undefined ? readTree(parsed.tree).blockIds : []
}

/**
 * A node of the markdown tree BEFORE anything turns it into HTML — paragraphs,
 * list items, table cells, headings, as they were written.
 *
 * Structural rather than imported from `mdast` so that a reader outside this
 * package can hold the shape without that type package: what `remark-parse`
 * produces is assignable to it, and nothing here needs the full union.
 */
export interface MarkdownNode {
  readonly type: string
  readonly value?: string | undefined
  readonly url?: string | undefined
  readonly depth?: number | undefined
  /** A footnote reference's or definition's label, as `[^label]` spells it. */
  readonly identifier?: string | undefined
  readonly children?: ReadonlyArray<MarkdownNode> | undefined
  readonly position?: { readonly start: { readonly line: number } } | undefined
}

/**
 * The markdown tree of a source, in the dialect this app renders — GFM and
 * Obsidian's additions, the one parse every other reader here asks.
 *
 * It exists for `@olai/tests`' documentation lint, which measures the blocks,
 * cells and sentences of every page under `docs/`. Those pages are read in a
 * browser through THIS pipeline, so a lint with a parser of its own could
 * disagree with the screen about what a paragraph is and police a document
 * nobody reads.
 */
export const mdastOf = (source: string): MarkdownNode =>
  parse(source) as MarkdownNode
