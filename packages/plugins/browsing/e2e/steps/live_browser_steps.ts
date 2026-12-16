/**
 * The scenario's hand on the `/browser` pane and on the real Chromium behind
 * it (`@browsing-live`): read where the browser stands, drive the page through
 * the picture the way a person does, and serve the loopback pages it browses.
 *
 * The pages are built so a step can aim without knowing the browser's
 * viewport: the button fills the top-left of the page and the box the
 * middle-left, in viewport units, so a press at a fraction of the drawn
 * picture lands on them whatever size the frame is.
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { After, Given, Then, When } from "@olai/tests/harness/runner.ts"
import { attr } from "@olai/tests/harness/selectors.ts"
import { HYDRATION_TIMEOUT, PANE, POLL_TIMEOUT, SIDEBAR_BODY, SIDEBAR_RAIL } from "@olai/tests/harness/world.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"
import { TESTID as CHAT } from "olai-plugin-chat/testids"
import { TESTID } from "olai-plugin-browsing/testids"

const id = (name: string) => attr("data-testid", name)
const paneAt = (world: OlaiWorld, index: number) =>
  world.frontLane().locator(`${PANE}${attr("data-pane", String(index))}`)
const pageIn = (world: OlaiWorld, index: number) => paneAt(world, index).locator(id(TESTID.browserPage))

/** The pages a scenario drives: a button that renames the tab, and a box
 *  whose words become the tab's title. Each name has its own titles, so two
 *  tabs watched at once can be told apart. */
const DRIVEN: Readonly<Record<string, readonly [title: string, pressed: string, typed: string]>> = {
  fixture: ["Fixture", "clicked", "typed:"],
  second: ["Second", "second clicked", "second typed:"],
  agent: ["Agent page", "agent clicked", "agent typed:"],
}
const drivenPage = ([title, pressed, typed]: readonly [string, string, string]) =>
  `<!doctype html><title>${title}</title><body style="margin:0;font:32px sans-serif">
<button style="position:fixed;left:0;top:0;width:50vw;height:30vh;font-size:32px" onclick="document.title='${pressed}'">Rename</button>
<input style="position:fixed;left:0;top:40vh;width:50vw;height:20vh;font-size:32px" oninput="document.title='${typed}'+this.value">
<button style="position:fixed;left:0;bottom:0;width:50vw;height:12vh;font-size:32px" onclick="document.title='bottom'">Bottom</button>`

/** ...and one that remembers a choice in its origin's storage, which is the
 *  stand-in for a sign-in: the title says what the browser kept. */
const REMEMBERING = `<!doctype html><title>loading</title><body style="margin:0">
<button style="position:fixed;left:0;top:0;width:50vw;height:30vh;font-size:32px"
  onclick="localStorage.setItem('olai','signed-in');document.title='kept:'+localStorage.getItem('olai')">Sign in</button>
<script>document.title='kept:'+(localStorage.getItem('olai')||'nothing')</script>`

/** Its title is the user agent the page sees. */
const UA_PAGE = "<!doctype html><title>loading</title><script>document.title='ua:'+navigator.userAgent</script>"

const sites = new WeakMap<OlaiWorld, { readonly server: Server; readonly origin: string; readonly agents: Array<string> }>()
After(async function (this: OlaiWorld) {
  const site = sites.get(this)
  if (site === undefined) return
  sites.delete(this)
  await new Promise<void>((resolve) => site.server.close(() => resolve()))
})

