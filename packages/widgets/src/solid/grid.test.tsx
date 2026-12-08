/**
 * THE BOARD: where the kit puts each drawing — across the top, down the side,
 * or in the main column — and what it says about each cell's place in the
 * agent's order.
 */
import { expect, test } from "bun:test"
import { renderToString, type JSX } from "@solidjs/web"

import { CATALOGUE } from "../catalogue.ts"
import { accept, type Draft, type Item, type Lookup, shownOf } from "../kit.ts"
import { DRAWINGS } from "./catalogue.ts"
import { WidgetGrid } from "./Grid.tsx"
import type { LinkComponent } from "./Line.tsx"

const ITEMS: ReadonlyArray<Item> = [
  { id: "a", label: "order the worktop", source: "Agenda", tone: "alarm", at: "2026-08-11" },
  { id: "b", label: "measure the alcove", source: "Agenda", at: "2026-08-12T09:00" },
  { id: "c", label: "Alice", detail: "cabinets", source: "Letters", at: "2026-08-14" },
]
const LOOKUP: Lookup = {
  item: (id) => ITEMS.find((one) => one.id === id),
  waiting: () => undefined,
  today: "2026-08-12",
}

const Link: LinkComponent = (props) => <a href={props.href} class={props.class}>{props.children}</a>

const draftOf = (...calls: ReadonlyArray<readonly [string, unknown]>): Draft =>
  calls.reduce<Draft>((draft, [kind, args]) => {
    const answer = accept(CATALOGUE, draft, kind, args, LOOKUP)
    if (!answer.ok) throw new Error(answer.refused)
    return answer.draft
  }, [])

const board = (draft: Draft, children?: () => JSX.Element) =>
  renderToString(() => <WidgetGrid shown={shownOf(CATALOGUE, draft, LOOKUP)} drawings={DRAWINGS} Link={Link}>{children?.()}</WidgetGrid>)

test("the day runs across the top, a timeline stands at the side, and every other widget is in the main column, each cell saying its place in the agent's order", () => {
  const html = board(draftOf(
    ["headline", { text: "One late row and one due today." }],
    ["day", { ids: ["a", "b"] }],
    ["list", { items: [{ id: "a" }] }],
    ["timeline", { ids: ["b", "c"] }],
  ))
  expect(html).toContain(`data-widget="day" data-width="full" data-at="1" data-seat="top"`)
  expect(html.indexOf(`data-widget="day"`)).toBeLessThan(html.indexOf(`class="wk-grid"`))
  expect(html).toContain("data-side=")
  expect(html).toContain(`data-widget="timeline" data-width="full" data-at="3" data-seat="side"`)
  expect(html).toContain(`data-widget="list" data-width="full" data-at="2" data-seat="main"`)
})

test("with no timeline there is no side column", () => {
  const html = board(draftOf(
    ["headline", { text: "One late row." }],
    ["list", { items: [{ id: "a" }] }],
  ))
  expect(html).not.toContain("data-side")
  expect(html).not.toContain("wk-side")
})

test("a timeline with nothing in the main column takes the main column", () => {
  const html = board(draftOf(["day", { ids: ["a", "b"] }], ["timeline", { ids: ["b", "c"] }]))
  expect(html).not.toContain("wk-side")
  expect(html).toContain(`data-widget="timeline" data-width="full" data-at="1" data-seat="main"`)
})

test("the first focus is captioned First and the second Then", () => {
  const html = board(draftOf(["focus", { id: "a", why: "Late." }], ["focus", { id: "b", why: "Today." }]))
  expect(html.indexOf(">First<")).toBeLessThan(html.indexOf(">Then<"))
})

test("the host's own card is the last thing in the main column", () => {
  const html = board(draftOf(["headline", { text: "One late row." }], ["timeline", { ids: ["b", "c"] }]),
    () => <section data-testid="mine">Also waiting</section>)
  expect(html.indexOf(`data-testid="mine"`)).toBeGreaterThan(html.lastIndexOf(`class="wk-row"`))
  expect(html.indexOf(`data-testid="mine"`)).toBeLessThan(html.indexOf(`class="wk-side"`))
})

test("two halves still share a row, and a half alone has its own", () => {
  const html = board(draftOf(
    ["list", { items: [{ id: "a" }], width: "half" }],
    ["list", { items: [{ id: "b" }], width: "half" }],
    ["list", { items: [{ id: "c" }], width: "half" }],
  ))
  const rows = html.split(`<div class="wk-row">`).slice(1)
  expect(rows.map((row) => (row.match(/class="wk-cell"/g) ?? []).length)).toEqual([2, 1])
})
