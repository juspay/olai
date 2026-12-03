/**
 * Starting up, and the two ways it can go wrong.
 *
 * Both are about what the OPERATOR is told. A port that is already listening
 * is not a reason to refuse to serve, so it is not an error at all any more —
 * it is a line saying where we went instead. A port that cannot be bound for
 * any other reason IS an error, and the whole point of these tests is that the
 * error the reader gets is the real one: the bug they replace printed
 * `surface runtime faulted — unrecoverable: [object Object]` and exited before
 * the actual `cannot listen on …` could be reported.
 *
 * They start a real server on a real port. Nothing here is mocked, because the
 * thing under test is exactly the seam where Node's `listen` meets the Effect
 * runtime — the seam a mock would replace with an assumption.
 *
 * What they read is a collecting LOGGER rather than an injected callback: the
 * server logs the way every other package does, so the way to hear it is the
 * way anything hears an Effect log. That also means these assert on the pieces
 * — the level, the message, the annotations — rather than on one interpolated
 * sentence, which is the whole reason the pieces exist.
 */

import { mountBundle, provide, settled } from "@olai/bundle/bundle"
import { openPlugins } from "@olai/plugin-api/services"
import { VaultBoot } from "olai-plugin-vault/boot"
import { hostname } from "./hostname.ts"
import { followConfiguration } from "./configuration.ts"
import { runtimePaths } from "./runtime-paths.ts"
import { BUILD_ASSETS } from "@olai/bundle/assets"
import { collector, findSaid, type Logged } from "@olai/log/testlib"
import { expect, test as bunTest } from "bun:test"
import { Effect, Stream, Option } from "effect"
import { createSurfaceSocket } from "@kolu/surface-app/connect"
import { SURFACE_WS_PATH } from "@kolu/surface-app"
import { surface } from "@olai/surface"
import type { PluginRoster } from "@olai/surface/host"
import { WebSocket as WsClient } from "ws"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import * as net from "node:net"

import { BOOT_TIMEOUT, startWeb } from "./child.testlib.ts"
import { manifestOf } from "olai-plugin-web-app/testlib"
import { serve } from "./serve.ts"
import { served, SERVER_LAYERS, withServing } from "./serve.testlib.ts"

// A leftover OLAI_PORT_FILE from an older olai is ignored; the test that
// pins that sits below. Nothing here writes the file.
// The machine's NAME, pinned: the install manifest's name is composed from
// it at serve time (`./manifest.ts`), so the fetch below is checkable
// against a string this file chose rather than against whatever box the
// run happened on — the harness's own `OLAI_HOSTNAME` pin, one test that
// says the name actually crossed.
const PIN = "serve-test-box"
process.env.OLAI_HOSTNAME = PIN
const MANIFEST = manifestOf(PIN)
// Twin of startWeb: this file's `run()` does not go through withServe,
// so it clears explicit engine paths and discovery independently. Listen tests
// must not spawn an external engine found on the developer’s machine.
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

/** Hang detector around a real listen. Longer than {@link BOOT_TIMEOUT} so a
 *  slow boot fails on the serving line (or bun would steal it at 5s and say
 *  only that something took too long). The wait itself is the listen, not
 *  this number. */
const BOUND_MS = BOOT_TIMEOUT * 2

/** Every test here boots a real listener; bun's hang detector sits outside
 *  the inner wait so load cannot report as a bare timeout. */
const test = (name: string, fn: () => Promise<void>): void => {
  bunTest(name, fn, BOUND_MS)
}

/** A port with something already listening on it, closed with the test. */
const occupied = (): Promise<{ port: number; release: () => Promise<void> }> =>
  new Promise((resolve, reject) => {
    const squatter = net.createServer()
    squatter.on("error", reject)
    squatter.listen(0, "127.0.0.1", () => {
      const address = squatter.address()
      if (address === null || typeof address === "string") {
        reject(new Error("could not read a port from the squatter socket"))
        return
      }
      resolve({
        port: address.port,
        release: () => new Promise<void>((done) => squatter.close(() => done())),
      })
    })
  })

/** Run `serve` and shut it straight back down, collecting what it said. */
const run = (
  options: { readonly port: number; readonly host?: string },
): Promise<ReadonlyArray<Logged>> => {
  const { layer, said } = collector()

  return Effect.gen(function*() {
    yield* serve({
      root: served(),
      port: options.port,
      host: options.host ?? "127.0.0.1",
      clientDist: served(),
      allowedOrigins: [],
    })
  }).pipe(
    Effect.scoped,
    Effect.provide(SERVER_LAYERS),
    Effect.provide(layer),
    Effect.map(() => said),
    Effect.runPromise,
  )
}

const url = /^http:\/\/127\.0\.0\.1:(\d+)$/