Given("a web site the browser can visit", async function (this: OlaiWorld) {
  // Every request's User-Agent header, so a scenario can ask what the site saw.
  const agents: Array<string> = []
  const server = createServer((request, response) => {
    agents.push(request.headers["user-agent"] ?? "")
    const name = (request.url ?? "/").slice(1)
    const body = name === "remember" ? REMEMBERING : name === "ua" ? UA_PAGE : drivenPage(DRIVEN[name] ?? DRIVEN["fixture"]!)
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" })
    response.end(body)
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  sites.set(this, { server, agents, origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}` })
})

const siteOf = (world: OlaiWorld) => {
  const site = sites.get(world)
  assert.ok(site, "start the web site first")
  return site.origin
}

When("I press the browser row in the health popover", async function (this: OlaiWorld) {
  await this.press(this.wholeWindow().locator(id(TESTID.browserHeader)))
})

Then("pane {int} draws the browser page", async function (this: OlaiWorld, index: number) {
  await pageIn(this, index).waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
})

Then("no browser page is drawn", async function (this: OlaiWorld) {
  await this.waitUntil(async () => (await this.wholeWindow().locator(id(TESTID.browserPage)).count()) === 0, "every browser page to leave")
})

Then("the browser pane says the browser is {word}", async function (this: OlaiWorld, kind: string) {
  await pageIn(this, 0).locator(`xpath=self::*[@data-standing="${kind}"]`).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT })
})

Then("the browser pane says {string}", async function (this: OlaiWorld, words: string) {
  const banner = pageIn(this, 0).locator(id(TESTID.browserStanding))
  await this.waitUntil(async () => ((await banner.textContent().catch(() => "")) ?? "").includes(words), `the browser pane to say "${words}"`, HYDRATION_TIMEOUT)
})

When("I start the browser from the pane", async function (this: OlaiWorld) {
  await this.press(pageIn(this, 0).locator(id(TESTID.browserStart)))
})

Then("the browser pane shows {int} tab(s)", async function (this: OlaiWorld, count: number) {
  const tabs = pageIn(this, 0).locator(id(TESTID.browserTab))
  await this.waitUntil(async () => (await tabs.count()) === count, `${count} browser tabs`, HYDRATION_TIMEOUT)
})

Then("a browser tab in pane {int} is titled {string}", async function (this: OlaiWorld, index: number, title: string) {
  await pageIn(this, index).locator(`${id(TESTID.browserTab)}${attr("data-title", title)}`)
    .waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT })
})

Then("the shown browser tab in pane {int} is titled {string}", async function (this: OlaiWorld, index: number, title: string) {
  await pageIn(this, index).locator(`${id(TESTID.browserTab)}${attr("data-active", "true")}${attr("data-title", title)}`)
    .waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT })
})

const frameIn = (world: OlaiWorld, index: number) => pageIn(world, index).locator(id(TESTID.browserFrame))

/**
 * WAIT FOR A PANE'S PICTURE, and when none comes, say what the pane showed
 * instead: where the browser stands, the words where the picture goes, and
 * the line under it that says why. A timeout that only names the picture it
 * waited for leaves a later failure with no cause; the pane's own words are
 * the cause, read as they stand at that moment, without waiting.
 */
const pictureIn = async (world: OlaiWorld, index: number) => {
  const frame = frameIn(world, index)
  await frame.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT }).catch(async (cause) => {
    // With no tab open there is no viewer, and the pane's own words say so.
    const shown = await pageIn(world, index).evaluateAll((pages, selectors) => pages.map((page) => ({
      standing: page.getAttribute("data-standing"),
      whereThePictureGoes: (page.querySelector(selectors.viewer) ?? page).textContent,
      said: page.querySelector(selectors.said)?.textContent ?? null,
    })), { viewer: id(TESTID.browserViewer), said: id(TESTID.browserSaid) })
    throw new Error(`${String(cause)}; pane ${index} showed ${JSON.stringify(shown)}`)
  })
  return frame
}

Then("pane {int} draws a picture of the page", async function (this: OlaiWorld, index: number) {
  const frame = await pictureIn(this, index)
  const seen = () => frame.evaluate((img: HTMLImageElement) =>
    ({ complete: img.complete, width: img.naturalWidth, src: `${img.src.slice(0, 40)}… (${img.src.length} chars)` }))
  await this.waitUntil(async () => {
    const now = await seen()
    return now.complete && now.width > 0 && now.src.startsWith("blob:")
  }, "a decoded frame", HYDRATION_TIMEOUT).catch(async (cause) => {
    throw new Error(`${String(cause)}; the picture holds ${JSON.stringify(await seen())}`)
  })
})

const noted = new WeakMap<OlaiWorld, Map<number, string>>()
When("I note the picture in pane {int}", async function (this: OlaiWorld, index: number) {
  const src = await frameIn(this, index).getAttribute("src")
  assert.ok(src)
  noted.set(this, new Map([...(noted.get(this) ?? []), [index, src]]))
})
Then("the picture in pane {int} changes", async function (this: OlaiWorld, index: number) {
  const before = noted.get(this)?.get(index)
  assert.ok(before, `note the picture in pane ${index} first`)
  await this.waitUntil(async () => (await frameIn(this, index).getAttribute("src").catch(() => before)) !== before,
    `pane ${index}'s picture to move`, HYDRATION_TIMEOUT)
})

const address = (world: OlaiWorld) => pageIn(world, 0).locator(id(TESTID.browserAddress))
const goTo = async (world: OlaiWorld, url: string) => {
  const box = address(world)
  await box.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  await box.click()
  await box.fill(url)
  await box.press("Enter")
}

When("I go to the site's {string} page in the browser's address bar", async function (this: OlaiWorld, page: string) {
  await goTo(this, `${siteOf(this)}/${page}`)
})

Then("the browser's address bar shows the site's {string} page", async function (this: OlaiWorld, page: string) {
  const want = `${siteOf(this)}/${page}`
  await this.waitUntil(async () => (await address(this).inputValue().catch(() => "")) === want, `the address bar to show ${want}`, HYDRATION_TIMEOUT)
})

/**
 * WHAT KEYBOARD THE ADDRESS BAR ASKS FOR — the whole of what a phone has to go
 * on when it draws one. Read off the element, because the element is where the
 * platform reads it; asserted in a scenario that then NAVIGATES with the same
 * return key (`I go to the site's … page`, which presses Enter), so the Go cap
 * and the thing the key does are checked together.
 *
 * `type` is asserted too, and it is the interesting one: `text` is deliberate
 * here. A `type="url"` box would refuse `example.com` — which this bar accepts
 * and completes — so an innocent-looking tightening of the markup is a real
 * regression, and this is the line that would catch it.
 */
Then("the browser's address bar asks for a URL keyboard and a Go key", async function (this: OlaiWorld) {
  const box = address(this)
  await box.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  assert.equal(await box.getAttribute("inputmode"), "url", "the address bar's inputmode")
  assert.equal(await box.getAttribute("enterkeyhint"), "go", "the address bar's enterkeyhint")
  assert.equal(await box.getAttribute("type"), null, "the address bar must stay an ordinary text box")
  // An address is an identifier: nothing a phone would capitalise or correct.
  assert.equal(await box.getAttribute("autocapitalize"), "none", "the address bar's autocapitalize")
  assert.equal(await box.getAttribute("autocorrect"), "off", "the address bar's autocorrect")
  assert.equal(await box.getAttribute("spellcheck"), "false", "the address bar's spellcheck")
})

/** A press on the picture at a fraction of its drawn box. */
const pressAt = async (world: OlaiWorld, index: number, fx: number, fy: number, modifiers: Array<"Alt"> = []) => {
  const frame = await pictureIn(world, index)
  // As a person waits for the picture to settle after a pane changes size:
  // a press while the page is being resized is dropped by the pane.
  await pageIn(world, index).locator(`${id(TESTID.browserViewer)}${attr("data-sized", "true")}`)
    .waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT })
  const box = await frame.boundingBox()
  assert.ok(box, "the picture has no box")
  await frame.click({ position: { x: box.width * fx, y: box.height * fy }, modifiers })
}

When("I press the page's button through pane {int}", async function (this: OlaiWorld, index: number) {
  await pressAt(this, index, 0.25, 0.15)
})

When("I type {string} into the page's box through pane {int}", async function (this: OlaiWorld, text: string, index: number) {
  await pressAt(this, index, 0.25, 0.5)
  await pageIn(this, index).locator(`${id(TESTID.browserViewer)}${attr("data-keys", "page")}`).waitFor({ state: "attached", timeout: POLL_TIMEOUT })
  await this.page.keyboard.type(text, { delay: 20 })
})

When("I paste {string} into pane {int}", async function (this: OlaiWorld, text: string, index: number) {
  await pageIn(this, index).locator(id(TESTID.browserViewer)).evaluate((viewer, words) => {
    const data = new DataTransfer()
    data.setData("text/plain", words)
    viewer.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }))
  }, text)
})

