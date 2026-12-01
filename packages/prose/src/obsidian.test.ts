/**
 * EVERY WAY A WIKILINK IS WRITTEN, read by the parser itself — the fixture
 * the browser scenarios read, line by line, and the forms it does not hold,
 * written out here so the fixture keeps what the scenarios count on.
 */
import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import type { Link, ListItem, Nodes } from "mdast"

import { calloutFamily, calloutShown } from "./callout.ts"
import type { WikilinkNode } from "./obsidian.ts"
import { generatedTexts } from "./generated.testlib.ts"
import { parse } from "./parse.ts"
import { read as readText } from "./read.ts"

/** Every list item of a tree, in document order. */
const listItems = (node: Nodes): ReadonlyArray<ListItem> =>
  node.type === "listItem" ? [node, ...node.children.flatMap(listItems)] : "children" in node ? node.children.flatMap(listItems) : []

/** A wikilink as a test says it: target, fragments, alias, embed. */
type Said = readonly [target: string, fragments: ReadonlyArray<string>, alias: string | null, embed: boolean]

const wikilinksOf = (node: Nodes): ReadonlyArray<WikilinkNode> =>
  node.type === "wikilink" ? [node] : "children" in node ? node.children.flatMap(wikilinksOf) : []

const said = (link: WikilinkNode): Said => [link.target, [...link.fragments], link.alias, link.embed]

/** The wikilinks a text holds, as the parser reads them. */
const read = (text: string): ReadonlyArray<Said> => wikilinksOf(parse(text)).map(said)

const linksOf = (node: Nodes): ReadonlyArray<Link> =>
  node.type === "link" ? [node] : "children" in node ? node.children.flatMap(linksOf) : []

const FIXTURE = join(import.meta.dir, "../../tests/fixtures/wikilinks/every-form.md")

/** What each line of the fixture holds, by line number. */
const EVERY_FORM: ReadonlyMap<number, ReadonlyArray<Said>> = new Map<number, ReadonlyArray<Said>>([
  [5, [["finishes", [], null, false]]],
  [6, [["rooms/Note", [], null, false]]],
  [7, [["finishes.md", [], null, false]]],
  [8, [["finishes", [], "the chosen finishes", false]]],
  [9, [["kitchen-sink", ["Tables"], null, false]]],
  [10, [["kitchen-sink", ["Lists", "Nested"], null, false]]],
  [11, [["", ["Further down"], null, false]]],
  [12, [["finishes", ["^abc123"], null, false]]],
  [13, [["Note", [], null, false]]],
  [14, [["greenhouse", [], null, false]]],
  [15, [["Café", [], null, false]]],
  [16, [["paint colours", [], null, false]]],
  [17, [["handle.png", [], null, true]]],
  [18, [["handle.png", [], "40", true]]],
  [19, [["finishes", [], null, true]]],
  [20, [["report.pdf", [], null, false]]],
  [21, [["house.olai", [], null, false]]],
  [22, [["house.olai", ["kitchen"], null, false]]],
  [23, [["house", [], null, false]]],
  [24, [["nowhere", [], null, false]]],
  [25, []],
  [26, []],
  [30, [["kitchen-sink", [], "the sink table", false]]],
])

test("every line of the fixture reads as the wikilink it writes, and no other", () => {
  const tree = parse(readFileSync(FIXTURE, "utf8"))
  const byLine = new Map<number, Array<Said>>()
  for (const link of wikilinksOf(tree)) {
    const line = link.position?.start.line ?? -1
    byLine.set(line, [...(byLine.get(line) ?? []), said(link)])
  }
  for (const [line, expected] of EVERY_FORM) expect({ line, links: byLine.get(line) ?? [] }).toEqual({ line, links: [...expected] })
  expect([...byLine.keys()].filter((line) => !EVERY_FORM.has(line))).toEqual([])
})

