/**
 * A LINK TO A FILE OF THE DIRECTORY IS A LINK TO THAT FILE'S PAGE.
 *
 * `[the deck](../projects/deck.md)` is how a vault of Markdown files points at
 * itself, and the browser would resolve it against whatever ROUTE the page is
 * at — which is the document's own directory by luck, and the wrong place on
 * `/d/<date>`, where a note is drawn under an address that is not a file at
 * all. So it is resolved beside the file the link was WRITTEN in (a relative
 * name, checked against the served directory and resolved beside the file that
 * wrote it — `@olai/format`'s `relativeTo` half) and spelled as this app's own
 * route for that file: a document, an outline (`[r](deep.olai#d1)` is that
 * outline's row), a picture. Nothing else is touched: a fragment stays a
 * fragment, a relative path to anything no kind claims is left exactly as
 * written, and a `http:`/`https:` link still goes where it says — in a new
 * tab, so clicking one cannot navigate this app away ({@link openExternal}).
 *
 * ## One answer, written in two places
 *
 * What a link CARRIES — where it opens, and, when the directory holds nothing
 * under it, the dead mark and the sentence it is named with — is
 * {@link linkDrawing}, and it is the only place any of that is spelled. Two
 * writers apply it:
 *
 *   - the tree, after the sanitiser ({@link resolveDocument}, and
 *     `../wikilinks.ts` for a `[[name]]`), which is what `renderMarkdown`
 *     returns;
 *   - the page ({@link applyLink}, and `../wikilinks.ts`'s `applyWikilink`),
 *     every time the directory's name index moves, so a file arriving or
 *     leaving heals or kills a link without the prose being rendered again and
 *     without a reader losing their selection.
 *
 * Both kinds can MOVE with the index. A wikilink finds its file by name, so
 * the index decides its whole drawing. A standard link is a path first, and
 * only when that path names no file is it a name (Obsidian writes
 * `[the plan](plan.md)` from any folder), so the index decides its dead mark
 * and, for that link, which file its name finds ({@link standardAim}).
 */
import {
  addressOf,
  type Claims,
  deadLinkSaid,
  landsOn,
  type Names,
  placeOf,
  printAddress,
  standardLanding,
} from "@olai/format"
import { cut } from "@olai/prose/cut.ts"
import type { Element } from "hast"

/** The class a link that finds nothing wears, which is what `../all.css`
 *  styles. One spelling: the tree writes it and the page toggles it. */
export const DEAD_LINK = "olai-dead-link"

/** WHERE A LINK GOES, for one membership: the page it opens, when there is one
 *  to open, and — when it finds nothing — the sentence it is named with. A
 *  standard link and a wikilink both answer in this shape, which is what lets
 *  one {@link linkDrawing} draw either. */
export interface Aim {
  readonly href?: string
  readonly dead?: string
}

/**
 * The attributes a link carries, from what it finds.
 *
 * `marks` are what the kind of link leaves for the page to find it by again —
 * the resolved path for a standard link, the name and fragments for a wikilink
 * — and they ride between the href and the dead mark so one shape serves both.
 *
 * THE WARNING GOES IN THE NAME, not on `title`. The authored title — the `"…"`
 * a writer put in their own `[x](y "…")` — stays exactly where markdown put it,
 * because that is the DOCUMENT's content and this pass is not its editor. What
 * this app has to SAY about the link is a different kind of thing, and `title`
 * was the wrong carrier for it twice over: it is drawn only under a pointer,
 * and a reader who never hovers is precisely the reader who most needs to be
 * told the target is not there. `<Tip>` cannot take it over either: a tip
 * renders the control it explains and measures its own first element child, and
 * these anchors are the sanitised HTML of somebody's document, written by
 * `innerHTML` and replaced wholesale on every render — wrapping each one would
 * mean a Solid root per link, minted and disposed inside an effect, which is a
 * second ownership tree for a tooltip.
 *
 * The name OPENS with the link's own words, and that is WCAG 2.5.3 (Label in
 * Name) rather than taste: a name that threw the visible text away would leave
 * somebody speaking "x" at a link their screen reader calls something else. The
 * authored title follows the words, because a reader who cannot see it is the
 * one who would otherwise never get it at all, and this app's sentence comes
 * last — the words, then the author's, then ours.
 */
