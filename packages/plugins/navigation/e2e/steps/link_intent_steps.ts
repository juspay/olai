import * as assert from "node:assert/strict"
import { Given, When, Then } from "@olai/tests/harness/runner.ts"
import { PLUGIN_TESTID } from "@olai/tests/harness/testids.ts"
import { attr, DESC, PALETTE_ITEM, SEE_REFS, ZOOM } from "@olai/tests/harness/world.ts"
import type { Locator } from "@olai/tests/harness/playwright.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { selector } from "@olai/web/testlib"

const TOC = selector(PLUGIN_TESTID.toc)
const TOC_LINK = selector(PLUGIN_TESTID.tocLink)
const BACKLINKS = selector(PLUGIN_TESTID.backlinks)
const BREADCRUMBS = selector(PLUGIN_TESTID.breadcrumbs)
const RAIL_TRASH = selector(PLUGIN_TESTID.railTrash)
const LINK_PREVIEW = selector(PLUGIN_TESTID.linkPreview)
const CHAT_SAID = selector(PLUGIN_TESTID.chatSaid)
const CHAT_NODE_REF = selector(PLUGIN_TESTID.chatNodeRef)
const AGENT_ROW = selector(PLUGIN_TESTID.agentRow)
const AGENT_STANDING = selector(PLUGIN_TESTID.agentStanding)
const NODE_GUTTER = selector(PLUGIN_TESTID.nodeGutter)
const NOTE_MARK = selector(PLUGIN_TESTID.noteMark)

/** Each surface's link — in the tab in front where the surface is a page's
 *  own (a tab behind may draw the same page), in the window where it is the
 *  window's (the palette, the sidebar's rail and roster, a hover card). */
const link = (world: OlaiWorld, surface: string) => {
  const page = world.frontLane()
  switch (surface) {
    case "note": return page.locator(`${DESC} a`).getByText("target", { exact: true }).first()
    case "see": return page.locator(`${SEE_REFS} a`).first()
    case "bullet": return page.locator(ZOOM).first()
    case "title": return page.locator('[data-node-id="title-link"] a[href="/#preview-target"]').first()
    case "document": return page.getByRole("link", { name: "target row", exact: true }).first()
    case "toc": return page.locator(TOC_LINK).getByText("End", { exact: true }).first()
    case "backlink": return page.locator(`${BACKLINKS} a[href="/#preview-source"]`).first()
    case "breadcrumb": return page.locator(`${BREADCRUMBS} a[href="/#preview-target"]`).first()
    case "palette": return world.wholeWindow().locator(`${PALETTE_ITEM}[href="/#preview-target"]`).first()
    case "files-rail": return world.wholeWindow().getByTestId("rail-files")
    case "dated": return page.locator('[data-node-id="dated-link"] a[href="/#preview-target"]').first()
    case "rail": return world.wholeWindow().locator(RAIL_TRASH).first()
    case "card": return world.wholeWindow().locator(`${LINK_PREVIEW} a`).getByText("nested", { exact: true }).first()
    case "html": return page.frameLocator('iframe').first().getByRole("link", { name: "target row", exact: true })
    case "chat-written": return page.locator(`${CHAT_SAID} a`).getByText("the order row", { exact: true }).last()
    case "chat-code": return page.locator(`${CHAT_SAID} a[data-node-chip]`).filter({ hasText: "order" }).last()
    case "chat-reference": return page.locator(`${CHAT_NODE_REF}[href="/#order"]`).last()
    case "roster": return world.wholeWindow().locator(`${AGENT_ROW}[data-agent="kitchen"]`).first()
    case "heading": return page.getByRole("link", { name: "the end", exact: true }).first()
    default: throw new Error(`Unknown surface ${surface}`)
  }
}
When("I activate the unified {string} link with {string}", async function(this: OlaiWorld, surface: string, gesture: string) {
  const anchor = link(this, surface)
  assert.equal(await anchor.evaluate(el => el.tagName), "A")
  await this.markPage()
  if (gesture === "Enter") { await anchor.focus(); await anchor.press("Enter") }
  else await anchor.click({ modifiers: gesture === "Alt" ? ["Alt"] : gesture === "Alt-Shift" ? ["Alt", "Shift"] : [] })
  assert.ok(await this.pageStillMarked(), "link must stay in the live application")
})
When("I open the unified {string} link menu", async function(this: OlaiWorld, surface: string) {
  await link(this, surface).click({ button: "right" })
})
Then("the unified link menu offers Open in new tab", async function(this: OlaiWorld) {
  await this.wholeWindow().getByRole("menuitem", { name: "Open in new tab", exact: true }).waitFor({ state: "visible" })
})
/** THE ROW ITSELF, asked wherever it is drawn: a tree row says it is the one
 *  with `data-focused`, and a dated row — on a day's page or on the Agenda
 *  part of **Now**, where a row has no bullet to zoom from — says it with
 *  `data-active` on its line. Found by the node it shows rather than by a
 *  link inside it, which is what makes the question the same question on
 *  every surface. */