test("a picture embed's width, or width and height, is its alias", () => {
  expect(read("![[handle.png|200]]")).toEqual([["handle.png", [], "200", true]])
  expect(read("![[handle.png|200x100]]")).toEqual([["handle.png", [], "200x100", true]])
})

test("a wikilink shows its words as text, never as Markdown", () => {
  const [link] = wikilinksOf(parse("[[finishes|*not* `code`]]"))
  expect(link?.children).toEqual([{ type: "text", value: "*not* `code`" }])
  const [plain] = wikilinksOf(parse("[[kitchen-sink#Lists#Nested]]"))
  expect(plain?.children).toEqual([{ type: "text", value: "kitchen-sink > Lists > Nested" }])
})

test("code, a comment, an escape and a broken pair hold no wikilink", () => {
  for (const text of [
    "`[[finishes]]`",
    "```\n[[finishes]]\n```",
    "    [[finishes]]",
    "<!-- [[finishes]] -->",
    "\\[[finishes]]",
    "[[finishes",
    "[[]]",
    "[[ ]]",
    "[[#]]",
    "[[fini\nshes]]",
    "[[a]b]]",
    "[[a[b]]",
  ]) expect([text, read(text)]).toEqual([text, []])
})

test("a row's title is read like any text", () => {
  expect(read("kitchen remodel with [[finishes]] #home")).toEqual([["finishes", [], null, false]])
})

test("an address holding a space is one, title and all, and code keeps its text", () => {
  expect(linksOf(parse("see [the brief](the brief.md)")).map((one) => one.url)).toEqual(["the brief.md"])
  expect(linksOf(parse(`see [the brief](the brief.md "Oak")`)).map((one) => [one.url, one.title])).toEqual([["the brief.md", "Oak"]])
  expect(linksOf(parse("see [the brief](<the brief.md>)")).map((one) => one.url)).toEqual(["the brief.md"])
  expect(linksOf(parse("see [the brief](brief.md)")).map((one) => one.url)).toEqual(["brief.md"])
  expect(linksOf(parse("see `[the brief](the brief.md)`"))).toEqual([])
})

test("a spaced address holds no bracket, and a title in parentheses closes before the next one", () => {
  expect(linksOf(parse("see [the brief](the [old] brief.md)")).map((one) => one.url)).toEqual([])
  expect(linksOf(parse("see [the brief](the brief.md (Oak))")).map((one) => [one.url, one.title])).toEqual([["the brief.md", "Oak"]])
  // A `(` with no `)` before the next bracket is the address's own, and the
  // bracket then ends it; a `(…)` with nothing after is a title with no `)`.
  expect(linksOf(parse("see [the brief](the brief (draft [old] .md)")).map((one) => one.url)).toEqual([])
  expect(linksOf(parse("see [the brief](the brief (draft.md)")).map((one) => one.url)).toEqual([])
})

/**
 * A LINK HOLDS NO LINK — CommonMark's rule, which a wikilink keeps as an
 * inner `[words](address)` does: the wikilink is read, and the label around it
 * is the characters it is. The page draws this tree, so there is no link
 * inside a link to draw.
 */
test("a wikilink inside a link's words leaves that label no link", () => {
  const tree = parse("[see [[finishes]] here](other.md)")
  expect(linksOf(tree)).toEqual([])
  expect(wikilinksOf(tree).map(said)).toEqual([["finishes", [], null, false]])
  // A picture may hold a link, and so it holds a wikilink as its words.
  const picture = parse("![see [[finishes]]](plan.png)")
  expect(JSON.stringify(picture.children[0], (key, value) => key === "position" ? undefined : value))
    .toBe(JSON.stringify({ type: "paragraph", children: [{ type: "image", title: null, url: "plan.png", alt: "see finishes" }] }))
  // A label opened after the wikilink is a label like any other.
  expect(linksOf(parse("[[finishes]] and [the brief](brief.md)")).map((one) => one.url)).toEqual(["brief.md"])
  expect(linksOf(parse("[a [[finishes]] b](x.md) then [c](y.md)")).map((one) => one.url)).toEqual(["y.md"])
})

