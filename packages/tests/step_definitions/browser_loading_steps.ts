import { TESTID } from "@olai/bundle/testids"
import * as assert from "node:assert";
import { Given, Then, When } from "@cucumber/cucumber";
import { BOOT_NOTICE_NAME, BROWSER_MODULES_ID, selector } from "@olai/web/testlib"
import type { OlaiWorld } from "../support/world.ts";

const refused = new WeakMap<OlaiWorld, { url: string; requests: number }>();

When("I open the browser before an application can mount", async function (this: OlaiWorld) {
  await this.page.goto(this.baseUrl);
});

Given("the browser module for {string} cannot be fetched", async function (this: OlaiWorld, plugin: string) {
  const shell = await this.page.request.get(this.baseUrl);
  const html = await shell.text();
  const manifest = html.match(new RegExp(`<script id="${BROWSER_MODULES_ID}" type="application/json">([^<]+)</script>`));
  assert.ok(manifest, "the built shell must carry its browser module URLs");
  const urls = JSON.parse(manifest[1]!) as Record<string, string>;
  assert.ok(urls[plugin], `the build must name the browser module for ${plugin}`);
  const moduleUrl = new URL(urls[plugin]!, this.baseUrl).href;
  const record = { url: moduleUrl, requests: 0 };
  refused.set(this, record);
  await this.page.route(record.url, async (route) => {
    record.requests++;
    await route.abort("failed");
  });
});

When("the browser module can be fetched again", async function (this: OlaiWorld) {
  const record = refused.get(this);
  assert.ok(record && record.requests > 0, "the cold browser must actually have requested the refused module");
  await this.page.unroute(record.url);
  // Chromium emits this diagnostic for the deliberately aborted request.
  // Product errors and all other console diagnostics remain in the ledger.
  const expected = "console.error: Failed to load resource: net::ERR_FAILED";
  const failures = this.errors.filter((error) => error === expected);
  assert.strictEqual(failures.length, record.requests);
  this.errors = this.errors.filter((error) => error !== expected);
});

/** A browser half that failed to start is a row under Needs attention in the
 *  plugins panel, open, with `Try again` in its detail — the panel's, never the
 *  startup card's button of the same name. */
const retryInPanel = (world: OlaiWorld) =>
  world.pluginsPanel().getByRole("button", { name: "Try again", exact: true });

/** The host's own card when the renderer itself cannot start: `olai couldn't
 *  start`, the reason, and `Try again` (or `Reload page` once a retry cannot
 *  help). Plain DOM, drawn with no renderer at all (`host/boot-status.ts`). */
const startupCard = (world: OlaiWorld) => world.wholeWindow().getByRole("alert", { name: BOOT_NOTICE_NAME });

/** Where a retry still fails the offer becomes a reload: `Reload page` on the
 *  startup card, or `Reload` in the failed row's detail in the plugins panel. */
const reloadOffer = (world: OlaiWorld) =>
  world.wholeWindow().getByRole("button", { name: /^Reload( page)?$/ }).first();

When("I retry the failed browser activation", async function (this: OlaiWorld) {
  await retryInPanel(this).click();
});

Then("the browser activation has recovered", async function (this: OlaiWorld) {
  await retryInPanel(this).waitFor({ state: "hidden" });
});

Then("browser startup reports its failure", async function (this: OlaiWorld) {
  await startupCard(this).waitFor({ state: "visible" });
});

When("I retry browser startup", async function (this: OlaiWorld) {
  await startupCard(this).getByRole("button", { name: "Try again", exact: true }).click();
});

Then("layout has released its document styles and viewport observers", async function (this: OlaiWorld) {
  const values = await this.page.evaluate(() => {
    // Fire the events after withdrawal: a lingering callback would republish
    // the properties even if disposal had initially cleared them.
    window.visualViewport?.dispatchEvent(new Event("resize"));
    window.visualViewport?.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("resize"));
    return ["--visible-h", "--visible-bottom"]
      .map((name) => document.documentElement.style.getPropertyValue(name));
  });
  assert.deepStrictEqual(values, ["", ""]);
});

When("the desktop window narrows to {int} pixels", async function (this: OlaiWorld, width: number) {
  await this.page.setViewportSize({ width, height: 900 });
});

Then("layout reserves at least {int} pixels for content", async function (this: OlaiWorld, width: number) {
  await this.page.waitForFunction(({ minimum, paneSelector }) => {
    const pane = document.querySelector(paneSelector);
    if (pane === null) return false;
    const box = pane.getBoundingClientRect();
    return Math.min(box.right, window.innerWidth) - Math.max(box.left, 0) >= minimum;
  }, { minimum: width, paneSelector: selector(TESTID.pane) });
});

