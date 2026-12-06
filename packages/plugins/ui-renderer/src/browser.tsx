/**
 * The mount capability belongs to the host; the Solid root and location host
 * belong to this activation. `Offers` binds each caller's identity before it
 * can register an entry. Disposing the renderer removes the Solid tree and
 * closes the location host, draining all dependent integration scopes.
 *
 * Reads track one revision but return stable contribution identities. A change
 * elsewhere must not recreate an editor which still owns the same location.
 * Child declarations and effectful integrations are owned by entries through
 * the registry contract, rather than inferred from what a JSX tree displays.
 */
import { TipScope } from "@olai/web/client/Tip.tsx"
import { definePlugin, locations, Offers, slotFacade } from "@olai/plugin-api"
import { BrowserMount } from "@olai/plugin-api/mount"
import { Effect } from "effect"
import { createRoot, createSignal, Errored, For, runWithOwner, untrack } from "solid-js"
import { render } from "@solidjs/web"
import { name, root } from "./index.ts"
import { rememberFaces } from "./remembered.ts"

export default definePlugin({
  name,
  needs: [BrowserMount, Offers],
  apply: Effect.gen(function*() {
    const { element, changed, reading, rank } = yield* BrowserMount
    const [revision, setRevision] = createSignal(0)
    const slots = yield* locations({
      changed: () => { changed?.(); setRevision((value) => value + 1) },
      reading: () => { revision() },
    })
    const compatibility = slotFacade({ ...slots, read: (slot) => {
      // Legacy consumers track the host's batched signal. The registry's own
      // signal is for renderer roots and native location readers.
      return untrack(() => slots.read(slot))
    } }, reading, rank)
    yield* (yield* Offers).own("legacy-slots", compatibility.forOwner)
    // ONE ANSWER PER SLOT, compared by what it holds (`./remembered.ts`): a
    // reader of one slot wakes for that slot, not for the table's counter.
    // Its memos are this activation's, let go with its scope.
    const remembered = yield* Effect.acquireRelease(
      Effect.sync(() => rememberFaces(compatibility.faces)),
      (made) => Effect.sync(made.dispose),
    )
    yield* (yield* Offers).own("faces", () => remembered.faces)
    yield* (yield* Offers).own("integrations", () => compatibility.management)
    yield* (yield* Offers).own("slots", (owner) => ({
      ...slots.forOwner(owner), read: slots.read, inspect: slots.inspect,
    }))
    yield* Effect.acquireRelease(
      Effect.sync(() => render(() => <TipScope><For each={slots.read(root)}>{(entry) =>
        <Errored fallback={(error) => <pre role="alert">{String(error())}</pre>}>
          {entry.value()}
        </Errored>
      }</For></TipScope>, element)),
      (dispose) => Effect.sync(dispose),
    )
  }),
})

// Clock consumers can wait for their locations independently of the renderer
// root. Withdrawal of this row releases the service and its consumers.
import { clocksOver } from "./clocks.ts"
import { createToday } from "@olai/web/client/clock.ts"
export const components = {
  clocks: definePlugin({ name: "clocks", needs: [Offers], apply: Effect.gen(function*() {
    // THE CLOCK ITSELF IS THIS ACTIVATION'S — one timer, minted in a root this
    // component disposes — and WHAT DAY IT IS rides out on the same service
    // rather than in a module variable five rows read across the wall
    // (`@olai/plugin-api`'s `AppClocks.today`).
    const state = yield* Effect.acquireRelease(Effect.sync(()=>runWithOwner(null,()=>createRoot(dispose=>
      ({ today: createToday(), dispose })))), state=>Effect.sync(state.dispose))
    yield* (yield* Offers).own("clocks", () => clocksOver(state.today))
  }) }),
}