/** WHETHER EACH DRAWN ROW SAYS IT IS THE SELECTED ONE, asked of the row
 *  itself: `data-focused` on it, or `data-active` on it or on a line whose
 *  NEAREST row is this one. A tree row holds its children, so a mark anywhere
 *  inside it is not this row's; and a host that draws no bullet (the Agenda
 *  part) still marks the row. */
const selectedOf = (rows: Locator): Promise<ReadonlyArray<boolean>> => rows.evaluateAll(found => found.map(row =>
  row.getAttribute("data-focused") === "true" || row.hasAttribute("data-active") ||
  [...row.querySelectorAll("[data-active]")].some(line => line.parentElement?.closest("[data-node-id]") === row)))

Then("the unified destination row {string} is selected", async function(this: OlaiWorld, id: string) {
  const rows = () => this.frontLane().locator(attr("data-node-id", id))
  await this.waitUntil(async () => (await selectedOf(rows())).some(Boolean), "destination row selected").catch(async () => {
    // WHAT IT FOUND, because "the row is not drawn" and "the row is not
    // marked" are different failures and the message decided which one
    // somebody went looking for.
    const said = await selectedOf(rows())
    const seen = await rows().evaluateAll(found => found.map(row => `${row.tagName}:focused=${row.getAttribute("data-focused") ?? "-"}`))
    const focused = await this.frontLane().locator("[data-node-id][data-focused='true']").evaluateAll(rows => rows.map(row => row.getAttribute("data-node-id")))
    assert.fail(`no destination row for ${JSON.stringify(id)} is selected — rows drawn [${seen.map((one, at) => `${one}:selected=${said[at]}`).join(", ")}], rows marked focused [${focused.join(", ")}]`)
  })
})
/** ...AND ITS NEGATION, read once the scenario has already seen the selected
 *  row: a parent holding the selected child must not say it is selected. */
Then("the unified destination row {string} is not selected", async function(this: OlaiWorld, id: string) {
  const rows = this.frontLane().locator(attr("data-node-id", id))
  await rows.first().waitFor({ state: "attached" })
  assert.deepStrictEqual((await selectedOf(rows)).filter(Boolean), [], `the row ${JSON.stringify(id)} says it is selected`)
})
Then("the unified destination row {string} is selected in pane {int}", async function(this: OlaiWorld, id: string, pane: number) {
  await this.frontLane().locator(`${attr("data-pane", String(pane))} ${attr("data-node-id", id)}[data-focused="true"]`).first().waitFor({ state: "visible" })
})

Then("the unified heading {string} is visible in pane {int}", async function(this: OlaiWorld, text: string, pane: number) {
  const heading = this.frontLane().locator(attr("data-pane", String(pane))).locator("h1,h2,h3,h4,h5,h6").filter({ hasText: text }).first()
  await heading.waitFor({ state: "visible" })
  await this.waitUntil(async () => {
    const box = await heading.boundingBox()
    return !!box && box.y >= 0 && box.y + box.height <= this.viewport().height
  }, "heading inside the viewport")
})

Given("the unified document links are served", function(this: OlaiWorld) {
  const rows = this.servedNodesSoFar("preview.olai")
  this.writeServed("preview.olai", [...rows, { id: "title-link", ord: "a9", title: "[Title target](/#preview-target)" }].map(row => JSON.stringify(row)).join("\n"))
  this.writeServed("intent.md", "# Links\n\n[target row](/#preview-target)\n\n[the end](#end)\n\n" + "Paragraph before.\n\n".repeat(70) + "## End\n\n" + "Paragraph after.\n\n".repeat(60))
  this.writeServed("intent.html", '<!doctype html><title>Links</title><a href="preview.olai#preview-target">target row</a>')
})
Given("I prepare the unified {string} surface", async function(this: OlaiWorld, surface: string) {
  if (["document", "heading", "toc"].includes(surface)) {
    await this.open("/intent.md")
    if (surface === "toc" && !(await this.frontLane().getByTestId(PLUGIN_TESTID.toc).getAttribute("open") !== null)) await this.frontLane().locator(`${TOC} summary`).click()
  } else if (surface === "title") await this.open("/preview.olai")
  else if (surface === "html") await this.open("/intent.html")
  else if (surface === "backlink") {
    await this.openNode("preview-target")
    await this.wholeWindow().getByTestId("backlinks-summary").click()
  } else if (surface === "breadcrumb") await this.openNode("preview-child-0")
  else if (surface === "palette") {
    await this.open("/house.olai")
    await this.page.keyboard.press("Control+k")
    await this.wholeWindow().getByTestId("palette-input").fill("Preview target")
  } else {
    await this.openNode("preview-source")
    if (surface === "card") await link(this, "note").hover()
    if (surface === "rail") await this.wholeWindow().getByTestId("sidebar-collapse").click()
  }
  await link(this, surface).waitFor({ state: "visible" })
})
Then("the unified {string} link leads to {string}", async function(this: OlaiWorld, surface: string, place: string) {
  const href = await link(this, surface).getAttribute("href")
  assert.ok(href !== null, `the ${surface} surface has no href`)
  const url = new URL(href, this.page.url())
  assert.equal(url.pathname + url.hash, place)
})
/** A LINK WHOSE DESTINATION IS A LAYOUT, read one pane at a time: a **Chats**
 *  row carries the pair its press opens, so what the gestures the browser
 *  keeps will land on is the two addresses under `/s/`. */
