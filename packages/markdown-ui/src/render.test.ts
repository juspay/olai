/**
 * What the pipeline promises, as HTML.
 *
 * These are the features a document leans on — fenced code, footnotes, a
 * relative picture — plus the one thing every markdown renderer has to be held
 * to, which is what it refuses. The e2e suite proves the same things reach a
 * browser; this is where the shape of the output is pinned down cheaply.
 *
 * Titles use the same pipeline forced to phrasing content only: those tests
 * live at the bottom, because "inline-only" is a discipline of its own and a
 * block that escaped into a title would break every row that drew it.
 *
 * The pipeline is a chunk the browser fetches (./chunk.ts), and there is no
 * shell here to read its URL from — so this file imports the same module the
 * browser ends up with and installs it, which is what keeps these tests tests
 * of the thing that ships. What the page does BEFORE it arrives is a question
 * about a page, and is answered in the browser suite
 * (`packages/plugins/markdown/e2e/features/markdown_arrives.feature`).
 */
import { asking, claims, matterTagParts, namesOf, type Names } from "@olai/format"
import { escapeHtml, taggedHtml, tagPartsHtml } from "./tags.ts"
import { TEST_CLAIMS } from "@olai/format/testlib"
import { TESTID } from "@olai/markdown-ui/testids.ts"
import { expect, test, spyOn } from "bun:test"

import { installPipeline } from "./chunk.ts"
import * as pipeline from "./pipeline.ts"
import {
  blockIdsIn,
  outlineOf,
  renderInlineMarkdown,
  renderMarkdown,
  landingId,
  renderStreaming,
} from "./render.ts"
import { PICTURE_FILE } from "./rewrite/pictures.ts"
import type { TitleRender } from "./title.ts"
import { renderTitle } from "./title.ts"


installPipeline(pipeline)

const NOTE = "house.olai"

test("a fenced block is highlighted, in classes rather than colours", () => {
  const html = renderMarkdown(TEST_CLAIMS, "```ts\nconst a = 1\n```\n", NOTE)
  expect(html).toContain(`<code class="hljs language-ts">`)
  expect(html).toContain(`<span class="hljs-keyword">const</span>`)
})

// Nix is registered ON TOP of lowlight's common set rather than instead of it
// (render.ts says why). Only the addition needs its own test: the test above
// is a `ts` fence, which is IN that common set, so a `languages` option that
// stopped spreading it fails there first.
test("a nix fence is highlighted", () => {
  const html = renderMarkdown(TEST_CLAIMS, "```nix\npkgs.mkShell { name = \"olai\"; }\n```\n", NOTE)
  expect(html).toContain(`<code class="hljs language-nix">`)
  expect(html).toContain(`<span class="hljs-string">"olai"</span>`)
})

// An unknown language is not an error and not a reason to lose the block: it
// is drawn as what it is, plain text.
test("a fence in a language nobody registered is left alone", () => {
  const html = renderMarkdown(TEST_CLAIMS, "```klingon\nnuqneH\n```\n", NOTE)
  expect(html).toContain("nuqneH")
  expect(html).not.toContain("hljs-")
})

// A task list is checkboxes, and a plain item beside them is still a bullet.
// The browser suite is what sees that the checkbox replaced the marker; this
// pins that the pipeline still emitted the inputs.
test("a task list is checkboxes, and a plain item beside them is still a bullet", () => {
  const html = renderMarkdown(TEST_CLAIMS, "- [x] done\n- [ ] not\n- plain\n", NOTE)
  expect(html).toContain(`<input type="checkbox" checked disabled>`)
  expect(html).toContain(`<input type="checkbox" disabled>`)
  expect(html).toContain("<li>plain</li>")
})

test("a footnote is a link to a note at the end", () => {
  const html = renderMarkdown(TEST_CLAIMS, "Cabinets[^1]\n\n[^1]: Walnut.\n", NOTE)
  expect(html).toContain("Walnut.")
  expect(html).toContain(`class="footnotes"`)
  // The link and the note it names agree, which is the whole of a footnote.
  const reference = /href="#([^"]+)"/.exec(html)?.[1]
  expect(reference).toBeDefined()
  expect(html).toContain(`id="${reference}"`)
})

// Every rendered block on a page mints its own ids, so two notes' footnotes
// cannot answer for each other — and the SAME text renders the same ids every
// time, because a live frame re-renders the page and links that moved would
// break under the reader's cursor.
test("footnote ids belong to the block, not to the parser", () => {
  const source = "Cabinets[^1]\n\n[^1]: Walnut.\n"
  const one = renderMarkdown(TEST_CLAIMS, source, "house.olai")
  const other = renderMarkdown(TEST_CLAIMS, source, "garden.olai")
  expect(one).not.toEqual(other)
  expect(renderMarkdown(TEST_CLAIMS, source, "house.olai")).toEqual(one)
  // Nothing is left with the parser's own bare `fn-1`.
  expect(one).not.toContain(`id="fn-1"`)
  expect(one).toMatch(/id="md-[a-z0-9]+-fn-1"/)
})

// A relative picture is a file in the served directory, resolved beside the
// text that named it and MARKED with that file. It carries no address: the
// page fetches the file at the revision it is at (`./Markdown.tsx`), and an
// address in the HTML would be fetched before the page knew which.
test("a relative picture is marked with the served file it resolves to, and carries no address", () => {
  const beside = renderMarkdown(TEST_CLAIMS, "![a](art/shot.png)", "notes/plan.md")
  expect(beside).toContain(`${PICTURE_FILE}="notes/art/shot.png"`)
  expect(beside).not.toMatch(/\ssrc=/)
  const above = renderMarkdown(TEST_CLAIMS, "![a](../shot.png)", "notes/plan.md")
  expect(above).toContain(`${PICTURE_FILE}="shot.png"`)
  expect(above).not.toMatch(/\ssrc=/)
})

// …and the one after it waits for the reader. ORDER is the whole rule: this
// pass has no viewport to measure a fold against, so the only picture it can
// refuse to defer is the one no other picture precedes — deferring THAT is
// deferring whatever the page is painted by. A picture that is not drawn is
// not counted either, which is why the second one here is still the eager one.
test("the first picture of a block is fetched at once and the rest wait", () => {
  const html = renderMarkdown(TEST_CLAIMS, "![a](art/shot.png)\n\n![b](../shot.png)\n", "notes/plan.md")
  expect(html).toContain(`<img alt="a" ${PICTURE_FILE}="notes/art/shot.png" loading="eager" decoding="async" data-src="art/shot.png">`)
  expect(html).toContain(`<img alt="b" ${PICTURE_FILE}="shot.png" loading="lazy" decoding="async" data-src="../shot.png">`)
  const after = renderMarkdown(TEST_CLAIMS, "![a](shot.pngg)\n\n![b](art/shot.png)\n", "notes/plan.md")
  expect(after).toContain(`loading="eager"`)
  expect(after).not.toContain(`loading="lazy"`)
})

// An SVG is a picture markdown may draw: it reaches the page only as an
// `<img>`, which will not run it, and the route answers its own response
// sandboxed. It carries the address it was written with, as every drawn
// picture does, so a page whose fetch of it fails can say which one.
test("an SVG beside the text is drawn from the media route", () => {
  const html = renderMarkdown(TEST_CLAIMS, "![a](logo.svg)", "notes/plan.md")
  expect(html).toContain(`${PICTURE_FILE}="notes/logo.svg"`)
  expect(html).toContain(`data-src="logo.svg"`)
  expect(html).not.toContain(TESTID.undrawnPicture)
})

// Anything else is not drawn AT ALL — a remote image would tell a third party
// what someone is reading, and the rest are ways of drawing something that is
// not a file in this directory.
test("a picture this app will not fetch is not drawn", () => {
  for (const src of ["https://example.com/a.png", "data:image/png;base64,AA", "/a.png"]) {
    expect(renderMarkdown(TEST_CLAIMS, `![a](${src})`, NOTE)).not.toContain("<img")
  }
  // Not a picture, so not an image either, whatever the route would say.
  expect(renderMarkdown(TEST_CLAIMS, "![a](notes.md)", NOTE)).not.toContain("<img")
})

// ...and it SAYS so where the picture would have been. Not drawing it is the
// rule; deleting the element was the bug — a name this app will not resolve
// came out as a page with a hole in it, which nothing and nobody can debug.
// (A name that RESOLVES to a file that is not there is a different case: it
// points at `/media/…`, and the page draws this same box when the fetch fails,
// which is a browser's to prove — `documents.feature`.)
test("a picture that is not drawn says so, and names what it was", () => {
  const html = renderMarkdown(TEST_CLAIMS, "![a](shot.pngg)", NOTE)
  expect(html).toContain(`data-testid="${TESTID.undrawnPicture}"`)
  expect(html).toContain("this picture could not be drawn: shot.pngg")
})

// The name is the one the MARKDOWN wrote, for every kind of refusal, because
// that is the string a reader has to go and fix.
test("every refused picture names the src that was written", () => {
  for (const src of ["https://example.com/a.png", "/a.png", "notes.md"]) {
    expect(renderMarkdown(TEST_CLAIMS, `![a](${src})`, NOTE))
      .toContain(`this picture could not be drawn: ${src}`)
  }
})

