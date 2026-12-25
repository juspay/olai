/**
 * Pictures markdown draws: an SVG among them, and one whose file does not
 * arrive.
 *
 * "Drawn" is the browser's answer — the `<img>` finished and has a box — and
 * an undrawn picture is the box that says so, named by the address the
 * markdown wrote (`@olai/markdown-ui`'s `rewrite/pictures.ts`).
 */

import * as assert from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import { attr, DESC, HYDRATION_TIMEOUT, NODE } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";
import type { Locator } from "@olai/tests/harness/playwright.ts";
import { TESTID } from "@olai/markdown-ui/testids.ts";
import { atRevision } from "@olai/tests/harness/pointing.ts";
import { mediaHref } from "@olai/surface";

Given(
  "the row {string} of {string} has the note {string}",
  function (this: OlaiWorld, id: string, file: string, note: string) {
    this.writeServed(file, this.servedNodes(file).map((row) => JSON.stringify(row["id"] === id ? { ...row, desc: note } : row)).join("\n"));
  },
);

/** Hold every fetch of one served file back with a 404, as a file that went
 *  between the page being drawn and its picture being asked for would. */
When("the picture {string} cannot be fetched", async function (this: OlaiWorld, file: string) {
  await this.page.route((url) => url.pathname === `/media/${file}`, (route) => route.fulfill({ status: 404 }));
});

Then(
  "the picture {string} is drawn in the note of {string}",
  async function (this: OlaiWorld, src: string, id: string) {
    const picture = this.frontLane().locator(`${NODE}${attr("data-node-id", id)} ${DESC}`).locator(atRevision("img", "src", src)).first();
    await picture.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    await this.waitUntil(
      async () => await picture.evaluate((node) => (node as HTMLImageElement).naturalWidth > 0),
      `${src} to be decoded in the note of ${id}`,
    );
  },
);

/** An SVG that says no size of its own is still a picture with a box, and the
 *  column holds it like any other. */
Then(
  "the picture {string} has a box no wider than the document",
  async function (this: OlaiWorld, src: string) {
    const body = this.documentBody();
    const picture = body.locator(atRevision("img", "src", src)).first();
    await picture.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    await this.waitUntil(
      async () => await picture.evaluate((node) => (node as HTMLImageElement).complete),
      `${src} to finish loading`,
    );
    const box = await picture.evaluate((node) => {
      const own = node.getBoundingClientRect();
      const column = node.closest(".olai-md")!.getBoundingClientRect();
      return { width: own.width, height: own.height, column: column.width };
    });
    assert.ok(box.width > 0 && box.height > 0, `${src} is drawn ${box.width}×${box.height}`);
    assert.ok(box.width <= box.column + 1, `${src} is ${box.width}px wide in a ${box.column}px column`);
  },
);

Then("requesting {string} answers it sandboxed", async function (this: OlaiWorld, path: string) {
  const answer = await this.page.request.get(`${this.baseUrl}${path}`);
  assert.strictEqual(answer.status(), 200);
  const headers = answer.headers();
  assert.ok((headers["content-type"] ?? "").startsWith("image/svg+xml"), `${path} came back as ${headers["content-type"]}`);
  assert.strictEqual(headers["content-security-policy"], "default-src 'none'; sandbox");
  assert.strictEqual(headers["x-content-type-options"], "nosniff");
});

/** The box where a picture would have been, naming what the markdown wrote. */
Then(
  "the document says the picture {string} could not be drawn",
  async function (this: OlaiWorld, written: string) {
    const said = this.documentBody().locator(`${attr("data-testid", TESTID.undrawnPicture)}${attr("data-src", written)}`).first();
    await said.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    assert.strictEqual((await said.textContent())?.trim(), `this picture could not be drawn: ${written}`);
    assert.strictEqual(await this.documentBody().locator(`img${attr("data-src", written)}`).count(), 0);
  },
);

/** The browser says on the console that the picture's fetch came back 404 —
 *  required to have happened, since it is the failure the box answers — and
 *  nothing else went wrong. */
Then("the only page error is the browser saying the picture was not found", function (this: OlaiWorld) {
  const errors = this.pageErrors();
  const notFound = (error: string) => error.startsWith("console.error: Failed to load resource: the server responded with a status of 404");
  assert.ok(errors.some(notFound), "the browser reported no failed fetch, so nothing was asked of the box");
  assert.deepStrictEqual(errors.filter((error) => !notFound(error)), [], "page errors other than the picture's 404");
});

// ── a picture that follows its file ─────────────────────────────────────

/** The note under one row, on the page in front. */
const noteOf = (world: OlaiWorld, id: string): Locator =>
  world.frontLane().locator(`${NODE}${attr("data-node-id", id)} ${DESC}`).first();

/** ONE PICTURE, found by the address the markdown WROTE — the one attribute a
 *  drawn picture keeps whatever address it is fetched from — and decoded at
 *  this size: the browser's own answer about which bytes it is showing. */
