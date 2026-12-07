/**
 * THE YOUTUBE ROW: two tools that read a video as text through the pinned
 * yt-dlp `OLAI_YT_DLP` names.
 *
 * Setup, in order: the downloader (the activation's scratch root and its
 * semaphore, `./ytdlp/run.ts`), the gate the tools are called through
 * (`./tools.ts`), then one `Surfaces.register` entry carrying the tools on
 * an empty surface. No `charter`: the advice to an agent is in the tool
 * descriptions (`./tools.ts`). Teardown is the reverse: the entry leaves,
 * so no host is offered the tools; the gate refuses late callers and cuts the
 * running ones, each of which ends its child and removes its own directory;
 * then the scratch root goes. Nothing is registered on `SessionStart`, and no
 * value is held outside this activation.
 */

import type { ImplementSurfaceDeps } from "@kolu/surface/server"
import { definePlugin, Env, Surfaces } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { makeTools } from "./tools.ts"
import { faces, name, surface } from "./wire.ts"
import { openDownloader } from "./ytdlp/run.ts"

export { name } from "./wire.ts"

export default definePlugin({
  name,
  environment: [
    {"key": "OLAI_YT_DLP", "secret": false, "says": "the yt-dlp executable the YouTube tools run; empty means no downloader, and the tools say so"},
  ],
  needs: [Env, Surfaces],
  apply: Effect.gen(function*() {
    const env = yield* Env
    const surfaces = yield* Surfaces
    const downloader = yield* openDownloader({ binary: env.vars["OLAI_YT_DLP"], vars: env.vars })
    const tools = yield* makeTools(downloader)
    const deps: ImplementSurfaceDeps<typeof surface.spec> = {}
    yield* surfaces.register({ surface, faces, tools, deps })
  }),
})
