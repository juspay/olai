# @olai/server — the composition root, and the binary

One directory, read and served — and written, by an agent and now by a person at a keyboard. Both go through the ops layer and neither has a path to a file of its own: the browser's edits are surface procedures resolved into ops requests (`@olai/edit-intents`), and the agent's are the ops table projected onto MCP (`olai-plugin-mcp`'s `tools.ts`). Neither of those lives here any more, and that is this package's shape rather than an accident — what is left is the entry point that starts it: `olai web <dir> [--port] [--host] [--profile]`, which puts a browser in front of the ops layer and `/mcp` in front of the same one for any HTTP client — including a TERMINAL, where `olai surface <verb>`, the second subcommand of this same binary, speaks MCP to that same path and is a client rather than a second writer (`dial.ts`, `mcpClient.ts`).

The directory's policy is `_olai/Settings.olai`. The settings row parses each vault revision and offers `ConfigurationSource`; `src/configuration.ts` in the composition root alone holds loader verbs and reconciles patches. Row schemas declare defaults and descriptions. Withdrawing the reader leaves applied patches standing; reconnection republishes and patches. A live-follow declaration lets a row consume the same revision without reapplication.

The root also decodes its own `olai` namespace through `src/process-policy.ts` and updates a scoped live logger. Its roster publishes the bound host/port, logging readings, allowed origins and bearer set/unset once per serve. No credential value enters options or this reading. The CLI retains only directory, host, port and profile bootstrap choices.

## What this package composes, now that everything is a row

**Olai is a bundle.** The vault, the ledger, search, identity, the journal, the engines, the tenants, the content capabilities, the shell and every transport are rows in `packages/bundle/olai.yml`, mounted as fibers. This package mints the host, provides the two inputs the rows cannot invent for themselves, mounts the bundle, composes whatever surfaces the rows registered into one generation, and opens a port. It knows no plugin's name: `serve.ts` reaches for `BUNDLE_NAMES` and `ROWS`, never for a plugin package (`packages/bundle/src/fence.test.ts` is what keeps that true).

`profiles.ts` names the three profiles and nothing else — `web`, `surface`, `test-minimal` — because a profile is a PATCH over the one catalogue rather than a second list of modules. `web` writes no patch at all, so every row the file does not ship `disabled` runs. `surface` and `test-minimal` disable every row that does not name them in its own `profiles:` field, which today is the MCP-only set (the vault, `mcp`, and the content rows) and a transport-free set (the vault plus the acceptance fixtures). Select one with `olai web DIR --profile NAME`; `olai surface` remains the MCP client and has no rows of its own to run.

Boot has TWO SETTLING BARRIERS and `serve.ts` argues both where they stand. Providers first acquire their independent services; only then can Surface composition publish a coherent transport door; transport rows then register their actual routes and settle again before the listener opens. That is what lets a content-only profile run headless and what breaks the provider/transport dependency cycle. `listener.ts` owns the shared port and composes plugin-contributed routes and upgrades; transport behaviour and credential policy live in the rows, and core supplies composed generations and carries request attribution. Shutdown is four finalizers in a deliberate order, and `serve.ts` names all four where the first of them is registered.

**One brain per vault** is the vault row's now (`packages/plugins/vault/src/lock.ts`): a kernel-held advisory lock on the served directory before the store opens, and a second olai over the same files refuses to boot naming the process that holds it. What this package still does about it is one thing, on its first statement: sweep the state home of records whose directory is gone (`@olai/state`'s `pruneGone`), forked so the walk never stands between the person and the bind.

Talking to the agent is not here, and neither is the ops layer, the projection, the edit vocabulary or the store. Each left as its own row or its own package, and the entries below say where. `@olai/web` is deliberately absent from the dependencies too: the server serves a browser bundle it is handed and never builds or imports one.

The transport implementations live in `packages/plugins/ws`, `packages/plugins/web-app` and `packages/plugins/mcp`. The typed direct client is shared through `@olai/surface/client`; the terminal tool projection is selected by `@olai/bundle/remote`.

## The files, and their separate reasons to change

