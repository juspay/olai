import { Then, When } from "@olai/tests/harness/runner.ts"
import * as assert from "node:assert/strict"
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { TESTID } from "@olai/tests/harness/testids.ts"
import { mediaHref } from "@olai/surface"
import { type OlaiWorld, rowsOfKind, attr } from "@olai/tests/harness/world.ts"

const tool = async (world: OlaiWorld, name: string, args: Record<string, unknown>) => {
  const response = await fetch(new URL("/mcp", world.baseUrl), {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    signal: AbortSignal.timeout(10000),
  })
  const answer = await response.json()
  assert.equal(answer.error, undefined, "membership refusal must be a tool result, not a wire decode error")
  return answer.result
}
Then("the file-kind page says {string}", async function(this: OlaiWorld, text: string) {
  await this.waitUntil(async () => (await this.frontLane().locator("main").allTextContents()).some(line => line.includes(text)), text)
})
Then("the Inbox entry explains the configured row is off", async function(this: OlaiWorld) {
  await this.showSidebar()
  await this.wholeWindow().getByText("Inbox needs outline-olai, which is turned off.", { exact: true }).waitFor({ state: "visible" })
})
Then("no outline file is listed", async function(this: OlaiWorld) {
  await this.waitUntil(async () => await this.wholeWindow().locator(rowsOfKind("outline-olai")).count() === 0, "outline claim withdrawal")
})
Then("no PDF file is listed", async function(this: OlaiWorld) {
  await this.waitUntil(async () => await this.wholeWindow().locator(rowsOfKind("pdf")).count() === 0, "PDF claim withdrawal")
})
Then("media for {string} answers {int}", async function(this: OlaiWorld, file: string, status: number) {
  await this.waitUntil(async () => {
    const response = await this.page.request.get(new URL(mediaHref(file), this.baseUrl).href)
    const actual = response.status(); await response.dispose(); return actual === status
  }, `media status ${status}`)
})
Then("the PDF row has its contributed glyph", async function(this: OlaiWorld) {
  await this.showSidebar()
  await this.kindLink("pdf", "reports/q3.pdf").getByTestId(TESTID.fileGlyph).waitFor({ state: "visible" })
})
Then("the directory tree and rail are absent", async function(this: OlaiWorld) {
  await this.waitUntil(async () => await this.wholeWindow().getByTestId(TESTID.sidebarFiles).count() === 0 && await this.wholeWindow().getByTestId(TESTID.railFiles).count() === 0, "navigation withdraws tree and rail")
})
Then("the configured outline row refuses a mint without writing", async function(this: OlaiWorld) {
  const before = readdirSync(this.scratch(), { recursive: true }).sort()
  const result = await tool(this, "files_create", { file: "must-not-be-created.olai" })
  assert.equal(result.isError, true)
  assert.ok(JSON.stringify(result).includes("the outline-olai row is off, so no outline can be created"), JSON.stringify(result))
  assert.deepEqual(readdirSync(this.scratch(), { recursive: true }).sort(), before)
})
Then("the settings report the format reader's ignored durable switch", async function(this: OlaiWorld) {
  await this.waitUntil(async () => this.serverLog.text.includes("outline-olai.on is ignored") && this.serverLog.text.includes("session-only"), "reader-owner warning")
})
Then("the unclaimed file {string} is absent and refused by the outline tool", async function(this: OlaiWorld, file: string) {
  const result = await tool(this, "outlines_subtree", { file })
  assert.equal(result.isError, true)
  assert.ok(JSON.stringify(result).includes(`\`${file}\` is not a file this directory serves: no row claims \`${file.slice(file.lastIndexOf("."))}\``), JSON.stringify(result))
  const index = await tool(this, "outlines_index", {})
  assert.equal(JSON.stringify(index).includes(file), false)
  assert.equal(await this.wholeWindow().getByTestId(TESTID.sidebarFiles).locator(attr("data-file", file)).count(), 0)
})
/** The names a served folder holds, AS THE DISK SPELLS THEM. Read off the
 *  listing rather than asked one name at a time, because on a file system that
 *  sets capitals aside `UPPER.md` "exists" wherever `UPPER.MD` does — and the
 *  claim is that a save wrote the file that was opened and minted no twin. */