When("I press Escape in the browser pane", async function (this: OlaiWorld) {
  await this.page.keyboard.press("Escape")
})

Then("keys in pane {int} go to the {word}", async function (this: OlaiWorld, index: number, where: string) {
  const want = where === "page" ? "page" : "app"
  await pageIn(this, index).locator(`${id(TESTID.browserViewer)}${attr("data-keys", want)}`).waitFor({ state: "attached", timeout: POLL_TIMEOUT })
})

When("I open a new browser tab from the pane", async function (this: OlaiWorld) {
  await this.press(pageIn(this, 0).locator(id(TESTID.browserNewTab)))
})

When("I close the browser tab titled {string}", async function (this: OlaiWorld, title: string) {
  await this.press(pageIn(this, 0).locator(`${id(TESTID.browserTab)}${attr("data-title", title)} ${id(TESTID.browserTabClose)}`))
})

When("I Alt-press the browser tab titled {string} in pane {int}", async function (this: OlaiWorld, title: string, index: number) {
  await pageIn(this, index).locator(`${id(TESTID.browserTab)}${attr("data-title", title)} a`).click({ modifiers: ["Alt"] })
})

const pids = new WeakMap<OlaiWorld, number>()
const pidShown = async (world: OlaiWorld): Promise<number> => {
  const page = pageIn(world, 0)
  await page.locator(`xpath=self::*[@data-pid]`).waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT })
  return Number(await page.getAttribute("data-pid"))
}
const alive = (pid: number): boolean => {
  try { process.kill(pid, 0); return true } catch { return false }
}