| file | what it owns |
|---|---|
| `serve.ts` | THE ORDER, and nothing else: the boot's five steps and what each needs from the one before, the two settling barriers, the four shutdown finalizers in the order they actually run, the late-bound ticket box that breaks the host/ticket cycle, and the warning for binding off loopback. Every ordering it holds is argued where it is read |
| `runtime.ts` | the host's own surface, BOUND — the four permanent members (`@olai/surface`'s `host.ts`: the `plugins` cell, `plugins.set`, `who.get`, `app.get`) implemented over the composed generation, and the ROSTER those members answer with: every row the build has, running or not, each carrying which of the six absences it is (`off`, `optIn`, `switched`, `waiting`, `failed`, or running), the doors it is standing on, the rows that would stop with it, and its config as data. It also owns the RECOMPOSE — the sibling registry turned into one composed generation on every registration and every dispose, with arrivals composed before departures are dropped, a returning owner deferred behind its predecessor's drain, and the browser's gate recomputed from what is SERVED rather than from what is registered. And `writerAt`, which is how one runtime is served to several faces under several writers |
| `composition.ts` | the ROUTING TABLE over kolu's rooted bundle: a capability may keep an unprefixed wire contract without that contract becoming permanent, several capabilities may co-own one tag by DISPATCHING on a field, and every generation is republished whole rather than patched. It refuses, before acquiring a mount, two owners who disagree on a tag's contract, its exposure, its write authority or its field — and refuses by throwing, because every one of those is a fact about the binary rather than about the machine |
| `profiles.ts` | the three profile names; the bundle applies disabled patches over its own catalogue |
| `fault.ts` | which runtime failures are news, and how the one that is stops the server — a typed failure the scope unwinds through, never `process.exit` |
| `listener.ts` | the shared port, plugin-contributed HTTP routing and upgrade dispatch, and busy-port fallback |
| `report.ts` | the other one: how surface-layer trouble READS in olai's log — a stale tab, a refused origin, a connection that opened, ended or faulted, a frame too big for a tab, a failed call, and each entry of a tab's own diary. It changes when `@olai/log`'s levels or annotations change, or when the framework's event union grows an arm; `listener.ts` changes when the port policy does. Neither is a reason to re-read the other. `connectionLogging.ts` beside it is the wiring that puts a connection's lines and failed calls under the serve's logging; `diary.ts` is the route a tab's diary lands on |
| `who.ts` | who is looking, three doors and NO reading: `GET /olai/who` (a share sheet, a script), `who.get` (a tab that is already connected, from the upgrade headers) and the attribution `/mcp` stamps on a capture, one row over (`olai-plugin-mcp`'s `route.ts`). The names are spent per ACCEPT and the reading per REQUEST, and this file is where the two clocks are separated. All three ask the `Identity` door (`@olai/plugin-api`), which `olai-plugin-identity` stands behind and core defines — so what is here is a login, a display name and a picture URL, already settled, and `NOBODY` for the serve that composed no such row, where every request is anonymous exactly as it is behind no proxy. The header names, the picture LADDER and the operator's the identity node’s properties family are the row's. The picture is a remote `<img>` whose host is the operator's — an IdP, a configured avatar template, gravatar — which is why the app page's content policy admits `https:` images rather than a list of origins (`packages/web/src/client/policy.test.ts` says why) |
| `hostname.ts` | `OLAI_HOSTNAME`, the one place the deployment's name is read — once per serve, at the composition root, because two doors answer with that word (the install manifest and `app.get`) and a hostname that moved under a running server would drift them into two words for one deployment |
| `localState.ts` | one opaque record per plugin per vault: core owns the file and the ordering, the plugin owns the record's fields, and one permit contains both the first read and every write so a returning plugin sees the same snapshot a restart will see |
| `runtime-paths.ts` | machine-local path policy, as the three calculations a row is allowed to have — the runtime home, canonicalisation and the digest. Never the record store behind them |
| `dial.ts` | where `olai surface` DIALS — the endpoint seam `@kolu/surface-cli` leaves to the app, because where a server is reachable is a fact about the product. It declares the one flag (`--url`) and the one `resolve` that reads it, together, so renaming the flag is a compile error rather than an `undefined` dialled as the string "undefined". `--url` is one flag on `surface`, so it parses before or after the plugin word; left out, `$OLAI_SURFACE_URL` names the address; with neither, a command that only reads calls `INSTALLED_URL`, the address `nix/runtime.nix` starts the service on, and one that changes something is refused before a dial. There is no walk and no remembered address: a resolution that can infer a vault can infer the WRONG one, and the failure is not an error but a capture that lands somewhere else and answers exactly like one that did not. It also dresses the connection as the client the projection reads — `resolveExpose`, the same function the server's own MCP face resolves its resource list with, so the URIs read here are the URIs published there — and carries the tool door the remote verb table calls through |
| `mcpClient.ts` | `/mcp`, dialled: the MCP handshake and the three POSTs a CLI actually makes, without the SDK's client (which wants an SSE stream this endpoint refuses and a session id it never issues). Half-duplex by construction, which is why the projection declares `streaming: false`. It knows the two failures the exit matrix cares about apart: a tool that ANSWERED with a refusal (exit 1, its structured detail on stderr) and a door that did not answer at all (exit 3, naming the URL as the caller spelled it) |
| `clientDist.ts` | `OLAI_DIST_DIR`, the one place the built bundle is named |
| `allowedOrigins.ts` | `OLAI_ALLOWED_ORIGINS`, the one place the websocket's origin allowlist is named |
| `dieWithParent.ts` | A TIE to one process, and its four moments: it ARRIVES as the spawner's own pid on `OLAI_DIE_WITH_PARENT` (the e2e harness, the process-boundary tests, the shell drivers stamp it), the kernel is TOLD (`prctl(PR_SET_PDEATHSIG, SIGTERM)`), it is CHECKED once against `process.ppid` for the race that arm cannot cover, and it is DROPPED so a grandchild does not inherit a tie to a process that is not its parent. Never `getppid()`: #355 armed unconditionally and read PID 1 as *orphaned*, which is what every daemonising wrapper looks like from the inside, and a server killed itself mid-recording on 2026-08-23. The kernel facts it rests on are measured in its header, and `dieWithParent.test.ts` holds both outcomes — tied and it dies, untied and it keeps serving — on one wrapper |
| `main.ts` | argv, defaults, the log sink, the top-level run, and the one line a signal writes to stderr before `runMain` silently exits 130 |
| the `@olai/sigterm` package | the SIGTERM guard, armed only in the process systemd started for a unit (`SYSTEMD_EXEC_PID` names it), so any other `olai web` stops on any SIGTERM. `sigaction(2)` with `SA_SIGINFO` names every TERM's sender; the supervisor's TERM is honored with today's shutdown, every other sender is refused and logged by pid/uid/cmdline — the stray-pkill ban from the 2026-08-29 RCA. The handler is a few lines of C compiled at boot by Bun's embedded tinycc (async-signal-safety is only worth having in native code); policy, /proc resolution and the journal lines are the `.ts` |

Three modules under `src/` have no importer left at HEAD and are not described above, because describing them would say they are load-bearing: `resolving.ts` (the resolve-then-retry mechanism, which now lives as `@olai/ops/resolved-gate` and `packages/edit-intents/src/apply.ts`), `propKinds.ts` (the property-kind vocabulary, which the vault row now assembles where it builds the codec) and `store-source.ts`.

## What left, and where it went

The tests that DRIVE these behaviours through a real composed server stayed here even where the code did not — which is the honest place for them, since what they hold is a serve and not a module.

| what was here | where it is now | what still tests it here |
|---|---|---|
| `edit.ts` — what a keystroke meant, in terms of ops | `@olai/edit-intents`, with the vocabulary in `packages/surface/src/edit.ts` | `edit.test.ts` |
| `published.ts` — one revision cut into per-file entries | split three ways, because the three collections it built are three rows' members now: the RULE is `packages/surface/src/projection.ts` (`frame` and `changeOf`, which name no collection), and each row builds its own out of it in a `projection.ts` beside the `wire.ts` its entry schema is declared in — `olai-plugin-outlines`, `olai-plugin-markdown`, `olai-plugin-vault` — the schema crossing to the browser and the projection staying here. The differential that holds them up went to `packages/bundle/src/published.testlib.ts`, where all three rows are in view | — |
| `faces.ts` — the three faces of one surface | split per ROW, because a face grant is the owning row's: each row's `faces` map in its own `surface.ts`, core's four members in `packages/surface/src/host.ts`, and the agent's resource map in `olai-plugin-mcp`'s `client.ts`. It went to `packages/bundle/src/faces.ts` first and stayed one hand-written table there for a phase, which is the thing #546 removed — a member added to a row was refused under the bundle's name until somebody edited the bundle | `faces.test.ts`, over a real websocket and a real MCP face |
| `context.ts` — what the composer was armed with | `packages/plugins/chat/src/server/context.ts` | — |
| `agents.ts` — the agents roster | `packages/plugins/chat/src/agents/roster.ts` | — |
| `bodies.ts` — the bodies nobody keeps | `packages/plugins/markdown/src/server/bodies.ts` | — |
| `media.ts` — `/media/*`, sealed | `packages/plugins/vault/src/http/media.ts`, over `@olai/surface`'s `media.ts` and `seal.ts` | `media.test.ts` |
| `resync.ts` — `POST /olai/resync` | `packages/plugins/vault/src/http/resync.ts` | `resync.test.ts` |
| `manifest.ts` — what an installed olai is | `packages/plugins/web-app/src/manifest.ts` | `serve.test.ts`'s manifest and icon cases |
| `directory.ts`, `lock.ts`, `flock.ts` — the served directory, claimed | `packages/plugins/vault/src/` | `lock.test.ts`, through two real child processes |
| `dynamic/` — a plugin the served directory defines | `packages/plugins/vault-plugins/src/` ([dynamic-plugins.md](../../website/docs/dynamic-plugins.md)) | — |
| `mcp/route.ts`, `mcp/tools.ts` — the HTTP face and the tool table | `packages/plugins/mcp/src/` | `mcp/route.test.ts`, `mcp/tools.test.ts`, `mcp/face.test.ts` |

## The port is core's, the socket is the `ws` row's

`listener.ts` is a plain `node:http` server that owns one thing: the port. Rows contribute HTTP routes and websocket upgrades to it on their own scopes, and it dispatches each upgrade to the one row that registered its path (an upgrade nobody claims is refused with a 404 and a `websocket upgrade had no taker` warning, said once and then at most twice a minute with a count). olai does not call kolu's `serveSurfaceApp`, which would own a whole HTTP server. The browser's socket is the `ws` row's (`packages/plugins/ws/src/server.ts`): it composes kolu's primitives — origin gate, accept, stale-tab gate, heartbeat enrolment, `serveSurfaceSocket` — over a `ws` server it owns, serves each socket through a counted view (`measured.ts`), and hands every event to core's `report` (`report.ts`), which decides how each one reads in olai's log. `GET /olai/who` rides that row's registration and leaves with it. `POST /olai/diary` (`diary.ts`, where a tab's connection diary lands) is core's own, registered passively on the serve's scope, because a tab's account matters most when its socket cannot open. **The argument for the port's shape is `listener.ts`'s own header**, and the socket's is `ws/src/server.ts`'s; neither is restated here.

