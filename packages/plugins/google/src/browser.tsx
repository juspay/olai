/**
 * GOOGLE'S BROWSER HALF — a plugin, the same shape as its server half.
 *
 *   - `app.header`: the Google line in the health list;
 *   - `plugins.row` (owned by `olai-plugin-plugin-inspector`): the sentence
 *     and the buttons in the row the panel draws for this plugin.
 *
 * This chunk is evaluated only when the roster says `google` is running, and
 * every registration below unwinds with the activation.
 */

import { createRoot, runWithOwner, type Accessor } from "solid-js"
import { Bar, definePlugin, Slots, Wired } from "@olai/plugin-api"
import { Effect } from "effect"

// THE DECLARATIONS ONLY: the slot names below are checked against the tables
// these merge in. Registering is by name, so no value is imported.
import type {} from "olai-plugin-layout/slots"
import type {} from "olai-plugin-plugin-inspector/slots"

import { GoogleReadout } from "./browser/Readout.tsx"
import { connectNeeded, type GoogleClient, GoogleRow } from "./browser/Row.tsx"
import { googleSaid } from "./browser/said.ts"
import { type Account, GOOGLE_UNCONNECTED, name, surface } from "./wire.ts"

export { name, surface }

interface SiblingClient {
  readonly cells: {
    readonly account: { use: () => { readonly value: Accessor<Account | undefined> } }
  }
  readonly procedures: GoogleClient["procedures"]
}

export default definePlugin({
  name,
  needs: [Slots, Bar, Wired],
  apply: Effect.gen(function*() {
    const bar = yield* Bar
    const slots = yield* Slots
    const wired = yield* Wired
    const client = wired.client() as SiblingClient
    /** ONE ROOT for every face, disposed with this activation's scope. */
    const owned = yield* Effect.acquireRelease(
      Effect.sync(() => runWithOwner(null, () => createRoot((dispose) => {
        const account = client.cells.account.use().value
        return { dispose, account: (): Account => account() ?? GOOGLE_UNCONNECTED }
      }))),
      (held) => Effect.sync(held.dispose),
    )

    yield* slots.register("app.header", {
      place: "cluster",
      body: () => <GoogleReadout app={bar} account={owned.account} />,
      status: () => googleSaid(owned.account()),
    })

    yield* slots.register("plugins.row", {
      needs: () => connectNeeded(owned.account()),
      body: () => <GoogleRow account={owned.account} client={client} />,
    })
  }),
})
