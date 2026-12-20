/**
 * THE DAY, DRAWN: a pin says its clock, its words and its list where the model
 * put it, now is written between what has gone and what is coming, and a chip
 * says how late.
 */
import { expect, test } from "bun:test"
import { renderToString } from "@solidjs/web"

import { CATALOGUE } from "../catalogue.ts"
import { accept, type Draft, type Item, type Lookup, shownOf } from "../kit.ts"
import { DRAWINGS } from "../solid/catalogue.ts"
import { WidgetGrid } from "../solid/Grid.tsx"
import type { LinkComponent } from "../solid/Line.tsx"

const TODAY = "2026-08-12"
const ITEMS: ReadonlyArray<Item> = [
  { id: "early", label: "deliver the cabinets", source: "Calendar", at: `${TODAY}T08:00` },
  { id: "morning", label: "measure the alcove", source: "Agenda", at: `${TODAY}T09:00` },
  { id: "late", label: "order the worktop", source: "Agenda", tone: "alarm", at: "2026-08-11" },
]
const LOOKUP: Lookup = {
  item: (id) => ITEMS.find((one) => one.id === id),
  waiting: () => undefined,
  today: TODAY,
}

const Link: LinkComponent = (props) => <a href={props.href} class={props.class}>{props.children}</a>

const taken = (ids: ReadonlyArray<string>): Draft => {
  const answer = accept(CATALOGUE, [], "day", { ids }, LOOKUP)
  if (!answer.ok) throw new Error(answer.refused)
  return answer.draft
}
const page = (ids: ReadonlyArray<string>, now?: string): string =>
  renderToString(() => <WidgetGrid shown={shownOf(CATALOGUE, taken(ids), LOOKUP)} drawings={DRAWINGS} Link={Link} now={now} />)

test("a pin says its time, its words and its list, and stands where the model put it", () => {
  const html = page(["morning"])
  expect(html).toContain(`data-line-id="morning"`)
  expect(html).toContain("--wk-at:14.29%")
  expect(html).toContain("--wk-lane:0")
  expect(html).toContain("--wk-tag:22%")
  expect(html).toContain(`<b class="wk-pin-time">09:00</b>`)
})

test("now is written between the pins gone and the pins coming, with its clock", () => {
  const html = page(["early", "morning"], `${TODAY}T08:40`)
  const now = html.indexOf("wk-day-now")
  expect(now).toBeGreaterThan(html.indexOf(`<b class="wk-pin-time">08:00</b>`))
  expect(now).toBeLessThan(html.indexOf(`<b class="wk-pin-time">09:00</b>`))
  expect(html).toContain("now 08:40")
})

test("with no instant from the host, or on another day, no now is drawn", () => {
  for (const now of [undefined, "2026-08-13T08:40"]) {
    const html = page(["early", "morning"], now)
    expect(html).not.toContain("wk-day-now")
    expect(html).not.toContain("wk-day-gone")
  }
})

test("a late chip says how late", () => {
  const html = page(["late"])
  expect(html).toContain("wk-chip-late")
  expect(html).toContain("1 day late")
  expect(html).toContain(`data-tone="alarm"`)
})