The stale-tab gate in that sequence is worth naming even so, because it is what a reader sees: a browser reconnecting after a restart presents the process id it was given by the server that is gone, and it is closed at the handshake rather than served a page it did not build. No id is threaded through this package to make that work — the gate compares against the framework's own `surfaceProcessId()`, the same value `system/identity` answers with and the browser echoes back, so the two ends cannot be pointed at different ids.

One more thing the listener leaves to this package and this package spends exactly once: the trusted UPGRADE HEADER names. They are the identity row's, read live, and the ws row runs kolu's `checkUpgradeHeaders` at every accept — where all it can do about a bad list is narrate the refusal and serve that connection with no named headers, because one row's defect must not take the wire down for every other tenant of it. That is the right answer for a list that went bad mid-serve and the wrong one for a serve that came up with a list nothing can ever serve, so `serve.ts` spends the same check on the list it starts with, one statement before the port opens. An operator's typo stops the boot rather than every socket.

## The manifest is served, the icons are not

`packages/plugins/web-app/src/manifest.ts` is what an installed olai is — the name, the description, the colours and the icon list — served at `/manifest.webmanifest` through `@kolu/surface-app`'s manifest layer, which owns the install-friendly defaults (`start_url`, `display: standalone`) so they are not restated. It is a row's file rather than a block in `listener.ts`: the app's identity has nothing to do with serving it, and it survived that file being reduced to one call and then survived leaving this package altogether — which is what having its own reason to change means. The icon *files* belong to the browser bundle and are served as part of it, which means the two ends of that contract live in two packages that do not import each other. Nothing there can check that a `src` it names is a file that exists — and the static layer answers an unmatched path with the HTML shell, so a stale one would return 200 rather than 404. What checks it is `src/serve.test.ts`, HERE, which stands a real server up, follows every `src` against a dist assembled from the client's public files, and asserts on the content type.