// ...except the one there is no longer a name for, and that is the ORDER
// working rather than a hole in it: the sanitiser is the security boundary and
// runs BEFORE this pass, so a `data:` src is gone by the time anything here
// could have quoted it. Same for an `![]()` with nothing in it. Both still say
// so — which is the whole point — in the one sentence that is true of both.
test("a picture whose address never reached us still says so", () => {
  for (const src of ["data:image/png;base64,AA", ""]) {
    const html = renderMarkdown(TEST_CLAIMS, `![a](${src})`, NOTE)
    expect(html).toContain(`data-testid="${TESTID.undrawnPicture}"`)
    expect(html).toContain("its address was empty, or not one this page may fetch")
  }
})

// ── links between documents ──────────────────────────────────────────────
//
// A vault of Markdown points at itself with plain relative paths, and the
// browser would resolve one against whatever ROUTE the page is at — the
// document's own directory on the document page by luck, and the wrong place on
// `/d/<date>`, where a day's note is drawn under an address that is not a file.
// So the link is resolved beside the file it was WRITTEN in, and spelled as
// this app's document route.

test("a relative link to a document points at that document's page", () => {
  expect(renderMarkdown(TEST_CLAIMS, "[the deck](../projects/deck.md)", "Daily/2026-08-12.md"))
    .toContain(`href="/projects/deck.md"`)
  expect(renderMarkdown(TEST_CLAIMS, "[palette](notes/palette.md)", "finishes.md"))
    .toContain(`href="/notes/palette.md"`)
})

// The base is the FILE, never the route. This is the same source rendered from
// two places, and the day page — where the note lives under `/d/2026-08-12` —
// is the one that used to be wrong.
test("a link in a note resolves beside the note, not beside the page", () => {
  const source = "[palette](palette.md)"
  expect(renderMarkdown(TEST_CLAIMS, source, "notes/2026-08-12.md"))
    .toContain(`href="/notes/palette.md"`)
  // The same link written in an OUTLINE resolves beside the outline.
  expect(renderMarkdown(TEST_CLAIMS, source, "house.olai")).toContain(`href="/palette.md"`)
})

// A fragment is two questions — which file, and where in it — so the path is
// resolved and the anchor is carried through exactly as written.
test("a document link keeps the fragment it was written with", () => {
  expect(renderMarkdown(TEST_CLAIMS, "[beds](garden.md#beds)", NOTE))
    .toContain(`href="/garden.md#beds"`)
})

// A filename with a space in it is still a document this vault can point at.
// The href is this app's document route, with the space encoded the way an
// address is printed.

test("a percent-encoded link to a spaced name points at that document's page", () => {
  expect(renderMarkdown(TEST_CLAIMS, "[the brief](the%20brief.md)", "finishes.md"))
    .toContain(`href="/the%20brief.md"`)
  expect(renderMarkdown(TEST_CLAIMS, "[the brief](../the%20brief.md)", "notes/palette.md"))
    .toContain(`href="/the%20brief.md"`)
  expect(renderMarkdown(TEST_CLAIMS, "[scope](the%20brief.md#scope)", NOTE))
    .toContain(`href="/the%20brief.md#scope"`)
})

test("an angle-bracketed link to a spaced name points at that document's page", () => {
  expect(renderMarkdown(TEST_CLAIMS, "[the brief](<the brief.md>)", "finishes.md"))
    .toContain(`href="/the%20brief.md"`)
  expect(renderMarkdown(TEST_CLAIMS, "[scope](<the brief.md#scope>)", NOTE))
    .toContain(`href="/the%20brief.md#scope"`)
})

test("a raw-space link to a spaced name points at that document's page", () => {
  expect(renderMarkdown(TEST_CLAIMS, "[the brief](the brief.md)", "finishes.md"))
    .toContain(`href="/the%20brief.md"`)
})

// Everything else goes where it says. There is no allowlist widened here and
// nothing refused: this pass narrows one shape of link and leaves the rest of
// the reader's markdown alone.
test("a link that is not a relative document is left exactly as written", () => {
  expect(renderMarkdown(TEST_CLAIMS, "[a](https://example.com/x.md)", NOTE))
    .toContain(`href="https://example.com/x.md"`)
  expect(renderMarkdown(TEST_CLAIMS, "[a](/finishes.md)", NOTE)).toContain(`href="/finishes.md"`)
  expect(renderMarkdown(TEST_CLAIMS, "[a](notes/rows.tsv)", NOTE)).toContain(`href="notes/rows.tsv"`)
})

// A link to an outline, or to one of its rows, is a link to that outline's
// page, resolved beside the file that wrote it like a link to a document — so
// it lands on the row from any page the note is drawn on, the row's own zoom
// page included, whose address is not a file.
test("a link to an outline, and to one of its rows, opens that page", () => {
  expect(renderMarkdown(TEST_CLAIMS, "[a](house.olai)", NOTE)).toContain(`href="/house.olai"`)
  expect(renderMarkdown(TEST_CLAIMS, "[r](deep.olai#d1)", "sub/other.olai")).toContain(`href="/sub/deep.olai#d1"`)
})

// A PICTURE IS A PAGE NOW, so a link to one is rewritten like a link to a
// document — same rule, unchanged, named by whatever a relative path resolves
// to (`@olai/format`'s `relativeTo`). The EMBED is untouched: `![](…)` still
// resolves through markdown's own picture rule and is still the picture of the
// served file, which the page fetches from the media route — the distinction
// this pair holds.
test("a relative link to a picture opens that picture's page", () => {
  expect(renderMarkdown(TEST_CLAIMS, "[a](art/handle.png)", NOTE)).toContain(`href="/art/handle.png"`)
  expect(renderMarkdown(TEST_CLAIMS, "![a](art/handle.png)", NOTE))
    .toContain(`<img alt="a" ${PICTURE_FILE}="art/handle.png"`)
})

// An http(s) address is still the address — the test above pins that — but
// the click must not be able to throw this tab away. Stamped here, after the
// sanitiser, so a note cannot carry a target of its own and a relative `.md`
// that just became a page address is not treated as something that leaves the app.
test("an external http(s) link opens in a new tab", () => {
  for (const href of ["https://example.com/x.md", "http://example.com/x.md"]) {
    const html = renderMarkdown(TEST_CLAIMS, `[a](${href})`, NOTE)
    expect(html).toContain(`href="${href}"`)
    expect(html).toContain(`target="_blank"`)
    expect(html).toContain(`rel="noopener noreferrer"`)
  }
})

test("a document link is not sent to a new tab", () => {
  const html = renderMarkdown(TEST_CLAIMS, "[the deck](../projects/deck.md)", "Daily/2026-08-12.md")
  expect(html).toContain(`href="/projects/deck.md"`)
  expect(html).not.toContain("target=")
  expect(html).not.toContain("rel=")
})

test("a fragment-only link is not sent to a new tab", () => {
  const html = renderMarkdown(TEST_CLAIMS, "[up](#top)\n\n# top\n", NOTE)
  expect(html).toMatch(/href="#md-[a-z0-9]+-top"/)
  expect(html).not.toContain("target=")
  expect(html).not.toContain("rel=")
})

// The two passes over one anchor stay in their lanes: a fragment-only link is
// the BLOCK's own business and is minted into this block's namespace, which is
// what keeps a footnote pointing at its own note.
test("a fragment-only link is still minted, not routed", () => {
  const html = renderMarkdown(TEST_CLAIMS, "[up](#top)\n\n# top\n", NOTE)
  expect(html).toMatch(/href="#md-[a-z0-9]+-top"/)
  expect(html).not.toContain("/projects/")
})

// ── footnotes, in a document as well as in a note ────────────────────────
//
// A document's own `#fragment` is a heading route (the test above's note has
// none), so a footnote's marker and its way back are asked of a DOCUMENT too:
// they are the handler's links between two places of this block, whatever
// the block is, and never a heading the author aimed at.
const DOCUMENT = "notes/beds.md"
const FOOTNOTED = "Brass[^b] and oak[^o], brass again[^b].\n\n## Beds\n\n[^b]: Brass note.\n[^o]: Oak note.\n"

