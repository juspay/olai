/**
 * ONE DECIDER FOR A DEAD STANDARD LINK.
 *
 * What an agent is told a record's dead links are (`@olai/format`'s
 * `deadLinksIn`) and what the page draws a dead link as (`./links.ts`) are the
 * same question asked of one rule, `standardLanding`. So the two are held to
 * each other here over a house and a garden: the same text, the same files
 * served, and the links the page marks dead must be the links the reading
 * reports, as written.
 */
import { deadLinksIn, namesOf } from "@olai/format"
import { TEST_CLAIMS } from "@olai/format/testlib"
import { read } from "@olai/prose/read.ts"
import { expect, test } from "bun:test"

import { installPipeline } from "../chunk.ts"
import * as pipeline from "../pipeline.ts"
import { renderMarkdown } from "../render.ts"
import { applyLink } from "./links.ts"

installPipeline(pipeline)

/** The garden's note, which is where every link below is written. */
const FROM = "garden/beds.md"

/** A directory holding the house, the beds and a photograph of the shed. */
const NAMES = namesOf(TEST_CLAIMS, ["house.md", "garden/beds.md", "garden/shed.png"])

/** Two links that find nothing, and five that are not dead for five different
 *  reasons: a file that is served, one with a fragment, a picture, a row of
 *  the writer's own outline, and the web. */
const SOURCE = [
  "[the house](../house.md)",
  "[the rows](beds.md#rows)",
  "![the shed](shed.png)",
  "[the pond](pond.md)",
  "[the gate](../garden%20gate.md)",
  "[this row](#olai-row-1)",
  "[a catalogue](https://example.com/pond.md)",
].join("\n\n")

/** Each link the page drew dead, by the href it was written with. */
const drawnDead = (html: string): ReadonlyArray<string> =>
  [...html.matchAll(/<a\b[^>]*>/g)]
    .filter((tag) => tag[0].includes('data-dead="true"'))
    .map((tag) => /data-link-written="([^"]*)"/.exec(tag[0])?.[1] ?? "")
    .sort()

test("a link is drawn dead exactly when the reading calls it dead", () => {
  const drawn = drawnDead(renderMarkdown(TEST_CLAIMS, SOURCE, FROM, NAMES))
  const held = deadLinksIn(NAMES, FROM, [read(SOURCE)]).map((link) => link.written).sort()
  expect(drawn).toEqual(["../garden%20gate.md", "pond.md"])
  expect(drawn).toEqual([...held])
})

test("a directory nobody has yet judges nothing", () => {
  expect(drawnDead(renderMarkdown(TEST_CLAIMS, SOURCE, FROM))).toEqual([])
  expect(drawnDead(renderMarkdown(undefined, SOURCE, FROM, NAMES))).toEqual([])
})

test("every link heals when the files it looks for arrive", () => {
  const whole = namesOf(TEST_CLAIMS, [...NAMES.served, "garden/pond.md", "garden gate.md"])
  expect(drawnDead(renderMarkdown(TEST_CLAIMS, SOURCE, FROM, whole))).toEqual([])
  expect(deadLinksIn(whole, FROM, [read(SOURCE)])).toEqual([])
})

// ── the page's writer and the tree's agree ─────────────────────────────

/** The one `<a>` of a rendering, as its attributes. */
const anchorOf = (html: string): Map<string, string> => {
  const tag = /<a\b([^>]*)>/.exec(html)?.[1] ?? ""
  return new Map([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((one) => [one[1] as string, one[2] as string]))
}

/** Just enough of an element for {@link applyLink}: its attributes, and the
 *  `data-` ones read through `dataset`, as the page's own are. */
const onThePage = (attributes: Map<string, string>, words: string): { readonly element: HTMLElement; readonly attributes: Map<string, string> } => {
  const held = new Map(attributes)
  const element = {
    get dataset() {
      return Object.fromEntries([...held].filter(([key]) => key.startsWith("data-"))
        .map(([key, value]) => [key.slice(5).replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase()), value]))
    },
    getAttribute: (key: string) => held.get(key) ?? null,
    setAttribute: (key: string, value: string) => void held.set(key, value),
    removeAttribute: (key: string) => void held.delete(key),
    classList: { toggle: () => true },
    textContent: words,
  }
  return { element: element as unknown as HTMLElement, attributes: held }
}

test("the page keeps a link's address as the tree drew it, a file olai does not open included", () => {
  const cases: ReadonlyArray<readonly [string, string, boolean]> = [
    ["[a text file](../art/notes.txt)", "notes/doc.md", true],
    ["[a sound](../art/sound.wav)", "notes/doc.md", true],
    ["[a canvas](../Board.canvas)", "notes/doc.md", true],
    ["[the house](../house.md)", FROM, true],
    // A plugin's README, drawn with no directory to judge it by.
    ["[the docs](./docs.md)", "_olai/plugins/greeting/README.md", false],
    ["[a text file](notes.txt)", "_olai/plugins/greeting/README.md", false],
  ]
  for (const [source, from, judged] of cases) {
    const claims = judged ? TEST_CLAIMS : undefined
    const names = judged ? NAMES : undefined
    const tree = anchorOf(renderMarkdown(claims, source, from, names))
    const page = onThePage(tree, "words")
    applyLink(page.element, claims, names, from)
    expect([source, page.attributes.get("href")]).toEqual([source, tree.get("href")])
    expect([source, tree.get("href")]).not.toEqual([source, undefined])
  }
})