export const linkDrawing = (
  aim: Aim,
  words: string,
  marks: Readonly<Record<string, string>> = {},
  authored = "",
): Readonly<Record<string, string>> => ({
  ...(aim.href === undefined ? {} : { href: aim.href }),
  ...marks,
  ...(aim.dead === undefined ? {} : {
    "data-dead": "true",
    "aria-label": [words, authored, aim.dead]
      .filter((part) => part !== "")
      .join(" — "),
    class: DEAD_LINK,
  }),
})

/** THE WORDS A LINK DRAWS, read off the tree rather than off the DOM, because
 *  the rewrite runs on the server where there is no DOM. It is what the name of
 *  a dead link has to open with (WCAG 2.5.3), and `mdast-util-to-string`'s
 *  hast sibling is not a dependency this package carries — the shape is five
 *  lines and a `text` node is the only one that holds any. */
export const textIn = (node: { readonly type: string; readonly value?: unknown; readonly children?: ReadonlyArray<unknown> }): string => {
  if (node.type === "text") return typeof node.value === "string" ? node.value : ""
  const children = node.children
  if (children === undefined) return ""
  return children.map((child) => textIn(child as Parameters<typeof textIn>[0])).join("")
}

/**
 * WHERE A STANDARD LINK TO A FILE GOES, for one membership — or `null` for a
 * link that is not to a file of the directory (a scheme, a fragment of this
 * page, a row by its id), which this leaves exactly as written.
 *
 * The file is the one the directory finds for it — the path as written beside
 * the file that wrote it, or, when that names nothing, the name it spells
 * (`@olai/format`'s `standardLanding`, which the index and the dead-link
 * reading ask too) — with the query it carried, and its fragment as that file
 * lands on it: a heading by the words written (`#Diet` is `#diet`), a block by
 * its `^id`, anything else as written (`landsOn`). With no name index in
 * hand, the path as written, judged neither way. A file no kind opens (a
 * `.txt`, a sound) has no page, and keeps the address as written — the one
 * answer the tree and the page both draw, since the page's writer takes away
 * an attribute its aim does not carry.
 *
 * THE DEAD DECISION is the reading's own (`standardLanding`), so a link is
 * dead for an agent exactly when it is drawn dead. Whether the directory
 * HOLDS a file under the path decides the dead mark and not the href:
 * `/<anything>.md` stays an address a person may type, because the page model
 * already has a screen that names a document it does not have, and a link
 * quietly left relative would send the reader somewhere with nothing to say at
 * all.
 */
const standardAim = (
  claims: Claims | undefined,
  names: Names | undefined,
  from: string,
  written: string,
): Aim | null => {
  const link = cut(written)
  const place = placeOf(from, link)
  if (place === null || place.kind !== "file") return null
  // One landing, asked once with the place in hand: where the link goes, and
  // whether it is dead.
  const landing = claims !== undefined && names !== undefined ? standardLanding(names, claims, from, link, place) : null
  const path = landing !== null && "found" in landing && landing.found.kind !== "node" ? landing.found.path : place.path
  const address = claims === undefined ? null : addressOf(claims, path, null)
  const at = claims === undefined ? place.fragment : landsOn(claims, path, place.fragment)
  return {
    href: address === null
      ? written
      : "/" + printAddress(address) + (place.query === null ? "" : `?${place.query}`) +
        (at === null ? "" : `#${at === place.fragment ? at : encodeURIComponent(at)}`),
    ...(landing === null || !("lookedFor" in landing)
      ? {}
      : { dead: deadLinkSaid({ kind: "path", resolved: landing.lookedFor, suggest: [] }) }),
  }
}

/**
 * A standard link in the TREE, aimed by {@link standardAim}.
 *
 * A link this leaves alone is a link that goes exactly where it says. There is
 * no allowlist to widen and no refusal to draw: the sanitiser has already run
 * (it is the security boundary, and it runs first), an `http:` link is somebody
 * pointing at the internet on purpose — {@link openExternal} is the tab that
 * click opens, not a rewrite of the address — and a relative path to something
 * no kind claims is not this app's to reinterpret.
 */