The server does not build the client and does not import it. It serves a bundle it is handed, so `@olai/web` is deliberately absent from its dependencies and the browser build stays a build artifact rather than an import. A fallback that walked from `clientDist.ts` into `packages/web/dist` would be a real `server → web` dependency expressed as a path — invisible to `bun install` and to any layering check. `src/serve.test.ts`'s install-surface tests are the one exception, and they are a test: they copy the client's `public/` and `index.html` into a temp dist so they can fetch the icons the manifest names, which is the contract the two packages cannot type. Production code still does not walk that path.

`/media/*` is the vault row's (`packages/plugins/vault/src/http/media.ts`) and is three decisions and one mechanism. WHETHER to answer is `@olai/surface`'s `mediaTarget` — the traversal guard, with `@olai/format`'s `isAsset` allowlist in it (a page, a picture, a stylesheet, a script, a font), which live there because the client writes those URLs against the same functions. WHAT A PAGE IS ANSWERED WITH is the seal, and that is the mechanism: the content policy on the response and the tape measure in front of the file's own bytes (`@olai/surface`'s `seal.ts` carries the whole argument). HOW to answer everything else is the platform's own file engine (`HttpStaticServer`), the same one already serving the bundle: reading a file under a root is not a thing to hand-roll twice in one process, and the engine brings the stat, the directory case, the MIME type, the byte range and the conditional `304` a browser asks for on its second look at a picture. A page cannot go through it — the seal is a prefix, so the response is not the file's length and cannot honestly claim to be a range of it — so a page is read whole, answered whole, and offers no ranges. The guard is lexical by design: it stops a URL from naming a file outside the directory, and does not chase a symlink someone put inside a tree they are already serving whole. `media.test.ts` is still here, because what it drives is a whole serve.

## Entry point

`main`, `types` and `exports` point at `src/serve.ts`, **not** `src/main.ts`. `main.ts` ends in a top-level run that starts the server and installs signal handlers, so a resolver honouring `main` over `exports` would boot a listener on import. The binary is reached as a script path — by `default.nix` and by the justfile — never as a module.

Everything `serve` opens is a finalizer of the enclosing scope, so shutting down is closing the scope; no caller holds a teardown function it might forget to call. There are four of them and they do not run in reading order — Effect closes a scope's finalizers in reverse registration order, and two of the four are registered twenty and thirty lines after the paragraph that orders them, so that paragraph names all four in the order they actually run and each distant site carries a marker back to it.

## The tools, without a browser

`/mcp` on the running `olai web` is the same ops layer with a different thing in front of it. Its client is a coding agent in a terminal, so it gets what nearly every MCP client expects — a URL, and JSON-RPC over HTTP:

```json
{
  "mcpServers": {
    "olai": {
      "type": "http",
      "url": "http://127.0.0.1:7714/mcp"
    }
  }
}
```

The route is a row now (`packages/plugins/mcp/src/route.ts`), and three things about it are decisions rather than defaults, argued there where each happens:

- **There is one store.** A terminal agent is a client of the running `olai web`, the same way the panel's agent already is. A second process on the same directory is the thing this design retired.
- **Loopback skips the bearer.** A request from `127.0.0.1` reaches the tools with no token; the chat still sends the one it was handed, which is accepted and ignored. Off loopback the token is still required.
- **Git policy belongs to the directory.** An HTTP client shares the `git` namespace policy read from the vault.

And it commits the way the browser does, because it is the same ops layer: ops accumulate, and the agent asks for one commit when a unit of work is finished. The two verbs are the git row's, advertised as MCP tools named `commit` and `push` (the ops table's names). A serve that does not mount that row still advertises them and they refuse in words.

