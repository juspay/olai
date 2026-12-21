import * as assert from "node:assert";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { PANE_RESIZE, SIDEBAR, SIDEBAR_RESIZE, type OlaiWorld } from "@olai/tests/harness/world.ts";

const held = new WeakMap<OlaiWorld, { x: number; y: number; width: number }>();

When("I hold the sidebar resize after widening it by {int}px", async function (this: OlaiWorld, dx: number) {
  const before = await this.box(this.wholeWindow().locator(SIDEBAR), "sidebar");
  const handle = await this.box(this.wholeWindow().locator(SIDEBAR_RESIZE), "sidebar resize handle");
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await this.page.mouse.move(x, y);
  await this.page.mouse.down();
  await this.page.mouse.move(x + dx, y, { steps: 8 });
  await this.waitUntil(async () => {
    const box = await this.wholeWindow().locator(SIDEBAR).boundingBox();
    return box !== null && Math.abs(box.width - before.width - dx) <= 1;
  }, "the held resize to reach its requested width");
  held.set(this, { x: x + dx, y, width: before.width + dx });
});

When("I move the held resize pointer another {int}px", async function (this: OlaiWorld, dx: number) {
  const at = held.get(this);
  assert.ok(at, "no held resize");
  await this.page.mouse.move(at.x + dx, at.y, { steps: 8 });
  await this.waitForFrame();
});

Then("the sidebar retains the width reached before cancellation", async function (this: OlaiWorld) {
  const at = held.get(this);
  assert.ok(at, "no held resize");
  const box = await this.box(this.wholeWindow().locator(SIDEBAR), "sidebar");
  assert.ok(Math.abs(box.width - at.width) <= 1, `sidebar width ${box.width}, expected ${at.width}`);
});

Then("the sidebar has grown by {int}px since the resize was held", async function (this: OlaiWorld, dx: number) {
  const at = held.get(this);
  assert.ok(at, "no held resize");
  const box = await this.box(this.wholeWindow().locator(SIDEBAR), "sidebar");
  const expected = at.width + dx;
  assert.ok(Math.abs(box.width - expected) <= 1, `sidebar width ${box.width}, expected ${expected}`);
});

// ── the pane divider, held while its owner goes ──────────────────────────

/** The two panes' widths before the drag, and where the pointer is held. */
const dividerHeld = new WeakMap<OlaiWorld, { x: number; y: number; widths: ReadonlyArray<number> }>();

const paneWidths = async (world: OlaiWorld): Promise<ReadonlyArray<number>> => [
  (await world.box(world.pane(0), "pane 0")).width,
  (await world.box(world.pane(1), "pane 1")).width,
];

When("I hold the pane divider after dragging it by {int}px", async function (this: OlaiWorld, dx: number) {
  const widths = await paneWidths(this);
  const handle = await this.box(this.frontLane().locator(PANE_RESIZE).first(), "pane divider");
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await this.page.mouse.move(x, y);
  await this.page.mouse.down();
  await this.page.mouse.move(x + dx, y, { steps: 8 });
  await this.waitUntil(async () => {
    const box = await this.pane(0).boundingBox();
    return box !== null && Math.abs(box.width - widths[0]!) >= Math.abs(dx) / 2;
  }, "the held divider to move the panes");
  dividerHeld.set(this, { x: x + dx, y, widths });
});

Then("no pane divider is drawn", async function (this: OlaiWorld) {
  await this.waitUntil(
    async () => (await this.wholeWindow().locator(PANE_RESIZE).count()) === 0,
    "the pane divider to go",
  );
});

Then("the panes are at the widths the drag started from", async function (this: OlaiWorld) {
  const at = dividerHeld.get(this);
  assert.ok(at, "no held divider");
  await this.waitUntil(async () => {
    const now = await paneWidths(this);
    return now.every((width, index) => Math.abs(width - at.widths[index]!) <= 1);
  }, `the panes to be back at ${at.widths.join(", ")}px`);
});
