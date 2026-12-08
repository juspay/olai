import assert from "node:assert/strict"
import { readdirSync } from "node:fs"
import { join } from "node:path"

import { Then } from "@olai/tests/harness/runner.ts"
import type { OlaiWorld } from "@olai/tests/harness/world.ts"

import { recorded } from "../../src/testlib/index.ts"
import { CREDENTIAL, FLAG } from "../../src/ytdlp/argv.ts"
import { PASSED } from "../../src/ytdlp/run.ts"

// The harness places each scratch serve's XDG directories beside its vault;
// the stand-in records its calls in the runtime one.
const runtime = (world: OlaiWorld): string => join(`${world.scratch()}.xdg`, "runtime")
const roots = (world: OlaiWorld): ReadonlyArray<string> =>
  readdirSync(runtime(world)).filter((entry) => entry.startsWith("olai-youtube-"))

Then(
  "the downloader read {string} by its watch URL, with no credential option and only HOME, PATH, proxy and certificate variables",
  function (this: OlaiWorld, id: string) {
    const calls = recorded(runtime(this)).filter((one) => one.argv?.at(-1) === `https://www.youtube.com/watch?v=${id}`)
    assert.ok(calls.length > 0, `no recorded call read ${id}: ${JSON.stringify(recorded(runtime(this)).map((one) => one.argv))}`)
    for (const call of calls) {
      assert.equal(call.argv!.at(-2), "--")
      for (const option of [FLAG.ignoreConfig, FLAG.noPlaylist, FLAG.skipDownload]) assert.ok(call.argv!.includes(option), option)
      assert.deepEqual(call.argv!.filter((word) => CREDENTIAL.test(word)), [])
      assert.ok(call.env!["HOME"]!.startsWith(runtime(this)), call.env!["HOME"])
      assert.deepEqual(Object.keys(call.env!).filter((key) => key !== "HOME" && !PASSED.includes(key)), [])
    }
  },
)

Then("the downloader was never started", function (this: OlaiWorld) {
  assert.deepEqual(recorded(runtime(this)), [])
})

Then("the YouTube scratch holds no call's directory", function (this: OlaiWorld) {
  assert.equal(roots(this).length, 1)
  assert.deepEqual(readdirSync(join(runtime(this), roots(this)[0]!)), [])
})

Then("the YouTube scratch has been removed", async function (this: OlaiWorld) {
  await this.waitUntil(async () => roots(this).length === 0, "the YouTube scratch root to be removed")
})