test("a port that is already listening is a fallback, not a failure", async () => {
  const taken = await occupied()
  try {
    const said = await run({ port: taken.port })

    const notice = findSaid(said, "port in use")
    expect(notice?.annotations.asked).toBe(taken.port)
    // It names where we went, and that is a DIFFERENT port that is really ours.
    const landed = url.exec(String(notice?.annotations.url))?.[1]
    expect(landed).toBeDefined()
    expect(Number(landed)).not.toBe(taken.port)
    // And the line everyone reads for the address agrees with it: the bound
    // address is the single source of truth, fallback or not.
    expect(findSaid(said, "serving")?.annotations.url).toBe(
      `http://127.0.0.1:${landed}`,
    )
  } finally {
    await taken.release()
  }
})

// Every line the served directory produces says which directory it was —
// including the ones a store fiber emits from three layers down, which is the
// reason the annotation is set before anything is started rather than added to
// each message by hand.
test("every line says which directory it is about", async () => {
  const said = await run({ port: 0 })

  const root = findSaid(said, "serving")?.annotations.root
  expect(typeof root).toBe("string")
  expect(said.every((line) => line.annotations.root === root)).toBe(true)
})

// The regression this file exists for. A host that is not this machine's
// cannot be bound, the scope unwinds, and closing the surface runtime settles
// its `done` on the way out — which used to be read as a fault, printed as
// `[object Object]`, and followed by `process.exit(1)`. An exiting process
// takes the test runner with it, so this failing is loud in the right way.
test("a listen failure is reported as itself, not as a faulted runtime", async () => {
  const failure = await run({ port: 7714, host: "192.0.2.1" }).then(
    () => undefined,
    (cause: unknown) => String(cause),
  )

  expect(failure).toBeDefined()
  expect(failure).toContain("cannot listen on 192.0.2.1:7714")
  expect(failure).not.toContain("[object Object]")
  expect(failure).not.toContain("faulted")
})

// A fallback is for a port someone else holds. Asking for one the OS picks is
// already that, so there is nothing to fall back FROM — and a retry loop on
// port 0 would be a way to hide a real bind failure behind a second one.
test("port 0 is a request, not a collision", async () => {
  const said = await run({ port: 0 })

  expect(findSaid(said, "port in use")).toBeUndefined()
  expect(String(findSaid(said, "serving")?.annotations.url)).toMatch(url)
})

// The CLI default is 0, not 7714. Spelled as a child so a `Flag.withDefault`
// of 7714 would fail this rather than only the in-process `run({ port: 0 })`
// above, which never goes through the flag. 7714 is what a deploy passes
// explicitly; a worktree that bound it by default is the incident this
// exists to close.
test("the process default asks the OS, it does not bind 7714", async () => {
  const server = startWeb({ root: served() })
  try {
    const bound = await server.address()
    expect(bound).toMatch(url)
    expect(bound).not.toBe("http://127.0.0.1:7714")
    expect(server.said()).not.toContain("port in use")
  } finally {
    server.kill()
    await server.exited()
  }
})

