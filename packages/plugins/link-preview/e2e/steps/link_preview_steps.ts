import * as assert from "node:assert/strict"
import { readFileSync, existsSync } from "node:fs"
import { join } from "node:path"
import { Given, When, Then } from "@olai/tests/harness/runner.ts"
import { attr, DESC, POLL_TIMEOUT, SEE_REFS, TITLE_EDITOR, ZOOM } from "@olai/tests/harness/world.ts"
import { linesDrawn } from "@olai/tests/harness/lines.ts"
import type { Locator } from "@olai/tests/harness/playwright.ts"
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts"
import { selector } from "@olai/web/testlib"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { TESTID } from "../../src/testids.ts"
import { TESTID as MARKDOWN } from "@olai/markdown-ui/testids.ts"
import { BLOCK_ROOT } from "@olai/markdown-ui/root.ts"

const card = (world: OlaiWorld) => world.wholeWindow().getByTestId(TESTID.linkPreview)
const link = (world: OlaiWorld, label: string) => world.frontLane().locator(`${DESC} a`).getByText(label, { exact: true }).first()
const records = () => [
  { id: "preview-source", ord: "a0", title: "Preview source", desc: "[target](/#preview-target) [dead](/#preview-missing) [row](/preview.olai#preview-target) [wrong row](/house.olai#preview-target) [outline](/preview.olai) [document](/preview.md) [heading](/preview.md#section-1) [missing heading](/preview.md#absent) [local](#preview-target) [external](https://example.com)", see: ["preview-target"] },
  { id: "preview-parent", ord: "a1", title: "Preview parent" },
  { id: "preview-target", parent: "preview-parent", ord: "a0", title: "Preview target #sample", todo: "2026-10-04", date: "2026-10-04", desc: "A live note with [nested](/#preview-destination).\n\n- [ ] Cannot toggle this\n\nMore prose." },
  ...["one", "two", "three", "four"].map((word, i) => ({ id: `preview-child-${i}`, parent: "preview-target", ord: `a${i}`, title: `Child ${word}`, todo: "2026-10-04" })),
  { id: "preview-destination", ord: "a2", title: "Preview destination" },
  { id: "preview-extra", ord: "a3", title: "Extra root" },
]
const write = (world: OlaiWorld, rows: unknown[]) => world.writeServed("preview.olai", rows.map(row => JSON.stringify(row)).join("\n"))
Given("the link preview examples are served", function (this: OlaiWorld) {
  write(this, records())
  this.writeServed("preview.md", "# Document\n\nOpening paragraph with [lost document](preview-missing.md) and [the end](#end).\n\n## Section\n\nFirst section text\n\n## Section\n\nSecond section text\n\n## End\n\nThird section text\n")
})
When("I hover the preview link {string}", async function (this: OlaiWorld, label: string) { await link(this, label).hover() })
When("a target link replaces the local link under the stationary pointer", async function (this: OlaiWorld) {
  await link(this, "local").evaluate(el => {
    const replacement = el.cloneNode(true) as HTMLAnchorElement
    replacement.href = "/#preview-target"
    el.replaceWith(replacement)
  })
})
When("I move slightly within the preview link {string}", async function (this: OlaiWorld, label: string) {
  const box = (await link(this, label).boundingBox())!
  await this.page.mouse.move(box.x + box.width / 2 + 2, box.y + box.height / 2)
})
When("I focus the preview link {string}", async function (this: OlaiWorld, label: string) { await link(this, label).focus() })
When("I blur the preview link", async function (this: OlaiWorld) { await this.page.evaluate(() => (document.activeElement as HTMLElement)?.blur()) })
When("I move onto the preview card", async function (this: OlaiWorld) { await card(this).hover() })
When("I leave the preview card", async function (this: OlaiWorld) { await this.page.mouse.move(0, 0); await this.page.evaluate(() => (document.activeElement as HTMLElement)?.blur()) })
When("I briefly hover the preview link {string}", async function (this: OlaiWorld, label: string) { await link(this, label).hover(); await this.page.mouse.move(0, 0) })
Then("the link preview contains {string}", async function (this: OlaiWorld, text: string) {
  await this.waitUntil(async () => (await card(this).textContent())?.includes(text) === true, `preview to contain ${text}`)
})
Then("the link preview does not contain {string}", async function (this: OlaiWorld, text: string) { assert.ok(!(await card(this).textContent())?.includes(text)) })
Then("there is exactly one link preview", async function (this: OlaiWorld) { assert.equal(await card(this).count(), 1) })
Then("the link preview closes", async function (this: OlaiWorld) { await card(this).waitFor({ state: "detached" }) })
Then("the link preview stays closed", async function (this: OlaiWorld) { await this.page.waitForTimeout(650); assert.equal(await card(this).count(), 0) })
Then("the link preview remains open", async function (this: OlaiWorld) { await this.page.waitForTimeout(350); assert.equal(await card(this).count(), 1) })
Then("the link preview is read-only and fits the viewport", async function (this: OlaiWorld) {
  assert.equal(await card(this).locator('input:not([disabled]), textarea, [contenteditable="true"], button').count(), 0)
  const bounds = (await card(this).boundingBox())!
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= this.page.viewportSize()!.height + 1)
  await card(this).getByText("Preview target #sample", { exact: false }).first().click()
  assert.equal(await card(this).locator(TITLE_EDITOR).count(), 0)
})
/** LONG NAMES IN A CARD (`long-outline-row-titles`): the parent, the target and
 *  every child given titles that run far past a card's width. */