test("in a document, a footnote's marker and its way back stay in the block", () => {
  const html = renderMarkdown(TEST_CLAIMS, FOOTNOTED, DOCUMENT)
  // Every marker's and way back's href, in document order.
  const hrefs = [...html.matchAll(/<a href="([^"]*)"[^>]*\bdata-footnote-(?:ref|backref)\b/g)].map((match) => match[1]!)
  // Three markers, and three ways back (the note cited twice has two).
  expect(hrefs).toHaveLength(6)
  for (const href of hrefs) {
    expect(href).toMatch(/^#md-[a-z0-9]+-/)
    expect(html).toContain(`id="${href.slice(1)}"`)
  }
  expect(html).not.toContain(`/${DOCUMENT}#fn`)
})

// The control beside it: a fragment the AUTHOR wrote is still a heading route
// in a document — including one that names no heading, whose card saying the
// heading is missing is the right answer for a link aimed at one.
test("a link the author aimed at a heading keeps its route", () => {
  const html = renderMarkdown(TEST_CLAIMS, "## Beds\n\n[x](#beds) and [y](#absent)\n", DOCUMENT)
  expect(html).toContain(`href="/${DOCUMENT}#beds"`)
  expect(html).toContain(`href="/${DOCUMENT}#absent"`)
})

// The handler's label over the notes is not a heading the author wrote: no
// line in the contents and no `#` anchor — and still the hidden `h2` a screen
// reader jumps to.
test("the footnotes' label is not one of the document's headings", () => {
  const source = "## Beds\n\nBrass[^b].\n\n[^b]: Brass note.\n"
  expect(outlineOf(TEST_CLAIMS, source, DOCUMENT).map((heading) => heading.text)).toEqual(["Beds"])
  const html = renderMarkdown(TEST_CLAIMS, source, DOCUMENT)
  const label = /<h2 class="sr-only" id="[^"]+">(.*?)<\/h2>/.exec(html)
  expect(label?.[1]).toBe("Footnotes")
})

// `aria-describedby` names an id, so it moves into the block's namespace with
// the id it names — or it describes the marker by nothing on the page.
test("a marker is described by an element that is on the page", () => {
  for (const from of [NOTE, DOCUMENT]) {
    const html = renderMarkdown(TEST_CLAIMS, FOOTNOTED, from)
    const label = /<h2 class="sr-only" id="([^"]+)"/.exec(html)?.[1]
    expect(label).toMatch(/^md-[a-z0-9]+-footnote-label$/)
    const described = [...html.matchAll(/data-footnote-ref aria-describedby="([^"]+)"/g)].map((match) => match[1])
    expect(described).toEqual([label, label, label])
  }
})

// ── heading anchors, and the contents derived from them ──────────────────
//
// The anchor is minted INSIDE the boundary (./anchors.ts), so what is pinned
// here is that it comes out the other side: an id, a href that names it, and
// a label a screen reader can use.
test("a heading carries an id and a link to it", () => {
  const html = renderMarkdown(TEST_CLAIMS, "## The sync loop\n", NOTE)
  const id = /<h2 id="([^"]+)"/.exec(html)?.[1]
  expect(id).toMatch(/^md-[a-z0-9]+-the-sync-loop$/)
  expect(html).toContain(`href="#${id}"`)
  // The label names the section: a page of anchors is a page of `#`s to
  // anyone reading by ear.
  expect(html).toContain("aria-label=\"Link to “The sync loop”\"")
})

// Every rendered block on a page mints its own, for the reason footnotes do:
// two notes both opening `## Shape` would otherwise answer for each other.
// (That the id is namespaced at all is the regex above; what is left to say is
// that the namespace is the BLOCK's.)
test("heading ids belong to the block, not to the parser", () => {
  const source = "## Shape\n"
  expect(renderMarkdown(TEST_CLAIMS, source, "house.olai")).not
    .toEqual(renderMarkdown(TEST_CLAIMS, source, "garden.olai"))
})

// The contents is derived from the RENDERING, so what it points at is what is
// on the page — the whole reason it is not parsed out of the source again.
test("the outline names the ids the page carries", () => {
  const source = "# Top\n\n## The `sync` loop\n\n### Deeper\n"
  const html = renderMarkdown(TEST_CLAIMS, source, NOTE)
  const headings = outlineOf(TEST_CLAIMS, source, NOTE)

  expect(headings.map((heading) => [heading.depth, heading.text]))
    .toEqual([[1, "Top"], [2, "The sync loop"], [3, "Deeper"]])
  for (const heading of headings) expect(html).toContain(`id="${heading.id}"`)
})

// The anchor is a CHILD of the heading, so the naive reading puts a hash on
// the end of every line of the contents.
test("the anchor is not part of the heading's text", () => {
  expect(outlineOf(TEST_CLAIMS, "## Shape\n", NOTE).map((heading) => heading.text)).toEqual(["Shape"])
})

// ONE RUN between the two entry points, which is the whole reason a contents
// costs nothing: the page asks for the outline and the component asks for the
// HTML, and neither is a second pass over the same text.
//
// Read off IDENTITY, because a second run is invisible in the output — it
// would produce an equal outline, one `Heading` object at a time. So: take the
// outline, render the body exactly as the page then does, and ask for the
// outline again. Same array means the body's render found the memo and did not
// replace it. Split `outlineOf` onto a parse of its own and this is red.
test("the outline and the body are one run, not two", () => {
  const source = "# Top\n\n## Shape\n\n### Deeper\n"
  const from = "one-run.md"

  const first = outlineOf(TEST_CLAIMS, source, from)
  renderMarkdown(TEST_CLAIMS, source, from)
  expect(outlineOf(TEST_CLAIMS, source, from)).toBe(first)

  // …and the other way round, since the page may ask in either order.
  const other = "other.md"
  renderMarkdown(TEST_CLAIMS, source, other)
  expect(outlineOf(TEST_CLAIMS, source, other)).toBe(outlineOf(TEST_CLAIMS, source, other))
})

// Nothing to choose between, and nothing to point at: neither is a contents.
test("a document with no headings has no outline", () => {
  expect(outlineOf(TEST_CLAIMS, "Just a paragraph.\n", NOTE)).toEqual([])
})

// The reason it is safe to hand this to `innerHTML`. These files are written
// by people, by agents and by git merges.
test("a script is not markdown", () => {
  const html = renderMarkdown(TEST_CLAIMS,
    `<script>alert(1)</script>\n\n[x](javascript:alert(1))\n`,
    NOTE,
  )
  expect(html).not.toContain("<script")
  expect(html).not.toContain("javascript:")
})

/**
 * The scheme quick capture writes, all the way through the pipeline.
 *
 * ./sanitise.test.ts holds the SCHEMA against upstream's; this holds the
 * OUTPUT, which is what a note in the inbox actually renders to — a link the
 * browser will hand to the OS, so pressing it opens Mail.app at the message
 * the capture came from. It was stripped before `message:` joined the href
 * protocols, which is the failure the two tests exist between them to keep
 * from coming back.
 *
 * The autolink spelling (`<…>`) is what a WRITER has to use for this scheme:
 * GFM's autolink literals do not cover `message:`, so a bare URL would have
 * been text either way. Nothing in olai composes one any more — the capture verb
 * grew a link field for the mail case and lost it again (a capture is a title
 * and a note now) — so this is the renderer's promise to whoever types one into
 * a note, which is exactly who the mail recipe in website/docs/running.md is.
 */
test("a captured mail's message: link survives, in a note and in a title", () => {
  const href = "message://%3Cabc123@mail.example%3E"
  expect(renderMarkdown(TEST_CLAIMS, `the thread about cabinets\n\n<${href}>\n`, NOTE))
    .toContain(`href="${href}"`)
  expect(renderInlineMarkdown(TEST_CLAIMS, `[the thread](${href})`, NOTE)).toContain(`href="${href}"`)
  // …and the sibling attribute did NOT come with it: nothing may FETCH one.
  expect(renderMarkdown(TEST_CLAIMS, `![x](${href})\n`, NOTE)).not.toContain(`src="${href}"`)
})

// ── inline (titles) ────────────────────────────────────────────────────

// Racket parity: a title is phrasing — bold, links, code — never a block.
test("inline markdown keeps bold, code and links", () => {
  const html = renderInlineMarkdown(TEST_CLAIMS,
    "**bold** and `code` and [a](https://example.com)",
    NOTE,
  )
  expect(html).toContain("<strong>bold</strong>")
  expect(html).toContain("<code>code</code>")
  expect(html).toContain(`href="https://example.com"`)
  expect(html).toContain(`target="_blank"`)
  expect(html).toContain(`rel="noopener noreferrer"`)
  // No wrapping paragraph: a title is not a document.
  expect(html).not.toContain("<p")
})

// The whole point of "inline-only": a title that contains block-level source
// must not produce block output that would break a tree row's layout. Words
// stay; boxes do not.
test("inline markdown unwraps blocks rather than drawing them", () => {
  // A heading: the `#` is markdown syntax, so the words remain without an h1.
  const heading = renderInlineMarkdown(TEST_CLAIMS, "# not a heading", NOTE)
  expect(heading).toContain("not a heading")
  expect(heading).not.toMatch(/<h[1-6]/)

  // A list: the item text stays, the list box does not.
  const list = renderInlineMarkdown(TEST_CLAIMS, "- nor a list", NOTE)
  expect(list).toContain("nor a list")
  expect(list).not.toContain("<ul")
  expect(list).not.toContain("<li")

  // A fence: the code stays as phrasing `<code>`, never a `<pre>` block.
  const fence = renderInlineMarkdown(TEST_CLAIMS, "```\nstill words\n```", NOTE)
  expect(fence).toContain("still words")
  expect(fence).not.toContain("<pre")
  expect(fence).toContain("<code")

  // Two paragraphs become one run of phrasing, with a space between.
  const paras = renderInlineMarkdown(TEST_CLAIMS, "foo\n\nbar", NOTE)
  expect(paras).toContain("foo")
  expect(paras).toContain("bar")
  expect(paras).not.toContain("<p")
  expect(paras.replace(/\s+/g, " ")).toMatch(/foo bar/)
})