test("a leftover port file is ignored: port 0 asks the OS every boot", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "olai-port-file-"))
  const file = path.join(dir, "url")
  const taken = await occupied()
  const leftover = `http://127.0.0.1:${taken.port}\n`
  const previous = process.env.OLAI_PORT_FILE
  process.env.OLAI_PORT_FILE = file
  try {
    fs.writeFileSync(file, leftover)
    const said = await run({ port: 0 })
    const bound = String(findSaid(said, "serving")?.annotations.url)
    expect(bound).toMatch(url)
    expect(bound).not.toBe(`http://127.0.0.1:${taken.port}`)
    expect(findSaid(said, "port in use")).toBeUndefined()
    // Nothing written back. The leftover is inert.
    expect(fs.readFileSync(file, "utf8")).toBe(leftover)
  } finally {
    if (previous === undefined) delete process.env.OLAI_PORT_FILE
    else process.env.OLAI_PORT_FILE = previous
    await taken.release()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

// Binding off loopback is the one thing this layer warns about, and the LEVEL
// is now what says so — the message used to have to shout `WARNING:` at itself.
test("binding off loopback is a warning, not a line among lines", async () => {
  const said = await run({ port: 0, host: "0.0.0.0" })

  const warned = findSaid(said, "bound off loopback")
  expect(warned?.level).toBe("Warn")
  expect(warned?.annotations.host).toBe("0.0.0.0")
})

// ── the install surface, as an installer asks it ────────────────────────
//
// The manifest is this package's (`./manifest.ts`); the icons and the shell
// are the browser bundle's. The two packages do not import each other, and
// the static layer answers an unmatched path with the HTML shell — so a
// renamed icon still 200s, and only the content type says otherwise. These
// used to be browser scenarios (`install_it.feature`); they never opened a
// page worth looking at.
//
// The walk into `packages/web/src/client` is TEST-ONLY, and deliberate: it is
// the two ends of a contract whose packages do not import each other. The
// generated bundle asset contributions supply the real install assets and
// head markup, following the same owner declarations as the browser build.
//
// WHICH `/sw.js` this origin serves is asserted here, on the wire, because
// that is the only place it exists: the source is the framework's constant and
// the route is `freshStaticLayer`'s, so there is no file in this repo to read
// it off — and serving the wrong one of the two is a chat panel that cannot
// raise a notification at all. That the SHELL inlines no registration of its
// own is the other half; WHICH client file may register one is
// `web/src/client/claims.test.ts`.

const WEB_CLIENT = path.join(import.meta.dirname, "../../web/src/client")

/** A dist that is the real shell and the real icons, plus one outline so the
 *  store will boot. Thrown away with the test. */
const installDist = async (): Promise<string> => {
  const dist = served()
  const shell = fs.readFileSync(path.join(WEB_CLIENT, "index.html"), "utf8")
  fs.writeFileSync(path.join(dist, "index.html"), shell.replace("</head>",
    `${BUILD_ASSETS.map(asset => asset.head ?? "").join("\n")}</head>`))
  for (const asset of BUILD_ASSETS) await asset.install?.(dist)
  return dist
}

const withInstall = async (body: (url: string) => Promise<void>): Promise<void> => {
  const dist = await installDist()
  return withServing({ root: dist, clientDist: dist }, (url) => body(url))
}

interface ManifestIcon {
  readonly src: string
  readonly type: string
  readonly purpose?: string
}

const ICONS: ReadonlyArray<ManifestIcon> = MANIFEST.icons ?? []

test("the install manifest is served as itself, not as the shell", async () => {
  await withInstall(async (url) => {
    const answer = await fetch(`${url}/manifest.webmanifest`)
    expect(answer.status).toBe(200)
    expect(answer.headers.get("content-type") ?? "").toMatch(
      /^application\/manifest\+json/,
    )
    const body = (await answer.json()) as {
      name?: string
      short_name?: string
      start_url?: string
      display?: string
      icons?: ReadonlyArray<ManifestIcon>
    }
    expect(body.name).toBe(MANIFEST.name)
    // Box-first, not a cut-apart copy of `name`: the cramped label's one
    // job is to say which BOX the icon belongs to (`./manifest.ts`).
    expect(body.short_name).toBe(PIN)
    expect(body.display).toBe("standalone")
    expect(new URL(body.start_url ?? "/", url).pathname).toBe("/")
    expect((body.icons ?? []).map((icon) => icon.src)).toEqual(
      ICONS.map((icon) => icon.src),
    )
  })
})

test("every icon the manifest names is served as the type it claims", async () => {
  await withInstall(async (url) => {
    expect(ICONS.length).toBe(4)
    expect(ICONS.some((icon) => icon.purpose === "maskable")).toBe(true)
    for (const icon of ICONS) {
      const answer = await fetch(`${url}${icon.src}`)
      expect(answer.status).toBe(200)
      expect(answer.headers.get("content-type") ?? "").toMatch(
        new RegExp(`^${icon.type.replace("+", "\\+")}`),
      )
      expect((await answer.arrayBuffer()).byteLength).toBeGreaterThan(0)
    }
  })
})

test("/sw.js is the notification worker, and it caches nothing", async () => {
  await withInstall(async (url) => {
    const answer = await fetch(`${url}/sw.js`)
    expect(answer.status).toBe(200)
    expect(answer.headers.get("content-type") ?? "").toMatch(/^text\/javascript/)
    // Never cached: a worker a browser will not re-fetch is a worker that
    // cannot be replaced, which is the freshness contract's own rule.
    expect(answer.headers.get("cache-control") ?? "").toContain("no-cache")

    const source = await answer.text()
    // WHICH of the framework's two workers, as the facts that tell them apart.
    // The self-destructing default unregisters itself, which would take the
    // notification path down with it; the notify worker answers a press.
    expect(source).toContain("notificationclick")
    expect(source).not.toContain("registration.unregister")
    // ... and the half that keeps "live or nothing" true: it registers no
    // `fetch` handler at all, so it can never answer a navigation out of a
    // cache (website/docs/architecture/overview.md).
    expect(source).not.toMatch(/addEventListener\(\s*["']fetch["']/)
  })
})

test("the shell names the mark and the viewport, and registers nothing itself", async () => {
  await withInstall(async (url) => {
    const answer = await fetch(`${url}/`)
    expect(answer.status).toBe(200)
    const html = await answer.text()
    expect(html).toContain('rel="icon"')
    expect(html).toContain('href="/icon.svg"')
    expect(html).toContain('rel="apple-touch-icon"')
    expect(html).toContain('href="/apple-touch-icon.png"')
    expect(html).toContain("width=device-width")
    expect(html).toContain("viewport-fit=cover")
    expect(html).toContain("interactive-widget=resizes-content")
    expect(html).not.toMatch(/serviceWorker/)

    const icon = await fetch(`${url}/icon.svg`)
    expect(icon.status).toBe(200)
    expect(icon.headers.get("content-type") ?? "").toMatch(/^image\/svg\+xml/)
    const touch = await fetch(`${url}/apple-touch-icon.png`)
    expect(touch.status).toBe(200)
    expect(touch.headers.get("content-type") ?? "").toMatch(/^image\/png/)
  })
})

// ── the bundle against the reader's own URL space ───────────────────────
//
// Addresses went prefix-free in #256: a served file's address IS its path. So
// the paths the BUNDLE answers at the dist root are paths a reader's own files
// can have, and `web/src/client/routes.ts` names the two of them. These are
// where that claim is measured, because its two halves do not come out the
// same way and only a request can say which.
//
// Unlike the install tests above, the served directory and the dist are two
// different trees here — the whole question is what happens when one holds a
// path the other also holds.

/** A served directory holding the two paths the bundle also answers at. */
const shadowedVault = (): string => {
  const root = served()
  fs.writeFileSync(
    path.join(root, "index.html"),
    "<!doctype html><h1>the reader's own index</h1>\n",
  )
  fs.mkdirSync(path.join(root, "assets"))
  fs.writeFileSync(path.join(root, "assets", "x.md"), "# a note under assets\n")
  return root
}

const withShadowed = async (body: (url: string) => Promise<void>): Promise<void> =>
  withServing(
    { root: shadowedVault(), clientDist: await installDist() },
    (url) => body(url),
  )

test("a vault's own index.html has a page — the bundle answers it with the shell the fallback would have", async () => {
  await withShadowed(async (url) => {
    const shell = await fetch(`${url}/`)
    const shadowed = await fetch(`${url}/index.html`)
    expect(shadowed.status).toBe(200)
    expect(shadowed.headers.get("content-type") ?? "").toMatch(/^text\/html/)
    // The bundle wins the path, and winning it costs nothing: what sits there
    // is the SPA shell, which is exactly what an unmatched path is answered
    // with. So the address reaches the client's parser and `index.html` opens
    // as the hypertext page it is — driven in a browser, with a reload, by
    // `packages/plugins/hypertext/e2e/features/html_previews.feature`.
    expect(await shadowed.text()).toBe(await shell.text())
    // ...and it is still the shell's own freshness contract, not a cacheable
    // file: a reader who reloads here must not replay a stale bundle.
    expect(shadowed.headers.get("cache-control")).toBe("no-store")
  })
})

test("a miss under /_olai/assets/ still 404s rather than reaching the shell", async () => {
  await withShadowed(async (url) => {
    const answer = await fetch(`${url}/_olai/assets/missing.js`)
    expect(answer.status).toBe(404)
    expect(answer.headers.get("content-type") ?? "").not.toMatch(/^text\/html/)
  })
})

test("a vault file under assets/ opens as a page — the hashed prefix moved", async () => {
  await withShadowed(async (url) => {
    const shell = await fetch(`${url}/`)
    const answer = await fetch(`${url}/assets/x.md`)
    // THE COLLISION, gone. `/assets/` is no longer the immutable prefix, so a
    // miss there reaches the SPA shell the same way `/index.html` always did,
    // and the address reaches the client's parser. The hashed dir sits at
    // `/_olai/assets/` now (`@olai/surface`'s ASSET_PREFIX).
    expect(answer.status).toBe(200)
    expect(answer.headers.get("content-type") ?? "").toMatch(/^text\/html/)
    expect(await answer.text()).toBe(await shell.text())
    expect(answer.headers.get("cache-control")).toBe("no-store")
  })
})


/** Drive the real root, reader and loader through the same wire as the panel.
 * A fresh socket per request also proves the reconciled identity offer is what
 * a later connection reads; no test-only loader or provider is substituted. */
const configurationCall = async <A>(url: string, verb: string, input: unknown): Promise<A> => {
  const socket = await createSurfaceSocket({ group: surface.group,
    url: `${url.replace("http://", "ws://")}${SURFACE_WS_PATH}`, retired: () => {},
    connect: target => new WsClient(target) as unknown as WebSocket })
  try { return await Effect.runPromise(verb.endsWith("/get")
    ? Effect.map(Stream.runHead(socket.link.dispatch.stream(verb, input) as Stream.Stream<A>), Option.getOrThrow)
    : socket.link.dispatch.unary(verb, input) as Effect.Effect<A>) }
  finally { await socket.dispose() }
}
const configurationRoster = (url: string) => configurationCall<PluginRoster>(url, "surface/plugins/get", {})
const eventually = async (check: () => Promise<boolean>) => {
  const deadline = Date.now() + 5000
  do { if (await check()) return; await new Promise(resolve => setTimeout(resolve, 20)) } while (Date.now() < deadline)
  throw new Error("the configuration did not settle")
}

test("the settings offer withdraws with its row, a live policy keeps the row, and returning vault re-reads", async () => {
  const root = served()
  fs.mkdirSync(path.join(root, "_olai"))
  const file = path.join(root, "_olai/Settings.olai")
  const write = (mode: string) => fs.writeFileSync(file, JSON.stringify({ id: "git-policy", ord: "a0", title: "git", custom: { commit: mode } }) + "\n")
  write("manual")
  await withServing({ root }, async url => {
    const row = async () => (await configurationRoster(url)).built.find(one => one.name === "git")!
    /** The LIVE reading of the file — a git row is `configUpdates: "live"`, so
     *  the activation's own `config` is the boot copy and never moves. */
    const commit = async () => (await row()).configurationValues?.find(one => one.key === "commit")
    await eventually(async () => (await commit())?.value === "manual" && (await commit())?.setBy === "vault")
    expect(await commit()).toMatchObject({ value: "manual", setBy: "vault" })
    const flip = (name: string, enabled: boolean) => configurationCall(url, "surface/plugins/set", { name, enabled })
    await flip("settings", false)
    await eventually(async () => (await configurationRoster(url)).configurationAvailable === false)
    write("auto")
    // The stopped reader cannot acknowledge an external edit. Wait for the
    // ordinary content reading before restarting it, so its first revision
    // no longer contains its own previous on:no.
    await eventually(async () => {
      const answer = await fetch(`${url}/mcp`, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "outlines_read", arguments: { id: "git-policy" } } }) })
      return JSON.stringify(await answer.json()).includes("auto")
    })
    // ... and the roster says the declaration's defaults, not the file's words:
    // a live row's activation config is the boot copy.
    expect((await row()).config?.commit).toBe("manual")
    // The reader is ABSENT, not the policy: git keeps running (and its browser
    // half, panel and ledger with it) on the last value it heard.
    expect((await row()).running).toBe(true)
    expect(await commit()).toMatchObject({ value: "manual", setBy: "default" })
    await flip("settings", true)
    await eventually(async () => (await commit())?.value === "auto")
    await flip("vault", false)
    await eventually(async () => (await configurationRoster(url)).configurationAvailable === false)
    // With no reading, the roster falls back to the schema defaults rather
    // than echoing a policy nobody can read. The applied value lives with the
    // row's own door, not in the loader's stale copy.
    expect(await commit()).toMatchObject({ value: "manual", setBy: "default" })
    write("manual")
    await flip("vault", true)
    await eventually(async () => (await configurationRoster(url)).configurationAvailable === true && (await commit())?.value === "manual" && (await commit())?.setBy === "vault")
  })
})

