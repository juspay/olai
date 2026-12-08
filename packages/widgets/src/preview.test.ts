/** THE WEBSITE'S WIDGET PREVIEWS ARE THE KIT'S OWN DRAWINGS, and stay so. */
import { expect, test } from "bun:test"

import { CATALOGUE } from "./catalogue.ts"
import { PREVIEW_FILE, previewOf, previewText, SAMPLE_CALLS } from "./preview.tsx"

test("every widget of the catalogue has one sample call, and no sample names a widget that is not there", () => {
  expect(Object.keys(SAMPLE_CALLS).sort()).toEqual(CATALOGUE.map((widget) => widget.kind).sort())
})

test("each sample is accepted and drawn as its own kind, and the whole page draws every kind", () => {
  const preview = previewOf()
  for (const one of preview.widgets) expect(one.html).toContain(`data-widget="${one.kind}"`)
  for (const widget of CATALOGUE) expect(preview.page).toContain(`data-widget="${widget.kind}"`)
})

test("the whole page is a board: the day across the top, the timeline at the side, now on the day", () => {
  const { page } = previewOf()
  expect(page).toContain(`data-widget="day" data-width="full" data-at="1" data-seat="top"`)
  expect(page).toContain(`data-seat="side"`)
  expect(page).toContain("now 08:40")
})

test("a preview holds no link and no script", () => {
  const preview = previewOf()
  for (const html of [preview.page, ...preview.widgets.map((one) => one.html)]) {
    expect(html).not.toMatch(/<a[\s>]|href=|<script/i)
  }
})

test("website/src/generated/widgets.json is what the kit draws now (run `just website-widgets` when this fails)", async () => {
  expect(await Bun.file(PREVIEW_FILE).text()).toBe(previewText())
})
