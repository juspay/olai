import * as assert from "node:assert"
import { Given, Then } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"

Given("a long search document with {string} on file line {int}", async function(this: OlaiWorld, word: string, line: number) {
  const lines = Array.from({ length: 200 }, (_, i) => i % 2 === 0 ? `Paragraph ${i + 1} about ordinary cabinetry.` : "")
  lines.splice(0, 4, "---", "project: kitchen", "---", "# Long document")
  lines[line - 2] = ""
  lines[line - 1] = `The word ${word} appears in this paragraph.`
  lines[line] = ""
  await this.writeServed("landing.md", lines.join("\n"))
})

Then("the document match {string} is lit in the viewport at line {int}", async function(this: OlaiWorld, word: string, line: number) {
  await this.waitUntil(async () => {
    const mark = this.frontLane().locator('[data-search-landing="true"] mark').filter({ hasText: word })
    if (await mark.count() !== 1) return false
    const box = await mark.boundingBox()
    return box !== null && box.y >= 0 && box.y + box.height <= this.viewport().height
  }, `the matching block and its highlighted word to land in the viewport`)
  assert.equal(new URL(this.page.url()).hash, `#L${line}`)
  assert.ok(new URL(this.page.url()).searchParams.get("q")?.includes(word), "the address carries the highlighted query word")
})

Then("the long search document is at the top without a highlight", async function(this: OlaiWorld) {
  const heading = this.frontLane().getByRole("heading", { name: /^Long document/ })
  await heading.waitFor({ state: "visible" })
  await this.waitUntil(async () => {
    const box = await heading.boundingBox()
    return box !== null && box.y >= 0 && box.y + box.height <= this.viewport().height
  }, "the start of the document to be in the viewport")
  assert.equal(await this.wholeWindow().locator('[data-search-landing="true"] mark').count(), 0)
})

Given("a long search list with {string} on file line {int}", function(this: OlaiWorld, word: string, line: number) {
  const lines = Array.from({ length: 200 }, (_, i) => `- Ordinary entry ${i + 1}`)
  lines[line - 1] = `- The ${word} entry`
  this.writeServed("landing.md", lines.join("\n"))
})
