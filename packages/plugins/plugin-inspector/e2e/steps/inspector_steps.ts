import { TESTID } from "@olai/tests/harness/testids.ts"
import { Given, Then, When } from "@olai/tests/harness/runner.ts";
import * as fs from "node:fs";
import * as path from "node:path";

import type { OlaiWorld } from "@olai/tests/harness/world.ts";

/**
 * A FIXTURE PLUGIN, WRITTEN AS A FOLDER — the only shape there is: a plugin
 * the vault defines is `plugins/<word>/` with a README over its two halves,
 * and consent for it lives on its node in `_olai/Settings.olai`, which the
 * scenario presses for rather than writing.
 *
 * An explicitly approved fixture exercises the same host capability another
 * plugin can consume. It has no UI and does not expose the notebook client.
 */
const definesPlugin = (
  world: OlaiWorld,
  word: string,
  told: { readonly title: string; readonly line: string },
  halves: { readonly server: string; readonly browser?: string },
): void => {
  const folder = path.join(world.scratch(), "plugins", word);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, "README.md"), `# ${told.title}\n\n${told.line}\n`);
  fs.writeFileSync(path.join(folder, "server.ts"), `${halves.server}\n`);
  if (halves.browser !== undefined) fs.writeFileSync(path.join(folder, "browser.tsx"), `${halves.browser}\n`);
};

Given("the vault defines a non-UI host management controller", function (this: OlaiWorld) {
  const server = `import { definePlugin } from "@olai/plugin-api"
import { Effect } from "effect"
export default definePlugin({ name: "management-controller", needs: [], apply: Effect.void })`;
  const browser = `import { definePlugin, serviceTag } from "@olai/plugin-api"
import { Effect } from "effect"
import { createRoot } from "solid-js"
const management = serviceTag("browser-management")
export default definePlugin({ name: "management-controller", needs: [management], apply: Effect.gen(function*() {
  const control = yield* management
  let held
  yield* Effect.acquireRelease(Effect.sync(() => {
    globalThis.testManagePlugin = (name, enabled) => Effect.runPromise(control.set(name, enabled))
    // WHAT THE PAGE KEEPS ABOUT THE ROSTER, beside the verb that moves it: the
    // served roster cell, row by row, and whether the page is still composing a
    // change to it — the door's own two readings
    // (\`@olai/surface/management\`'s \`BrowserManagement.roster\` and \`changing\`).
    // A step that waits on the page's PLUGIN CARD alone can pass before the
    // roster frame has arrived; these two cannot. The root is this half's, so
    // the cell subscription ends when it does.
    held = createRoot((dispose) => ({ roster: control.roster(), dispose }))
    globalThis.testPluginState = () => {
      const roster = held.roster()
      return {
        changing: control.changing(),
        built: roster === undefined ? null : roster.built.map((row) => ({ name: row.name, running: row.running })),
      }
    }
  }), () => Effect.sync(() => {
    delete globalThis.testManagePlugin
    delete globalThis.testPluginState
    if (held !== undefined) held.dispose()
  }))
}) })`;
  definesPlugin(this, "management-controller", {
    title: "Host management controller",
    line: "Hands a scenario the browser's own management door.",
  }, { server, browser });
});

/** WHAT THE CONTROLLER'S FIXTURE KEEPS about the page it moved: the roster the
 *  page was served, row by row, and whether the page is still composing a
 *  change to it. Absent until that half has started, which a scenario that uses
 *  the controller has already waited for. */
const pluginState = async (world: OlaiWorld): Promise<{
  readonly changing: boolean;
  readonly built: ReadonlyArray<{ readonly name: string; readonly running: boolean }> | null;
} | null> =>
  await world.page.evaluate(() => {
    const read = (globalThis as Record<string, unknown>)["testPluginState"];
    if (typeof read !== "function") return null;
    return (read as () => { changing: boolean; built: Array<{ name: string; running: boolean }> | null })();
  });