test("a settings edit reconciles a live row and malformed leaves default once", async () => {
  const root = served()
  fs.mkdirSync(path.join(root, "_olai"))
  const file = path.join(root, "_olai/Settings.olai")
  const write = (header: string) => fs.writeFileSync(file, JSON.stringify({ id: "person-policy", ord: "a0", title: "identity", custom: { "login-header": header } }) + "\n")
  write("Remote-User")
  await withServing({ root, vars: { KOLU_ACP_AGENT: "" } }, async url => {
    const who = () => fetch(`${url}/olai/who`, { headers: { "Remote-User": "first", "Another-User": "second" } }).then(one => one.json())
    expect(await who()).toMatchObject({ login: "first" })
    write("Another-User")
    await eventually(async () => (await who()).login === "second")
    fs.writeFileSync(file, '{torn line\n')
    await eventually(async () => (await configurationRoster(url)).configurationError?.includes("Settings.olai") === true)
    const row = (await configurationRoster(url)).built.find(one => one.name === "identity")!
    expect(row.configurationValues?.find(one => one.key === "login-header")?.setBy).toBe("default")
  })
})

test("the unticketed agent face refuses enablement both ways and accepts behaviour knobs", async () => {
  const root = served()
  fs.mkdirSync(path.join(root, "_olai"))
  const file = path.join(root, "_olai/Settings.olai")
  fs.writeFileSync(file, '{"id":"policy","ord":"a0","title":"git","custom":{"on":"yes","commit":"off"}}\n')
  await withServing({ root }, async url => {
    const prop = async (key: string, value: string | null) => {
      const answer = await fetch(`${url}/mcp`, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "outlines_prop", arguments: { id: "policy", key, value } } }) })
      return (await answer.json()).result
    }
    for (const value of ["no", null]) {
      const answer = await prop("on", value)
      expect(answer.isError).toBe(true)
      expect(JSON.stringify(answer)).toContain("person's decision")
    }
    fs.writeFileSync(file, '{"id":"policy","ord":"a0","title":"git","custom":{"on":"no","commit":"off"}}\n')
    await eventually(async () => (await configurationRoster(url)).built.find(one => one.name === "git")?.desiredOn === false)
    expect((await prop("on", "yes")).isError).toBe(true)
    expect((await prop("commit", "manual")).isError).not.toBe(true)
  })
})