// Same sanitiser: a title is not a place a script may appear either.
test("inline markdown is sanitised the same way", () => {
  const html = renderInlineMarkdown(TEST_CLAIMS,
    `<script>alert(1)</script> and [x](javascript:alert(1))`,
    NOTE,
  )
  expect(html).not.toContain("<script")
  expect(html).not.toContain("javascript:")
})

// A streamed answer and its final render must mint the same footnote ids —
// Markdown.tsx switches path the instant streaming ends.
test("streaming and final share a footnote id namespace", () => {
  const source = "Cabinets[^1]\n\n[^1]: Walnut.\n"
  const streamed = renderStreaming(TEST_CLAIMS, source, NOTE)
  const final = renderMarkdown(TEST_CLAIMS, source, NOTE)
  const id = /id="(md-[^"]+)"/.exec(final)?.[1]
  expect(id).toBeDefined()
  expect(streamed).toContain(`id="${id}"`)
  expect(streamed).toContain(`href="#${id}"`)
  expect(final).toContain(`href="#${id}"`)
})

// ── titles ─────────────────────────────────────────────────────────────

/** The HTML of a title's drawing.
 *
 * A drawing is HTML plus the rung of the ladder it came from (`waiting`), and
 * every case below has the pipeline installed at the top of this file — so
 * every one of them is a FINISHED answer and the rung is not what they are
 * about. What the page does with the third rung is a question about a page:
 * `packages/plugins/markdown/e2e/features/markdown_arrives.feature`. */
const titleHtml = (title: string, from: string, options?: TitleRender): string =>
  renderTitle(TEST_CLAIMS, title, from, options).html

// Tags are styled AFTER markdown, so a tag inside a construct does not split
// the construct across two parser runs.
test("a title keeps both markdown and its tags", () => {
  const html = titleHtml("**urgent** fix #home", NOTE)
  expect(html).toContain("<strong>urgent</strong>")
  expect(html).toContain(`data-testid="tag"`)
  expect(html).toContain("#home")
  expect(html).not.toContain("**")
})

// A title written as a heading draws its words; the heading's own `#` anchor
// would point at an id the title never carries, so it goes with the box.
test("a title written as a heading carries no anchor", () => {
  for (const html of [renderInlineMarkdown(TEST_CLAIMS, "# not a heading", NOTE), titleHtml("# not a heading", NOTE)]) {
    expect(html).toBe("not a heading")
  }
})

// The space before a tag must survive. Assert the literal gap into the tag
// span — not a slice that also covers the span's attributes (those always
// contain whitespace, so a vacuous /\s/ would pass on the regressed html).
test("a title keeps the space before a tag", () => {
  const html = titleHtml("kitchen remodel #home", NOTE)
  expect(html).toContain("remodel <span")
  expect(html).toContain(`data-testid="tag"`)
  expect(html).toContain("#home")
})

// Tag-inside-construct: the cases the pre-markdown split destroyed.
test("a tag inside bold stays bold", () => {
  const html = titleHtml("**urgent #home**", NOTE)
  expect(html).toContain("<strong>")
  expect(html).toContain(`data-testid="tag"`)
  expect(html).toContain("#home")
  expect(html).not.toContain("**")
  // The tag span sits inside the strong, not as a sibling of broken source.
  expect(html).toMatch(/<strong>[\s\S]*data-testid="tag"[\s\S]*<\/strong>/)
})

test("a tag inside code stays code, not a styled tag", () => {
  const html = titleHtml("`#home` config", NOTE)
  expect(html).toContain("<code>")
  expect(html).toContain("#home")
  // code subtrees are not walked for tags.
  expect(html).not.toContain(`data-testid="tag"`)
})

test("a link with a URL fragment is not shredded by the tag alphabet", () => {
  const html = titleHtml("see [spec](https://example.com/x#home)", NOTE)
  expect(html).toContain(`href="https://example.com/x#home"`)
  expect(html).toContain("spec")
  // The fragment is on the href, not a tag in the text.
  expect(html).not.toContain(`data-testid="tag"`)
  expect(html).not.toContain("[spec]")
})

test("a tag that is the link text stays a link, not a split", () => {
  const html = titleHtml("[#home](https://example.com)", NOTE)
  expect(html).toContain(`href="https://example.com"`)
  expect(html).toContain("#home")
  // Inside <a>, tags are not re-styled (skip a subtrees).
  expect(html).not.toContain(`data-testid="tag"`)
})

// Empty render of non-empty source → escaped source, never a blank row.
test("a title that the pipeline empties falls back to the escaped source", () => {
  for (const source of ["---", "***", "___", "<div>plan the trip</div>", "<!-- note -->"]) {
    const html = titleHtml(source, NOTE)
    expect(html.length).toBeGreaterThan(0)
    expect(html).not.toBe("")
  }
  // Raw HTML angle brackets must not open an element in the fallback.
  expect(titleHtml("<div>plan</div>", NOTE)).not.toContain("<div")
  expect(titleHtml("<div>plan</div>", NOTE)).toContain("plan")
})

// Partial loss: the pipeline kept some text but dropped a word inside raw
// HTML. Falling back only on full emptiness left a title that looked correct
// while being wrong — worse than the marks.
test("a title that loses words to raw HTML falls back to the escaped source", () => {
  const component = titleHtml("Use <Component> here", NOTE)
  expect(component).toContain("Component")
  expect(component).not.toContain("<Component")
  // Escaped, not the truncated "Use  here".
  expect(component).toContain("Use")
  expect(component).toContain("here")
  expect(component).toContain("&lt;")

  const algo = titleHtml("C++ <algorithm>", NOTE)
  expect(algo).toContain("algorithm")
  expect(algo).toContain("&lt;")
  // Must not be the truncated "C++ " with the word gone.
  expect(algo.replace(/&lt;|&gt;|&amp;|&quot;/g, "")).toContain("algorithm")
})

// Ordinary markdown still renders — the loss check must not fire on every title.
test("a normal markdown title does not fall back to escaped source", () => {
  const html = titleHtml("**urgent** fix #home", NOTE)
  expect(html).toContain("<strong>urgent</strong>")
  expect(html).toContain(`data-testid="tag"`)
  expect(html).not.toContain("**")
  expect(html).not.toContain("&lt;")
})

// ── what the loss check must NOT mistake for a loss ─────────────────────
//
// The check above compares what was drawn against the text the SOURCE accounts
// for, and that second number is markdown's own reading of the title
// (render.ts's `sourceText`, held against the drawn text by
// title.ts's `lostText`). It used to be a list of regexes — a small
// markdown dialect standing next to the real parser — and these are the titles
// it read wrong: every one of them rendered correctly and was then thrown away
// for its own escaped source.

// Nested emphasis is the shape that started it: `**b *c* d**` matches no
// bold rule whole, so the marks the inner run left behind stayed in the
// estimate, the estimate came out longer than the render, and the row drew
// `a **b *c* d** e` with a stray `*` in it.
test("nested emphasis renders rather than falling back to the source", () => {
  expect(titleHtml("a **b *c* d** e", NOTE)).toBe(
    "a <strong>b <em>c</em> d</strong> e",
  )
})

test("every nesting of the two emphasis marks renders", () => {
  expect(titleHtml("***x***", NOTE)).toBe("<em><strong>x</strong></em>")
  expect(titleHtml("**a *b* c**", NOTE)).toBe(
    "<strong>a <em>b</em> c</strong>",
  )
  expect(titleHtml("*a **b** c*", NOTE)).toBe("<em>a <strong>b</strong> c</em>")
  // The underscore spellings of the same three.
  expect(titleHtml("a __b _c_ d__ e", NOTE)).toBe(
    "a <strong>b <em>c</em> d</strong> e",
  )
  expect(titleHtml("___x___", NOTE)).toBe("<em><strong>x</strong></em>")
  expect(titleHtml("_a __b__ c_", NOTE)).toBe("<em>a <strong>b</strong> c</em>")
})

test("nested emphasis beside a tag keeps the emphasis and the pill", () => {
  const html = titleHtml("**a *b* c** #home", NOTE)
  expect(html).toContain("<strong>a <em>b</em> c</strong>")
  expect(html).toContain(`data-testid="tag"`)
  expect(html).toContain("#home")
  expect(html).not.toContain("**")
})

test("nested emphasis inside a link's text keeps the link", () => {
  const html = titleHtml("see [**a *b* c**](https://example.com/x)", NOTE)
  expect(html).toContain(`href="https://example.com/x"`)
  expect(html).toContain("<strong>a <em>b</em> c</strong>")
  expect(html).not.toContain("[**")
})

