/**
 * Markdown, rendered.
 *
 * Markdown is interpreted only at view time; the text on disk stays verbatim,
 * so this is a pure function from a string in a file to HTML — no caching
 * layer on disk, no pre-rendered field in a record, nothing that could go
 * stale. One pipeline serves every piece of markdown this app draws: a node's
 * note, a whole `.md` document, what the agent says in the chat panel, and a
 * node's title (inline only — see {@link renderToTree} and
 * `./title.ts`). They are the same language — an agent writing a fenced diff
 * into the panel and a person writing one into a note are doing the same thing
 * — and a second pipeline for any of them would be a second dialect nobody
 * asked for.
 *
 * That pipeline is ./pipeline.ts, and it is NOT in the bundle an outline's
 * first paint waits for: this file holds the memo, the ids and the tree walks,
 * ./chunk.ts runs the machinery the first time something asks for it, and
 * every entry point below is written for the moment before it has arrived.
 * Which is why they are all guarded the same way — a caller reads ./chunk.ts's
 * `markdownReady()` inside its memo, draws the source (illegibly — see
 * ./Markdown.tsx) until it is true, and is re-run by that signal when it
 * turns. Calling one of these without having
 * asked is a throw (./chunk.ts says why), never a quiet empty string.
 *
 * `rewrite` (./rewrite.ts) is a walk over the finished tree rather than a
 * plugin, which is what lets the pipeline be built ONCE, when the chunk is
 * evaluated — `rehype-highlight` registers three dozen languages when it is
 * attached, and a pipeline rebuilt per note would pay for that on every row of
 * every frame.
 *
 * A rendering is therefore two things, and both come out of one run: the HTML,
 * and the heading tree it turned out to have ({@link Rendered}). A table of
 * contents is derived from the second at view time and stored nowhere.
 *
 * Titles take one extra step after the pipeline has run: {@link toInline}
 * unwraps every block to phrasing content, so a heading or a fence that a
 * person put in a title cannot break the row's baseline layout. Most titles
 * never get here at all — ./plain.ts answers the ones with no markdown in them
 * without waiting for anything, which is what keeps a tree of rows off this
 * path entirely.
 */
import { asking, noteAsked, tableOf, type ClaimKey, type Claims, type Names } from "@olai/format"
import { styleTags } from "./tags.ts"
import type { Element } from "hast"
import type { Root } from "hast"
import type { Part } from "@olai/prose/section.ts"

import { pipelineNow } from "./chunk.ts"
import { toInline } from "./inline.ts"
import type { Heading } from "./outline.ts"
import { rewrite } from "./rewrite.ts"

/** What one run of it produces: the HTML, and the headings that are in it.
 *  Not exported — the two entry points below hand out one half each, so
 *  nothing outside has to hold a pair to ask for either. */
interface Rendered {
  readonly html: string
  /** In document order, with the ids the page actually carries. */
  readonly headings: readonly Heading[]
}

/**
 * WHAT A DRAWING ASKED THE TABLE rides beside it: the cache is keyed by the
 * plain table (`tableOf`), whichever view a caller drew through, and a
 * drawing handed out from memory notes again what it read when it was made
 * (`noteAsked`) — so a reader that asks through a noting view is told the
 * same keys either way, and is woken when one of those answers moves
 * (juspay/olai#766).
 */
interface Remembered {
  readonly rendered: Rendered
  readonly asked: ReadonlySet<ClaimKey>
}

/**
 * Keyed by shape, the text, AND the file it is in: the file decides where a
 * relative picture points, and shape rides the key so a title that cached a
 * full document would not poison every later note of that text. The languages
 * a caller has a drawing for ride it too (`./rewrite/blocks.ts`), but only the
 * CACHE's key: the block's ids are minted from {@link keyFor} alone, so a page
 * that hands a fence to a drawing carries the same ids as one that does not.
 *
 * It earns its place at the two moments a row is rebuilt from scratch —
 * folding an ancestor and expanding it again, and every frame the live store
 * publishes. Both throw away the per-row memo and would otherwise re-run the
 * whole pipeline over text that has not changed.
 *
 * Capped rather than unbounded: an editing session rewrites notes, and every
 * intermediate version would otherwise be kept alive by its own rendering. The
 * cap is a whole-cache drop rather than an eviction policy — an LRU here would
 * be more machinery than the thing it manages.
 */
