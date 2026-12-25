/**
 * The allowlist, as a shape rather than as a claim in a comment.
 *
 * ./sanitise.ts opens exactly two holes in the default schema — a single class
 * VALUE on `a`, and a single PROTOCOL on `href` — and the way that stops being
 * true is not a rewrite anybody would review. It is a
 * `...defaultSchema.attributes` that grows an entry, a `className` that quietly
 * loses its value list, a `protocols` that stops restricting an attribute, or
 * an upgrade of `hast-util-sanitize` that reshapes the default underneath us.
 * None of those look like a security change in a diff, and all of them are red
 * here.
 *
 * Written against the DEFAULT rather than against a literal copy of it, so
 * this asserts "one value more than upstream" and not "the list I happened to
 * see".
 */

import { expect, test } from "bun:test"
import { defaultSchema } from "rehype-sanitize"

import { ANCHOR_CLASS } from "./anchors.ts"
import { MESSAGE_PROTOCOL, SANITISE } from "./sanitise.ts"
import { namesOf } from "@olai/format"
import { TEST_CLAIMS } from "@olai/format/testlib"
import { installPipeline } from "./chunk.ts"
import * as pipeline from "./pipeline.ts"
import { renderMarkdown } from "./render.ts"
import { PICTURE_FILE } from "./rewrite/pictures.ts"

installPipeline(pipeline)

const listed = (schema: typeof defaultSchema, tag: string) => schema.attributes?.[tag] ?? []

/** The values an attribute is restricted to, or `undefined` where the schema
 *  names it with no restriction at all. */
const values = (entries: ReturnType<typeof listed>, attribute: string): unknown[] | undefined => {
  const entry = entries.find((one) => (Array.isArray(one) ? one[0] : one) === attribute)
  return Array.isArray(entry) ? [...entry] : undefined
}

test("`a` may carry the anchor's class, and no other class of its own", () => {
  const before = listed(defaultSchema, "a")
  const after = listed(SANITISE, "a")

  // Same entries, in the same order: nothing was added to the tag and nothing
  // dropped from it.
  expect(after.map((entry) => (Array.isArray(entry) ? entry[0] : entry)))
    .toEqual(before.map((entry) => (Array.isArray(entry) ? entry[0] : entry)))

  // A VALUE list, still, and one longer. `undefined` on either side would mean
  // the default had stopped restricting `className` — or stopped naming it, in
  // which case the anchor's class is being stripped and the page is unstyled.
  // Both are the quiet failure ./sanitise.ts describes, and both are this
  // line.
  expect(values(before, "className")).toBeDefined()
  expect(values(after, "className")).toEqual([...(values(before, "className") ?? []), ANCHOR_CLASS])
})

test("no other tag's allowlist moved", () => {
  const tags = new Set([
    ...Object.keys(defaultSchema.attributes ?? {}),
    ...Object.keys(SANITISE.attributes ?? {}),
  ])
  for (const tag of tags) {
    if (tag === "a") continue
    expect([tag, listed(SANITISE, tag)]).toEqual([tag, listed(defaultSchema, tag)])
  }
})

/**
 * The second hole: `message:` on an `href`, and nowhere else.
 *
 * A captured mail keeps a `message://<Message-Id>` pointer instead of a copy of
 * the mail, and the default's href protocols do not include the scheme — so
 * before this the link was stripped and the note said nothing about where it
 * came from (website/docs/running.md).
 *
 * Held against the DEFAULT's own list, so the claim is "upstream's, plus this
 * one" rather than a copy of six schemes that stops being upstream's the day
 * they add a seventh. The `src` line is the half doing the security work: a
 * scheme admitted where a browser FETCHES is not the same grant as one admitted
 * where a person clicks.
 */
