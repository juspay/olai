import type { Fake } from "@olai/tests/harness/fake.ts"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { writeStandIn } from "../../src/testlib/index.ts"

/** `@youtube`: the plugin runs the stand-in downloader (`src/testlib/`),
 *  which answers by video id and records each call in the serve's runtime
 *  directory. Every other serve gets an empty `OLAI_YT_DLP`, so a yt-dlp on
 *  the machine running the suite never decides a scenario. The launcher is
 *  written outside the tree because the plugin gives its child no `PATH`:
 *  it names the running bun by absolute path. */
export const fake: Fake = {
  word: "youtube",
  env: ({ on }) => ({ OLAI_YT_DLP: on ? writeStandIn(join(tmpdir(), "olai-e2e-youtube")) : "" }),
}