test("a kolu watch edit and a git policy edit preserve their activation, while on still unloads and remounts it", async () => {
  const root = served()
  fs.mkdirSync(path.join(root, "_olai"))
  const file = path.join(root, "_olai/Settings.olai")
  const write = (held: string, on = "yes") => fs.writeFileSync(file, [
    { id: "appliance", ord: "a0", title: "kolu", custom: { on } },
    { id: "watch", ord: "a0", parent: "appliance", title: "watch", custom: { "held-for": held } },
  ].map(one => JSON.stringify(one)).join("\n") + "\n")
  write("30s")
  await Effect.gen(function*() {
    const plugins = yield* openPlugins({ vars: { KOLU_ACP_AGENT: "" }, now: () => new Date().toISOString() })
    yield* mountBundle(plugins.host)
    yield* provide(plugins.host, VaultBoot, () => ({ root, runtime: runtimePaths }))
    yield* settled(plugins.host, ["vault", "settings", "kolu"])
    let publications = 0
    const policy = yield* followConfiguration(plugins.host, () => { publications++ }, () => [])
    yield* Effect.addFinalizer(() => policy.close)
    yield* policy.ready
    const registration = () => plugins.composed().find(one => one.name === "kolu")
    const first = registration()
    expect(first).toBeDefined()
    const firstGit = plugins.composed().find(one => one.name === "git")
    expect(firstGit).toBeDefined()
    yield* policy.configure("git", "commit", "auto")
    // BOTH ARE LIVE: a policy edit moves the ledger's value on the running row
    // and takes no fiber with it, so the sibling is the same object.
    expect(policy.current()?.rows.get("git")?.values.find(one => one.key === "commit")?.value).toBe("auto")
    expect(plugins.composed().find(one => one.name === "git")).toBe(firstGit)
    yield* policy.configure("kolu", "watch.held-for", "90s")
    expect(policy.current()?.rows.get("kolu")?.values.find(one => one.key === "watch.held-for")?.value).toBe("90s")
    expect(registration()).toBe(first)
    yield* Effect.promise(async () => {
      const before = publications
      write("45s")
      await eventually(async () => publications > before && policy.current()?.rows.get("kolu")?.values
        .some(one => one.key === "watch.held-for" && one.value === "45s") === true)
      // This sibling is registered in the actual row's scope. A config restart
      // withdraws it and registers a new object even if the final state is on.
      expect(registration()).toBe(first)
      write("45s", "no")
      await eventually(async () => registration() === undefined)
      write("45s", "yes")
      await eventually(async () => registration() !== undefined)
      expect(registration()).not.toBe(first)
    })
  }).pipe(Effect.scoped, Effect.provide(SERVER_LAYERS), Effect.runPromise)
})

