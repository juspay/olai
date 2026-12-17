/** Deployment naming is a separate lease on appearance. Releasing the source
 * restores the inherited name while retaining the active theme and attention. */
import { Effect } from "effect"
import { createEffect, createRoot, runWithOwner, type Accessor } from "solid-js"
import type { Appearance } from "./index.ts"

export const followDeployment = (
  chrome: Appearance["chrome"],
  called: Accessor<string | undefined>,
  page?: Accessor<string | undefined>,
) =>
  Effect.acquireRelease(Effect.sync(() => runWithOwner(null, () => createRoot(dispose => {
    createEffect(() => ({ name: called(), page: page?.() }), ({ name, page }) => {
      chrome.name(name)
      chrome.page(page)
    })
    return dispose
  }))), dispose => Effect.sync(() => {
    dispose()
    chrome.name(undefined)
    chrome.page(undefined)
  }))