Then("the served folder {string} holds exactly the files {string}", async function(this: OlaiWorld, folder: string, names: string) {
  const expected = names.split(",").map(name => name.trim()).sort()
  let held: ReadonlyArray<string> = []
  // Waited for, since a save lands a moment after the page says so; then
  // asserted on the LAST listing read, so a failure names what the folder held
  // when the wait gave up rather than when it began.
  await this.waitUntil(async () => {
    held = readdirSync(join(this.scratch(), folder)).sort()
    return JSON.stringify(held) === JSON.stringify(expected)
  }, `the folder ${folder} to hold exactly ${expected.join(", ")}`).catch(() => undefined)
  assert.deepEqual(held, expected)
})
Then("the directory reports both ambiguous Trash convention files", async function(this: OlaiWorld) {
  await this.waitUntil(async () => {
    // A finding blaming files is on those files' read refusal, not the
    // directory-wide errors cell (which may correctly remain empty).
    const text = JSON.stringify(await tool(this, "outlines_subtree", { file: "_olai/Trash.olai" }))
    return text.includes("ambiguous-convention") && text.includes("_olai/Trash.olai") && text.includes("_olai/TRASH.olai")
  }, "ambiguous convention finding")
})

When("the PDF row is disabled in the settings file", function(this: OlaiWorld) {
  const path = join(this.scratch(), "_olai/Settings.olai")
  const nodes = readFileSync(path, "utf8").trim().split("\n").filter(Boolean).map(line => JSON.parse(line))
  let row = nodes.find(node => node.parent === undefined && node.title === "pdf")
  if (row === undefined) { row = { id: "file-kind-pdf-setting", ord: "a9999", title: "pdf" }; nodes.push(row) }
  row.custom = { ...row.custom, on: "no" }
  writeFileSync(path, nodes.map(node => JSON.stringify(node)).join("\n") + "\n")
})

/** A browser history traversal, with no visit/reload or private service read. */
When("I navigate within the tab to {string}", async function(this: OlaiWorld, address: string) {
  await this.page.evaluate(address => {
    history.pushState(null, "", address)
    dispatchEvent(new PopStateEvent("popstate"))
  }, address)
  await this.waitForFrame()
})

Then("the held file {string} has the plain-file fallback", async function(this: OlaiWorld, file: string) {
  await this.showSidebar()
  const link = this.wholeWindow().getByTestId(TESTID.fileLink).filter({ has: this.wholeWindow().getByTestId(TESTID.fileGlyph) }).and(this.wholeWindow().locator(attr("data-file", file)))
  await link.waitFor({ state: "visible" })
  assert.equal(await link.getByTestId(TESTID.fileGlyph).locator("svg").count(), 1)
})

/** A fresh subscription to the public browser surface, not the rendered tree. */
Then("fresh heads {word} {string}", async function(this: OlaiWorld, membership: string, file: string) {
  await this.waitUntil(async () => {
    const paths = await this.page.evaluate(() => new Promise<string[]>((resolve, reject) => {
      const url = new URL("/rpc/ws", location.href); url.protocol = location.protocol === "https:" ? "wss:" : "ws:"
      const socket = new WebSocket(url)
      const timer = setTimeout(() => { socket.close(); reject(new Error("heads snapshot timed out")) }, 5000)
      socket.onopen = () => socket.send(JSON.stringify({ _tag: "Request", id: "file-kinds-heads", tag: "surface/vault/heads/deltas", payload: null, headers: [] }) + "\n")
      socket.onmessage = async event => {
        const data = event.data instanceof Blob ? await event.data.text() : String(event.data)
        for (const line of data.split("\n").filter(Boolean)) {
          const frame = JSON.parse(line)
          if (frame._tag === "Exit" || frame._tag === "Defect") {
            clearTimeout(timer); socket.close(); reject(new Error(`heads refused: ${line}`)); return
          }
          for (const value of frame.values ?? []) {
            if (value.kind !== "snapshot") continue
            clearTimeout(timer); socket.close(); resolve(value.entries.map((entry: [string, unknown]) => entry[0]))
          }
        }
      }
      socket.onerror = () => { clearTimeout(timer); socket.close(); reject(new Error("heads socket failed")) }
    }))
    return paths.includes(file) === (membership === "include")
  }, `fresh heads ${membership} ${file}`)
})