Then("the unified {string} link leads to the panes {string} and {string}", async function(this: OlaiWorld, surface: string, left: string, right: string) {
  const href = await link(this, surface).getAttribute("href")
  assert.ok(href !== null, `the ${surface} surface has no href`)
  const url = new URL(href, this.page.url())
  assert.ok(url.pathname.startsWith("/s/"), `the ${surface} surface is not a layout address: ${href}`)
  const panes = url.pathname.slice("/s/".length).split("/").map(segment => "/" + decodeURIComponent(segment))
  assert.deepEqual(panes, [left, right])
})
Then("the unified {string} link leaves {string} to the browser", async function(this: OlaiWorld, surface: string, gesture: string) {
  const anchor = link(this, surface), before = this.page.url()
  const picked = await this.wholeWindow().locator('[data-picked="true"]').count()
  // Prevent the browser's actual tab creation only after all app handlers;
  // record whether the app claimed the genuine modifier press first.
  await anchor.evaluate((element, gesture) => {
    element.ownerDocument.defaultView!.addEventListener(gesture === "middle" ? "auxclick" : "click", event => {
      (element.ownerDocument.defaultView as unknown as { linkClaimed: boolean }).linkClaimed = event.defaultPrevented
      event.preventDefault()
    }, { once: true })
  }, gesture)
  await anchor.click({ button: gesture === "middle" ? "middle" : "left", modifiers: gesture === "Ctrl" ? ["Control"] : gesture === "Meta" ? ["Meta"] : gesture === "Shift" ? ["Shift"] : [] })
  assert.equal(await anchor.evaluate(element => (element.ownerDocument.defaultView as unknown as { linkClaimed: boolean }).linkClaimed), false)
  assert.equal(this.page.url(), before)
  assert.equal(await this.wholeWindow().locator('[data-picked="true"]').count(), picked)
})
Then("the unified {string} link previews {string}", async function(this: OlaiWorld, surface: string, text: string) {
  await link(this, surface).hover()
  await this.waitUntil(async () => (await this.wholeWindow().getByTestId("link-preview").textContent())?.includes(text) === true, `preview ${text}`)
})

Given("legacy zoom tabs are stored", async function(this: OlaiWorld) {
  await this.page.evaluate(() => {
    localStorage.setItem("olai.tabs", JSON.stringify({ v: 1, front: "front", tabs: [
      { id: "front" }, { id: "old", href: "/#install", title: "install" },
      { id: "layout", href: "/s/house.olai/%23order", title: "old layout" },
    ] }))
  })
  await this.page.reload()
})
Given("a legacy zoom history entry is restored", async function(this: OlaiWorld) {
  await this.page.evaluate(() => history.replaceState({ key: "legacy", lane: null, at: 0 }, "", "/#install"))
  await this.page.reload()
})