/**
 * Each shape the two constructs could be made to read twice, at eight times
 * the length, held against a text of COMMONMARK'S OWN LINKS of the same two
 * lengths parsed in the same moment. The parser is not quite linear on any
 * text that makes a tree node every few characters — its event list and the
 * heap grow with the tree — and a loaded machine slows everything; the
 * baseline pays both alike, so the ratio of the two growths is what is left of
 * the constructs. Today each shape grows as the links do (0.5 to 1.1 of their
 * growth, measured); a construct that read to the line's end from every `](`
 * — as the spaced address once did — grows several times faster, and so does
 * CommonMark's own run of `]` (8 of it).
 */
test("no text makes the constructs read the same characters again and again", () => {
  const shapes: ReadonlyArray<(n: number) => string> = [
    (n) => "[a](b ".repeat(n),
    (n) => "[a](".repeat(n),
    (n) => "[a](b c d (".repeat(n),
    (n) => `[a](b c d "`.repeat(n),
    (n) => "[a](b" + " ".repeat(n * 5),
    (n) => "[[a]] ".repeat(n),
    (n) => "[x [[a]] ".repeat(n),
    (n) => "[a] ".repeat(n) + "(b c)",
  ]
  const time = (text: string): number => {
    const started = performance.now()
    parse(text)
    return performance.now() - started
  }
  const best = (text: string): number => Math.max(Math.min(time(text), time(text), time(text)), 0.05)
  const links = (length: number): string => "[a](b) ".repeat(Math.ceil(length / 7)).slice(0, length)
  for (const shape of shapes) {
    time(shape(125))
    const [small, large] = [shape(250), shape(2_000)]
    const growth = best(large) / best(small)
    const baseline = best(links(large.length)) / best(links(small.length))
    expect({ shape: shape(1), linear: growth / baseline < 3 }).toEqual({ shape: shape(1), linear: true })
  }
}, 20_000)

// ── comments and highlights ────────────────────────────────────────────

/** A tree as a test says it: each node its type, a text its value, and a
 *  node with children its type and theirs — positions left out. */
type Shape = string | ReadonlyArray<Shape>

const shapeOf = (node: Nodes): Shape => {
  if (node.type === "text" || node.type === "inlineCode" || node.type === "code") return `${node.type === "text" ? "" : `${node.type}:`}${node.value}`
  if ("children" in node) return [node.type, ...node.children.map(shapeOf)]
  return node.type
}

/** The blocks a text parses into, as shapes. */
const blocks = (text: string): ReadonlyArray<Shape> => parse(text).children.map(shapeOf)

test("a comment in a line is not in the tree, and the words around it are", () => {
  expect(blocks("before %%words%% after")).toEqual([["paragraph", "before ", "comment", " after"]])
  expect(blocks("one %%across\ntwo%% lines")).toEqual([["paragraph", "one ", "comment", " lines"]])
})

test("a block between two `%%` lines is one comment, whatever it holds", () => {
  expect(blocks("%%\n# a heading\n\n- a list\n> a quote\n\n```\ncode\n```\n%%")).toEqual(["comment"])
  expect(blocks("before\n\n%%\nhidden\n\nstill hidden\n%%\n\nafter")).toEqual([["paragraph", "before"], "comment", ["paragraph", "after"]])
})

test("words after a block comment's closing `%%` are drawn, as markdown", () => {
  expect(blocks("%%\nhidden\n%% and **shown**")).toEqual(["comment", ["paragraph", "and ", ["strong", "shown"]]])
  expect(blocks("%%hidden%% and **shown**")).toEqual([["paragraph", "comment", " and ", ["strong", "shown"]]])
})

test("a line that is only a comment is nothing, and no empty paragraph", () => {
  expect(blocks("%%only this%%")).toEqual(["comment"])
  expect(blocks("one\n\n%%only this%%\n\ntwo")).toEqual([["paragraph", "one"], "comment", ["paragraph", "two"]])
  // Inside a paragraph it is a comment in the paragraph, which stays one.
  expect(blocks("one\n%%only this%%\ntwo")).toEqual([["paragraph", "one\n", "comment", "\ntwo"]])
})

