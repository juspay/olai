/**
 * DICTATION: a microphone button that types what you say at the caret, in the
 * chat box and in an outline row.
 *
 * One owner and three consumers. `voice` holds the browser's recogniser and
 * the one session a tab has, and offers them as `dictation.voice`; `tools`
 * draws the button in the two places the chat and outlines plugins offer,
 * `preferences` draws this plugin's rows, and `command` registers the palette
 * row and its key. Each consumer names the service in `needs`, so switching the
 * plugin off withdraws the buttons, rows and command before the recogniser is
 * aborted. The two hosts' slots are registered into by name, so either host may
 * be absent, or arrive later.
 */
import { definePlugin, Offers, Slots } from "@olai/plugin-api"
import { Effect } from "effect"
import { createRoot, runWithOwner } from "solid-js"
import { boolCodec, createPreference } from "@olai/web/client/preference.ts"
import { rendererSlots } from "olai-plugin-ui-renderer/contract"
import { sections } from "olai-plugin-preferences/contract"
import { browserManagement } from "@olai/surface/management"
import type {} from "olai-plugin-navigation/slots"
import type {} from "olai-plugin-chat/slots"
import type {} from "olai-plugin-outlines/slots"
import { name } from "./index.ts"
import { voice } from "./contract.ts"
import { SERVERS_KEY } from "./keys.ts"
import { readSeam } from "./recogniser.ts"
import { createVoice } from "./voice.ts"
import { Tool } from "./Tool.tsx"
import { DictationRows } from "./Rows.tsx"

export { name } from "./index.ts"
export default definePlugin({ name, needs: [], apply: Effect.void })
export const components = {
  voice: definePlugin({ name: "voice", needs: [Offers], apply: Effect.gen(function*() {
    const seam = readSeam()
    const servers = createPreference(SERVERS_KEY, boolCodec(false))
    yield* Effect.acquireRelease(Effect.sync(servers.follow), (stop) => Effect.sync(stop))
    const recogniser = yield* Effect.acquireRelease(
      Effect.sync(() => seam?.create()),
      (made) => Effect.sync(() => made?.abort()),
    )
    const owned = yield* Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot((dispose) => ({
      dispose,
      voice: createVoice({ seam, recogniser, servers, language: navigator.language }),
    })))), (owned) => Effect.sync(owned.dispose))
    yield* (yield* Offers).own("voice", () => owned.voice)
  }) }),
  tools: definePlugin({ name: "tools", needs: [voice, Slots], apply: Effect.gen(function*() {
    const held = yield* voice
    const slots = yield* Slots
    yield* slots.register("conversation.typing", (field) => <Tool voice={held} field={field} place="box" />)
    yield* slots.register("outline.typing", (field) => <Tool voice={held} field={field} place="corner" />)
  }) }),
  rows: definePlugin({ name: "rows", needs: [voice, rendererSlots, browserManagement], apply: Effect.gen(function*() {
    const held = yield* voice
    const management = yield* browserManagement
    yield* (yield* rendererSlots).contribute(sections, {
      heading: { plugin: name, label: () => management.look(name).label ?? name },
      order: 0,
      scope: "browser",
      body: () => <DictationRows voice={held} />,
    })
  }) }),
  // `Cmd`/`Ctrl` + `D` AND ITS PALETTE ROW: start or stop dictation in the
  // field that holds the caret. The row runs once the palette has given the
  // caret back (`atCaret`), since the palette holds it while open. Registered
  // only where the browser has speech recognition at all, which is known when
  // the plugin starts: elsewhere the key stays the browser's bookmark key.
  command: definePlugin({ name: "command", needs: [voice, Slots], apply: Effect.gen(function*() {
    const held = yield* voice
    if (!held.recognises) return
    yield* (yield* Slots).register("app.command", {
      id: "dictation-toggle",
      label: "Start or stop dictation",
      hint: "Type what you say where the caret is",
      search: "dictate dictation voice speech microphone talk",
      chord: { key: "d", whileEditing: true },
      atCaret: true,
      run: () => held.toggle(),
    })
  }) }),
}