- **the `commit` tool** — message required from the caller in practice (omit it and one is composed from what changed, which can only describe the edits and not why they were made). It sweeps the WHOLE REPOSITORY, not only the outlines: a `.md` or a source file somebody edited by hand is waiting too, and untracked files `.gitignore` does not cover are included. `paths` (optional, repository-root-relative) commits only some of it and leaves the rest waiting; a path nothing is waiting on is refused by name rather than quietly skipped. It answers with what was swept — both counts, node changes and other files — or refuses with the reason on a busy repository — mid-merge, mid-rebase, cherry-pick or a detached HEAD — as structured data rather than prose to parse. It never touches git's index, so anything staged by hand is left exactly as it was.
- **the `push` tool** — the current branch to the upstream it already tracks, and no arguments at all: no remote to pick, no refspec, never a force, and nothing that resolves a divergence. It retires one of the two raw-git verbs an orchestrating agent still needed a shell for. A refusal comes back with git's own words — authentication, a non-fast-forward, a branch with no upstream — because those are a terminal's business to resolve and the words are how that starts.

An agent does not have to read a pending cell to learn a repository is busy: a write's own reply says so. Under `manual` a write mid-rebase or on a detached HEAD comes back naming that state rather than saying it is waiting to be asked about, because "waiting" would point the agent at a tool that is going to refuse.

