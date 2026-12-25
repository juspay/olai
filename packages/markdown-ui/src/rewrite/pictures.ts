/**
 * A PICTURE IS A FILE IN THE SERVED DIRECTORY.
 *
 * `![](shot.png)` names a file beside the text that wrote it, and the browser
 * can only fetch a URL, so the relative path is resolved to the served file it
 * names and the picture is MARKED with that file ({@link PICTURE_FILE}). The
 * address it is fetched from is not written here: it is the file at the
 * revision it is at now, which only the page knows and which moves while the
 * HTML stands (`../Markdown.tsx` writes it, `@olai/surface` spells it). An
 * address in this string would be one the page cannot stand behind — fetched
 * as soon as the HTML lands, and again once the page knew the revision.
 *
 * Anything that is not a relative picture is not drawn AT ALL — no remote host
 * (a page that fetched one would tell a third party what someone is reading),
 * no `data:`, no absolute path. `@olai/format` decides what resolves; this SAYS
 * SO where the picture would have been when the answer is nothing, rather than
 * deleting the element, which is how a typo'd filename used to render as a page
 * with a hole in it.
 *
 * A wikilink's picture embed (`![[handle.png]]`) meets the same allowlist and
 * draws the same box when it finds nothing — through `../wikilinks.ts`, which
 * takes {@link undrawn} and the per-block count from here. And a picture whose
 * file does not arrive becomes that box on the page ({@link unfetched}), found
 * by the address it was written with, which every drawn picture carries as
 * {@link WRITTEN_SRC}.
 */
import { type Claims, pictureOf } from "@olai/format"
import { TESTID } from "@olai/markdown-ui/testids.ts"
import type { Element } from "hast"

import { BLOCK_ATTRIBUTE } from "./blocks.ts"

declare module "hast" {
  interface ElementData {
    /** The size a standard picture's words ask for after their bar
     *  (`![the handle|100](…)`), from the pipeline's handler. */
    pictureSize?: string
  }
}

/** What an undrawn picture looks like: a quiet inline box, in the same family
 *  as the app's other readouts. */
const UNDRAWN = "inline-block rounded border border-rule px-1.5 py-0.5 " +
  "font-mono text-xs text-muted"

/** The address a picture was WRITTEN with, as the markdown spelled it: on the
 *  box that says it was not drawn, and on every picture that was, so the page
 *  can say the same of one whose file does not arrive. */
export const WRITTEN_SRC = "data-src"

/** THE SERVED FILE a drawn picture resolved to, as a path of the directory —
 *  what the page turns into the address it fetches, at the file's revision
 *  (`../Markdown.tsx`). Written after the sanitiser, so no text can bring one
 *  in; a name of its own, because `data-src` and `data-file` are already other
 *  things' (the written address above, and the faces a fence or a pane draw). */
export const PICTURE_FILE = "data-picture-file"

/**
 * The box an undrawn picture is, as attributes and words — one shape for the
 * tree (here, and `../wikilinks.ts`'s embed) and for the page, which draws it
 * over a picture whose fetch failed (`../Markdown.tsx`).
 *
 * `src` is the address as written, because that is the string a reader has to
 * go and fix. None at all is TWO things this cannot tell apart: an `![]()`
 * with nothing in it, and an address the SANITISER already took away before
 * the walk ran (a `data:` URI is the one that reaches here that way — the
 * allowlist is the security boundary and runs first, which is the right order
 * and not something to work around). So the sentence covers both rather than
 * guessing at one, and no attribute holds prose in a slot every reader of the
 * DOM takes for a src.
 */
export const undrawn = (src: string): { readonly attributes: Readonly<Record<string, string>>; readonly text: string } => ({
  attributes: { class: UNDRAWN, "data-testid": TESTID.undrawnPicture, ...(src === "" ? {} : { [WRITTEN_SRC]: src }) },
  text: src === ""
    ? "this picture could not be drawn: its address was empty, or not one this page may fetch"
    : `this picture could not be drawn: ${src}`,
})

/**
 * A PICTURE WHOSE FILE DID NOT ARRIVE says so where it would have been, as
 * {@link undrawn} — named by the address it was written with. Whether a file
 * is there is only known when its fetch fails, so this is decided on the page,
 * and a redraw of the block is what tries again.
 *
 * A listener every block root carries (`../root.ts`), in the capture phase,
 * because `error` does not bubble; it goes with that element. It covers the
 * pictures that block's own HTML drew, and only those: a picture under a
 * fence's face (the placeholder `./blocks.ts` makes) is the face's, whatever
 * it carries, and a block drawn inside that face hears its own. A wikilink
 * embed keeps its marks, so the directory moving redraws it as a picture
 * again (`../wikilinks.ts`'s `applyWikilink`).
 */
export const unfetched = (event: Event): void => {
  const block = event.currentTarget
  const picture = event.target
  if (!(block instanceof HTMLElement) || !(picture instanceof HTMLImageElement)) return
  const src = picture.getAttribute(WRITTEN_SRC)
  const face = picture.closest(`[${BLOCK_ATTRIBUTE}]`)
  if (src === null || (face !== null && block.contains(face))) return
  const box = undrawn(src)
  const said = document.createElement("span")
  for (const [name, value] of Object.entries(box.attributes)) said.setAttribute(name, value)
  for (const { name, value } of picture.attributes) if (name.startsWith("data-wikilink")) said.setAttribute(name, value)
  said.textContent = box.text
  picture.replaceWith(said)
}