const drawnAt = async (
  world: OlaiWorld,
  scope: Locator,
  written: string,
  width: number,
  height: number,
): Promise<void> => {
  const picture = scope.locator(`img${attr("data-src", written)}`).first();
  await world.waitUntil(
    async () => await picture.count() === 1 && await picture.evaluate((node, size) => {
      const image = node as HTMLImageElement;
      return image.complete && image.naturalWidth === size.width && image.naturalHeight === size.height;
    }, { width, height }),
    `the picture ${written} to be drawn at ${width} by ${height}`,
  );
};

Then(
  "the document draws the picture {string} at {int} by {int}",
  async function (this: OlaiWorld, written: string, width: number, height: number) {
    await drawnAt(this, this.documentBody(), written, width, height);
  },
);

Then(
  "the note of {string} draws the picture {string} at {int} by {int}",
  async function (this: OlaiWorld, id: string, written: string, width: number, height: number) {
    await drawnAt(this, noteOf(this, id), written, width, height);
  },
);

Then(
  "the document's picture {string} has the alt text {string}",
  async function (this: OlaiWorld, written: string, alt: string) {
    assert.strictEqual(await this.documentBody().locator(`img${attr("data-src", written)}`).first().getAttribute("alt"), alt);
  },
);

/** The box in a row's note, naming what the markdown wrote, with no picture
 *  of that address left standing beside it. */
Then(
  "the note of {string} says the picture {string} could not be drawn",
  async function (this: OlaiWorld, id: string, written: string) {
    const note = noteOf(this, id);
    const said = note.locator(`${attr("data-testid", TESTID.undrawnPicture)}${attr("data-src", written)}`).first();
    await said.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
    assert.strictEqual((await said.textContent())?.trim(), `this picture could not be drawn: ${written}`);
    assert.strictEqual(await note.locator(`img${attr("data-src", written)}`).count(), 0);
  },
);

/** NO FETCH OF THE FILE, at any revision, since the watch started: a file that
 *  left is not asked for again. A frame first, so a fetch the last change
 *  started is in the recording before it is read. */
Then(
  "the page has not asked for {string} since I started watching",
  async function (this: OlaiWorld, file: string) {
    await this.waitForFrame();
    const asked = this.requestsWatched().filter((url) => new URL(url).pathname === mediaHref(file));
    assert.deepStrictEqual(asked, [], `the page asked for ${file} after the watch started`);
  },
);

/** ONE FETCH OF THE FILE, AT A REVISION, in the whole scenario — for a file
 *  written once before the page opened, so it has one revision. A picture
 *  drawn again with the same address (a reply whose HTML is replaced chunk
 *  after chunk) is the browser's to reuse; a second fetch here is a page that
 *  asked again for bytes it had. A frame first, so a fetch the last change
 *  started is in the recording. */
Then(
  "the page asked for {string} once, at its revision",
  async function (this: OlaiWorld, file: string) {
    await this.waitForFrame();
    const asked = this.requests.filter((url) => new URL(url).pathname === mediaHref(file));
    assert.strictEqual(asked.length, 1, `the page asked for ${file} ${asked.length} time(s): ${asked.join(", ")}`);
    assert.notStrictEqual(new URL(asked[0] ?? "").search, "", `the page asked for ${file} by its bare address`);
  },
);

/** …and NEVER BY ITS BARE ADDRESS, the one with no revision on it: every draw
 *  of a file the directory holds names the revision it draws, so a bare fetch
 *  is a fetch the page throws away. */
Then(
  "the page never asked for {string} by its bare address",
  function (this: OlaiWorld, file: string) {
    const bare = this.requests.filter((url) => {
      const asked = new URL(url);
      return asked.pathname === mediaHref(file) && asked.search === "";
    });
    assert.deepStrictEqual(bare, [], `the page asked for ${file} with no revision`);
  },
);

// ── a picture a fence's face draws for itself ───────────────────────────

/** The reader's block face, as the scratch copy holds it, drawing one more
 *  thing: a picture of its own whose file is not there, carrying the
 *  `data-src` a widget's own lazy address is usually kept in. */
Given("the reader's block face also draws a picture of its own that is not there", function (this: OlaiWorld) {
  const file = "plugins/reader/browser.tsx";
  const face = '<section data-reader="block" data-file={props.file} class="flex flex-col py-2">';
  const source = readFileSync(join(this.scratch(), file), "utf8");
  assert.ok(source.includes(face), "the reader's block face is not where this step looks for it");
  this.writeServed(file, source.replace(face, `${face}\n          <img data-reader="picture" data-src="their-own-lazy-address.png" src="/media/art/not-there.png" alt="" />`));
});

Then("the reader's own picture is left as its face drew it", async function (this: OlaiWorld) {
  const picture = this.documentBody().locator('[data-reader="block"] img[data-reader="picture"]').first();
  await picture.waitFor({ state: "attached", timeout: HYDRATION_TIMEOUT });
  // Its fetch has failed: what a listener would have answered has happened.
  await this.waitUntil(
    async () => await picture.evaluate((node) => (node as HTMLImageElement).complete && (node as HTMLImageElement).naturalWidth === 0),
    "the face's own picture to have failed to load",
  );
  await this.waitForFrame();
  assert.strictEqual(await picture.count(), 1, "the face's own picture was taken away");
  assert.strictEqual(await this.documentBody().locator(`[data-reader="block"] ${attr("data-testid", TESTID.undrawnPicture)}`).count(), 0);
});