`src/mcp/route.test.ts` and `src/mcp/tools.test.ts` drive the HTTP face against a real listener from HERE: initialize, tools/list, a resource read, a write refusal as a 200 result, loopback without a token, and off-loopback still refused. Which TOOLS an agent is offered is a function of which rows composed, and since #546 it is nothing else: a verb rides its own row's entry in the rooted bundle `olai-plugin-mcp` hands the adapter, so `reroster` withdraws it with the row and says so with `list_changed`. It was read off `composition.ts`'s published `dispatch` through a hand-written `catalog.ts`, and both are deleted — there is no shared envelope to claim a variant of, and no filter between the roster and the list.

**One shape worth knowing when writing an agent against this:** `commit` re-surveys git itself and never reads a pending cell, so a tool call issued in the same breath as a write's reply is still the repository as it is.

## Starting up, and what you are told when it will not

**A busy port is not a refusal.** If the port asked for is already listening, the listener binds once more on a port the OS picks and says so:

```
timestamp=… level=INFO fiber=#5 message="port in use — serving elsewhere" serve=24ms root=/home/you/outlines asked=7714 url=http://127.0.0.1:40429
timestamp=… level=INFO fiber=#5 message=serving serve=25ms root=/home/you/outlines url=http://127.0.0.1:40429
```

The reader asked to read their outlines, not to own port 7714. Every other listen failure still is a refusal — a host that is not this machine's, a privileged port — which is why exactly one error code recovers rather than "listen failed". The address that gets reported is always the one **actually bound**, and it is its own `url=` field: the browser tests read it out of that line rather than assuming the port they passed, because the printed address is the only thing that knows. The process default is port `0` — the OS picks — so `7714` is a number somebody has to type. Everything about the shape of those lines — one format, the levels, what is a message and what is an annotation, and the `log-level` in the vault that turns the quiet half on — is [`@olai/log`](../log/README.md).

**A failure is reported as itself.** The surface runtime's `done` settles for two very different reasons — it faulted, or it is being closed — and the discriminator is whether we are still meant to be serving, not fulfill vs reject. Settling while we are still serving is news either way (a reject is the fault; a fulfill is the runtime walking off, which used to be a hang that said nothing). Treating an ordinary close as a fault is how a busy port used to print `surface runtime faulted — unrecoverable: [object Object]` and exit before the real `cannot listen on 127.0.0.1:7714: …` could be reported at all: the teardown that a failed `listen` starts closes the runtime, and closing it settled `done`. So `src/fault.ts` only speaks while we are still meant to be serving, and it renders the rejection with `prettyCause` rather than `String`, which on an Effect `Cause` is `[object Object]`. The two statements that can fail before `runtime.stopped` has a finalizer of its own carry that clause explicitly, in `serve.ts`, for exactly this reason. `src/serve.test.ts` holds it against a real socket; `src/fault.test.ts` holds the four outcomes apart.