When("I remember the browser's process", async function (this: OlaiWorld) {
  pids.set(this, await pidShown(this))
})

Then("the remembered browser process is {word}", async function (this: OlaiWorld, state: string) {
  const pid = pids.get(this)
  assert.ok(pid !== undefined, "remember the browser's process first")
  await this.waitUntil(async () => alive(pid) === (state === "running"), `browser process ${pid} to be ${state}`, HYDRATION_TIMEOUT)
})

Then("the browser runs {word} its own sandbox", async function (this: OlaiWorld, how: string) {
  const pid = await pidShown(this)
  // Chromium rewrites its process title into one space-joined string, so the
  // flags are split on either separator.
  const argv = readFileSync(`/proc/${pid}/cmdline`, "utf8").split(/[\0 ]/)
  assert.equal(argv.includes("--no-sandbox"), how === "without", `Chromium ${pid} was started with: ${argv.join(" ")}`)
})

Then("the browser runs as a different process", async function (this: OlaiWorld) {
  const before = pids.get(this)
  const now = await pidShown(this)
  assert.notEqual(now, before)
  assert.ok(alive(now))
})

When("I forget the browser's sign-ins", async function (this: OlaiWorld) {
  await this.press(pageIn(this, 0).locator(id(TESTID.browserForget)))
  await this.press(pageIn(this, 0).locator(id(TESTID.browserForgetConfirm)))
})

Then("the chat's browser chip links to the browser pane", async function (this: OlaiWorld) {
  const chip = this.chatLine().getByTestId(CHAT.chatServer).and(this.wholeWindow().locator(attr("data-server", "browser")))
  await chip.waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT })
  assert.equal(await chip.getAttribute("data-at"), "/browser")
  assert.equal(await chip.locator("a").getAttribute("href"), "/browser")
})

When("I press the chat's browser chip", async function (this: OlaiWorld) {
  await this.press(await this.uncover(this.chatLine().getByTestId(CHAT.chatServer).and(this.wholeWindow().locator(attr("data-server", "browser"))).locator("a")))
})

When("I ask the agent to open the site's {string} page with its browser tools", async function (this: OlaiWorld, page: string) {
  const input = this.chat(id(CHAT.chatInput))
  await input.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  await input.fill(`external browser browser_navigate ${JSON.stringify({ url: `${siteOf(this)}/${page}` })}`)
  await this.chat(id(CHAT.chatSend)).click()
})

