/**
 * The browser leg judges Solid's diagnostics: any one a test raises fails it.
 *
 * WHICH LEG. Solid has three builds and each leg resolves one
 * (`scripts/test-shard.sh`): the plain leg the server build, the browser leg
 * `--conditions browser --conditions development`, which is the development
 * DOM build, and the third leg the server's development build for two
 * packages that draw nothing. Only the development DOM build both runs effects
 * and names a mistake — a write inside an owned scope throws there and is
 * silent in production, a stale read is reported there and nowhere else — so
 * that is where the judging happens. Which build this process got is asked of
 * the resolver, as `./solid-jsx-preload.ts` asks it.
 *
 * WHAT IS REFUSED OUTRIGHT. The browser DOM build without `development` is
 * the production one: it runs effects but raises nothing, so a browser leg on
 * it would pass for having nothing to report. It is refused at load, and so is
 * a development build without `OBSERVE`, the channel the diagnostics come on.
 *
 * WHAT FAILS. Every event on `OBSERVE.diagnostics`, at any grade. It is
 * collected with the stack at the moment Solid raised it, and the test's
 * `afterEach` throws with all of them: the code, the message, the owner path,
 * the place the compiler recorded, and the stack. One raised while a test
 * file's modules load fails that file's first test; one raised after the last
 * test fails in `afterAll`.
 *
 * THE ATTRIBUTION ENGINE IS ON. Some of Solid's codes (an effect writing its
 * own source, an immutable update in a store, the feedback family) come from
 * `solid-js/attribution`, which the development build installs only when
 * something enables it. One hold is taken at load and never released, so the
 * engine is on while the test files' modules evaluate; a second is taken per
 * test, because `enable()` is also what makes the once-per-path findings
 * forget what they have already said.
 *
 * WHAT THE ENGINE IS ASKED TO JUDGE. Its log is off — the findings come
 * through the channel above, and the log would print every run as well. Its
 * timing findings are off: hot runs and hot time, wasted recomputes, holds and
 * long holds, waterfalls. Each of those measures how long something took, and
 * a unit test that waits on a real timer would fail for its own fixture's
 * delay; what they find is the browser suite's to judge, on a real page. The
 * counting checks stay on.
 */

import { basename } from "node:path"
import { afterAll, afterEach, beforeEach } from "bun:test"
import { type DiagnosticEvent, OBSERVE } from "solid-js"
import { type AttributionOptions, attribution } from "solid-js/attribution"

const build = basename(Bun.resolveSync("@solidjs/web", import.meta.dir))

if (build === "web.js") {
  throw new Error(
    "the browser leg resolved Solid's PRODUCTION build (@solidjs/web dist/web.js), which runs effects " +
      "and reports nothing. Run it with `--conditions browser --conditions development` " +
      "(scripts/test-shard.sh), where Solid names the mistakes this leg exists to catch.",
  )
}

if (build === "web.dev.js") {
  if (OBSERVE === undefined) {
    throw new Error(
      "the browser leg resolved Solid's development DOM build, but `OBSERVE` is undefined: " +
        "the diagnostics channel this preload judges is not there.",
    )
  }

  type Raised = { readonly event: DiagnosticEvent; readonly stack: string }
  let raised: Raised[] = []
  OBSERVE.diagnostics.subscribe((event) => {
    raised.push({ event, stack: new Error().stack ?? "" })
  })

  const JUDGED = {
    log: false,
    hotRuns: false,
    hotTime: false,
    wastedRecompute: false,
    holds: false,
    longHolds: false,
    waterfalls: false,
  } as const satisfies AttributionOptions

  // The hold for the whole process, taken before any test file loads.
  attribution.enable(JUDGED)

  let release: (() => void) | undefined
  beforeEach(() => {
    release = attribution.enable(JUDGED)
  })

  const words = ({ event, stack }: Raised): string =>
    `  [${event.severity ?? "no severity"}] [${event.code}] ${event.message}` +
    (event.ownerPath ? `\n    owner: ${event.ownerPath.join(" › ")}` : "") +
    (event.loc ? `\n    at: ${event.loc}` : "") +
    `\n    raised from:\n${stack.split("\n").slice(2).join("\n")}`

  const judge = (when: string): void => {
    if (raised.length === 0) return
    const events = raised
    raised = []
    throw new Error(`Solid raised ${events.length} diagnostic(s) ${when}:\n${events.map(words).join("\n")}`)
  }

  afterEach(() => {
    release?.()
    release = undefined
    judge("during this test (or while this file's modules loaded)")
  })
  afterAll(() => {
    judge("in this file outside any test")
  })
}