Given("the browser cannot obtain its initial selection", async function (this: OlaiWorld) {
  // Accept the browser socket without forwarding messages, so no live roster
  // can mask the bootstrap failure or supply an inferred default selection.
  // By the pathname: every dial carries a query (the tab's stamp, and `?pid=`
  // on a redial), which a glob on the whole URL would let through.
  await this.page.routeWebSocket((url) => url.pathname === "/rpc/ws", () => {});
  await this.page.route("**/olai/browser-boot", (route) => route.fulfill({ status: 503, body: "unavailable" }));
});

When("the browser selection endpoint recovers", async function (this: OlaiWorld) {
  await this.page.unroute("**/olai/browser-boot");
  this.errors = this.errors.filter((error) => error !== "console.error: Failed to load resource: the server responded with a status of 503 (Service Unavailable)");
});

Then("browser startup has recovered", async function (this: OlaiWorld) {
  await startupCard(this).waitFor({ state: "hidden" });
  await this.page.waitForFunction(() => (document.getElementById("root")?.childElementCount ?? 0) > 0);
});

Then("the sidebar plugin has no rendered list", async function (this: OlaiWorld) {
  await this.wholeWindow().getByTestId(TESTID.sidebar).waitFor({ state: "detached" });
  await this.wholeWindow().getByTestId(TESTID.column).waitFor({ state: "detached" });
});

Then("the sidebar plugin has a rendered list", async function (this: OlaiWorld) {
  await this.wholeWindow().getByTestId(TESTID.sidebar).waitFor({ state: "visible" });
});

Then("the sidebar plugin has a rendered column", async function (this: OlaiWorld) {
  await this.wholeWindow().getByTestId(TESTID.column).waitFor({ state: "visible" });
});

const dependencyFailures = new WeakMap<OlaiWorld, { requests: number; available: boolean }>();
Given("a static dependency of the browser module for {string} cannot be fetched", async function (this: OlaiWorld, plugin: string) {
  const html = await (await this.page.request.get(this.baseUrl)).text();
  const manifest = html.match(new RegExp(`<script id="${BROWSER_MODULES_ID}" type="application/json">([^<]+)</script>`));
  assert.ok(manifest);
  const entry = new URL((JSON.parse(manifest[1]!) as Record<string, string>)[plugin]!, this.baseUrl);
  const source = await (await this.page.request.get(entry.href)).text();
  const dependency = new URL("./unavailable-test-dependency.js", entry);
  const record = { requests: 0, available: false };
  dependencyFailures.set(this, record);
  // Keep every real import unchanged, including the successful shared runtime.
  // A static edge on the actual entry exercises Chromium's module-map caching.
  await this.page.route((url) => url.pathname === entry.pathname, (route) => route.fulfill({
    contentType: "text/javascript", body: `import ${JSON.stringify(dependency.href)};\n${source}`,
  }));
  await this.page.route(dependency.href, async (route) => {
    record.requests++;
    if (!record.available) await route.abort("failed");
    else await route.fulfill({ contentType: "text/javascript", body: "export const recovered = true;" });
  });
});

When("the static dependency can be fetched again", function (this: OlaiWorld) {
  const record = dependencyFailures.get(this);
  assert.ok(record && record.requests > 0);
  record.available = true;
  const expected = "console.error: Failed to load resource: net::ERR_FAILED";
  assert.equal(this.errors.filter((error) => error === expected).length, record.requests);
  this.errors = this.errors.filter((error) => error !== expected);
});

Then("browser recovery offers a reload after the retry still fails", async function (this: OlaiWorld) {
  await reloadOffer(this).waitFor({ state: "visible" });
  await this.wholeWindow().getByRole("button", { name: "Try again", exact: true }).waitFor({ state: "detached" });
});

When("I reload using browser recovery", async function (this: OlaiWorld) {
  const record = dependencyFailures.get(this);
  assert.ok(record?.available, "the dependency must be reachable before a reload can recover it");
  const attempted = record.requests;
  await Promise.all([
    this.page.waitForEvent("load"),
    reloadOffer(this).click(),
  ]);
  await this.waitUntil(async () => record.requests > attempted, "a new document to refetch the previously failed dependency");
});

/** THE PAGE'S OWN ACCOUNT of why it has not opened — the same words a timed-out
 *  `I open the app` adds to its error (`world.whatThePageHad`), asked
 *  directly, so a scenario need not wait out the time limit to read them. */
Then("the page's account of why it has not opened says {string}", async function (this: OlaiWorld, said: string) {
  const account = await this.whatThePageHad();
  assert.ok(account.includes(said), `the account does not say ${JSON.stringify(said)}:\n${account}`);
});
