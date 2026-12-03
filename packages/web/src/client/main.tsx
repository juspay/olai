/** Permanent browser host: discover bundle rows, attach the mount capability
 * and coordinate the selected plugin graph. Feature state and observers are
 * acquired by their owning browser plugins. */
// FIRST: on the development client, Solid's diagnostics channel and its
// attribution engine, before any module of the app evaluates. Empty on the
// production client (`@olai/web`'s `#solid-diagnostics`).
import "#solid-diagnostics"
import { registerOrRetireServiceWorker } from "@kolu/surface-app/lifecycle"
import { BROWSER_ROWS, bundleRank } from "@olai/bundle"
import { bootstrapBrowser, firstRoster, useBrowserRows, useBootStatus } from "./wire.ts"
import { bootStatus } from "../host/boot-status.ts"
import { attachRenderer } from "../host/runtime.ts"
// Dynamic modules reuse the host's shared runtime identities.
import "../host/shared.ts"

void registerOrRetireServiceWorker()
useBrowserRows(BROWSER_ROWS)
const root = document.getElementById("root")
if (root === null) throw new Error("no #root element")
useBootStatus(bootStatus(root))
await attachRenderer(root, bundleRank)
await firstRoster
await bootstrapBrowser()