test("`href` may name a message, and no other attribute may", () => {
  expect(SANITISE.protocols?.["href"]).toEqual([
    ...(defaultSchema.protocols?.["href"] ?? []),
    MESSAGE_PROTOCOL,
  ])
  // The default really did restrict it — an `undefined` here would mean an
  // href may name anything at all, which is what the line above would then be
  // quietly adding to.
  expect(defaultSchema.protocols?.["href"]).toBeDefined()
  expect(defaultSchema.protocols?.["href"]).not.toContain(MESSAGE_PROTOCOL)

  for (const attribute of Object.keys(defaultSchema.protocols ?? {})) {
    if (attribute === "href") continue
    expect([attribute, SANITISE.protocols?.[attribute]])
      .toEqual([attribute, defaultSchema.protocols?.[attribute]])
  }
  // …and no attribute grew a list it did not have.
  expect(Object.keys(SANITISE.protocols ?? {}).sort())
    .toEqual(Object.keys(defaultSchema.protocols ?? {}).sort())
})

// Everything else about the schema is upstream's, with ONE tag more: `mark`,
// which Obsidian's `==highlight==` is drawn as, with no attribute of its own.
// The anchor is an `a`, which was already allowed, and needing any other new
// TAG would be a different conversation.
test("nothing but the attributes, one href protocol and the tag `mark` was touched", () => {
  expect(SANITISE.tagNames).toEqual([...(defaultSchema.tagNames ?? []), "mark"])
  expect(defaultSchema.tagNames).not.toContain("mark")
  expect(SANITISE.attributes?.["mark"]).toBeUndefined()
  expect(SANITISE.clobber).toEqual(defaultSchema.clobber)
  // Off, as it has been since footnotes: ./rewrite/ids.ts mints every id on the
  // page against the block it is in, which is the stronger rule.
  expect(SANITISE.clobberPrefix).toBe("")
})

test("a highlight is a bare `mark`, and a `mark` an author writes is dropped as raw HTML is", () => {
  const html = renderMarkdown(TEST_CLAIMS, '==lit== <mark class="olai-hit" style="color:red">raw</mark>', "a.md")
  expect(html).toBe("<p><mark>lit</mark> raw</p>")
})

// THE MARK THAT SAYS WHICH FILE A PICTURE DRAWS is written after the
// sanitiser: the page fetches whatever file it names, so a note that could
// write one could make a picture of a path its markdown never resolved. Raw
// HTML is dropped whole, and a picture that resolves nothing is the box.
test("a note cannot forge the file a picture draws", () => {
  const forged = [
    `<img ${PICTURE_FILE}="notes/secret.png" src="art/handle.png" alt="raw">`,
    `<span ${PICTURE_FILE}="art/handle.png">raw</span>`,
    `![a](art/nope.pngg)`,
  ].join("\n\n")
  const html = renderMarkdown(TEST_CLAIMS, forged, "a.md")
  expect(html).not.toContain(PICTURE_FILE)
  const beside = renderMarkdown(TEST_CLAIMS, `${forged}\n\n![b](art/handle.png)`, "a.md")
  expect(beside.match(new RegExp(`${PICTURE_FILE}=`, "g"))).toHaveLength(1)
  expect(beside).toContain(`${PICTURE_FILE}="art/handle.png"`)
})

// THE MARKS THAT SAY "THIS IS A WIKILINK" are written after the sanitiser, as
// `data-link-written` is, so a note cannot carry one of its own: raw HTML is
// dropped whole, and a hand-written link that spells the pipeline's own
// carrier is a link to a fragment and nothing more.
test("a note cannot forge a wikilink's marks", () => {
  const names = namesOf(TEST_CLAIMS, ["finishes.md", "art/handle.png"])
  const forged = [
    '<a data-wikilink="finishes" class="olai-dead-link" href="/finishes.md">raw</a>',
    '<span data-wikilink="handle.png" data-wikilink-picture="">raw</span>',
    "[spelled](#olai-wikilink-0)",
  ].join("\n\n")
  const html = renderMarkdown(TEST_CLAIMS, forged, "a.md", names)
  expect(html).not.toContain("data-wikilink")
  expect(html).not.toContain('href="/finishes.md"')
  const beside = renderMarkdown(TEST_CLAIMS, `${forged}\n\n[[finishes]]`, "a.md", names)
  expect(beside.match(/data-wikilink=/g)).toHaveLength(1)
  expect(beside.match(/href="\/finishes\.md"/g)).toHaveLength(1)
})
