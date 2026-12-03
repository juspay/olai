/**
 * What it takes to stand a real server up in a test, spelled once.
 *
 * Three tests in this package start `serve` against a real port —
 * `serve.test.ts` (what an operator is told at boot), `listener.test.ts` (what
 * the listener says about a socket) — and each needs the same two things
 * first: the platform layers the static route and the CLI's own services come
 * from, and a directory with something valid in it to serve. Neither is a
 * fixture with a decision in it; both are "the setup a real server needs", and
 * that is one fact, not one per test file.
 *
 * The precedent is `./child.testlib.ts`, which exists because its question was
 * written twice and the two copies had already drifted onto different events.
 * These two were written twice as well. This is that fix, taken before the
 * drift rather than after it.
 *
 * What is deliberately NOT here is each test's own deadline. `shutdown.test.ts`
 * bounds how long a shutdown may take before it is a hang; `listener.test.ts`
 * bounds how long a socket may go unanswered before it is a refusal. They are
 * the same number today and they are not the same question, so they stay where
 * the sentence explaining each of them is.
 */
import { writeFixturePolicy, type FixturePolicy } from "@olai/bundle/testlib"
import { collector, findSaid, type Logged } from "@olai/log/testlib"
import { NodeHttpServer, NodeServices } from "@effect/platform-node"
import { Effect, Layer } from "effect"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

import { serve } from "./serve.ts"
// These in-process boots do not exercise external chat engines. Clear explicit
// executable paths, and every fetched engine switched off with no index to
// fetch from, to keep each serve isolated.
process.env.KOLU_ACP_AGENT = ""
process.env.OLAI_ACP_CODEX = ""
process.env.OLAI_ACP_PI = ""
process.env.OLAI_OPENCODE = ""
process.env.OLAI_OMP = ""
process.env.OLAI_AGY = ""
process.env.OLAI_PI = ""
process.env.OLAI_CODEX = ""
process.env.OLAI_CLAUDE = ""
process.env.OLAI_AGENT_DISTRO_INDEX = ""
// Same isolation as PADI_SOCKET, one appliance over: odu's client defaults
// to `127.0.0.1:18440`, which is this machine's real per-user service on
// CI. An in-process serve that inherited that would open a websocket to
// the host's odu on every unit test.
process.env.ODU_WEB_ORIGIN = "http://127.0.0.1:1"

/** The platform a real server needs: the CLI's own services (stdio, terminal,
 *  file system) and the static layer's (the file-response platform and ETags)
 *  — the same pair `main.ts` provides, so a test runs the stack the binary
 *  does. */
export const SERVER_LAYERS = Layer.mergeAll(
  NodeServices.layer,
  NodeHttpServer.layerHttpServices,
)

/** A directory with one valid outline in it, thrown away with the test. Also
 *  stands in for a built client bundle where a test only needs the entry point
 *  not to refuse to start. */
export const served = (): string => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "olai-served-"))
  fs.writeFileSync(path.join(root, "a.olai"), `{"id":"a","ord":"a0","title":"a"}\n`)
  return root
}

/**
 * A real `serve` on an OS-chosen port, for the length of `body`, and everything
 * it said.
 *
 * The block this replaces was written four times in this package, and it is
 * exactly the fact this module's header
 * says it exists to hold: the platform layers, a directory with something in
 * it, and the `Effect.scoped` + `runPromise` frame around them are "the setup a
 * real server needs", which is one fact rather than one per test file.
 *
 * `said` is handed to the body because half of what a real server does is only
 * observable there — the URL it bound, the socket it announced — and a test
 * that had to reach into a second collector for that would be composing this
 * helper with the thing it was extracted from.
 *
 * `Logger.layer([])` is NOT the default: a test that asserts on nothing a
 * server said still wants the lines off its terminal, and a test that asserts
 * on them wants the collector. Both are ordinary `Layer`s, so the caller says
 * which, and neither is a flag.
 */
export const withServe = async <A>(
  options: {
    readonly profile?: import("./profiles.ts").Profile
    readonly root: string
    /** How writes reach git. Absent uses the schema’s manual default. */
    readonly commits?: "off" | "manual" | "auto"
    /** The browser bundle to serve. Unset is a stand-in directory that exists,
     *  which is all a boot test asks of a bundle it is never going to fetch a
     *  page out of. Pass a real (or assembled) dist when the test is about
     *  what the static layer actually answers. */
    readonly clientDist?: string
    /** Secrets and machine resources for this test's serve. Behaviour knobs
     * belong in `policy`, which authors the fixture before boot. */
    readonly vars?: Record<string, string | undefined>
    readonly policy?: FixturePolicy
    /** Fixture row selection, authored as file policy before boot. Default
     * reader rows stay enabled unless policy.without explicitly excludes them.
     * Unset uses the profile and build defaults. */
    readonly plugins?: ReadonlyArray<string>
  },
  body: (said: ReadonlyArray<Logged>) => Promise<A>,
): Promise<A> => {
  writeFixturePolicy(options.root, { commit: options.commits, only: options.plugins, ...options.policy })
  const { layer, said } = collector()
  return Effect.gen(function*() {
    yield* serve({
      profile: options.profile,
      root: options.root,
      port: 0,
      host: "127.0.0.1",
      // A directory that exists is all the entry point asks of a bundle it is
      // never going to serve a page out of.
      clientDist: options.clientDist ?? served(),
      allowedOrigins: [],
      ...(options.vars === undefined ? {} : { vars: options.vars }),

    })
    return yield* Effect.promise(() => body(said))
  }).pipe(
    Effect.scoped,
    Effect.provide(SERVER_LAYERS),
    Effect.provide(layer),
    Effect.runPromise,
  )
}

/**
 * The same server, plus the ADDRESS it bound — for the tests that speak to it
 * over a socket rather than only reading what it said.
 *
 * Where the URL comes from is the fact this exists to hold: the port is asked
 * for as `0`, so the process is the only thing that knows which one it got, and
 * it announces it on the `serving` line. That IS the interface — the e2e
 * harness reads the same line — and it was spelled out in two test files
 * before, each rebuilding {@link withServe}'s whole frame around it to add one
 * lookup. Written once here, a test that drives a real socket says which
 * directory it wants and gets an address.
 *
 * A THROW rather than an assertion, because this is a helper and not a test: a
 * server that bound nothing has nothing for the body to talk to, and every
 * caller would otherwise repeat the same check to find that out.
 */
export const withServing = <A>(
  options: {
    readonly profile?: import("./profiles.ts").Profile
    readonly root: string
    readonly commits?: "off" | "manual" | "auto"
    readonly clientDist?: string
    readonly vars?: Record<string, string | undefined>
    readonly policy?: FixturePolicy
    readonly plugins?: ReadonlyArray<string>
  },
  body: (url: string, said: ReadonlyArray<Logged>) => Promise<A>,
): Promise<A> =>
  withServe(options, (said) => {
    const url = findSaid(said, "serving")?.annotations.url
    if (typeof url !== "string") {
      throw new Error(
        `the server never said where it was serving, so there is nothing to ask: ${
          JSON.stringify(said)
        }`,
      )
    }
    return body(url, said)
  })