test("a comment in a heading leaves the heading's words", () => {
  expect(blocks("## Heading with %%hidden%% words")).toEqual([["heading", "Heading with ", "comment", " words"]])
})

test("a line opening `%%` that does not close on it starts a block comment wherever it stands", () => {
  expect(blocks("A paragraph line\n%%\nprivate\n\nmore private\n%%")).toEqual([["paragraph", "A paragraph line"], "comment"])
  expect(blocks("A paragraph line\n%%\nprivate\n%% words after the close")).toEqual([["paragraph", "A paragraph line"], "comment", ["paragraph", "words after the close"]])
  expect(blocks("%%\nprivate\n%% words after the close")).toEqual(["comment", ["paragraph", "words after the close"]])
})

test("a never-closed `%%` is two characters: what follows reads as it would without them", () => {
  expect(blocks("%%\n# H\n- one\n- two\n> a quote\n\n| a |\n| --- |\n| b |")).toEqual([
    ["paragraph", "%%"],
    ["heading", "H"],
    ["list", ["listItem", ["paragraph", "one"]], ["listItem", ["paragraph", "two"]]],
    ["blockquote", ["paragraph", "a quote"]],
    ["table", ["tableRow", ["tableCell", "a"]], ["tableRow", ["tableCell", "b"]]],
  ])
  // Over generated texts with no other `%%`: the same blocks as a word in its
  // place, the word aside.
  const rests = generatedTexts(1500, 10, 11).filter((rest) => !rest.includes("%"))
  for (const rest of rests) {
    const unclosed = blocks(`%%\n${rest}`).slice(1)
    const word = blocks(`ab\n${rest}`).slice(1)
    expect([rest, unclosed]).toEqual([rest, word])
  }
})

test("a comment that is never closed is the characters as written", () => {
  expect(blocks("%%\nnot closed")).toEqual([["paragraph", "%%\nnot closed"]])
  expect(blocks("a %%b")).toEqual([["paragraph", "a %%b"]])
  expect(blocks("> %%\n> quoted\n\noutside %%")).toEqual([["blockquote", ["paragraph", "%%\nquoted"]], ["paragraph", "outside %%"]])
})

test("an escaped `%`, a code span and a code block hold no comment", () => {
  expect(blocks("\\%\\%a\\%\\%")).toEqual([["paragraph", "%%a%%"]])
  expect(blocks("`%%a%%`")).toEqual([["paragraph", "inlineCode:%%a%%"]])
  expect(blocks("```\n%%\na\n%%\n```")).toEqual(["code:%%\na\n%%"])
})

test("`==words==` is a highlight", () => {
  expect(blocks("a ==marked== word")).toEqual([["paragraph", "a ", ["highlight", "marked"], " word"]])
  expect(blocks("==across\nlines==")).toEqual([["paragraph", ["highlight", "across\nlines"]]])
})

test("a highlight and emphasis nest either way, as `~~` does", () => {
  expect(blocks("==a **bold** b==")).toEqual([["paragraph", ["highlight", "a ", ["strong", "bold"], " b"]]])
  expect(blocks("**a ==b== c**")).toEqual([["paragraph", ["strong", "a ", ["highlight", "b"], " c"]]])
  expect(blocks("**a ==b** c==")).toEqual([["paragraph", ["strong", "a ==b"], " c=="]])
})

test("a highlight holds no highlight: a closer pairs with the last opener", () => {
  expect(blocks("==a ==b== c==")).toEqual([["paragraph", "==a ", ["highlight", "b"], " c=="]])
  expect(blocks("==a== ==b==")).toEqual([["paragraph", ["highlight", "a"], " ", ["highlight", "b"]]])
})