const renderings = new WeakMap<Claims, WeakMap<object, Map<string, Remembered>>>()
const CACHE_LIMIT = 512

const keyFor = (
  shape: "block" | "inline",
  from: string,
  source: string,
): string => `${shape}\n${from}\n${source}`

/**
 * WHAT A CALLER ASKS of a block's drawing beyond its text, which every entry
 * point below takes as one value:
 *
 *   - `fences`: the languages it has a drawing for — a fence in one is a
 *     placeholder holding its text (`./rewrite/blocks.ts`);
 *   - `tags`: draw the text's `#tags` and `@mentions` as a title's are
 *     (`./tags.ts`) — what a document and a row's note ask for, and an agent's
 *     answer does not;
 *   - `embeds`: a note embed alone on its line is a place for a drawing of
 *     that note (`./rewrite/embeds.ts`) — what a page that can draw one asks.
 *
 * Each rides the cache's key alone: a caller that asks for none shares the
 * rendering everyone else has.
 */
export interface Asked {
  readonly fences?: ReadonlySet<string>
  readonly tags?: boolean
  readonly embeds?: boolean
}

const NOTHING_ASKED: Asked = {}

const askedKey = (asked: Asked): string =>
  (asked.fences === undefined || asked.fences.size === 0 ? "" : `\n${[...asked.fences].sort().join(" ")}`) +
  (asked.tags === true ? "\ntagged" : "") +
  (asked.embeds === true ? "\nembeds" : "")

const renderingOf = (
  claims: Claims | undefined,
  source: string,
  from: string,
  shape: "block" | "inline",
  names?: Names,
  asked: Asked = NOTHING_ASKED,
): Rendered => {
  if (claims === undefined) return render(claims, source, from, shape, names, asked)
  const table = tableOf(claims)
  let revisions = renderings.get(table)
  if (revisions === undefined) {
    revisions = new WeakMap()
    renderings.set(table, revisions)
  }
  // The name index's identity scopes the cache; it must not move heading IDs.
  const namespace = names ?? table
  let rendered = revisions.get(namespace)
  if (rendered === undefined) {
    rendered = new Map()
    revisions.set(namespace, rendered)
  }
  const key = keyFor(shape, from, source) + askedKey(asked)
  const hit = rendered.get(key)
  if (hit !== undefined) {
    noteAsked(claims, hit.asked)
    return hit.rendered
  }

  const noting = asking(table)
  const result = render(noting.claims, source, from, shape, names, asked)
  noteAsked(claims, noting.asked)
  if (rendered.size >= CACHE_LIMIT) rendered.clear()
  rendered.set(key, { rendered: result, asked: noting.asked })
  return result
}

/** A block's HTML, with what the caller {@link Asked} for. */
export const renderMarkdown = (claims: Claims | undefined, source: string, from: string, names?: Names, asked: Asked = NOTHING_ASKED): string =>
  renderingOf(claims, source, from, "block", names, asked).html

/**
 * The same pipeline as {@link renderMarkdown}, forced down to phrasing content.
 *
 * A title is one line of a tree row (or a page heading): bold, links and code
 * are welcome; a heading, a list or a fence must not introduce a block that
 * would break that layout. The words of a block stay — a fence becomes its
 * inline `<code>`, a heading becomes its text — the boxes do not. See
 * ./inline.ts.
 */
export const renderInlineMarkdown = (claims: Claims | undefined, source: string, from: string): string =>
  renderingOf(claims, source, from, "inline").html

/**
 * The heading tree of the same rendering — what a table of contents is made of
 * (./outline.ts), and the ONLY thing needed to make one.
 *
 * A second entry point rather than a second return value, so the page that
 * wants a contents and the component that draws the body ask their own
 * questions and neither has to hold the other's answer. They still cost one
 * run between them: both go through the memo above, on the same key.
 */
export const outlineOf = (claims: Claims | undefined, source: string, from: string): readonly Heading[] =>
  renderingOf(claims, source, from, "block").headings