const LOCAL_FRAGMENTS = "[local](#local)\n\n## Local\n\nA footnote[^one].\n\n[^one]: Local footnote."
/** The same text as a document, whose page needs no note opened. */
const LOCAL_DOCUMENT = "local-fragments.md"
Given("local fragment examples are served", function(this: OlaiWorld) {
  const rows = this.servedNodesSoFar("preview.olai")
  this.writeServed("preview.olai", rows.map(row => JSON.stringify(row.id === "preview-source" ? { ...row, desc: LOCAL_FRAGMENTS } : row)).join("\n"))
  this.writeServed(LOCAL_DOCUMENT, LOCAL_FRAGMENTS)
})
Then("the local {string} fragment stays in its content", async function(this: OlaiWorld, kind: string) {
  const root = kind.startsWith("chat") ? this.frontLane().locator(CHAT_SAID).last()
    : kind.startsWith("document") ? this.documentBody()
    : this.frontLane().locator(`[data-node-id="preview-source"] ${DESC}`).last()
  const anchor = kind.includes("footnote") ? root.locator('a[data-footnote-ref]').first() : root.getByRole("link", { name: "local", exact: true })
  await anchor.waitFor({ state: "visible" })
  assert.ok((await anchor.getAttribute("href"))?.startsWith("#"))
  const before = this.page.url()
  await anchor.click()
  await this.waitForFrame()
  assert.equal(this.page.url(), before)
  await anchor.click({ button: "right" })
  assert.equal(await this.wholeWindow().getByRole("menuitem", { name: "Open in new tab", exact: true }).count(), 0)
  // From off the link, so the rest is a pointer arriving at it.
  await this.page.mouse.move(0, 0)
  await anchor.hover()
  const card = this.wholeWindow().getByTestId("link-preview")
  // A footnote's marker previews its note; any other local fragment has no
  // card at all.
  if (kind.includes("footnote")) await this.waitUntil(async () => (await card.textContent())?.includes("Local footnote") === true, "the card to hold the note")
  else {
    await this.page.waitForTimeout(500)
    assert.equal(await card.count(), 0)
  }
})
Given("a dated title link is served", function(this: OlaiWorld) {
  const rows = this.servedNodesSoFar("preview.olai")
  this.writeServed("preview.olai", [...rows, { id: "dated-link", ord: "b0", title: "[Dated target](/#preview-target)", date: "2026-10-04", todo: "2026-10-04" }].map(row => JSON.stringify(row)).join("\n"))
})
Then("the dated link leaves its row unselected on Ctrl-click", async function(this: OlaiWorld) {
  const row = this.frontLane().locator(`[data-node-id="dated-link"] ${NODE_GUTTER}`).first()
  const before = await row.getAttribute("data-active")
  const anchor = link(this, "dated")
  await anchor.evaluate(el => window.addEventListener("click", event => event.preventDefault(), { once: true }))
  await anchor.click({ modifiers: ["Control"] })
  assert.equal(await row.getAttribute("data-active"), before)
})
Then("a local address-bar reveal selects without adding history", async function(this: OlaiWorld) {
  const before = await this.page.evaluate(() => history.length)
  await this.page.evaluate(() => { history.replaceState(null, "", "/#preview-target"); dispatchEvent(new PopStateEvent("popstate")) })
  await this.frontLane().locator('[data-node-id="preview-target"][data-focused="true"]').waitFor({ state: "visible" })
  assert.equal(new URL(this.page.url()).pathname, "/preview.olai")
  assert.equal(await this.page.evaluate(() => history.length), before)
  assert.equal(await this.wholeWindow().getByTestId("zoom-title").count(), 0)
})
Then("a pending reveal never draws a zoom page", async function(this: OlaiWorld) {
  await this.frontLane().getByText("Finding…", { exact: true }).waitFor({ state: "visible" })
  assert.equal(await this.wholeWindow().getByTestId("zoom-title").count(), 0)
})

Then("the missing reveal has no zoom renderer", async function(this: OlaiWorld) {
  await this.frontLane().getByText("Page not found", { exact: true }).waitFor({ state: "visible" })
  assert.equal(await this.wholeWindow().getByTestId("zoom-title").count(), 0)
})

Given("a relative row link is served in a nested outline", function(this: OlaiWorld) {
  this.writeServed("sub/other.olai", JSON.stringify({ id: "nested-source", ord: "a0", title: "Nested source", desc: "[sibling row](deep.olai#nested-target)" }))
  this.writeServed("sub/deep.olai", JSON.stringify({ id: "nested-target", ord: "a0", title: "Nested target" }))
})
When("I click the relative row link", async function(this: OlaiWorld) {
  await this.frontLane().locator(`[data-node-id="nested-source"] ${DESC} a`).getByText("sibling row", { exact: true }).first().click()
})
Then("no page says it was not found", async function(this: OlaiWorld) {
  assert.equal(await this.wholeWindow().getByText("Page not found", { exact: true }).count(), 0)
})

When("I open local fragments at {string}", async function(this: OlaiWorld, address: string) {
  await this.open(address)
  if (!address.startsWith("/zoom/") && address !== `/${LOCAL_DOCUMENT}`) await this.frontLane().locator(`[data-node-id="preview-source"] ${NOTE_MARK}`).click()
})
Then("the files sidebar remains collapsed", async function(this: OlaiWorld) {
  assert.equal(await this.wholeWindow().getByTestId("sidebar-collapse").isVisible(), false)
})
Then("the roster has not unfolded the conversation", async function(this: OlaiWorld) {
  assert.equal(await this.frontLane().locator(`${AGENT_STANDING}[data-agent="kitchen"]`).getAttribute("aria-expanded"), "false")
})
Then("holding the dated link does not open the row menu", async function(this: OlaiWorld) {
  await this.hold(link(this, "dated"))
  assert.equal(await this.wholeWindow().getByRole("menuitem", { name: "Zoom in", exact: true }).count(), 0)
  await this.page.keyboard.press("Escape")
})