// A character reference is one character of text, and the source spells it in
// five. Counting the spelling made every `&amp;` a loss, and the row drew the
// fallback's re-escaped `&amp;amp;`.
test("a character reference is not read as lost text", () => {
  const html = titleHtml("Tom &amp; Jerry", NOTE)
  expect(html).not.toContain("amp;amp;")
  expect(html.replace(/&#x26;|&amp;/g, "&")).toBe("Tom & Jerry")
})

// Both readings of a title go through the one parse, which reads an address
// holding a space as one (`@olai/prose`'s `obsidian.ts`), so `(my file.md)` is
// a destination to the render and to the text the title accounts for alike.
test("a link whose destination holds a space still renders", () => {
  const html = titleHtml("see [the spec](my file.md)", NOTE)
  expect(html).toContain("the spec")
  expect(html).not.toContain("](")
})

// A CODE SPAN IS DRAWN AS WRITTEN. The address with a space used to be
// rewritten before the parse, which could not tell code from prose, so the
// span gained angle brackets it never held.
test("a link with a spaced address inside a code span is drawn as written", () => {
  const html = renderMarkdown(TEST_CLAIMS, "see `[the brief](the brief.md)`", "a.md")
  expect(html).toContain("<code>[the brief](the brief.md)</code>")
})

// Inside a Link (breadcrumb, see-ref): no nested <a>.
test("a title with links=false unwraps anchors", () => {
  const html = titleHtml("see [the spec](https://example.com/x)", NOTE, {
    links: false,
  })
  expect(html).toContain("the spec")
  expect(html).not.toContain("<a")
  expect(html).not.toContain("href=")
})

// A local picture is not phrasing for titles — it would grow the row — which
// makes such a title one that LOST words: ./inline.ts drops the picture and
// the `alt` goes with it, while the alt is text the source accounts for. So
// this is a fallback like the raw-HTML ones above, and it is pinned as the
// WHOLE string rather than "no <img>, and the word shot is in there
// somewhere": the accounting counts an image's alt (`mdast-util-to-string`'s
// `includeImageAlt`), and turning that off would draw a bare "shot" here and
// sail past the weaker assertion.
test("a picture in a title falls back to the escaped source", () => {
  const html = titleHtml("shot ![a](art/shot.png)", NOTE)
  expect(html).toBe("shot ![a](art/shot.png)")
  expect(html).not.toContain("<img")
})

test("a rendering cache belongs to its Claims snapshot, including withdrawal and return", () => {
  const source = "![shot](shot.png) [notes](notes.md)"
  const without = claims([...TEST_CLAIMS.byKind.values()].filter(claim => claim.kind !== "image" && claim.kind !== "markdown"))
  const before = renderMarkdown(TEST_CLAIMS, source, "Work.olai")
  expect(before).toContain(`${PICTURE_FILE}="shot.png"`)
  expect(before).toContain('href="/notes.md"')
  const off = renderMarkdown(without, source, "Work.olai")
  expect(off).not.toContain(PICTURE_FILE)
  expect(off).not.toContain('href="/notes.md"')
  expect(renderMarkdown(undefined, source, "Work.olai")).toBe(off)
  expect(renderMarkdown(TEST_CLAIMS, source, "Work.olai")).toBe(before)
})

test("served membership marks missing links and clears independently of the source cache", () => {
  const source = "[x](../gone%20away.md#scope)"
  const missing = renderMarkdown(TEST_CLAIMS, source, "notes/a.md", namesOf(TEST_CLAIMS, []))
  expect(missing).toContain("data-dead")
  expect(missing).toContain("link resolves to nothing served: gone away.md")
  expect(missing).toContain('href="/gone%20away.md#scope"')
  expect(renderMarkdown(TEST_CLAIMS, source, "notes/a.md", namesOf(TEST_CLAIMS, ["gone away.md"]))).not.toContain("data-dead")
  expect(renderMarkdown(TEST_CLAIMS, source, "notes/a.md")).not.toContain("data-dead")
})

test("membership revisions keep render caching and stable heading IDs", () => {
  const names = namesOf(TEST_CLAIMS, [])
  const membership = spyOn(names.served as Set<string>, "has")
  const source = '# Cache revision\n[x](cached-target.md "authored title")'
  const first = renderMarkdown(TEST_CLAIMS, source, "a.md", names)
  const initial = membership.mock.calls.length
  expect(initial).toBeGreaterThan(0)
  expect(renderMarkdown(TEST_CLAIMS, source, "a.md", names)).toBe(first)
  expect(membership.mock.calls.length).toBe(initial)
  expect(first).toContain("authored title — link resolves to nothing served")
  expect(first).toContain("olai-dead-link")
  expect(first).not.toContain('style="text-decoration')
  const next = renderMarkdown(TEST_CLAIMS, source, "a.md", namesOf(TEST_CLAIMS, ["cached-target.md"]))
  expect(next).not.toContain("data-dead")
  expect(next.match(/id="([^"]+)"/)?.[1]).toBe(first.match(/id="([^"]+)"/)?.[1])
})

test("membership withdrawal and reconnection cannot reuse a stale warning", () => {
  const source = "[x](fresh.md)"
  const missing = namesOf(TEST_CLAIMS, [])
  expect(renderMarkdown(TEST_CLAIMS, source, "a.md", missing)).toContain("data-dead")
  expect(renderMarkdown(TEST_CLAIMS, source, "a.md")).not.toContain("data-dead")
  expect(renderMarkdown(TEST_CLAIMS, source, "a.md", namesOf(TEST_CLAIMS, ["fresh.md"]))).not.toContain("data-dead")
  expect(renderMarkdown(TEST_CLAIMS, source, "a.md", missing)).toContain("data-dead")
})

// ── comments and highlights ────────────────────────────────────────────

/** The HTML a source draws, its heading anchors and ids left out. */
const drawn = (source: string): string =>
  renderMarkdown(TEST_CLAIMS, source, NOTE).replace(/<a [^>]*class="olai-md-anchor"[^>]*>.*?<\/a>/g, "").replace(/ id="[^"]*"/g, "")

test("a comment is not in the HTML at all, and the words around it are", () => {
  expect(drawn("before %%words%% after")).toBe("<p>before  after</p>")
  expect(drawn("before\n\n%%\n## A heading\n\n- a list\n\nwords\n%%\n\nafter")).toBe("<p>before</p>\n<p>after</p>")
  expect(drawn("%%\nhidden\n%% and **shown**")).toBe("<p>and <strong>shown</strong></p>")
  expect(drawn("%%only this%%")).toBe("")
})

test("a comment in a heading is out of its words and its address", () => {
  const html = renderMarkdown(TEST_CLAIMS, "## Heading with %%hidden%% words", NOTE)
  expect(html).not.toContain("hidden")
  expect(/<h2 id="([^"]+)"/.exec(html)?.[1]).toMatch(/-heading-with-words$/)
  expect(outlineOf(TEST_CLAIMS, "## Heading with %%hidden%% words", NOTE).map((heading) => heading.text)).toEqual(["Heading with words"])
})

test("an unclosed comment, an escaped one and one in code are the characters as written", () => {
  expect(drawn("%%\nnot closed")).toBe("<p>%%\nnot closed</p>")
  expect(drawn("\\%\\%a\\%\\% `%%b%%`")).toBe("<p>%%a%% <code>%%b%%</code></p>")
  expect(drawn("```\n%%c%%\n```")).toContain("%%c%%")
})

test("a highlight is marked text, nested with emphasis either way", () => {
  expect(drawn("a ==marked== word")).toBe("<p>a <mark>marked</mark> word</p>")
  expect(drawn("==a **bold** b==")).toBe("<p><mark>a <strong>bold</strong> b</mark></p>")
  expect(drawn("**a ==b== c**")).toBe("<p><strong>a <mark>b</mark> c</strong></p>")
})

test("an equals sign that marks nothing, in code or after a backslash, is as today", () => {
  expect(drawn("a == b and c == d")).toBe("<p>a == b and c == d</p>")
  expect(drawn("`==x==` \\==y==")).toBe("<p><code>==x==</code> ==y==</p>")
  expect(drawn("Title\n===")).toBe("<h1>Title</h1>")
})

test("a title draws a highlight and hides a comment", () => {
  expect(titleHtml("sow ==the basil== %%by Friday%% today", NOTE)).toBe("sow <mark>the basil</mark>  today")
  expect(titleHtml("%%only a comment%%", NOTE)).toBe("")
})

// ── callouts ───────────────────────────────────────────────────────────

/** {@link drawn}, with the line breaks between tags taken out. */
const flat = (source: string): string => drawn(source).replace(/>\s*\n\s*</g, "><")

test("a callout is a titled box: the title, then the body", () => {
  expect(flat("> [!tip] My title\n> The body.")).toBe(
    '<div class="olai-callout" data-callout="tip"><div class="olai-callout-title">My title</div><div class="olai-callout-body"><p>The body.</p></div></div>',
  )
  expect(flat("> [!note]\n> The body.")).toBe(
    '<div class="olai-callout" data-callout="note"><div class="olai-callout-title">Note</div><div class="olai-callout-body"><p>The body.</p></div></div>',
  )
  expect(flat("> [!tip] Only a title")).toBe('<div class="olai-callout" data-callout="tip"><div class="olai-callout-title">Only a title</div></div>')
})

test("a callout's title draws its own marks", () => {
  expect(flat("> [!tip] A **bold** `code` title")).toContain('<div class="olai-callout-title">A <strong>bold</strong> <code>code</code> title</div>')
})

test("a foldable callout is a details element, folded by `-` and open by `+`", () => {
  expect(flat("> [!faq]- Folded\n> Hidden body.")).toBe(
    '<details class="olai-callout" data-callout="question"><summary class="olai-callout-title">Folded</summary><div class="olai-callout-body"><p>Hidden body.</p></div></details>',
  )
  expect(flat("> [!faq]+ Open\n> Shown body.")).toBe(
    '<details class="olai-callout" data-callout="question" open><summary class="olai-callout-title">Open</summary><div class="olai-callout-body"><p>Shown body.</p></div></details>',
  )
})

test("a nested callout, a kind in capitals and a kind olai does not know", () => {
  expect(flat("> [!note] Outer\n> > [!warning] Inner")).toBe(
    '<div class="olai-callout" data-callout="note"><div class="olai-callout-title">Outer</div><div class="olai-callout-body"><div class="olai-callout" data-callout="warning"><div class="olai-callout-title">Inner</div></div></div></div>',
  )
  expect(flat("> [!NOTE]\n> x")).toContain('data-callout="note"><div class="olai-callout-title">Note</div>')
  expect(flat("> [!Warning]\n> x")).toContain('data-callout="warning"><div class="olai-callout-title">Warning</div>')
  expect(flat("> [!custom]\n> x")).toContain('data-callout="note"><div class="olai-callout-title">Custom</div>')
})

test("an ordinary quote is still a quote, and an author cannot spell a callout's marks", () => {
  expect(flat("> just a quote")).toBe("<blockquote><p>just a quote</p></blockquote>")
  expect(flat('<div class="olai-callout" data-callout="tip">raw</div>')).not.toContain("olai-callout")
  expect(flat("> [!note] x\n> [y](#z)")).not.toContain("<details")
})

// ── block ids ──────────────────────────────────────────────────────────

test("a block carries its id, and its marker is not drawn", () => {
  const html = renderMarkdown(TEST_CLAIMS, "A fact. ^fact1\n\n- an item ^item-1\n\n> a quote\n\n^the-quote", NOTE)
  expect(html).toMatch(/<p id="md-[a-z0-9]+-\^fact1">A fact. <\/p>/)
  expect(html).toMatch(/<li id="md-[a-z0-9]+-\^item-1">an item <\/li>/)
  expect(html).toMatch(/<blockquote id="md-[a-z0-9]+-\^the-quote">/)
  expect(html).not.toContain("^fact1<")
  expect(html).not.toContain(">^the-quote")
})

test("a block id lands where its id says", () => {
  const source = "Intro.\n\nA fact. ^fact1"
  expect(renderMarkdown(TEST_CLAIMS, source, "notes/beds.md")).toContain(`id="${landingId(source, "notes/beds.md", "^fact1")}"`)
})

test("a title has no blocks, so a block id in one is drawn as written", () => {
  expect(titleHtml("raise it **twice** ^2", NOTE)).toBe("raise it <strong>twice</strong> ^2")
})

// ── links in Obsidian's standard form, and sized pictures ──────────────

test("a standard link that names no file as written is found by its name, and a heading by its words", () => {
  const names = namesOf(TEST_CLAIMS, ["almanac.md", "trips/ledger.md"])
  const html = renderMarkdown(TEST_CLAIMS, "[a](almanac.md) [b](../almanac) [c](almanac.md#Diet) [d](almanac.md#Why%20dogs%3F) [e](almanac.md#L12)", "trips/ledger.md", names)
  expect([...html.matchAll(/href="([^"]+)"/g)].map((one) => one[1])).toEqual([
    "/almanac.md", "/almanac.md", "/almanac.md#diet", "/almanac.md#why-dogs", "/almanac.md#L12",
  ])
  expect(html).not.toContain("data-dead")
})