/**
 * The same rendering, for text that is still arriving — and deliberately not
 * cached, in either direction.
 *
 * An answer streaming out of an agent is a different string every time it
 * grows, so every intermediate prefix would take a slot and none would ever be
 * asked for again: the cache would fill with half sentences and evict the notes
 * it exists for. Reading it would be no use either, since a prefix arrives once.
 *
 * How OFTEN this may be called is the caller's to manage — `chat/Entry.tsx`
 * throttles, because how often a paragraph may be re-rendered is a question
 * about the panel rather than about markdown.
 */
export const renderStreaming = (claims: Claims | undefined, source: string, from: string): string =>
  // The same walk as {@link renderingOf}'s for "block", ids and all: footnote
  // ids are minted from the key {@link walked} derives, so a streamed answer
  // and its final render agree and no `href="#md-…-fn-1"` breaks when
  // streaming ends.
  render(claims, source, from, "block", undefined, NOTHING_ASKED).html

/**
 * The sanitised HAST for a source, before stringify.
 *
 * Titles need a further walk (style `#tags`, optionally unwrap anchors) that
 * cannot run on the finished string, so they build the tree once and finish
 * it themselves. Notes and documents stay on {@link renderMarkdown}.
 */
export const renderToTree = (
  claims: Claims | undefined,
  source: string,
  from: string,
  shape: "block" | "inline",
  names?: Names,
  asked: Asked = NOTHING_ASKED,
): Root => walked(claims, source, from, shape, names, asked).tree

/**
 * The text markdown reads in a source — the same reading {@link renderToTree}
 * renders, stopped one step earlier.
 *
 * ./title.ts is the caller and the loss check is the whole use: how much text
 * a title ACCOUNTS FOR is a question only the parser can answer, and a second
 * opinion about markdown — a regex over the source, say — is exactly what it
 * must not be. Both sides read the same string by construction, since the one
 * transform between what a person wrote and what is parsed lives behind the
 * pipeline's own door (./pipeline.ts).
 */
export const sourceText = (source: string): string =>
  pipelineNow().sourceTextOf(source)

/**
 * The id a rendered block ACTUALLY carries for a heading somebody named — the
 * translation between an address's fragment and the DOM.
 *
 * They are not the same string, and the difference is this module's own doing:
 * the pipeline gives `## Beds` the id `beds`, and then {@link rewrite}'s `mint`
 * moves every id into the block's namespace, so what is on the page is
 * `md-1f2e3d-beds`. That is not decoration — a page can hold a document, a note
 * per row and a day's own notes, and two of them opening `## Shape` would
 * otherwise answer for each other.
 *
 * Which leaves an address written by a person — `notes/beds.md#beds`, a link in
 * somebody's saved page, a URL a reader sent — naming the id the MARKDOWN has
 * rather than the id the PAGE has. This is the one function that knows both,
 * and it belongs here for that reason: the namespace is derived from the same
 * key the render is cached under, so a caller cannot compute it and this cannot
 * disagree with what was drawn.
 *
 * A STRING rather than a lookup, so it is honest about what it does not know:
 * whether the page has that heading at all is a question for the DOM, and the
 * caller that asks is the one that can also decide what to do when the answer
 * is no (the current kind row’s page stays mounted, which is what a browser
 * does with a fragment naming nothing).
 */
export const landingId = (source: string, from: string, at: string): string =>
  `${idsFor(keyFor("block", from, source))}-${at}`

/** Stringify a tree the pipeline already ran — titles finish their own walk. */
export const hastToHtml = (tree: Root): string => pipelineNow().htmlOf(tree)

/** What a note embed shows of a note's prose: all of it, the part under the
 *  heading or the block its last `#` part names, or that it names nothing
 *  there (`@olai/prose`'s `section.ts`). Asked, like the rest, once the
 *  renderer is here. */
export const notePart = (prose: string, fragments: ReadonlyArray<string>): Part =>
  pipelineNow().partOf(prose, fragments)

/** The ids of the blocks a text names, without their `^` — its reading's own
 *  list. Asked once the renderer is here. */
export const blockIdsIn = (source: string): ReadonlyArray<string> => pipelineNow().blockIdsOf(source)