/** How many pictures this rendered block has drawn so far — the walk's own
 *  count, carried through it, because only the FIRST picture of a block is
 *  fetched eagerly (see below). */
export interface Pictures { drawn: number }

/** Whether an element is a picture this pass resolves — asked here, beside
 *  where its `loading` is decided, so the walk that finds it spells no
 *  picture of its own. */
export const isPicture = (element: Element): boolean => element.tagName === "img"

/**
 * Mark an `<img>` with the served file it draws — or, when nothing here
 * resolves, say so IN PLACE OF THE PICTURE.
 *
 * It used to be deleted, subtree and all, and that is the bug: `![](shot.pngg)`
 * and `![](sh0t.png)` are the ordinary way of getting a picture wrong, and what
 * they produced was a page with nothing on it where the picture was meant to
 * be. Nobody can debug a blank — not the person who wrote the typo, and not the
 * agent asked why its picture is missing.
 *
 * What is drawn is only a relative picture under the served root
 * ({@link pictureOf} owns that rule: `data:` and remote hosts are refused, and
 * an `.svg` is drawn in this same `<img>`, which does not run it). A refusal is
 * VISIBLE and names what it refused, which costs the reader nothing and tells
 * them everything. The name is the `src` the markdown wrote, because that is
 * the string a reader has to go and fix — never the resolved path, which is
 * ours.
 *
 * The element is REWRITTEN rather than replaced so the walk stays one pass over
 * one array: an `<img>` is void, so there is no subtree to carry. Its `src` is
 * taken away — the page writes the one it fetches ({@link PICTURE_FILE}).
 */
export const resolvePicture = (
  element: Element,
  claims: Claims | undefined,
  from: string,
  pictures: Pictures,
): void => {
  const { src: written, ...kept } = element.properties ?? {}
  const src = typeof written === "string" ? written : ""
  const picture = src === "" || claims === undefined ? null : pictureOf(claims, from, src)
  if (picture !== null) {
    // The size Obsidian writes after the words' bar: a width, or a width and
    // a height.
    const [width, height] = (element.data?.pictureSize ?? "").split("x")
    // Which ones wait, and the one that may not: {@link waits}.
    element.properties = { ...kept,
      [PICTURE_FILE]: picture, loading: waits(pictures) ? "lazy" : "eager", decoding: "async", [WRITTEN_SRC]: src,
      ...(width === undefined || width === "" ? {} : { width }),
      ...(height === undefined ? {} : { height }) }
    return
  }

  const box = undrawn(src)
  const { class: classes, ...attributes } = box.attributes
  element.tagName = "span"
  element.properties = { ...attributes, className: classes?.split(" ") ?? [] }
  element.children = [{ type: "text", value: box.text }]
}

/**
 * WHICH PICTURES WAIT, and the one that may not — counted here, so a `![](…)`
 * and a `![[…]]` embed share one count and one rule.
 *
 * A document is prose with pictures in it, and the pictures are the heaviest
 * thing on the page: a screenshot somebody saved at four thousand pixels wide
 * is megabytes, and a page of them is a reader spending their first second on
 * bytes for a figure they have not scrolled to. So every picture after the
 * first defers its own fetch until the reader comes near it. That is the
 * browser's answer rather than ours — one attribute, no observer, no scroll
 * handler, nothing to get wrong.
 *
 * THE FIRST ONE DOES NOT WAIT, and that exception is the whole decision.
 * Deferring the picture a page is largest-contentful-painted by is the one
 * mistake the priority guidance names outright: it takes an image the browser
 * would have fetched alongside the stylesheet and moves it behind layout. This
 * pass cannot see the fold — it is a string becoming a tree, with no viewport,
 * no fonts and no idea how much prose sits above any of it — but it can see
 * ORDER, and the only picture that can be the largest paint is the one no other
 * picture precedes. So the first is left eager and the browser's own
 * heuristics, which DO know where the fold is, get to decide what it costs.
 * SAID rather than omitted, because a default and a decision look identical in
 * the DOM and only one of them survives somebody editing this line.
 *
 * NO `fetchpriority`. `high` is for an image measured as the LCP, and a figure
 * halfway down `plan.md` is not that; `low` on the deferred ones would be this
 * file asking for them to arrive LATE once the reader is looking at them, which
 * is the opposite of what lazy is for.
 *
 * PER RENDERED BLOCK rather than per page, because a block is what this pass is
 * handed: a note under a row, an agent's reply and a document body are each
 * their own run (the id namespace is the same fact read another way), and each
 * is one thing a reader looks at at once.
 *
 * `decoding="async"` goes on all of them, here and on an embed: decoding is
 * main-thread work, and a four-thousand-pixel screenshot decoded synchronously
 * stalls the frame the prose around it would have painted in.
 */
export const waits = (pictures: Pictures): boolean => pictures.drawn++ !== 0