test("panel presses create namespaces, preserve siblings, serialize and survive restart", async () => {
  const root = served()
  const file = path.join(root, "_olai/Settings.olai")
  await withServing({ root }, async url => {
    const flip = (name: string, enabled: boolean) => configurationCall(url, "surface/plugins/set", { name, enabled })
    await Promise.all([flip("journal", false), flip("git", false)])
    const read = () => fs.readFileSync(file, "utf8").trim().split("\n").map(line => JSON.parse(line))
    expect(read().filter(node => node.title === "journal")).toHaveLength(1)
    expect(read().find(node => node.title === "journal").custom.on).toBe("no")
    expect(read().find(node => node.title === "git").custom.on).toBe("no")
    const before = fs.readFileSync(file, "utf8")
    await flip("journal", false)
    expect(fs.readFileSync(file, "utf8")).toBe(before)
    const nodes = read()
    nodes.find(node => node.title === "git").custom.commit = "manual"
    fs.writeFileSync(file, nodes.map(node => JSON.stringify(node)).join("\n") + "\n")
    await eventually(async () => (await configurationRoster(url)).built.find(row => row.name === "git")?.configurationValues?.some(one => one.key === "commit" && one.setBy === "vault") === true)
    await flip("git", true)
    expect(read().find(node => node.title === "git").custom).toMatchObject({ on: "yes", commit: "manual" })
    expect((await configurationRoster(url)).built.find(row => row.name === "git")?.running).toBe(true)
  })
  await withServing({ root }, async url => {
    expect((await configurationRoster(url)).built.find(row => row.name === "journal")?.desiredOn).toBe(false)
  })
})