const render = (
  claims: Claims | undefined,
  source: string,
  from: string,
  shape: "block" | "inline",
  names: Names | undefined,
  asked: Asked,
): Rendered => {
  const { tree, headings } = walked(claims, source, from, shape, names, asked)
  return { html: pipelineNow().htmlOf(tree), headings }
}

/** ONE RUN OF THE WALK, for both entry points: the pipeline's tree, cut down
 *  to phrasing content for a title, then {@link rewrite}'s walk over it, its
 *  ids minted from the one key a block's rendering is known by — and, for a
 *  caller that asks, its tags drawn as pills, by the split a title's are
 *  (`./tags.ts`'s `styleTags`: not in code, not in a link). */
const walked = (
  claims: Claims | undefined,
  source: string,
  from: string,
  shape: "block" | "inline",
  names: Names | undefined,
  asked: Asked,
): { readonly tree: Root; readonly headings: readonly Heading[] } => {
  const tree = pipelineNow().treeOf(source, shape === "inline")
  if (shape === "inline") toInline(tree)
  const headings = rewrite(tree, {
    claims, from, ids: idsFor(keyFor(shape, from, source)), inline: shape === "inline",
    ...(names === undefined ? {} : { names }),
    ...(asked.fences === undefined ? {} : { fences: asked.fences }),
    ...(asked.embeds === true ? { embeds: true } : {}),
  })
  // A text the parser refused holds no tags, as its reading says; drawn as
  // its words, it draws none either.
  if (asked.tags === true && tree.data?.refused !== true) styleTags(tree)
  return { tree, headings }
}

/**
 * This block's id namespace, from the block itself.
 *
 * Derived rather than counted, so the same note draws the same ids on every
 * render: a frame from the live store re-renders a page, and ids that moved
 * would break every footnote link the reader had just clicked. Two DIFFERENT
 * notes get different namespaces, which is the collision that matters. Two
 * identical ones get the same — and they are the same text, so a footnote link
 * that lands in the first says exactly what the second's would have said.
 *
 * FNV-1a, because the only property needed is "different inputs, different
 * strings, cheaply". Nothing here is security, and the sanitiser is not
 * relying on it.
 */
const idsFor = (key: string): string => {
  let hash = 0x811c9dc5
  for (let at = 0; at < key.length; at++) {
    hash ^= key.charCodeAt(at)
    hash = Math.imul(hash, 0x01000193)
  }
  return `md-${(hash >>> 0).toString(36)}`
}

/** Render a source-line landing through the existing parsed tree and highlight walk.
 * No shared cache retains a page's query or highlights. */
export const renderLineLanding = (claims: Claims | undefined, source: string, from: string, line: number, needles: ReadonlyArray<string>, names?: Names, asked: Asked = NOTHING_ASKED): string => {
  const tree = renderToTree(claims, source, from, "block", names, asked)
  if (line < 1 || line > source.split("\n").length) return hastToHtml(tree)
  const lines = source.split("\n")
  const blocks = new Set(["p", "pre", "li", "ul", "ol", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6", "table", "tr", "hr"])
  const candidates: Array<{ element: Element; start: number; end: number; depth: number }> = []
  const walk = (parent: Root | Element, depth: number): void => {
    for (const child of parent.children) {
      if (child.type !== "element") continue
      if (blocks.has(child.tagName) && child.position !== undefined) {
        let start = child.position.start.line
        let end = child.position.end.line
        if (child.tagName === "pre" && /^\s*(?:>\s*)*(```|~~~)/.test(lines[start - 1] ?? "")) { start++; end-- }
        candidates.push({ element: child, start, end, depth })
      }
      walk(child, depth + 1)
    }
  }
  walk(tree, 0)
  const unmapped = (lines[line - 1]?.trim() ?? "") === "" || /^\s*(?:>\s*)*(```|~~~)/.test(lines[line - 1] ?? "")
  const containing = unmapped ? [] : candidates.filter(block => block.start <= line && block.end >= line)
  containing.sort((a, b) => b.depth - a.depth)
  const before = candidates.filter(block => block.end < line)
  before.sort((a, b) => b.end - a.end || b.depth - a.depth)
  const selected = (containing[0] ?? before[0])?.element
  if (selected !== undefined) {
    selected.properties.dataSearchLanding = "true"
    styleTags(selected, needles)
  }
  return hastToHtml(tree)
}