When("the non-UI controller sets plugin {string} {word}", async function (this: OlaiWorld, name: string, state: string) {
  if (state !== "on" && state !== "off") throw new Error(`Unknown plugin state ${state}`);
  await this.page.waitForFunction(() => typeof (globalThis as Record<string, unknown>).testManagePlugin === "function");
  await this.page.evaluate(async ({ name, enabled }) => {
    const control = (globalThis as typeof globalThis & { testManagePlugin: (name: string, enabled: boolean) => Promise<unknown> }).testManagePlugin;
    await control(name, enabled);
  }, { name, enabled: state === "on" });
  // THE CONTROLLER AWAITS THE SERVE; THE PAGE FOLLOWS IT — and this step ends
  // where the page has, not where its card has.
  //
  // THE CARD ALONE IS THE WRONG SIGNAL, and reading it is what this step did
  // first (juspay/olai#776). `PluginChange` is up while `../wire.ts`'s
  // `switchingPlugins` holds, and that begins when the roster FRAME arrives. A
  // wait that reads the card down therefore passes in exactly the window this
  // step is about — the page has not been sent the new roster yet — and the
  // card then rises a few milliseconds later, over the step that follows.
  // Under load it is still up when that step types; the card stops input at the
  // window (`PluginChange.tsx`, `beforeinput`), so the press is not taken and
  // nothing says so (juspay/olai#774's :385).
  //
  // SO THE WAIT IS ON THE TWO READINGS THAT CANNOT PASS EARLY. First the roster
  // the page was served says the plugin is in the state the controller asked
  // for: that cell still carries the old roster until the serve republishes it,
  // so the first read is false. Then the page is no longer composing that
  // roster — the door's `changing` is `rosterChanging`, which holds while a
  // wanted signature is not the settled one. The card is a view of the second
  // alone, and of nothing before it.
  const wanted = state === "on";
  await this.waitUntil(async () => {
    const here = await pluginState(this);
    if (here === null || here.built === null) return false;
    const row = here.built.find((one) => one.name === name);
    return row !== undefined && row.running === wanted && !here.changing;
  }, `the page to compose ${name} ${state}`);
});

/**
 * A CONTROLLER THAT ASKS THE INSPECTOR TO OPEN A ROW — the panel's own
 * `configuration.open(name)`, drivable from a scenario.
 *
 * The inspector offers that verb to any plugin that names it; today's callers
 * are Kolu's wrench and chat's engine picker, and both ask for their OWN row,
 * whose leaves are not promoted. What a scenario has to reach is the other
 * case — a row whose every leaf is drawn in the preferences panel — so this
 * fixture is a plugin with no UI that holds the declared configuration door and
 * nothing else, approved by the scenario that uses it, exactly as the host
 * management controller above is.
 */
Given("the vault defines a row opener", function (this: OlaiWorld) {
  const server = `import { definePlugin } from "@olai/plugin-api"
import { Effect } from "effect"
export default definePlugin({ name: "row-opener", needs: [], apply: Effect.void })`;
  const browser = `import { definePlugin, serviceTag } from "@olai/plugin-api"
import { Effect } from "effect"
const configuration = serviceTag("plugin-inspector.configuration")
export default definePlugin({ name: "row-opener", needs: [configuration], apply: Effect.gen(function*() {
  const panel = yield* configuration
  yield* Effect.acquireRelease(Effect.sync(() => {
    globalThis.testOpenRow = (name) => panel.open(name)
  }), () => Effect.sync(() => { delete globalThis.testOpenRow }))
}) })`;
  definesPlugin(this, "row-opener", {
    title: "Row opener",
    line: "Holds the inspector's configuration door and nothing else.",
  }, { server, browser });
});

When("the controller opens the plugin row {string}", async function (this: OlaiWorld, name: string) {
  await this.page.waitForFunction(() => typeof (globalThis as Record<string, unknown>).testOpenRow === "function");
  await this.page.evaluate((name: string) => {
    const open = (globalThis as typeof globalThis & { testOpenRow: (name: string) => void }).testOpenRow;
    open(name);
  }, name);
});

// On a desktop the plugins door is a row at the foot of the health popover,
// drawn only while that popover is open — so both reads below put it up
// (`readStatus`), look, and put it away again. On a phone it is the drawer's
// row, and `readStatus` reads in place.
Then("the inspector has no rendered controls or panel", async function (this: OlaiWorld) {
  await this.wholeWindow().getByTestId(TESTID.pluginsPanel).waitFor({ state: "detached" });
  await this.readStatus(() => this.wholeWindow().getByTestId(TESTID.pluginsTrigger).first().waitFor({ state: "detached" }));
});

Then("the inspector panel is closed", async function (this: OlaiWorld) {
  await this.wholeWindow().getByTestId(TESTID.pluginsPanel).waitFor({ state: "detached" });
  await this.readStatus(() => this.wholeWindow().getByTestId(TESTID.pluginsTrigger).first().waitFor({ state: "visible" }));
});
