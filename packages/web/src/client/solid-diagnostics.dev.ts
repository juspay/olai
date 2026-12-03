/**
 * THE DEVELOPMENT CLIENT HANDS SOLID'S DIAGNOSTICS TO THE PAGE, and turns the
 * attribution engine on — before any module of the app runs.
 *
 * Only the development client resolves this file: `@olai/web`'s
 * `#solid-diagnostics` import names it under the `development` condition and an
 * empty module otherwise (`./solid-diagnostics.prod.ts`), and Bun resolves
 * `development` unless the build was started with `NODE_ENV=production`. The
 * build checks both halves: the production client must carry neither the
 * global below nor the engine, the development client both
 * (`../solid-runtime.ts`).
 *
 * - `OBSERVE` is Solid's diagnostics channel. Nothing in a bundle would hand it
 *   to a page script, so it is written to {@link SOLID_OBSERVE_GLOBAL}, where
 *   the browser suite's init script subscribes to it and fails a scenario on
 *   any finding the ledger does not name.
 * - The attribution engine raises the codes about how the graph was built
 *   (an effect writing its own source, a relay tearing a reader, an unstable
 *   memo). The development runtime ships it uninstalled, so this is where it
 *   is enabled, with the one judged set the unit tests use too.
 *
 * FIRST, AND IMPORTING NOTHING OF THE APP'S. A diagnostic raised while a module
 * evaluates is seen only if the channel was handed over before that module
 * ran, so `./main.tsx` imports this before anything else, and this imports
 * only Solid and a module that itself imports nothing.
 */

import { OBSERVE } from "solid-js"
import { attribution } from "solid-js/attribution"

import { SOLID_ATTRIBUTION_OPTIONS, SOLID_OBSERVE_GLOBAL } from "../solid-diagnostics.ts"

;(globalThis as Record<string, unknown>)[SOLID_OBSERVE_GLOBAL] = OBSERVE
attribution.enable(SOLID_ATTRIBUTION_OPTIONS)