const LONG = " — after measuring every wall twice, checking the corner by the window for square, confirming the door swing against the fridge, and asking the supplier which hinges the carcasses take before anything is ordered"
When("the preview target and its kin have long titles on disk", function (this: OlaiWorld) {
  write(this, records().map(row =>
    row.id === "preview-parent" || row.id === "preview-target" || row.id.startsWith("preview-child-") ? { ...row, title: `${row.title}${LONG}` } : row))
})
const drawnAs = async (world: OlaiWorld, name: Locator, what: string, lines: number) => {
  await name.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  await world.waitUntil(async () => {
    const drawn = await linesDrawn(name)
    return drawn.lines === lines && drawn.cut
  }, `${what} to be ${lines} line(s), cut short`).catch(async () => {
    const drawn = await linesDrawn(name)
    assert.fail(`${what} is drawn on ${drawn.lines} line(s)${drawn.cut ? ", cut" : ", whole"}`)
  })
}
Then("the link preview's trail is one line, cut short", async function (this: OlaiWorld) {
  await drawnAs(this, card(this).getByTestId(PLUGIN_TESTID.previewTrail), "the card's trail", 1)
})
Then("the link preview's heading is three lines, cut short", async function (this: OlaiWorld) {
  await drawnAs(this, card(this).getByTestId(PLUGIN_TESTID.previewHeading), "the card's heading", 3)
})
Then("each child line in the link preview is one line, cut short", async function (this: OlaiWorld) {
  const children = card(this).getByTestId(PLUGIN_TESTID.previewChild)
  await children.first().waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  const count = await children.count()
  assert.ok(count > 0, "the card lists no children")
  // The title's own cell, beside the status: the line is the child's name.
  for (let i = 0; i < count; i += 1) await drawnAs(this, children.nth(i).locator("xpath=./span[2]"), `child line ${i + 1}`, 1)
})
When("I make the preview note an active editor", async function (this: OlaiWorld) { await link(this, "target").evaluate(el => el.parentElement!.setAttribute("contenteditable", "true")) })
When("I change the preview target on disk", function (this: OlaiWorld) { write(this, records().map(row => row.id === "preview-target" ? { ...row, title: "Changed preview target" } : row)) })
When("I delete the preview target on disk", function (this: OlaiWorld) {
  // Keep the outline valid: structural see references cannot dangle, while
  // the source's Markdown link deliberately remains to show the missing card.
  write(this, records().filter(row => row.id !== "preview-target" && !("parent" in row && row.parent === "preview-target"))
    .map(row => row.id === "preview-source" ? { ...row, see: [] } : row))
})
When("I mark the preview card identity", async function (this: OlaiWorld) { await card(this).evaluate(el => { (window as unknown as { previewCard: Element }).previewCard = el }) })
Then("the preview card identity is unchanged", async function (this: OlaiWorld) { assert.ok(await card(this).evaluate(el => (window as unknown as { previewCard: Element }).previewCard === el)) })
When("I hover the nested preview link", async function (this: OlaiWorld) { await card(this).getByRole("link", { name: "nested" }).hover(); await this.page.waitForTimeout(500) })
When("I click the nested preview link", async function (this: OlaiWorld) { await card(this).getByRole("link", { name: "nested" }).click() })
When("I click the preview link {string}", async function (this: OlaiWorld, label: string) { await link(this, label).click() })
When("I alt-click the card link {string}", async function (this: OlaiWorld, label: string) { await card(this).getByRole("link", { name: label, exact: true }).click({ modifiers: ["Alt"] }) })
When("I alt-shift-click the preview link {string}", async function (this: OlaiWorld, label: string) { await link(this, label).click({ modifiers: ["Alt", "Shift"] }) })
When("I alt-click the preview link {string}", async function (this: OlaiWorld, label: string) { await link(this, label).click({ modifiers: ["Alt"] }) })
Then("no preview target page was requested", function (this: OlaiWorld) { assert.equal(this.socketAskedSince("page/get", "preview-target"), 0) })
Then("the preview target page subscription is closed", async function (this: OlaiWorld) {
  this.markWire()
  write(this, records().map(row => row.id === "preview-target" ? { ...row, desc: "Closed preview must not receive this unique text" } : row))
  await this.page.waitForTimeout(800)
  assert.equal(this.socketSaidSince("zoomed", "Closed preview must not receive this unique text"), 0)
})
When("I set the preview plugin {string} {word} on disk", async function (this: OlaiWorld, plugin: string, state: string) {
  const file = join(this.scratch(), "_olai/Settings.olai")
  const rows = existsSync(file) ? readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map(line => JSON.parse(line)) : []
  const id = plugin
  let row = rows.find(row => row.title === id)
  if (!row) { row = { id: `preview-plugin-${plugin}`, ord: "a9999", title: id }; rows.push(row) }
  row.custom = { ...row.custom, on: state === "on" ? "yes" : "no" }
  this.writeServed("_olai/Settings.olai", rows.map(row => JSON.stringify(row)).join("\n"))
  await this.page.waitForTimeout(700)
})
Then("the preview overlay is removed", async function (this: OlaiWorld) { await this.wholeWindow().locator('[data-link-preview-overlay]').waitFor({ state: "detached" }) })
When("I hover the preview see link", async function (this: OlaiWorld) { await this.frontLane().locator(`${SEE_REFS} a`).first().hover() })
When("I expand the preview backlinks", async function (this: OlaiWorld) {
  const summary = this.frontLane().getByTestId(PLUGIN_TESTID.backlinksSummary)
  await summary.click()
})
When("I hover the preview backlink", async function (this: OlaiWorld) { await this.frontLane().locator(`${selector(PLUGIN_TESTID.backlinks)} a[href="/#preview-source"]`).first().hover() })
When("I hover the chat preview reference {string}", async function (this: OlaiWorld, id: string) { await this.frontLane().locator(`a[href="/#${encodeURIComponent(id)}"]`).last().hover() })
When("I hover the conversation preview link {string}", async function (this: OlaiWorld, id: string) { await this.frontLane().locator(`a${attr("href", `/#${id}`)}`).first().hover() })

When("I dismiss the link preview with Escape", async function (this: OlaiWorld) { await this.page.keyboard.press("Escape") })

When("I remove the preview source links on disk", function (this: OlaiWorld) {
  write(this, records().map(row => row.id === "preview-source" ? { ...row, desc: "The links have been removed." } : row))
})

When("I hover the editing row permalink", async function (this: OlaiWorld) { await this.frontLane().locator(`[data-editing="true"] ${ZOOM}`).hover() })

Then("the qualified preview requested only the target node", function (this: OlaiWorld) {
  assert.ok(this.socketAskedSince("page/get", "preview-target") > 0)
  assert.equal(this.socketAskedSince("page/get", "preview.olai"), 0)
})

When("I watch Escape beneath the preview", async function (this: OlaiWorld) {
  await this.page.evaluate(() => {
    const state = { focus: document.activeElement, href: location.href, escapes: 0 }
    Object.assign(window, { previewEscape: state })
    document.addEventListener("keydown", event => { if (event.key === "Escape") state.escapes++ })
  })
})
Then("Escape leaves the preview's underlying page untouched", async function (this: OlaiWorld) {
  assert.deepEqual(await this.page.evaluate(() => {
    const state = (window as unknown as { previewEscape: { focus: Element | null; href: string; escapes: number } }).previewEscape
    return { focus: state.focus === document.activeElement, href: state.href === location.href, escapes: state.escapes }
  }), { focus: true, href: true, escapes: 0 })
})
Then("Escape reaches the page when no preview is open", async function (this: OlaiWorld) {
  await this.page.keyboard.press("Escape")
  assert.equal(await this.page.evaluate(() => (window as unknown as { previewEscape: { escapes: number } }).previewEscape.escapes), 1)
})

When("I remove the first preview child on disk", function (this: OlaiWorld) { write(this, records().filter(row => row.id !== "preview-child-0")) })

Then("the preview document marks its missing link dead", async function (this: OlaiWorld) {
  const missing = card(this).getByRole("link", { name: "lost document" })
  await this.waitUntil(async () => await missing.getAttribute("data-dead") === "true", "missing document link decoration")
  assert.ok((await missing.getAttribute("class"))?.includes("olai-dead-link"))
})

When("I touch the preview link {string}", async function (this: OlaiWorld, label: string) {
  await link(this, label).dispatchEvent("pointerover", { pointerType: "touch", clientX: 20, clientY: 20 })
  await link(this, label).dispatchEvent("pointermove", { pointerType: "touch", clientX: 21, clientY: 20 })
})

When("the preview source has an existing description", async function (this: OlaiWorld) {
  await link(this, "target").evaluate(el => {
    const description = document.createElement("span")
    description.id = "preview-existing-description"
    description.hidden = true
    description.textContent = "Existing link description"
    el.after(description)
    el.setAttribute("aria-describedby", description.id)
  })
})
Then("the preview describes its source link", async function (this: OlaiWorld) {
  const id = await card(this).getAttribute("id")
  assert.ok(id)
  assert.deepEqual((await link(this, "target").getAttribute("aria-describedby"))?.split(" "), ["preview-existing-description", id])
})
Then("closing the preview preserves the original description", async function (this: OlaiWorld) {
  assert.equal(await link(this, "target").getAttribute("aria-describedby"), "preview-existing-description")
})
When("the open preview anchor is replaced in place", async function (this: OlaiWorld) {
  await link(this, "target").evaluate(el => {
    Object.assign(window, { replacedPreviewAnchor: el })
    el.replaceWith(el.cloneNode(true))
  })
})
Then("the removed anchor has only its original description", async function (this: OlaiWorld) {
  assert.equal(await this.page.evaluate(() => (window as unknown as { replacedPreviewAnchor: Element }).replacedPreviewAnchor.getAttribute("aria-describedby")), "preview-existing-description")
})
Then("the preview source has no description token", async function (this: OlaiWorld) {
  assert.equal(await link(this, "target").getAttribute("aria-describedby"), null)
})

// ── a footnote's marker ────────────────────────────────────────────────

/** A footnote's marker on the page by its number — the same reach the
 *  markdown steps give it, so one scenario's two steps name one marker. */
const marker = (world: OlaiWorld, number: string) =>
  world.frontLane().locator("a[data-footnote-ref]").filter({ hasText: new RegExp(`^${number}$`) }).first()
Given("the preview source has footnotes", async function (this: OlaiWorld) {
  write(this, records().map(row => row.id === "preview-source" && "desc" in row ? { ...row, desc: `${row.desc}\n\nBrass[^b] and oak[^o].\n\n[^b]: Brass note, with [nested](/#preview-destination).\n[^o]: Oak note.` } : row))
  await marker(this, "1").waitFor({ state: "visible" })
})
Given("the preview document has footnotes", function (this: OlaiWorld) {
  this.writeServed("preview.md", "# Document\n\nOpening paragraph[^b].\n\n## Section\n\nFirst section text\n\n[^b]: Brass note.\n")
})
When("I hover the footnote marker {string}", async function (this: OlaiWorld, number: string) { await marker(this, number).hover() })
When("I focus the footnote marker {string}", async function (this: OlaiWorld, number: string) { await marker(this, number).focus() })
Then("the footnote preview is read-only and fits the viewport", async function (this: OlaiWorld) {
  assert.equal(await card(this).locator('input:not([disabled]), textarea, [contenteditable="true"], button').count(), 0)
  const bounds = (await card(this).boundingBox())!
  const viewport = this.page.viewportSize()!
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= viewport.height + 1 && bounds.x >= 0 && bounds.x + bounds.width <= viewport.width + 1)
  const foot = await card(this).locator("footer").textContent()
  assert.ok(foot?.includes("Click goes to the note") && foot.includes("read-only"), `the card's foot reads ${foot}`)
})
Then("the page holds no id twice", async function (this: OlaiWorld) {
  const twice = await this.page.evaluate(() => {
    const ids = [...document.querySelectorAll("[id]")].map(element => element.id)
    return ids.filter((id, at) => ids.indexOf(id) !== at)
  })
  assert.deepEqual(twice, [])
})
/** The marker's own label: the hidden heading over the notes of its block. */
const describedBy = (world: OlaiWorld, number: string) => marker(world, number).evaluate((element, root) => ({
  tokens: (element.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean),
  label: element.closest(root)?.querySelector("section[data-footnotes] > h2")?.id,
}), BLOCK_ROOT)
Then("the footnote marker {string} is described by its label alone", async function (this: OlaiWorld, number: string) {
  const { tokens, label } = await describedBy(this, number)
  assert.ok(label)
  assert.deepEqual(tokens, [label])
})
Then("the footnote marker {string} is described by its label and the card", async function (this: OlaiWorld, number: string) {
  const { tokens, label } = await describedBy(this, number)
  assert.deepEqual(tokens, [label, await card(this).getAttribute("id")])
})
Then("the document card draws footnote {string} as a number", async function (this: OlaiWorld, number: string) {
  assert.equal(await card(this).locator("a[data-footnote-ref]").count(), 0)
  assert.ok((await card(this).locator("sup").allTextContents()).includes(number))
})
/** Four hundred short paragraphs between the marker and its note, and a
 *  picture above them that is the block's first, so the page's own copy of the
 *  note's picture is lazy and never asked for. */
Given("a long document whose footnote holds a missing picture is served as {string}", function (this: OlaiWorld, file: string) {
  this.writeServed(file, `# Far\n\n![the handle](art/handle.png)\n\nA marker[^p] at the top.\n\n${"A short paragraph.\n\n".repeat(400)}[^p]: Picture note ![gone](art/nope-far.png) end.\n`)
})
Then("the footnote card says the picture {string} could not be drawn", async function (this: OlaiWorld, written: string) {
  await card(this).locator(`${attr("data-testid", MARKDOWN.undrawnPicture)}${attr("data-src", written)}`).waitFor({ state: "visible" })
  assert.equal(await card(this).locator("img").count(), 0)
})

const longTitle = "A complete preview title " + "with important details that must remain readable ".repeat(9) + "TITLE END"
const longParagraphs = Array.from({ length: 12 }, (_, index) => `Paragraph ${index + 1}: ` + "The description remains complete and reachable in the preview. ".repeat(5) + `END ${index + 1}`)
Given("the preview target has a long {word} title and description", function (this: OlaiWorld, style: string) {
  write(this, records().map(row => row.id === "preview-target" ? {
    ...row, title: style === "linked" ? `[${longTitle}](/#preview-destination)` : longTitle,
    desc: longParagraphs.join("\n\n"),
  } : row))
})
Then("the complete preview title and every paragraph are reachable", async function (this: OlaiWorld) {
  const body = card(this).getByTestId(TESTID.linkPreviewBody)
  const heading = card(this).getByRole("heading", { name: longTitle, exact: true })
  await heading.scrollIntoViewIfNeeded()
  assert.equal(await heading.textContent(), longTitle)
  // Geometry, not just textContent: hidden/clamped text can still be in the DOM.
  const visibleBody = (await body.boundingBox())!
  const titleLines = await heading.evaluate(el => {
    const range = document.createRange()
    range.selectNodeContents(el)
    return [...range.getClientRects()].filter(rect => rect.width > 0).map(rect => ({ x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom }))
  })
  assert.ok(titleLines.length > 1, "long titles wrap")
  for (const line of titleLines) assert.ok(line.x >= visibleBody.x - 1 && line.right <= visibleBody.x + visibleBody.width + 1
    && line.y >= visibleBody.y - 1 && line.bottom <= visibleBody.y + visibleBody.height + 1, "every title line is visible, including address labels")
  const note = card(this).getByTestId("desc")
  assert.equal(await note.locator("p").count(), longParagraphs.length)
  for (const paragraph of longParagraphs) {
    const rendered = note.getByText(paragraph, { exact: true })
    await rendered.scrollIntoViewIfNeeded()
    const [line, viewport] = await Promise.all([rendered.boundingBox(), body.boundingBox()])
    assert.ok(line && viewport && line.y >= viewport.y - 1 && line.y + line.height <= viewport.y + viewport.height + 1, "each complete paragraph fits in the scrolled body")
  }
  await card(this).getByText("+1 more", { exact: true }).scrollIntoViewIfNeeded()
  const metrics = await body.evaluate(el => ({ height: el.clientHeight, content: el.scrollHeight, top: el.scrollTop }))
  assert.ok(metrics.content > metrics.height && metrics.top > 0, "oversized content scrolls")
  const bounds = (await card(this).boundingBox())!
  const available = await card(this).evaluate(el => parseFloat(getComputedStyle(el).getPropertyValue("--kb-popper-content-available-height")))
  assert.ok(Math.abs(bounds.height - available) <= 2, "only Popper's available height caps the card")
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= this.page.viewportSize()!.height + 1)
  assert.equal(await card(this).locator('input:not([disabled]), textarea, [contenteditable="true"]').count(), 0)
})