test("an equals sign that marks nothing is the character it is", () => {
  expect(blocks("a == b and c == d")).toEqual([["paragraph", "a == b and c == d"]])
  expect(blocks("a = b")).toEqual([["paragraph", "a = b"]])
  expect(blocks("a ===b=== c")).toEqual([["paragraph", "a ===b=== c"]])
  expect(blocks("Title\n===")).toEqual([["heading", "Title"]])
})

test("a code span and an escape hold no highlight", () => {
  expect(blocks("`==x==`")).toEqual([["paragraph", "inlineCode:==x=="]])
  expect(blocks("\\==x==")).toEqual([["paragraph", "==x=="]])
})

// ── callouts ───────────────────────────────────────────────────────────

/** A callout as a test says it: its kind, its fold, its title's shape and its
 *  body's blocks. */
const calloutOf = (node: Nodes): unknown =>
  node.type === "callout"
    ? [node.kind, node.fold, shapeOf(node.children[0]), node.children.slice(1).map(shapeOf)]
    : shapeOf(node)

const callouts = (text: string): ReadonlyArray<unknown> => parse(text).children.map(calloutOf)

test("a quote whose first line is `[!type]` is a callout, its title and its body", () => {
  expect(callouts("> [!note]\n> The body.")).toEqual([["note", null, ["calloutTitle"], [["paragraph", "The body."]]]])
  expect(callouts("> [!tip] My title\n> The body.")).toEqual([["tip", null, ["calloutTitle", "My title"], [["paragraph", "The body."]]]])
  expect(callouts("> [!tip] Only a title")).toEqual([["tip", null, ["calloutTitle", "Only a title"], []]])
})

test("a callout's title is phrasing: marks, code and a wikilink are drawn", () => {
  expect(callouts("> [!tip] A **bold** `code` [[finishes]]")).toEqual([
    ["tip", null, ["calloutTitle", "A ", ["strong", "bold"], " ", "inlineCode:code", " ", ["wikilink", "finishes"]], []],
  ])
})

test("`-` folds a callout and `+` makes it foldable and open", () => {
  expect(callouts("> [!faq]- Folded\n> Hidden body.")).toEqual([["faq", "-", ["calloutTitle", "Folded"], [["paragraph", "Hidden body."]]]])
  expect(callouts("> [!faq]+ Open")).toEqual([["faq", "+", ["calloutTitle", "Open"], []]])
})

test("a callout nests inside a callout, and its body is any Markdown", () => {
  expect(callouts("> [!note] Outer\n> > [!warning] Inner\n> > Inner body.\n>\n> Outer body.")).toEqual([
    ["note", null, ["calloutTitle", "Outer"], [
      ["callout", ["calloutTitle", "Inner"], ["paragraph", "Inner body."]],
      ["paragraph", "Outer body."],
    ]],
  ])
  const body = "> - a list\n>\n> ```\n> code\n> ```\n>\n> ![[handle.png]]"
  const [callout] = parse(`> [!example]\n${body}`).children
  const [quote] = parse(body).children
  const strip = (nodes: unknown): string => JSON.stringify(nodes, (key, value) => key === "position" ? undefined : value)
  expect(callout?.type).toBe("callout")
  expect(strip(callout?.type === "callout" ? callout.children.slice(1) : null)).toBe(strip(quote?.type === "blockquote" ? quote.children : null))
})

test("a kind in any capitals names the same type, and an unknown one draws as a note", () => {
  expect(callouts("> [!NOTE]\n> [!Warning] is words here")).toEqual([["NOTE", null, ["calloutTitle"], [["paragraph", "[!Warning] is words here"]]]])
  expect(["NOTE", "Warning", "faq", "CITE", "custom"].map(calloutFamily)).toEqual(["note", "warning", "question", "quote", "note"])
  expect(["NOTE", "faq", "custom"].map(calloutShown)).toEqual(["Note", "Faq", "Custom"])
})

