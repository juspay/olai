/**
 * AGENT-DISTRO'S BROWSER HALF — a plugin, exactly the shape its server half is,
 * and one face: the row's own drawing in the Plugins panel.
 *
 * ## Why the panel's row and not a page of our own
 *
 * What this plugin holds is a fact about the machine, like a binary on the
 * `PATH` or a credential a serve was given, and the panel is where this
 * product puts those: the switch that turns this plugin off is there, its
 * environment readings are there, and a person who read *an agent is
 * downloaded the first time a conversation needs it* and wants to know whether
 * theirs arrived reads it in the same place. A settings page of its own would
 * be a second place for the same question.
 *
 * ## The chunk is only fetched when the roster names this row
 *
 * This module is evaluated when a serve says `agent-distro` is running — the
 * roster is what the browser learns the row from — so a serve with this plugin
 * off evaluates none of it, and the registration below unwinds by itself when
 * the row leaves. The `surface` travels with it because the tab has to DIAL
 * this sibling before the face can read anything, and the spec is what it dials
 * by.
 */

import { createRoot, runWithOwner, type Accessor } from "solid-js"
import { definePlugin, Slots, Wired } from "@olai/plugin-api"
import { Effect } from "effect"

// THE DECLARATION ONLY — the slot NAME below is checked against the table this
// module merges in, which is how a face looked up by a word and a slot
// declaring it cannot be two spellings. No value is imported: registering is by
// name.
import type {} from "olai-plugin-plugin-inspector/slots"

import { DistroRow, type DistroClient } from "./browser/Row.tsx"
import { distroNeedsYou, type Harnesses, name, NOTHING_HELD, surface } from "./wire.ts"

export { name, surface }

/** The members this plugin's browser half reads: the list cell, at the depth
 *  the sibling client presents it (`cells.harnesses`, not
 *  `cells.agentDistro.harnesses` — the key is consumed by the scope), plus the
 *  procedure the row's buttons call. */
interface DistroWired {
  readonly cells: {
    readonly harnesses: {
      use: () => { readonly value: Accessor<Harnesses | undefined> }
    }
  }
  readonly procedures: DistroClient["procedures"]
}

export default definePlugin({
  name,
  needs: [Slots, Wired],
  apply: Effect.gen(function*() {
    const slots = yield* Slots
    const client = (yield* Wired).client() as DistroWired
    /** ONE ROOT, disposed with this activation's scope — a signal read after
     *  the row left would be a face drawing a sibling that is gone. The
     *  reading is made HERE rather than in the component because `needs` is
     *  asked by the panel's walk before anything is drawn, and both halves
     *  must answer off the same value. */
    const owned = yield* Effect.acquireRelease(
      Effect.sync(() =>
        runWithOwner(null, () =>
          createRoot((dispose) => {
            const value = client.cells.harnesses.use().value
            return { dispose, harnesses: (): Harnesses => value() ?? NOTHING_HELD }
          })
        )
      ),
      (held) => Effect.sync(held.dispose),
    )

    /** THIS ROW'S OWN FACE IN THE PLUGINS PANEL. The key is the registering
     *  plugin's own name — the slot stamps it — so a face cannot be hung on
     *  somebody else's row, and the panel looks this up by the word it already
     *  draws. */
    yield* slots.register("plugins.row", {
      needs: () => distroNeedsYou(owned.harnesses()),
      body: () => <DistroRow harnesses={owned.harnesses} client={client} />,
    })
  }),
})