**A fault stops the server; it does not exit the process.** `serve` returns an effect that never settles unless the runtime faults, in which case it FAILS — so `olai web` staying up is "waiting on that", and an unrecoverable fault unwinds this scope the way Ctrl+C does, running the finalizers that close the sockets and drain the rows, before `runMain` sets the exit code. It used to call `process.exit(1)` from inside the `catch`, which ran none of them and took any test that came near the path down with it — which is why there was no test.

## Layering

Depends on `acp`, `bundle`, `edit-intents`, `format`, `log`, `ops`, `plugin-api`, `plugin-build`, `sigterm`, `state`, `store` and `surface`, strictly downward. Nothing depends on this. No production source here imports a plugin implementation; the plugin packages in `devDependencies` are test-only contracts and fixtures. [website/docs/architecture/overview.md](../../website/docs/architecture/overview.md) has the reasoning — including what `listener.ts` kept when the sequence it used to spell out went upstream to `@kolu/surface-app`.

## Running

```sh
just serve docs              # build the client, serve this repo's own roadmap
just run                     # a worktree's own server, on an OS-assigned port
```

The first is the web edit loop: two `bun --watch` processes (client bundler and server), so a validator rule you change is live on the next reload. `just run` is a worktree's own `olai web` on this repo's docs, on a port the OS picks every boot — a `bun --watch` restart may land on a new one, and neither squat the production `.mcp.json` at `7714` — with the server alone under `bun --watch`. `just nix` is the packaged path: the binary, built from tracked files only, which is what CI and `just e2e-shipped` prove (`just e2e` runs the same binary with a development-runtime client).

`/mcp` is JSON-RPC over HTTP, one message per POST, which makes it curl-able — the fastest way to see what an agent is actually offered:

```sh
curl -s http://127.0.0.1:7714/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## The agents

Which agents this machine has, how a conversation is bound to one, and what a turn does are `olai-plugin-chat`'s and the engine rows' — one row per ACP agent olai can seat (`claude`, `codex`, `opencode`, `pi`, `omp`, `antigravity` in `packages/bundle/olai.yml`, in the order the picker draws them). A serve that names none of them serves the outlines exactly as it does with one, and the panel says there is no agent rather than hiding.

What is still this package's is the ENVIRONMENT those rows are read against, because a chat agent is a child of THIS process and its environment is this process's — not your login shell's. An agent that resolves a provider key out of the environment finds nothing unless the server was started with it. `website/docs/running.md` has the `environmentFile` for a user service.

**The shipped defaults are Claude Code and Codex, on every documented launch path.** Each engine's adapter is its own plugin's Nix half — claude and pi in their rows' `packages/plugins/claude/default.nix` and `packages/plugins/pi/default.nix`, codex in its row's `packages/plugins/codex/default.nix` — each declaring its knob (`KOLU_ACP_AGENT`, `OLAI_ACP_PI`, `OLAI_ACP_CODEX`), which the fold bakes into the packaged binary's wrapper with `--set-default`. A pi bump no longer moves claude's store path, and nobody following a documented path has to install either adapter or CLI.

`KOLU_ACP_AGENT` supplies an executable command, including the scripted agent
used by e2e tests. Unset or empty, the row has no adapter at all and says so:
nothing is looked for anywhere else. An empty command is not a policy switch:
put `on: no` on the engine's node in `_olai/Settings.olai` to disable it. To
remove the conversation entirely, switch the `chat` row off.

The MCP server a session is handed is this process's own, on this process's listener. Loopback clients may omit the bearer; the chat still sends the one it was handed. `olai-plugin-mcp`'s `route.ts` says why HTTP: the tools are this process's ops over this process's store, and a second olai would be a second store watching the same directory.