test("a `[!type]` that does not open a quote is the text it is", () => {
  expect(callouts("> first\n> [!note] second")).toEqual([["blockquote", ["paragraph", "first\n[!note] second"]]])
  expect(callouts("> first\n>\n> [!note] second")).toEqual([["blockquote", ["paragraph", "first"], ["paragraph", "[!note] second"]]])
  expect(callouts("> [!]\n> body")).toEqual([["blockquote", ["paragraph", "[!]\nbody"]]])
  expect(callouts("[!note] outside")).toEqual([["paragraph", "[!note] outside"]])
  expect(callouts("```\n> [!note]\n```")).toEqual(["code:> [!note]"])
})

// ── block ids ──────────────────────────────────────────────────────────

/** Each block of a text that carries an id: its type and the id. */
const named = (text: string): ReadonlyArray<readonly [string, string]> => {
  const found: Array<readonly [string, string]> = []
  const visit = (node: Nodes): void => {
    if (node.data?.blockId !== undefined) found.push([node.type, node.data.blockId])
    if ("children" in node) for (const child of node.children) visit(child)
  }
  visit(parse(text))
  return found
}

test("an id at the end of a paragraph names the paragraph, and an item's names the item", () => {
  expect(named("A paragraph. ^fact1")).toEqual([["paragraph", "fact1"]])
  expect(blocks("A paragraph. ^fact1")).toEqual([["paragraph", "A paragraph. ", "blockId"]])
  expect(named("- an item ^item-1\n- another")).toEqual([["listItem", "item-1"]])
  expect(named("Two lines\nand an id ^two")).toEqual([["paragraph", "two"]])
})

test("a task's words are its own, as GitHub's task list reads them, with or without an id", () => {
  const [item] = listItems(parse("- [x] done thing"))
  expect(item?.checked).toBe(true)
  expect(blocks("- [x] done thing")).toEqual([["list", ["listItem", ["paragraph", "done thing"]]]])
  const words = item?.children[0]?.type === "paragraph" ? item.children[0].children[0] : undefined
  expect(words?.position?.start.column).toBe(7)
  expect(readText("- [x] done thing").words).toBe("done thing")
  expect(named("- [ ] open task ^t1")).toEqual([["listItem", "t1"]])
})

test("an id alone under a block that has one already is the text it is", () => {
  expect(named("a\n\n^one\n\n^two")).toEqual([["paragraph", "one"]])
  expect(blocks("a\n\n^one\n\n^two")).toEqual([["paragraph", "a"], ["paragraph", "^two"]])
})

test("an id alone on a line names the block above it, and is not drawn", () => {
  for (const [above, type] of [
    ["- a\n- b", "list"],
    ["> quoted", "blockquote"],
    ["> [!note] A callout", "callout"],
    ["| a |\n| --- |\n| b |", "table"],
    ["```\ncode\n```", "code"],
  ] as const) {
    expect([above, named(`${above}\n\n^the-block`)]).toEqual([above, [[type, "the-block"]]])
    expect([above, parse(`${above}\n\n^the-block`).children.length]).toEqual([above, 1])
  }
})

test("an id with no block above it, and a caret that is not an id, are text", () => {
  expect(named("A paragraph. ^fact1 ")).toEqual([["paragraph", "fact1"]])
  expect(blocks("x ^b and more")).toEqual([["paragraph", "x ^b and more"]])
  expect(blocks("^alone")).toEqual([["paragraph", "^alone"]])
  expect(blocks("x^2 and a ^ b")).toEqual([["paragraph", "x^2 and a ^ b"]])
  expect(blocks("^word in the middle")).toEqual([["paragraph", "^word in the middle"]])
  expect(blocks("an id ^mid then words")).toEqual([["paragraph", "an id ^mid then words"]])
  expect(blocks("## A heading ^no")).toEqual([["heading", "A heading ^no"]])
  expect(blocks("`code ^no`")).toEqual([["paragraph", "inlineCode:code ^no"]])
  expect(named("x^2 ^ a [^1]\n\n[^1]: note")).toEqual([])
})