test("a relative link that works as written opens what it opened before", () => {
  const names = namesOf(TEST_CLAIMS, ["almanac.md", "trips/almanac.md", "trips/ledger.md"])
  expect(renderMarkdown(TEST_CLAIMS, "[a](almanac.md#diet)", "trips/ledger.md", names)).toContain('href="/trips/almanac.md#diet"')
})

test("a link to a heading of the same document by its words lands on the heading", () => {
  const html = renderMarkdown(TEST_CLAIMS, "[far](#Far heading words) and [near](#far-heading-words)\n\n## Far heading words", "notes/beds.md")
  expect(html).toContain('href="/notes/beds.md#far-heading-words">far</a>')
  expect(html).toContain('href="/notes/beds.md#far-heading-words">near</a>')
})

test("a text's block ids are its reading's, asked through the renderer", () => {
  expect(blockIdsIn("A fact. ^fact1\n\n- an item ^item-1\n\na\n\n^one\n\n^two")).toEqual(["fact1", "item-1", "one"])
  expect(blockIdsIn("no ids here, x^2")).toEqual([])
})

test("a standard picture takes the size written after its words' bar", () => {
  const sized = (source: string) => /<img ([^>]*)>/.exec(renderMarkdown(TEST_CLAIMS, source, NOTE))?.[1] ?? ""
  expect(sized("![the shot|100](shot.png)")).toMatch(/alt="the shot".*width="100"/)
  expect(sized("![the shot|100x20](shot.png)")).toMatch(/alt="the shot".*width="100" height="20"/)
  expect(sized("![100](shot.png)")).toMatch(/alt="".*width="100"/)
  expect(sized("![a|b](shot.png)")).toContain('alt="a|b"')
  expect(sized("![a|b](shot.png)")).not.toContain("width")
})

// ── tags in a document and a note ──────────────────────────────────────

