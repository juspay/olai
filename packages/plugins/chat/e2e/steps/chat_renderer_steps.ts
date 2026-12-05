/**
 * A CONVERSATION WHOSE RENDERER IS NOT HERE.
 *
 * Every transcript row waits for the markdown pipeline ONCE, at the top of the
 * list (`src/browser/chat/Transcript.tsx`): drawn before the chunk lands, each
 * of three hundred rows would subscribe to the arrival on its own and be drawn
 * twice. The gate is the arrival's own third state (`markdownWaiting`), not
 * `!markdownReady()` — so a chunk that is NEVER COMING must open it again and
 * leave the rows drawn as the source somebody wrote, exactly as a document and
 * a title do (`plugins/markdown/e2e/features/markdown_arrives.feature`).
 *
 * What is held here is the half that feature cannot say: a gate that stayed
 * shut would leave an EMPTY transcript — no agent prose, and not the person's
 * own words either, which are not markdown at all and never needed a parser.
 * So the steps are about the pane rather than about one block: how many rows
 * it holds, and whether anything in it is still wearing the waiting face.
 *
 * The chunk itself is held up, landed or refused by the markdown row's own
 * steps (`the markdown pipeline never arrives`, `… is held up`, `… arrives`),
 * which drive the one receptacle (`@olai/tests/harness/chunks.ts`) — this file
 * adds no second way to do that.
 */

import * as assert from "node:assert";

import { Then } from "@olai/tests/harness/runner.ts";
import { stopsWaiting, WAITING } from "@olai/tests/harness/paints.ts";
import { CHAT_SAID, HYDRATION_TIMEOUT, oneLine, POLL_TIMEOUT } from "@olai/tests/harness/world.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

import { CHAT_TRANSCRIPT } from "../selectors.ts";

Then("the conversation holds no rows", async function (this: OlaiWorld) {
  const pane = this.chat(CHAT_TRANSCRIPT);
  await pane.waitFor({ state: "visible", timeout: HYDRATION_TIMEOUT });
  const said = oneLine(await pane.innerText());
  assert.strictEqual(
    said,
    "",
    `the transcript drew rows while its renderer was still coming:\n${said.slice(0, 200)}`,
  );
});

/** The other side of it, and the one the gate is a risk to: no answer is on
 *  its way any more, so the rows are the page and the source somebody wrote is
 *  what they say. A pane still holding the waiting face would be a
 *  conversation permanently pretending to load, which no assertion about the
 *  words in it would notice. */
Then("the conversation is drawn without its renderer", async function (this: OlaiWorld) {
  const said = this.chat(CHAT_SAID).first();
  await said.waitFor({ state: "visible", timeout: POLL_TIMEOUT });
  const text = await said.innerText();
  assert.ok(
    text.includes("**"),
    `what the agent said is not its own source:\n${text.slice(0, 200)}`,
  );
  await stopsWaiting(
    this,
    this.wholeWindow().locator(`${this.chatSelector(CHAT_TRANSCRIPT)} ${WAITING}`),
    "the conversation",
  );
});