When("I ask the agent to close its browser", async function (this: OlaiWorld) {
  const input = this.chat(id(CHAT.chatInput))
  await input.waitFor({ state: "visible", timeout: POLL_TIMEOUT })
  await input.fill("external browser browser_close {}")
  await this.chat(id(CHAT.chatSend)).click()
})

Then("the address is a browser tab's own", async function (this: OlaiWorld) {
  await this.waitUntil(async () => /^\/browser\/[\w-]+$/.test(this.place()), "the address to name one browser tab", HYDRATION_TIMEOUT)
})

/** THE BROWSER HAS NO DOOR IN THE COLUMN: the sidebar lists where a person
 *  goes and what needs them, and an agent's browser is a line in the dot's list
 *  and a palette row. Asked of the drawn column, by the words a door would
 *  carry, once the column has drawn its own rows. */
Then("the sidebar has no Browser door", async function (this: OlaiWorld) {
  await this.showSidebar()
  const body = this.wholeWindow().locator(SIDEBAR_BODY)
  await body.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  assert.equal(await body.getByRole("link", { name: /^Browser\b/ }).count(), 0, "the sidebar still has a Browser door")
})

Then("the rail has no Browser door", async function (this: OlaiWorld) {
  const rail = this.wholeWindow().locator(SIDEBAR_RAIL)
  await rail.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT })
  assert.equal(await rail.locator(attr("aria-label", "Open the browser")).count(), 0, "the rail still has a Browser door")
})

When("I tap Start in the browser pane", async function (this: OlaiWorld) {
  await this.press(pageIn(this, 0).locator(id(TESTID.browserStart)), "tap")
})


const headed = (agent: string) => agent.includes("Chrome/") && !agent.includes("Headless")

Then("{int} browser tabs in pane {int} see a headed Chrome's user agent", async function (this: OlaiWorld, count: number, index: number) {
  const tabs = pageIn(this, index).locator(`${id(TESTID.browserTab)}${attr("data-title", "ua:", "^=")}`)
  await this.waitUntil(async () => (await tabs.count()) === count, `${count} tabs titled with their user agent`, HYDRATION_TIMEOUT)
  for (const title of await tabs.evaluateAll((all) => all.map((tab) => tab.getAttribute("data-title") ?? ""))) {
    assert.ok(headed(title), `a page saw ${JSON.stringify(title)}`)
  }
})

Then("the site was only ever asked for pages as a headed Chrome", function (this: OlaiWorld) {
  const agents = sites.get(this)?.agents ?? []
  assert.ok(agents.length > 0, "the site was asked for nothing")
  for (const agent of agents) assert.ok(headed(agent), `the site was asked by ${JSON.stringify(agent)}`)
})

When("I press the page's bottom button through pane {int}", async function (this: OlaiWorld, index: number) {
  await pressAt(this, index, 0.25, 0.95)
})

Then("pane {int} draws a picture as tall as its viewer", async function (this: OlaiWorld, index: number) {
  const viewer = pageIn(this, index).locator(id(TESTID.browserViewer))
  const frame = await pictureIn(this, index)
  const sizes = async () => ({
    box: await viewer.evaluate((element) => ({ width: element.clientWidth, height: element.clientHeight })),
    picture: await frame.evaluate((img: HTMLImageElement) => ({ width: img.naturalWidth, height: img.naturalHeight })),
  })
  await this.waitUntil(async () => {
    const { box, picture } = await sizes()
    return Math.abs(picture.height - box.height) <= 4 && Math.abs(picture.width - box.width) <= 4
  }, `pane ${index}'s picture to be its viewer's size`, HYDRATION_TIMEOUT).catch(async (cause) => {
    throw new Error(`${String(cause)}; ${JSON.stringify(await sizes())}`)
  })
  const { box } = await sizes()
  assert.ok(box.height / box.width > 0.625, `the viewer is not taller than 16:10: ${JSON.stringify(box)}`)
})