test("a tag in a document's body or a row's note is a tag; in code or a link it is not", () => {
  const source = "Meet #meeting with @alice.\n\n- an item #errand\n\n`#code` and [#linked](https://example.com)"
  const html = renderMarkdown(TEST_CLAIMS, source, "notes/beds.md", undefined, { tags: true })
  expect([...html.matchAll(/data-tag="([^"]+)"/g)].map((one) => one[1])).toEqual(["#meeting", "@alice", "#errand"])
  expect(html).toContain("<code>#code</code>")
  expect(html).toMatch(/<a [^>]*>#linked<\/a>/)
})

test("an agent's answer, drawn without tags, is as it was", () => {
  expect(renderMarkdown(TEST_CLAIMS, "Meet #meeting.", "notes/beds.md")).toBe("<p>Meet #meeting.</p>")
})

test("a text the parser refused draws no tag, as its reading holds none", () => {
  installPipeline({
    ...pipeline,
    treeOf: (source: string, inline: boolean) =>
      source.startsWith("REFUSED") ? pipeline.refusedTree(source, { kind: "depth" }) : pipeline.treeOf(source, inline),
  })
  try {
    const html = renderMarkdown(undefined, "REFUSED with #secrettag", "notes/beds.md", undefined, { tags: true })
    expect(html).toContain("#secrettag")
    expect(html).not.toContain("data-tag")
  } finally {
    installPipeline(pipeline)
  }
})

test("a tags chip draws every value: a tag as a tag, anything else as its text", () => {
  const parts = matterTagParts(["project", "café", "two words", "#hashed", "1984"])
  // Every character of the value is kept, a separator between items.
  expect(parts.map((part) => part.text).join("")).toBe("project, café, two words, #hashed, 1984")
  expect(parts.flatMap((part) => (part.tag === null ? [] : [String(part.tag)]))).toEqual(["#project", "#hashed", "#1984"])
  // …and drawn in that order: a tag as its pill, anything else as its text.
  const html = tagPartsHtml(parts)
  let at = 0
  for (const part of parts) {
    const drawn = part.tag === null ? escapeHtml(part.text) : taggedHtml(String(part.tag))
    const found = html.indexOf(drawn, at)
    expect([part.text, found >= at]).toEqual([part.text, true])
    at = found + drawn.length
  }
  expect(at).toBe(html.length)
  expect([...html.matchAll(/data-tag="([^"]+)"/g)].map((one) => one[1])).toEqual(["#project", "#hashed", "#1984"])
})

test("a tags value that holds markup is drawn as the text it is", () => {
  const html = tagPartsHtml(matterTagParts(["<script>alert(1)</script>", "<b>bold</b> #real"]))
  expect(html).not.toContain("<script")
  expect(html).not.toContain("<b>")
  expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;")
  expect(html).toContain("&lt;b&gt;bold&lt;/b&gt; #real")
})

// ── wikilinks ──────────────────────────────────────────────────────────

/** The served files of `packages/tests/fixtures/wikilinks/`, and the name
 *  index of them the directory would publish. */
const WIKI_FILES: ReadonlyArray<string> = [
  "finishes.md",
  "kitchen-sink.md",
  "every-form.md",
  "house.olai",
  "rooms/Note.md",
  "rooms/plan.md",
  "garden/Note.md",
  "garden/beds.md",
  "Greenhouse.md",
  "Café.md",
  "paint colours.md",
  "art/handle.png",
  "art/diagram.svg",
  "reports/report.pdf",
]
const WIKI_NAMES: Names = namesOf(TEST_CLAIMS, WIKI_FILES)

/** Every `<a>` in some HTML, as its attributes and its words — found by
 *  scanning for the open, its `>` and the close in turn, so the cost is one
 *  pass however the HTML is shaped. */
const anchorsIn = (html: string): ReadonlyArray<{ readonly attributes: Readonly<Record<string, string>>; readonly words: string }> => {
  const found: Array<{ readonly attributes: Readonly<Record<string, string>>; readonly words: string }> = []
  let at = html.indexOf("<a ")
  while (at !== -1) {
    const open = html.indexOf(">", at)
    const close = open === -1 ? -1 : html.indexOf("</a>", open)
    if (close === -1) break
    found.push({
      attributes: Object.fromEntries([...html.slice(at + 3, open).matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((one) => [one[1], one[2] ?? ""])),
      words: textOf(html.slice(open + 1, close)),
    })
    at = html.indexOf("<a ", close)
  }
  return found
}

/** The characters of some HTML outside its tags — one pass that drops
 *  everything from a `<` to the next `>`, so no removal can join two halves
 *  of a tag back into one. A `>` outside a tag is text. */
const textOf = (html: string): string => {
  let out = ""
  let inTag = false
  for (const char of html) {
    if (inTag) inTag = char !== ">"
    else if (char === "<") inTag = true
    else out += char
  }
  return out
}

const wikiAnchor = (source: string, from = "every-form.md", names: Names | null = WIKI_NAMES) => {
  const found = anchorsIn(renderMarkdown(TEST_CLAIMS, source, from, names ?? undefined)).filter((one) => "data-wikilink" in one.attributes)
  expect(found).toHaveLength(1)
  return found[0]!
}

const WIKI_FORMS: ReadonlyArray<readonly [written: string, href: string, words: string]> = [
  ["[[finishes]]", "/finishes.md", "finishes"],
  ["[[rooms/Note]]", "/rooms/Note.md", "rooms/Note"],
  ["[[finishes.md]]", "/finishes.md", "finishes.md"],
  ["[[finishes|the chosen finishes]]", "/finishes.md", "the chosen finishes"],
  ["[[kitchen-sink#Tables]]", "/kitchen-sink.md#tables", "kitchen-sink > Tables"],
  ["[[kitchen-sink#Lists#Nested]]", "/kitchen-sink.md#nested", "kitchen-sink > Lists > Nested"],
  ["[[#Further down]]", "/every-form.md#further-down", "Further down"],
  ["[[finishes#^abc123]]", "/finishes.md#%5Eabc123", "finishes > ^abc123"],
  ["[[Note]]", "/garden/Note.md", "Note"],
  ["[[greenhouse]]", "/Greenhouse.md", "greenhouse"],
  ["[[Café]]", "/Caf%C3%A9.md", "Café"],
  ["[[paint colours]]", "/paint%20colours.md", "paint colours"],
  ["![[finishes]]", "/finishes.md", "finishes"],
  ["[[report.pdf]]", "/reports/report.pdf", "report.pdf"],
  ["[[house.olai]]", "/house.olai", "house.olai"],
  ["[[house.olai#kitchen]]", "/house.olai#kitchen", "house.olai > kitchen"],
]

for (const [written, href, words] of WIKI_FORMS) {
  test(`${written} is drawn as a link to the page its name finds`, () => {
    const anchor = wikiAnchor(`a line with ${written} in it`)
    expect(anchor.attributes["href"]).toBe(href)
    expect(anchor.words).toBe(words)
    expect(anchor.attributes).not.toHaveProperty("data-dead")
  })
}

test("a wikilink finds the namesake beside the file that wrote it", () => {
  expect(wikiAnchor("[[Note]]", "rooms/plan.md").attributes["href"]).toBe("/rooms/Note.md")
  expect(wikiAnchor("[[Note]]", "garden/beds.md").attributes["href"]).toBe("/garden/Note.md")
})

test("a name that finds nothing is marked the way a dead link is, and opens its own missing page", () => {
  const anchor = wikiAnchor("see [[nowhere]]")
  expect(anchor.attributes["data-dead"]).toBe("true")
  expect(anchor.attributes["class"]).toContain("olai-dead-link")
  expect(anchor.attributes["aria-label"]).toBe("nowhere — no file is named nowhere.")
  expect(anchor.attributes["href"]).toBe("/nowhere.md")
  expect(anchor.words).toBe("nowhere")
})

test("a bare name never finds an outline, so it is unresolved", () => {
  const anchor = wikiAnchor("[[house]]")
  expect(anchor.attributes["data-dead"]).toBe("true")
  expect(anchor.attributes["href"]).toBe("/house.md")
})

test("with no membership in hand a wikilink is drawn, but neither judged nor aimed", () => {
  const anchor = wikiAnchor("[[beds]] ", "house.olai", null)
  expect(anchor.attributes).not.toHaveProperty("data-dead")
  expect(anchor.attributes).not.toHaveProperty("href")
  expect(anchor.attributes["data-wikilink"]).toBe("beds")
})

test("a title drawn before the membership is known opens nothing, rather than a guess", () => {
  // `beds.md` lives in `garden/`: a guess from the name alone would be
  // `/beds.md`, which is Page not found.
  expect(titleHtml("check [[beds]]", "house.olai")).not.toContain("href")
  expect(titleHtml("check [[beds]]", "house.olai", { names: WIKI_NAMES })).toContain('href="/garden/beds.md"')
})

test("`[[#kitchen]]` outside a document opens nothing and is not marked", () => {
  const html = titleHtml("after [[#kitchen]]", "house.olai", { names: WIKI_NAMES })
  const [anchor] = anchorsIn(html)
  expect(anchor?.attributes).not.toHaveProperty("href")
  expect(anchor?.attributes).not.toHaveProperty("data-dead")
  expect(anchor?.words).toBe("kitchen")
})

test("a wikilink inside an HTML comment is drawn as nothing, though the index counts it", () => {
  // The other half of a known gap `@olai/format`'s backlinks test pins.
  expect(renderMarkdown(TEST_CLAIMS, "<!-- see [[finishes]] -->", "a.md", WIKI_NAMES)).not.toContain("data-wikilink")
})

test("a file arriving re-aims the link, and the rendering is not reused across memberships", () => {
  const without = namesOf(TEST_CLAIMS, WIKI_FILES.filter((path) => path !== "garden/Note.md"))
  expect(wikiAnchor("[[Note]]", "garden/beds.md", without).attributes["href"]).toBe("/rooms/Note.md")
  expect(wikiAnchor("[[Note]]", "garden/beds.md").attributes["href"]).toBe("/garden/Note.md")
  expect(wikiAnchor("[[Note]]", "garden/beds.md", without).attributes["href"]).toBe("/rooms/Note.md")
})

test("code, an escape and an unclosed pair stay text", () => {
  const html = renderMarkdown(TEST_CLAIMS, "`[[finishes]]` \\[[finishes]] [[finishes\n\n```\n[[finishes]]\n```", "a.md", WIKI_NAMES)
  expect(html).not.toContain("data-wikilink")
  expect(html.match(/\[\[finishes/g)).toHaveLength(4)
})

test("an alias in a table cell is written with an escaped bar, as in Obsidian", () => {
  const html = renderMarkdown(TEST_CLAIMS, "| Where | Link |\n| --- | --- |\n| here | [[kitchen-sink\\|the sink table]] |", "a.md", WIKI_NAMES)
  expect(html).toMatch(/<td><a [^>]*href="\/kitchen-sink\.md"[^>]*>the sink table<\/a><\/td>/)
})

test("the words a link shows are text, never markdown", () => {
  const anchor = wikiAnchor("[[finishes|*not* `code` <b>bold</b>]]")
  expect(anchor.words).toBe("*not* `code` &#x3C;b>bold&#x3C;/b>")
})

test("a name that is a scheme or a host is only a name, and its page is one of ours", () => {
  for (const written of ["[[javascript:alert(1)]]", "[[//host/x]]", "[[https://example.com/x]]"]) {
    const anchor = wikiAnchor(written)
    expect(anchor.attributes["href"]?.startsWith("/")).toBe(true)
    expect(anchor.attributes["href"]?.startsWith("//")).toBe(false)
    expect(anchor.attributes["data-dead"]).toBe("true")
    expect(anchor.attributes).not.toHaveProperty("target")
  }
})

test("a title draws a wikilink as the words it shows, never as its source", () => {
  const names = WIKI_NAMES
  const html = titleHtml("compare [[finishes|the chosen finishes]] today", "house.olai", { names })
  expect(html).toContain(">the chosen finishes</a>")
  expect(html).not.toContain("[[")
  expect(titleHtml("compare [[finishes|the chosen finishes]] today", "house.olai", { names, links: false }))
    .toBe("compare the chosen finishes today")
})

test("a title's wikilink follows the membership it is drawn with", () => {
  const without = namesOf(TEST_CLAIMS, WIKI_FILES.filter((path) => path !== "finishes.md"))
  expect(titleHtml("see [[finishes]]", "house.olai", { names: without })).toContain("data-dead")
  expect(titleHtml("see [[finishes]]", "house.olai", { names: WIKI_NAMES })).not.toContain("data-dead")
})

// ── wikilink pictures ──────────────────────────────────────────────────

/** Every element a rendering marked as a wikilink picture: its tag and its
 *  attributes, in order. */
const wikiPictures = (html: string): ReadonlyArray<{ readonly tag: string; readonly attributes: Readonly<Record<string, string>>; readonly words: string }> =>
  [...html.matchAll(/<(img|span)\s([^>]*data-wikilink-picture[^>]*)>(?:(.*?)<\/span>)?/g)].map((match) => ({
    tag: match[1] as string,
    attributes: Object.fromEntries([...(match[2] as string).matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((one) => [one[1], one[2] ?? ""])),
    words: match[3] ?? "",
  }))

test("a picture embedded by name alone is drawn from whatever folder it is in", () => {
  const [picture] = wikiPictures(renderMarkdown(TEST_CLAIMS, "![[handle.png]]", "every-form.md", WIKI_NAMES))
  expect(picture?.tag).toBe("img")
  expect(picture?.attributes[PICTURE_FILE]).toBe("art/handle.png")
  expect(picture?.attributes).not.toHaveProperty("src")
  expect(picture?.attributes["alt"]).toBe("handle.png")
  expect(picture?.attributes).not.toHaveProperty("width")
})

test("a width, or a width and a height, after the bar sizes the picture", () => {
  const [narrow] = wikiPictures(renderMarkdown(TEST_CLAIMS, "![[handle.png|40]]", "a.md", WIKI_NAMES))
  expect(narrow?.attributes["width"]).toBe("40")
  expect(narrow?.attributes).not.toHaveProperty("height")
  const [boxed] = wikiPictures(renderMarkdown(TEST_CLAIMS, "![[handle.png|40x30]]", "a.md", WIKI_NAMES))
  expect(boxed?.attributes["width"]).toBe("40")
  expect(boxed?.attributes["height"]).toBe("30")
  const [worded] = wikiPictures(renderMarkdown(TEST_CLAIMS, "![[handle.png|the handle]]", "a.md", WIKI_NAMES))
  expect(worded?.attributes).not.toHaveProperty("width")
})

test("an embed meets the allowlist a markdown picture meets, and is refused in words", () => {
  for (const [written, words] of [
    ["![[gone.png]]", "this picture could not be drawn: gone.png"],
    ["![[https://example.com/a.png]]", "this picture could not be drawn: https://example.com/a.png"],
  ] as const) {
    const html = renderMarkdown(TEST_CLAIMS, written, "a.md", WIKI_NAMES)
    const [refused] = wikiPictures(html)
    expect(refused?.tag).toBe("span")
    expect(refused?.words).toBe(words)
    expect(refused?.attributes["data-testid"]).toBe(TESTID.undrawnPicture)
    expect(html).not.toContain("<img")
    expect(html).not.toMatch(/\ssrc=/)
  }
})

test("an embed of an SVG is the picture", () => {
  const [picture] = wikiPictures(renderMarkdown(TEST_CLAIMS, "![[diagram.svg]]", "a.md", WIKI_NAMES))
  expect(picture?.tag).toBe("img")
  expect(picture?.attributes[PICTURE_FILE]).toBe("art/diagram.svg")
  expect(picture?.attributes).not.toHaveProperty("src")
  expect(picture?.attributes["data-src"]).toBe("diagram.svg")
})

test("an embed of a note, a pdf or an outline is a link to it", () => {
  expect(wikiAnchor("![[finishes]]").attributes["href"]).toBe("/finishes.md")
  expect(wikiAnchor("![[report.pdf]]").attributes["href"]).toBe("/reports/report.pdf")
  expect(wikiAnchor("![[house.olai#kitchen]]").attributes["href"]).toBe("/house.olai#kitchen")
})

test("asked for, a note embed alone on its line is a place for the note holding its link; any other stays a link", () => {
  const asked = (source: string): string => renderMarkdown(TEST_CLAIMS, source, "a.md", WIKI_NAMES, { embeds: true })
  expect(asked("![[finishes#Paint]]")).toMatch(/^<div data-olai-embed=""><a [^>]*data-wikilink="finishes"[^>]*>finishes > Paint<\/a><\/div>$/)
  expect(asked("![[finishes]]\n\nAfter.")).toMatch(/^<div data-olai-embed=""><a [^>]*href="\/finishes\.md"/)
  for (const kept of ["The ![[finishes]] here.", "![[report.pdf]]", "![[house.olai#kitchen]]", "![[handle.png]]", "[[finishes]]", "![[#Paint]]"]) {
    expect(asked(kept)).not.toContain("data-olai-embed")
  }
  expect(renderMarkdown(TEST_CLAIMS, "![[finishes]]", "a.md", WIKI_NAMES)).not.toContain("data-olai-embed")
  expect(asked('<div data-olai-embed="">forged</div>')).not.toContain("data-olai-embed")
})

test("an embed alone in a list item is a place in the item, tight list or loose", () => {
  const asked = (source: string): string => renderMarkdown(TEST_CLAIMS, source, "a.md", WIKI_NAMES, { embeds: true })
  expect(asked("- ![[finishes#^abc123]]\n- next")).toMatch(/<li><div data-olai-embed=""><a [^>]*data-wikilink="finishes"/)
  expect(asked("- ![[finishes#^abc123]]\n\n- next")).toMatch(/<li>\s*<div data-olai-embed=""><a [^>]*data-wikilink="finishes"/)
  expect(asked("- see ![[finishes]] here")).not.toContain("data-olai-embed")
})

test("an id after an embed names its place, and a link to it lands there", () => {
  const html = renderMarkdown(TEST_CLAIMS, "![[finishes#^abc123]] ^b1", "a.md", WIKI_NAMES, { embeds: true })
  expect(html).toMatch(/^<div id="[^"]*-\^b1" data-olai-embed="">/)
  expect(html).toContain(`id="${landingId("![[finishes#^abc123]] ^b1", "a.md", "^b1")}"`)
})

test("a picture embedded in a title is a link, since a title is one line high", () => {
  const html = titleHtml("the knobs ![[handle.png]]", "house.olai", { names: WIKI_NAMES })
  expect(html).not.toContain("<img")
  expect(html).toMatch(/<a [^>]*href="\/art\/handle\.png"[^>]*>handle\.png<\/a>/)
})

test("before the membership is known, a picture embed waits rather than refusing", () => {
  const [waiting] = wikiPictures(renderMarkdown(TEST_CLAIMS, "![[handle.png|40]]", "a.md"))
  expect(waiting?.tag).toBe("span")
  expect(waiting?.words).toBe("")
  expect(waiting?.attributes["data-wikilink-size"]).toBe("40")
})

// A DRAWING SAYS WHAT IT ASKED THE TABLE, so the page can wake it when one of
// those answers moves and not when anything in the table does
// (juspay/olai#766). Read through a noting view (`@olai/format`'s `asking`).
// The text is an agent's (`from` is empty): a text written IN a file asks the
// table what that file is, which is a real answer it depends on.
test("a text that names no file asks the table nothing", () => {
  const view = asking(TEST_CLAIMS)
  renderMarkdown(view.claims, "Done. All *three* of them, and `nothing` else.", "")
  expect([...view.asked]).toEqual([])
})

test("a text that links finishes.md asks only about .md", () => {
  const view = asking(TEST_CLAIMS)
  renderMarkdown(view.claims, "Done. See [finishes](finishes.md) for the rest.", "")
  expect(view.asked.size).toBeGreaterThan(0)
  for (const key of view.asked) expect(key).toMatch(/^(ext|folded):\.md$|^kind:markdown$/)
})

test("a plain title asks nothing", () => {
  const view = asking(TEST_CLAIMS)
  renderTitle(view.claims, "A plain title, nothing marked", "house.olai")
  expect([...view.asked]).toEqual([])
})

test("a drawing taken from memory asks what it asked when it was made", () => {
  const names = namesOf(TEST_CLAIMS, [])
  const membership = spyOn(names.served as Set<string>, "has")
  const source = "Remembered. See [the plan](remembered-plan.md)."
  const first = asking(TEST_CLAIMS)
  const drawn = renderMarkdown(first.claims, source, "notes/remembered.md", names)
  const calls = membership.mock.calls.length
  expect(first.asked.size).toBeGreaterThan(0)
  const again = asking(TEST_CLAIMS)
  expect(renderMarkdown(again.claims, source, "notes/remembered.md", names)).toBe(drawn)
  // From memory: the pipeline did not run again...
  expect(membership.mock.calls.length).toBe(calls)
  // ...and the drawing still says what it depends on.
  expect([...again.asked].sort()).toEqual([...first.asked].sort())
  membership.mockRestore()
})

test("a title taken from memory asks what it asked when it was made", () => {
  const title = "**Remembered** [plan](remembered-title.md)"
  const first = asking(TEST_CLAIMS)
  const drawn = renderTitle(first.claims, title, "house.olai")
  expect(first.asked.size).toBeGreaterThan(0)
  const again = asking(TEST_CLAIMS)
  expect(renderTitle(again.claims, title, "house.olai")).toBe(drawn)
  expect([...again.asked].sort()).toEqual([...first.asked].sort())
})