export const resolveDocument = (
  element: Element,
  claims: Claims | undefined,
  names: Names | undefined,
  from: string,
): void => {
  const written = element.properties?.["href"]
  if (typeof written !== "string") return
  const aim = standardAim(claims, names, from, written)
  if (aim === null) return
  const title = element.properties["title"]
  const authored = typeof title === "string" ? title : ""
  const { class: classes, ...attributes } = linkDrawing(
    aim,
    // Only a dead link is named after its words, and reading them is a walk
    // over the subtree.
    aim.dead === undefined ? "" : textIn(element).trim(),
    { "data-link-written": written, "data-link-title": authored },
    authored,
  )
  // The classes markdown and the sanitiser left stay; the dead one is added to
  // them, never written over them.
  const classed = element.properties["className"]
  element.properties = { ...element.properties, ...attributes,
    ...(classes === undefined ? {} : { className: [...(Array.isArray(classed) ? classed : []), ...classes.split(" ")] }) }
}

/** The attributes {@link applyLink} writes, so a link that no longer carries
 *  one takes it away. */
const MANAGED = ["href", "data-dead", "aria-label"]

/**
 * A standard link already on the page, brought in step with the directory it
 * now has — in place, so a reader's selection and the open folds around it
 * stay. The directory decides its dead mark and, for a link whose path names
 * no file as written, the file its name finds: a file arriving can heal it and
 * re-aim it, as one can a wikilink. The marks {@link resolveDocument} left are
 * what it reads: the href as WRITTEN, which with `from` is the whole question,
 * and the authored title, which the name says after the words and which this
 * must NOT restore onto `title` — markdown's own `title` attribute is in the
 * HTML already and is the document's, not ours. It takes the directory the
 * way `../wikilinks.ts`'s `applyWikilink` does, because both ask one question
 * of it.
 */
export const applyLink = (
  element: HTMLElement,
  claims: Claims | undefined,
  names: Names | undefined,
  from: string,
): void => {
  const written = element.dataset["linkWritten"]
  if (written === undefined) return
  const aim = standardAim(claims, names, from, written)
  if (aim === null) return
  const attributes = linkDrawing(
    aim,
    aim.dead === undefined ? "" : (element.textContent ?? "").trim(),
    {},
    element.dataset["linkTitle"] ?? "",
  )
  for (const key of MANAGED) if (!(key in attributes)) element.removeAttribute(key)
  for (const [key, value] of Object.entries(attributes)) {
    // The link keeps whatever classes the markdown and the sanitiser left it,
    // so the dead one is toggled rather than written over them.
    if (key === "class") continue
    if (element.getAttribute(key) !== value) element.setAttribute(key, value)
  }
  element.classList.toggle(DEAD_LINK, "class" in attributes)
}

/**
 * Send a cross-origin `http:`/`https:` link out of this tab.
 *
 * A click on one of these used to navigate the olai tab away: the href is a
 * real address the browser is happy to follow, and `../../router.tsx`'s
 * `followed` correctly declines it (`routeIn` claims only this app's pages).
 * The address is still the address — this pass does not rewrite it — but the
 * click must not be able to throw the app away. `noopener noreferrer` is the
 * pair that keeps the new tab from holding `window.opener` back at us.
 *
 * Written after the sanitiser, so a note cannot carry a `target` of its own
 * choosing and so a relative `.md` that {@link resolveDocument} has just
 * pointed at its own page is not stamped. Everything else — a fragment, a path
 * no kind claims, an app `<Link>` this walk never sees — is untouched.
 */
export const openExternal = (element: Element): void => {
  const href = element.properties?.["href"]
  if (typeof href !== "string" || !isHttp(href)) return
  element.properties = {
    ...element.properties,
    target: "_blank",
    rel: ["noopener", "noreferrer"],
  }
}

/** A fully-qualified `http:` or `https:` URL, and nothing else. A relative
 *  path, a fragment, `mailto:`, a protocol-relative `//host` — none of these
 *  leave the origin the way a pasted web address does, and none are stamped. */
const isHttp = (href: string): boolean => /^https?:\/\//i.test(href)
