/**
 * THE YOUTUBE ROW. It declares the one environment door it reads; the tools
 * that read it arrive with the runner.
 */

import { definePlugin } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { name } from "./wire.ts"

export { name } from "./wire.ts"

export default definePlugin({
  name,
  environment: [
    {"key": "OLAI_YT_DLP", "secret": false, "says": "the yt-dlp executable the YouTube tools run; empty means no downloader, and the tools say so"},
  ],
  needs: [],
  apply: Effect.void,
})