test("the content provider switch is session-only and a broken file is never overwritten", async () => {
  const root = served()
  const file = path.join(root, "_olai/Settings.olai")
  await withServing({ root }, async url => {
    const flip = (name: string, enabled: boolean) => configurationCall(url, "surface/plugins/set", { name, enabled })
    expect((await configurationRoster(url)).built.find(row => row.name === "vault")?.switchPersistence).toBe("session")
    await flip("vault", false)
    expect(() => fs.readFileSync(file, "utf8")).toThrow(expect.objectContaining({ code: "ENOENT" }))
    expect((await configurationRoster(url)).built.every(row => row.switchPersistence === "session")).toBe(true)
    await flip("journal", false)
    expect(() => fs.readFileSync(file, "utf8")).toThrow(expect.objectContaining({ code: "ENOENT" }))
    await flip("vault", true)
    expect((await configurationRoster(url)).built.find(row => row.name === "settings")?.switchPersistence).toBe("session")
    await flip("settings", false)
    expect(() => fs.readFileSync(file, "utf8")).toThrow(expect.objectContaining({ code: "ENOENT" }))
    await flip("settings", true)
    expect(() => fs.readFileSync(file, "utf8")).toThrow(expect.objectContaining({ code: "ENOENT" }))
    expect((await configurationRoster(url)).built.find(row => row.name === "journal")?.switchPersistence).toBe("file")
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, "{broken\n", { flag: "wx" })
    await eventually(async () => (await configurationRoster(url)).configurationError !== undefined)
    await expect(flip("journal", true)).rejects.toThrow("Repair")
    expect(fs.readFileSync(file, "utf8")).toBe("{broken\n")
  })
})

test("the roster publishes declared env readings without secrets, including disabled rows", async () => {
  await withServing({ root: served(), vars: { OLAI_SPACES_TOKEN: "private-fixture-token", OLAI_SPACES_URL: "https://example.invalid" } }, async url => {
    const roster = await configurationRoster(url)
    expect(JSON.stringify(roster)).not.toContain("private-fixture-token")
    expect(roster.instance?.bearer).toEqual({ set: true })
    expect(roster.instance?.hostname).toBe(hostname())
    const row = roster.built.find(row => row.name === "xyne-spaces")!
    expect(row.environment).toContainEqual({ key: "OLAI_SPACES_TOKEN", kind: "secret", set: true, says: "the credential for Spaces" })
    expect(row.environment?.find(one => one.key === "OLAI_SPACES_URL")).toMatchObject({ value: "https://example.invalid", kind: "resource" })
  })
})

test("file policy readings agree with activation across edits and deletion", async () => {
  const root = served()
  await withServing({ root, commits: "auto" }, async url => {
    const row = async () => (await configurationRoster(url)).built.find(one => one.name === "git")!
    const value = async () => (await row()).configurationValues?.find(one => one.key === "commit")
    expect(await value()).toMatchObject({ value: "auto", setBy: "vault" })
    const file = path.join(root, "_olai/Settings.olai")
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, '{"id":"startup-policy","ord":"a0","title":"git","custom":{"commit":"off"}}\n')
    await eventually(async () => (await value())?.value === "off" && (await value())?.setBy === "vault")
    fs.writeFileSync(file, '{"id":"startup-policy","ord":"a0","title":"git"}\n')
    await eventually(async () => (await value())?.value === "manual" && (await value())?.setBy === "default")
    fs.unlinkSync(file)
    await eventually(async () => (await value())?.value === "manual" && (await value())?.setBy === "default")
    expect((await row()).config?.commit).toBe("manual")
  })
})


test("an explicitly authored schema default remains file-authored", async () => {
  await withServing({ root: served(), commits: "manual" }, async url => {
    const row = (await configurationRoster(url)).built.find(one => one.name === "git")!
    expect(row.running).toBe(true)
    expect(row.configurationValues?.find(one => one.key === "commit"))
      .toMatchObject({ value: "manual", setBy: "vault" })
  })
})


