import type { Fake } from "@olai/tests/harness/fake.ts"
import { join } from "node:path"

/** `@youtube`: the plugin runs the stand-in downloader beside this file,
 *  which answers by video id (`src/testlib/fixtures.ts`) and records each call
 *  in the serve's runtime directory. Every other serve gets an empty
 *  `OLAI_YT_DLP`, so a yt-dlp on the machine running the suite never decides a
 *  scenario. */
export const fake: Fake = {
  word: "youtube",
  env: ({ on }) => ({ OLAI_YT_DLP: on ? join(import.meta.dirname, "yt-dlp") : "" }),
}