test("a row disabled in the first file reading never registers before policy is ready", async () => {
  const root = served()
  fs.mkdirSync(path.join(root, "_olai"))
  fs.writeFileSync(path.join(root, "_olai/Settings.olai"), '{"id":"appliance","ord":"a0","title":"kolu","custom":{"on":"no"}}\n')
  await Effect.gen(function*() {
    let registered = false
    let rows: () => ReadonlyArray<{ name: string }> = () => []
    const plugins = yield* openPlugins({ vars: {}, now: () => new Date().toISOString(),
      changed: () => { registered ||= rows().some(one => one.name === "kolu") } })
    rows = plugins.composed
    yield* mountBundle(plugins.host, [], "web", true)
    yield* provide(plugins.host, VaultBoot, () => ({ root, runtime: runtimePaths }))
    yield* settled(plugins.host, ["vault", "settings"])
    const policy = yield* followConfiguration(plugins.host, () => {}, () => [])
    yield* Effect.addFinalizer(() => policy.close)
    yield* policy.ready
    expect(policy.current()?.rows.get("kolu")?.on).toBe(false)
    expect(rows().some(one => one.name === "kolu")).toBe(false)
    expect(registered).toBe(false)
  }).pipe(Effect.scoped, Effect.provide(SERVER_LAYERS), Effect.runPromise)
})


test("hostname provenance distinguishes an OS default from an environment override on the wire", async () => {
  const before = process.env.OLAI_HOSTNAME
  try {
    delete process.env.OLAI_HOSTNAME
    await withServing({ root: served() }, async url => {
      expect((await configurationRoster(url)).instance).toMatchObject({ hostname: hostname(), hostnameAuthor: "process" })
    })
    process.env.OLAI_HOSTNAME = "explicit-machine"
    await withServing({ root: served() }, async url => {
      expect((await configurationRoster(url)).instance).toMatchObject({ hostname: "explicit-machine", hostnameAuthor: "env" })
    })
  } finally {
    if (before === undefined) delete process.env.OLAI_HOSTNAME
    else process.env.OLAI_HOSTNAME = before
  }
})

test("file enablement cannot lock either reader out; session switches survive publications and reopen", async () => {
  const root = served()
  const file = path.join(root, "_olai/Settings.olai")
  fs.mkdirSync(path.dirname(file))
  const write = (on: string) => fs.writeFileSync(file, ["vault", "settings"].map((title, n) =>
    JSON.stringify({ id: `reader-${n}`, ord: `a${n}`, title, custom: { on } })).join("\n") + "\n")
  write("no")
  await withServing({ root }, async (url, said) => {
    const row = async (name: string) => (await configurationRoster(url)).built.find(row => row.name === name)!
    const flip = (name: string, enabled: boolean) => configurationCall(url, "surface/plugins/set", { name, enabled })
    for (const name of ["vault", "settings"]) {
      expect(await row(name)).toMatchObject({ running: true, switchPersistence: "session" })
      expect((await row(name)).desiredOn).toBeUndefined()
      await flip(name, false)
      await eventually(async () => !(await row(name)).running)
      await flip(name, true)
      await eventually(async () => (await row(name)).running && (await configurationRoster(url)).configurationAvailable === true)
    }
    write("yes")
    await fetch(url + "/olai/resync", { method: "POST" })
    write("no")
    await fetch(url + "/olai/resync", { method: "POST" })
    for (const name of ["vault", "settings"]) {
      expect((await row(name)).running).toBe(true)
      const warnings = said.filter(line => String(line.message).includes(`${name}.on is ignored`))
      expect(warnings.length).toBe(1)
      expect(String(warnings[0]?.message)).toContain("_olai/Settings.olai")
    }
    expect(fs.readFileSync(file, "utf8")).toContain('"on":"no"')
  })
})


test("configure writes the file, refuses invalid values without touching it, and Use default removes the key", async () => {
  const root = served()
  await withServing({ root }, async url => {
    const configure = (name: string, key: string, value: string | null) => configurationCall(url, "surface/plugins/configure", { name, key, value })
    await configure("git", "commit", "auto")
    const file = path.join(root, "_olai/Settings.olai")
    const before = fs.readFileSync(file, "utf8")
    await expect(configure("git", "commit", "occasionally")).rejects.toThrow("manual")
    expect(fs.readFileSync(file, "utf8")).toBe(before)
    await configure("git", "commit", null)
    const node = fs.readFileSync(file, "utf8").trim().split("\n").map(line => JSON.parse(line)).find(one => one.title === "git")
    expect(node.custom ?? {}).not.toHaveProperty("commit")
    expect((await configurationRoster(url)).built.find(one => one.name === "git")?.configurationValues?.find(one => one.key === "commit")).toMatchObject({ value: "manual", setBy: "default" })
    expect((await configurationRoster(url)).instance).not.toHaveProperty("configurationNode")
    await configure("olai", "log-level", "warn")
    expect((await configurationRoster(url)).instance?.policy.find(one => one.key === "log-level")).toMatchObject({ value: "warn", setBy: "vault" })
    expect((await configurationRoster(url)).instance?.configurationNode?.file).toBe("_olai/Settings.olai")
  })
})
