# @olai/tests — the browser tests

Cucumber features driven through Playwright against a real `olai` server serving a real directory of fixture outlines. Nothing here is mocked: the server loads `.olai` files off disk, the client renders them over a WebSocket, and the assertions read the DOM a person would be looking at. Every server this suite starts dies with the run: it is a process-group leader, SIGINT / SIGTERM / `exit` of cucumber SIGKILL the group (`support/reaper.ts`), each spawn gets its own `$XDG_RUNTIME_DIR` so lock files do not land in the developer's runtime directory and its own `$XDG_STATE_HOME` (torn down with the run, beside the copy it serves) so the boot's prune of records whose directories died — and every chat memory the panel writes — never reaches the developer's real state home, and on Linux `olai web` dies with its parent.

## What earns a scenario

A scenario has to earn the browser. Grammar, semantics and pure logic belong in the unit suites (`packages/format`, `web`, `ops`, `server`). Re-asserting a unit-tested law here is waste: it costs a Chromium, a server and a corpus copy, and it does not catch a class of bug the unit test missed.

Do not add:

- a scenario for anything a unit test can pin
- a static render assertion (a label exists, a class is present) — those barely can break without a compile error
- one shared law through every door: if the keyboard, the menu, the palette and the agent all meet the same ops-layer sentence, one representative door suffices
- a pixel-threshold or scroll-geometry assertion unless the geometry **is** the feature

This suite **is** for what only a real browser shows: stacking and overlap via `elementFromPoint`, real drag and touch sequencing, live-wire behaviour (watcher edits, reconnects, server death), multi-tab races, CSP and iframe sealing.

## Where a scenario lives, which is not this package

**A row owns the features it promises and the steps that drive its own surface.** They live in `packages/plugins/<name>/e2e/features/` and `packages/plugins/<name>/e2e/steps/`, beside the code they are about, and `cucumber.js` globs them alongside this package's own. One cucumber process runs the whole suite — one browser per worker, one server per corpus — so the split costs nothing at run time and buys the thing that was missing: a change to the files row is a diff inside `packages/plugins/files/`.

**The rule for a FEATURE is the promise.** It belongs to the row that would have to change if the promise changed. The row that merely happens to draw the page a scenario opens is not the owner; the row whose behaviour the scenario is claiming something about is.

**The rule for a STEP FILE is the surface.** A step is a global vocabulary entry — `see_the_outline.feature` says "the node is shown" whoever owns the row that drew the page — so a step file being used by fifty features says nothing about who owns it. `outlines` owns the tree steps every other row's features also speak.

**What stays here is what no row owns**: the app shell, the wire and its freeze, the plugin system and its lifetimes, the file-kind registry (a claim about six rows at once), the IME scenarios whose subject is the browser's own composition handling, and the cross-plugin door scenarios. Sixteen features and nine step files, which is the honest size of "the app itself".

**A TAG is not a step, and tags stayed.** `@git:repo`, `@rows:…`, `@phone`, `@zone:`, `@alerts`, `@paints`, `@wire` are all read in `support/hooks.ts`, in a package the tagged row does not own, and that is deliberate: every one of them shapes a resource this harness CREATES — how the server is spawned, how the browser context is made, what init script is in place before the app's first paint. A `Before` hook registered by a row's step file runs after this one (hooks fire in registration order, which is import order), so a row that owned its tag there could only mutate what the harness had already decided. The owner of a resource reads the arguments that shape it; `hooks.ts` says this again at length.

**And the same rule one level down.** A SELECTOR a row's steps alone read is that row's — `packages/plugins/<name>/e2e/selectors.ts`, built from that row's own `src/testids.ts`. A selector more than one row's steps read is the harness's (`support/world.ts`). A HELPER two rows' steps stand on is the harness's too: opening the preferences panel, fetching the install manifest. What that rule refuses is a row importing another row's step file, which is a package reaching past another package's doors for a private module.

**One file per feature is not the rule and never quite was.** The rule is one step file per SURFACE: `chat_steps.ts` drives the conversation panel for fifty features, and splitting it by feature would put the same locator in five files. What a new feature needs is a step file for the surface it drives — in the row that owns that surface — and a new file only when the surface is new.

```
packages/plugins/<name>/
├── src/                      # the row
└── e2e/
    ├── features/*.feature    # what this row promises
    ├── steps/*_steps.ts      # the steps that drive this row's surface
    └── selectors.ts          # this row's ids, from its own src/testids.ts
```

A row that owns e2e steps declares `@olai/tests` in its `devDependencies` — plus whatever general package its steps genuinely name (four rows needed one: `@olai/surface`, `@olai/format`, `@olai/fonts`, `@olai/web`). It never declares the runner: `@cucumber/cucumber` and `playwright` are re-exported by the harness (`@olai/tests/harness/runner.ts`, `@olai/tests/harness/playwright.ts`), so one copy of the runner registers every step and playwright's Nix-pinned version stays in one manifest. `packages/tests/tsconfig.json` is what `tsc` reads the plugin `e2e/` trees from; each row's own `tsconfig.json` still compiles `src` alone, which is what that package ships.

## What a step definition may import

Three doors, and nothing else.

**The harness** is `@olai/tests/harness/…` — `world.ts`, `said.ts`, `settling.ts`, the rest of `support/`, and `@olai/tests/harness/fake.ts` (the descriptor an engine's `e2e/fake/index.ts` fills in), with the engine-agnostic scripted-agent core at `@olai/tests/agent/…`. An engine's fake itself lives in that engine's plugin and is reached only through `@olai/bundle/e2e-fakes`. Never a relative climb out of the row into `packages/tests/`: it would resolve (two directories in one repository) and would say nothing true — no door, no dependency, and a module-resolution error in a lane the day either one moves. `imports.test.ts` holds that.

**Its own row** is a relative path into `../src/`. A row's steps read its own testids, its own testlib, its own minting names. They may NOT read the registry: `@olai/bundle` imports every plugin, so a plugin importing it back is a cycle whichever directory it is spelled in, and `@olai/bundle`'s `fence.test.ts` holds it over the sources as well as the manifests. The combined table, when a step legitimately needs it, comes through `@olai/tests/harness/testids.ts`.

**Another row** only through a declared static contract (`olai.contracts` in that row's manifest). A `./testlib` is not one — it is a bench door — so the four preference storage keys the panel's steps assert on arrive through `@olai/tests/harness/storage_keys.ts` instead, because the harness is the package the fence records as allowed to reach a row's testlib.

The suite shares names with `@olai/web` rather than retyping them — a constant typed twice eventually disagrees with the app it asserts about — and it reaches them through **one door**: the client's `./testlib` subpath (`packages/web/src/suite.testlib.ts`, the curated list, whose header says what goes in and why). What it may not import is anything past that door — a path into the client's own modules — and above all a client **component**: a `.tsx` drags its whole import graph into a process with no browser in it, and that graph reaches `wire.ts`, which dials at module scope and throws without a `location`. One such import once stopped the whole suite from booting, with an error naming `connectSurface` and nothing that looked like a test. `imports.test.ts` fences both ends — a file here spells `@olai/web` as the door or not at all, and the door re-exports no component.


Prefer a shared scratch corpus per **feature** over a private server per scenario. `@share-scratch` at the top of a feature is that opt-in: one copy and one server per worker, and After restores the fixture under the still-running server so overlapping writers can share too. `@own-scratch` on a scenario inside it keeps a private copy, for the things restore cannot make true (a server restart, conversation state, git). A restore that does not put the tree back fails naming the scenario and the files.

This suite is 390 features and 3142 Gherkin `Scenario`/`Scenario Outline` entries, 82 of them outlines. It is 180 step files. **The census is now a census of ROWS as well**, because the features left this package with the rows that promise them — 369 of the 390 and 165 of the 180, with 21 features and 15 step files left here as the app's own:

| row | features | entries | | row | features | entries |
|---|---:|---:|---|---|---:|---:|
| `chat` | 87 | 888 | | `codex` | 6 | 33 |
| `outlines` | 65 | 597 | | `plugin-inspector` | 4 | 33 |
| `navigation` | 16 | 194 | | `search` | 9 | 32 |
| `markdown` | 20 | 191 | | `vault` | 5 | 31 |
| `journal` | 9 | 106 | | `agent-distro` | 8 | 25 |
| *the app itself* | 21 | 102 | | `theme` | 4 | 24 |
| `now` | 15 | 85 | | `kolu` | 3 | 24 |
| `vault-plugins` | 11 | 84 | | `trash` | 3 | 22 |
| `tabs` | 13 | 80 | | `settings` | 4 | 18 |
| `google` | 11 | 80 | | `sidebar` | 3 | 16 |
| `files` | 9 | 67 | | `browsing` | 2 | 16 |
| `hypertext` | 1 | 50 | | `antigravity` | 1 | 13 |
| `link-preview` | 2 | 45 | | `capture` | 3 | 12 |
| `git` | 9 | 41 | | `omp` | 4 | 11 |
| `preferences` | 5 | 41 | | `odu` | 1 | 11 |
| `claude` | 5 | 39 | | `identity` | 2 | 9 |
| `layout` | 9 | 38 | | `pi` | 2 | 5 |
| `dictation` | 7 | 38 | | `youtube` | 1 | 5 |
| `hledger` | 7 | 38 | | `csv`, `image`, `opencode`, `test-layout` | 1 each | 1 each |

Two rows carry nearly half of it, and that is the app rather than a mistake in the split: the outline tree and the conversation are what olai IS. What the table is for is the other direction — a row with three features and one step file is a row whose whole browser promise fits on a page, and that is now visible from its own directory.

At the 2026-08-19 audit, 1401 of the then 1712 entries ran under a scratch copy. 37 features carried `@share-scratch`: their 572 entries split 549 sharing the feature's one copy and 23 with an `@own-scratch` of their own inside. The census reads TAGS the Gherkin way: a tag line is a line carrying nothing but tags — a mention mid-comment or mid-prose (this paragraph’s own, for instance) is no tag — the tag-block above `Feature:` inherits onto every scenario of the file, the block above a scenario is its own, and the counts above speak in ENTRIES: an outline’s three examples count once.

A 2026-08-19 audit cut ~160 that did not earn the browser; the grammar, the destination refusals, the trash wording, the install fetch and the rest of that list live in the unit suites now. Four browser-only claims the first cut left unpinned (anchor jump, sidebar inner scroll, same-page never-inside-itself, a preview's height after a late picture) are back. The second doorbell (2026-08-31) is the latest movement in both directions, and it moved a whole FILE as well as its scenarios. `the_feed_shows_its_mutes.feature` is `the_feed_opens_its_config.feature` now and lost half of itself: four of its eight scenarios went with the mute list the drawer's foot used to name, and a fifth — the one pinning what a config that muted nobody said — is a knobs scenario under a new title, since the `kolu` node in `_olai/Settings.olai` keeps the watch knobs and a conversation's wake FILTER FILE is the silence control. What the renamed file still holds is the WRENCH and its four states, which is the whole of what the foot is about once the mutes line is gone. Coming the other way, `the_doorbell_rings.feature` arrived carrying ONE scenario, which is all the doorbell earns here: what a filter file claims, what a wake MEANS and what the sentence says are pure functions over a parsed vault (`olai-plugin-kolu`'s `doorbell.test.ts`) and the three delivery arms run through a real chat against a real subprocess agent (`olai-plugin-chat`'s `deliveries.test.ts`), so what is left for a browser is the mechanics alone — a sentence nobody typed landing in the transcript, wearing a face that is not the person's, without the composer they were half way through typing in moving under them. Net: one feature more than before, and the census above counts both.

```
packages/tests/
├── cucumber.js              # the `ui` profile, its env knobs, and the two
│                           #   globs: this package's features and steps, and
│                           #   `../plugins/*/e2e/`
├── features/                # Gherkin — what the APP promises, where no one
│                           #   row does (a row's own are in the row)
├── step_definitions/        # ... and the steps that drive the app itself: the
│                           #   tab, the wire, the plugin roster, the probes
├── support/
│   ├── world.ts             # OlaiWorld: page, the SHARED locators, the waits
│   ├── runner.ts            # the cucumber door — one copy registers every
│                           #   step, wherever the step file lives
│   ├── playwright.ts        # ... and the browser's, types only, so the Nix
│                           #   pin stays in one manifest
│   ├── testids.ts           # the registry's combined table, handed on because
│                           #   a plugin may not import the registry
│   ├── storage_keys.ts      # two rows' preference keys, for the panel that
│                           #   sets them and does not own them
│   ├── preferences.ts       # opening that panel, and reading one row of it —
│                           #   three rows' steps do all three
│   ├── manifest.ts          # the install manifest, parsed — two rows' steps
│   ├── hooks.ts             # browser + a server per corpus copy (and per scratch copy)
│   ├── reaper.ts            # process-group kill; SIGINT/SIGTERM of cucumber takes the servers with it
│   ├── scratch.ts           # @share-scratch / @own-scratch, restore, the leftover refusal
│   ├── solid_diagnostics.ts # Solid's findings off the page, the judge's verdict
│                           #   per scenario, and the served client's check
│   ├── settling.ts          # the client's own count of the keys it has not
│                           #   finished with — the ONE wait after a key (see
│                           #   "Waiting", below)
│   ├── caret.ts             # what is left of the per-key receipts: the
│                           #   click-away's, and the two reads that were
│                           #   never waits
│   ├── said.ts              # what the page said about a write, wherever it says it
│   ├── probe.ts             # what SURVIVED a gesture: a serial on every element of
│                           #   a region and a watch over it, so a scenario can say the
│                           #   column held still rather than that it ended up drawing
│                           #   the same markup
│   ├── mcp.ts               # an MCP client, for the agent olai did not start
│   ├── ndjson.ts            # line-delimited JSON off a pipe — one copy, shared
│                           #   by that client and every fake below
│   └── scripted.ts          # ... and the write half: the JSON-RPC envelope, the
│                           #   requests a fake is waiting on, and the hold
│                           #   protocol — shared by every engine's fake
├── agent/                   # the engine-agnostic ACP scripted-agent core
│                           #   (`scripted-acp.ts`, which takes an engine's tool
│                           #   vocabulary and flavour) plus the shared bits a
│                           #   fake builds on — `command.ts`, `session-store.ts`,
│                           #   `native-activity.ts`. Each engine's own fake
│                           #   lives in that engine's plugin, at
│                           #   packages/plugins/<engine>/e2e/fake/, and the
│                           #   harness reaches them through @olai/bundle/e2e-fakes
├── bin/broken-git/git       # a `git` that is found and fails, for @git:broken
├── tasks.ts                 # what the PINNED ADAPTER says about a background
│                            #   task — a driver, not a lane: it needs a real
│                            #   agent, which is the point of it
├── panel-live.ts            # ... and what the PANEL does with it: the same
│                            #   real agent, driven through a real browser.
│                            #   The driver a pin bump is not finished without
└── fixtures/                # the served directories (see fixtures/README.md)
```

## Running

```bash
odu ci run                    # full CI; E2E borrows up to nine execution slots
just e2e                      # the whole E2E suite on this machine, on the development build
just e2e-shipped              # the @shipped-build scenarios on the shipped build
just e2e-fast-remote          # only E2E through this tree's pinned Odu
```

`just e2e` and `just e2e-shipped` are the legs `just check` runs. `just e2e` runs every feature against `.#olai-solid-dev` — `.#olai` with a client built on Solid's development runtime, with names kept — and judges Solid's diagnostics per scenario (see *Solid's diagnostics* below). `just e2e-shipped` runs the scenarios tagged `@shipped-build` against `.#olai`, the minified production client a user runs, with no retry. Both are parallel by default, sized to the machine — see `CUCUMBER_PARALLEL` below. To iterate faster, run the suite yourself inside the e2e dev shell (which is the default shell plus Playwright's browsers):

`odu ci run` is the one full-CI command: it expands `just check`, fans the platform legs out to the configured SSH/Nix machines, posts the stable logical contexts to GitHub, and opportunistically borrows up to nine free slots for `e2e` — one per fleet host. Nine is a ceiling, not a fleet reservation. If only three slots are available, Odu tells Cucumber to run three complete, non-overlapping slices; a one-slot run is the whole suite. Every leased lane immediately dispatches its own `install` prerequisite in parallel; Odu reports the burst copies as nodes such as `e2e[2-of-3]::install`, so a slow shard start is visible instead of being charged to E2E. The logical E2E duration is the slowest slice's execution time. The ordinary platform lease remains held for the CI run, while each extra E2E lease is released as its slice finishes. `just e2e-fast-remote` is only a thin pinned-Odu spelling of `odu ci run e2e --platform x86_64-linux`; it contains no SSH scheduler of its own. It has a 10-minute wall-clock backstop (`ODU_E2E_REMOTE_TIMEOUT` to override) and interrupts Odu cleanly before forcing termination.

```bash
export OLAI_BIN="$(nix build .#olai-solid-dev --no-link --print-out-paths)/bin/olai"
export OLAI_E2E_SOLID=development
nix develop .#e2e -c bash
cd packages/tests

bun run test                                     # everything
bun run test ../plugins/outlines/e2e/features/see_the_outline.feature     # one feature
bun run test ../plugins/outlines/e2e/features/see_the_outline.feature:45  # one scenario
```

While changing the server or the client, point `OLAI_BIN` at a small generated script that runs the working tree instead of rebuilding with Nix each time:

```bash
just build-client
export OLAI_BIN="$(just dev-bin)"
```

`just dev-bin` writes `.olai-dev/bin` inside THIS worktree. `/tmp/olai-dev` is a path every checkout shares, and two e2e lanes used to drive one tree through it. The dev binary sources the plugin-env snippet produced by `.#plugin-env` — the same `export VAR="${VAR-default}"` lines the dev shell uses — so which odu the server resolves is the build's pin on both shapes; the harness cannot tell the difference. It defaults `OLAI_DIST_DIR` to this worktree's `packages/web/dist` (an explicit environment override wins), so a client change needs the `just build-client` first; that client is built on Solid's development runtime, so it hands its diagnostics to the judge and `OLAI_E2E_SOLID=development` is the check that matches it. `just e2e` and `just e2e-shipped` always use a nix-built binary.

Bun hosts the runner. Bun executes `.ts` directly, so there is no tsx, no ts-node and no build step between a step definition and the browser — which is also why the dev shell needs no node. JSX is the one exception, and it is a loader rather than a build: `bunfig.toml` in this directory preloads `scripts/solid-jsx-preload.ts`, which puts Solid's compiler in front of Bun's own. Bun's JSX emits an import of `@solidjs/web/jsx-dev-runtime`, a module Solid 2 does not publish, so the first step file to reach a `.tsx` used to kill the whole run before its first scenario (`SyntaxError: Export named 'jsxDEV' not found in module '…/@solidjs/web/dist/web.dev.js'`). The preload compiles for whichever Solid build the resolver hands the process — the server one here — and cucumber forks each parallel worker with this directory as its cwd, so every worker reads the same `bunfig.toml` and loads the same loader. It is the client build's own compile step, shared rather than copied (`packages/web/src/solid-jsx.ts`).

It hosts it because the `test` script names cucumber's entry file (`bun ./node_modules/@cucumber/cucumber/bin/cucumber.js`) rather than the `cucumber-js` bin. The bin is a shebang file that says `#!/usr/bin/env node`, and `bun run` executes a package script's argv rather than interpreting it — so the shebang is resolved against PATH. Bun supplies a `node`-to-bun shim there, but only when the host has no node of its own; a machine that has one hands the suite to it, and `nix develop` appends the host's PATH rather than replacing it, so being inside `.#e2e` does not save you. The symptom was the whole suite dying before its first scenario with `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`: node refusing the raw-TypeScript `@kolu/*` sources. `runner.test.ts` pins the spelling.

### Solid's diagnostics

Every scenario is judged on what Solid's development runtime reported while it ran, whatever `OLAI_E2E_SOLID` says: a production client reports nothing, so on it the judge hears nothing. The development client hands Solid's diagnostics channel to the page (`packages/web/src/client/solid-diagnostics.dev.ts`); an init script in `support/solid_diagnostics.ts` subscribes to it before any app code runs and sends each finding, with the step it arrived in, to the worker. After the scenario, any finding the allowance ledger (`packages/web/src/solid-diagnostics.ts`, the one ledger the unit tests' judge reads too) does not name fails it, with the code, place, owner path and stack of each. A ledger row is a third-party finding named by its owner path and upstream issue; nothing else passes.

`OLAI_E2E_SOLID` is the one thing the variable decides: before the first step each scenario checks the client it was served — under `development` the page's scripts must hand diagnostics over, under `production` they must not — so a run on the wrong binary fails at once instead of passing silently. Unset, that check is skipped. `OLAI_E2E_SOLID_FINDINGS=<file>` appends every finding of a run to a file as JSON lines, for reading a whole run by the place that raised each.

## Environment

Which server the suite drives is two decisions, not one — **who owns the process** and **where it is** — so it is two variables. Set exactly one of them; setting both, or neither, fails at `BeforeAll` and says which to pick.

| variable | meaning |
|---|---|
| `OLAI_BIN` | Path to the `olai` executable. The harness **spawns** one server per corpus as `<bin> web <dir> --host 127.0.0.1` — no `--port`, so the process default of 0 lets the OS pick, pointed at this worker's own copy of that corpus, see below — and waits for the `url=` field of its `serving` line on stdout, decoded with `@olai/log`'s own `findLogfmt` rather than a regex of ours. This is what `just e2e` sets. |
| `OLAI_URL` | Base URL of a server you are **already running**, reused as it is. No spawning, so no per-corpus servers — see `OLAI_CORPUS`. |
| `OLAI_CORPUS` | Only read with `OLAI_URL`: which fixture corpus that one server is serving (default `good`). A scenario needing a different one fails immediately, with the command to run instead — better than quietly asserting against the wrong outlines. |
| `HEADLESS` | `false` opens a visible browser. Anything else (or unset) is headless. |
| `OLAI_TEST_VERBOSE` | Stream the server child's stdout/stderr into the test output. |
| `OLAI_TEST_SLOW` | The multiplier Chromium slows this scenario's RENDERER by (`Emulation.setCPUThrottlingRate`). Unset, or `1`, is a browser nobody touched and no CDP session at all. It is how a race only a loaded box loses is reproduced on a quiet one — see *Making it flake on purpose*. |
| `CUCUMBER_TAGS` | Replaces the default tag filter (`not @skip`). `CUCUMBER_TAGS='@corpus:tangled'` runs only the tangled-corpus scenarios. |
| `CUCUMBER_PARALLEL` | Worker count. Unset, the suite sizes itself to the machine (`os.availableParallelism() - 1`, floored at 1, capped at 4; from 20 cores up it is one worker per four cores instead, at most 8) so a laptop and a CI box both run parallel by default without a flag. Set it to override, including `=1` for a serial run. |
| `CUCUMBER_RETRY` | Scenario retry budget. Default 0 — a local run should show a real failure the first time. `just e2e-shipped` sets 0 explicitly. |
| `OLAI_E2E_SOLID` | `development`, `production` or unset. Which Solid build the served client must carry, checked before each scenario; unset skips the check. The judge runs either way. The recipes set it. |
| `OLAI_E2E_SOLID_FINDINGS` | A file every Solid finding of the run is appended to, one JSON line each with its scenario. Unset, nothing is written. |
| `CUCUMBER_SHARD` | Cucumber's native one-based `<index>/<total>` scenario shard. The `e2e` leg (`scripts/e2e.sh`) derives it from Odu's zero-based `ODU_SHARD_INDEX` and actual `ODU_SHARD_TOTAL`; ordinary `just e2e` runs leave it unset. |

Playwright's browsers come from the Nix store via `PLAYWRIGHT_BROWSERS_PATH`, which `.#e2e` sets. The npm `playwright` version is pinned to the Nix `playwright-driver`'s (1.64.1) because the driver refuses a browser build it was not compiled against; the two move together or not at all.

## Watching it happen

```bash
nix develop .#e2e -c bash
cd packages/tests
HEADLESS=false bun run test ../plugins/outlines/e2e/features/see_the_outline.feature:45
```

`HEADLESS=false` shows the browser; a `:<line>` suffix on the feature path runs the one scenario starting at that line, so the window is not a blur of forty others. For a step-through, add `PWDEBUG=1` — Playwright's inspector pauses before every action.

A failing scenario writes `reports/screenshots/<worker>-<scenario-name>.png` whether or not you were watching. The worker prefix keeps parallel screenshots from colliding.

## Showing it to a person

```bash
nix run github:juspay/saatchi
```

Lane evidence is [saatchi](https://github.com/juspay/saatchi): a throwaway `.saatchi/evidence.ts` section, photographed against the app the `serve` recipe starts. The adapter and fixtures live in `.saatchi/` at the repo root. Shots land in `.saatchi/shots/` and go on the PR body, never in git. `just e2e` never runs this. The promises live in the features; this is what a person looks at.

## Showing what the TOOL surface answers

```bash
just build-client
nix develop -c bash
cd packages/tests
bash reads.sh
```

`reads.ts` / `reads.sh` are a driver here and are not part of the suite either. `wire.ts` counts bytes because what it is showing is a COST. What a tool surface has to show is neither a look nor a cost: the claim is "this question is one call now", and the only honest exhibit is the call and the answer printed beside it. So this connects to `/mcp` exactly as a `.mcp.json` client does, runs a scripted read session, and prints every request and every answer — the refusals included, since a refusal is an answer here and its `kind` travelling as data is half of what the surface promises.

It needs no browser and no `.#e2e` shell. The CLIENT is the suite's own (`support/mcp.ts`, the one the `an_external_agent` scenarios drive), so there is one hand-rolled JSON-RPC client in this package rather than two that could come to speak different protocols. The VAULT is written by the script rather than taken from `fixtures/`, because the session's subject is the SHAPE of a directory — an outline with more than one top-level root, notes under some of the tasks, a second outline to be a typo's near miss, one file that does not parse — and a fixture shared with the suite would drift away from the exhibit the moment a scenario needed a row.

`BASE=` runs it against a server you are already running, in which case the vault is whatever that server is serving.


## Showing what the ADAPTER says about a background task

```bash
nix develop -c bash
cd packages/tests
bash tasks.sh                  # a Monitor that ticks and ends
KIND=bash bash tasks.sh        # a background shell that exits 3
KIND=agent bash tasks.sh       # an async Agent; a forwarded task-notification prints
KIND=resume bash tasks.sh      # send the same subagent more work
AIR=1 bash tasks.sh            # AIR v1 native subagents and async tasks
RAW=1 bash tasks.sh            # include the forwarded SDK messages
AGENT=/path/to/claude-agent-acp bash tasks.sh  # select a different adapter
CLAUDE=/path/to/claude bash tasks.sh           # the Claude Code it drives (required)
```

`tasks.ts` / `tasks.sh` are the fourth driver here and the only one that talks to no olai at all: it drives the PINNED ADAPTER directly, arms one real background task, and prints what reaches an ACP client beside what the CLI underneath it actually sent.

`AIR=1` adds `jetbrains.air = { version: 1, capabilities: ["nativeSubagentSessions", "asyncTasks"] }` to both `initialize.clientCapabilities._meta` and `session/new._meta`. The initialize capability is required since 0.73.0: session metadata alone produces no AIR events. Each of the five AIR task/subagent notification kinds prints its full parameters on a separate `AIR` timeline line, beside the existing `ACP` tool-call lines and their `backgroundTask` patch stamps. Omit `AIR` to measure the ordinary client. `tasks.sh` builds `.#claude-agent` unless `AGENT` names an executable.

It exists because `chat-background-tasks-visible` rests on two claims about somebody else's process, and both are the kind a later reader re-decides by assuming. The first is that the adapter as released completes such a call at LAUNCH, which is why olai patches its pin (`@kolu/acp-claude`'s `adapter/patches/README.md`) and which stops being true the day upstream lands its own fix — the timeline is where that shows up. The second is that the task's own EVENTS are on no wire underneath: a monitor's every line reaches the model and the task's output file and no SDK message carries one, so the panel draws the task's life rather than its events. The driver CHECKS that rather than asserting it — a harness frame carrying the monitor's output prints a line saying so, and the day one does, that line is how anybody finds out. The model's own frames are excluded from that check on purpose: the agent is woken per event and says *tick-1 received*, which is the agent's prose and not the task's stream.

It needs a real, authenticated `claude`, so it is a thing a person runs and never a lane — the promises live in `packages/plugins/chat/e2e/features/the_agent.feature` and in the unit tests, driven by the scripted agent's `watch` verb. `tasks.sh` takes it from `CLAUDE` and stops at once with one sentence when that is unset; `tasks.ts` needs `CLAUDE_CODE_EXECUTABLE` set when it is started directly.

## Driving the panel against the agent olai actually ships

```bash
just build-client
nix develop .#e2e -c bash
cd packages/tests
bash panel-live.sh
```

`panel-live.ts` / `panel-live.sh` are the fifth driver, and the one a PIN BUMP is not finished without. Both it and `node-live.sh` take the Claude Code to drive from `CLAUDE` and stop at once with one sentence when it is unset — nothing is taken off `PATH`. `tasks.ts` above drives the adapter with no olai in it because what it measures is somebody else's process; this one measures the half that answer cannot reach — what the PANEL does with what the adapter sends. It opens the app, sends real turns, and asserts the behaviours the panel is steered through: sending and its answer, the model line and the context fraction, the interrupt, the queue and the interrupt still on offer after it, cancel, a background task's clock and its death notice with the harness's own word on it, a subagent's rail and the shelf its calls are read in, and the list of stored conversations.

The driver presses the sidebar's **New chat** `+`, takes the default place in the palette, chooses Claude and sends the first message to start a session. Its final stored-history check starts a fresh session, waits for the session id to change, and reads the previous conversation in the node's history picker; the retired chat toggle and unassigned-list panel are no longer its entry points.

The reason it exists rather than being a scenario is the same reason `tasks.ts` does, one layer up: every scenario in `features/` drives a SCRIPTED agent, because a turn has to be deterministic before it can be asserted — and the cost of that discipline is that no scenario has ever seen the real adapter. A pin bump is exactly when that bill comes due, and this is what pays it.

THE ORDER: the interrupt, then a queued message, then the interrupt still on offer. Earlier adapters could not settle a steered turn in a session that had queued a message or armed a `Monitor`; on the pinned adapter no try hung, and the [steering-history table](https://github.com/juspay/kolu/blob/master/packages/acp-claude/adapter/patches/README.md#steering-history-measurements) has the measurements. The driver keeps this order so its claim after the queue is made in a session that has really queued.

## Measuring what a session costs the wire

```bash
just build-client
nix develop .#e2e -c bash
cd packages/tests
LABEL=after bash wire.sh
```

`wire.ts` / `wire.sh` are not part of the suite, never run by `just e2e` — they answer the question a screenshot cannot: how many bytes a session cost, and down which of the two wires. It opens the app, opens a saved page of a megabyte, rewrites it three times while it is on screen and then opens a note, counting every websocket frame the tab was delivered and every byte fetched off `/media/`.

That is `SESSION=preview`, the first of FOUR. `SESSION=pages` walks an ordinary reading session over a generated vault, which is how `vault-in-browser`'s trade — a small first frame against a round trip per navigation — landed as a number. `SESSION=filter` counts ASKS rather than bytes: it opens a narrowed outline over a 90,000-node vault, picks thirty rows and ticks them off, and reports how many times the page asked the matcher what its filter selects. That third one is the instrument `reactivity-after-the-flip` §3.5 was measured with, and it is what said the coalescing that finding asked for could not help — the ask was already one per published revision, and this gesture's revisions are a procedure round trip apart (the edits go out one at a time through the editor's queue), which is further apart than any window the filter could honestly hold. It is then the ACCEPTANCE TEST for the fix that did work ([brainstorming/filter-rides-the-page.md](https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/filter-rides-the-page.md)): the narrowing is a stream over the page now, so the gesture costs the matcher nothing at all. The counter knows BOTH spellings of the ask — the old `search.matching` procedure and the new `narrowing` subscribe — because `ROOT=` is the whole point of the driver and the two worktrees it measures are on either side of that change.

`SESSION=chat` is the FOURTH, and it counts a second number the other three do
not: **frames** as well as bytes. It asks the scripted agent for a
five-paragraph answer — 3,180 bytes, 634 chunks of five characters, the shape a
model's own tokens arrive in — and reports what one turn cost. Two things make
it a different instrument from the three above rather than a fourth session of
the same one.

The first is that it needs an AGENT, and it is the only session that does:

```bash
AGENT=$PWD/../plugins/claude/e2e/fake/claude-agent-acp \
CLAUDE=$PWD/../plugins/claude/e2e/fake/claude SESSION=chat bash wire.sh
```

`support/serve.sh` wires `AGENT` through as the served server's
`KOLU_ACP_AGENT` and `CLAUDE` as its `OLAI_CLAUDE` — the `claude` that adapter
drives, and the scripted adapter refuses to start without one, as the shipped
adapter does. The script also pins every engine's own override and the downloads
index empty, so which agents the driver finds is a property of the driver and
never of the laptop it runs on. Without an agent the panel comes up with none to
send to, and the driver says so and stops rather than waiting out a timeout on
an attribute.

The second is `DELAY=`, and it is the whole reason the session exists in this
shape. `transcript-stream-quadratic` is TWO defects, and only one of them is
bytes: a subscription whose transport acknowledges each frame carries one
publish per round trip, so the cost of a streamed answer is chunks × RTT and
does not move when the link gets fatter. None of that is visible on a loopback
socket, where a round trip is a hundred microseconds — which is exactly why it
shipped. `DELAY=125` puts a relay in front of the server that holds every chunk
for that many milliseconds in each direction (`delay.ts`), so a round trip
through it costs twice that and the numbers on the other side are the numbers a
reader in another country gets:

```bash
AGENT=$PWD/../plugins/claude/e2e/fake/claude-agent-acp \
CLAUDE=$PWD/../plugins/claude/e2e/fake/claude SESSION=chat DELAY=125 bash wire.sh
```

The session asks the agent twice — once paced the way a model paces its tokens
(`stream slow`), once as fast as the pipe will take them — and each mark reports
three times as well as the counts: when the AGENT finished (the panel's own cell
going idle, which is not queued behind the answer), when the ANSWER finished
arriving, and the gap between them. On loopback those two are the same instant.
On a link with distance in it they are not, and that gap is what a reader
experiences as an answer being typed out that was finished a minute ago.

`ROOT=` is the knob it exists for: the driver imports nothing of olai, so pointing it at a second worktree measures THAT branch's server through the same session, and the two numbers are comparable. That is how `preview-body-not-shipped`'s were taken — a previewed page's body used to cross the socket as well as the route, so the same session read 3.9 MB on the socket before and about 50 kB after (which is the note, and only the note).

## Photographing a window the wire is allowed to open

```bash
just build-client
nix develop .#e2e -c bash
cd packages/tests
SHOTS=/tmp/shots bash skew.sh
ROOT=/path/to/another/worktree LABEL=before SHOTS=/tmp/shots bash skew.sh
```

`skew.ts` / `skew.sh` are a driver, and not part of the suite either. The other drivers drive a wire behaving exactly as it does for everybody — `wire.ts` counts a COST, `reads.ts` prints what a tool surface ANSWERS. This one is about a wire behaving in one of the two ways it is ALLOWED to and normally does not: the `manifest` cell and the `heads` collection are two members on two channels, and the server declines to promise an order between them ([`@olai/server`'s `runtime.ts`](../server/src/runtime.ts), where a revision is published — "a reader tolerates the skew either way"). A reader that tolerates only one of the two is wrong in a window nobody can photograph by waiting for it, because the order that exposes it is the one the server happens not to produce.

So one frame is HELD, and nothing else is touched: the server is a real `olai web` over a real directory that really does not parse, so the manifest cell really does say `null`; the SECOND frame of `surface/vault/manifest/get` — the `{}` that says the set finally loaded — is held for `HOLD_MS` by a Playwright `routeWebSocket`, and the heads of that same revision pass through untouched. Every frame the driver holds or passes is announced on stdout with a clock beside it, so the transcript says what was interfered with rather than asking anybody to take it on trust. Three shots: the boot over a set that never validated, THE WINDOW (`WINDOW_MS` after the files are repaired on disk, that revision's heads already here and the cell's `{}` still held), and the same page once the frame is let through, which is the control.

`ROOT=` is the knob it exists for, exactly as `wire.ts` has one: the driver imports no olai package, so pointing it at a second worktree photographs THAT branch's client through the same frames, and the two runs are of the same window. That is how `manifest-fold-skew`'s before and after were taken — one run drawing the error report over a directory the tab was holding, one drawing the directory, at the same instant of the same held frame.

The vault is the driver's own, both states of it, for `reads.ts`'s reason one section up: the exhibit is the TRANSITION between a refused set and a repaired one, and a corpus shared with the suite would drift away from it the moment a scenario needed a row. The refused state is a MEANING error and not a syntax one, which is load-bearing — a file that will not PARSE keeps its key and carries its errors (`Head.broken`), so that set still validates and its heads still travel; a row hanging off a parent nothing declares is what leaves the store with no snapshot at all. It is seeded by `bash skew.sh`'s own `--seed` pass, before the server starts, because an empty directory is a valid set and would boot to a directory rather than to the `null` the window opens out of.

What the BEHAVIOUR is held by is not here: [`directory.browsertest.ts`](../web/src/client/directory.browsertest.ts) orders the two arrivals deterministically and [`runtime.test.ts`](../server/src/runtime.test.ts) pins the fact the browser's rule rests on. This is the picture, and a picture is all it is.

## Making it flake on purpose

```bash
export OLAI_BIN="$(nix build .#olai --no-link --print-out-paths)/bin/olai"
nix develop .#e2e -c bash
cd packages/tests
RUNS=20 BUSY=48 sh underload.sh     # one suite, the box pinned
RUNS=6  SUITES=5 sh underload.sh    # five suites at once, as a shared box is
```

`underload.sh` / `underload.ts` are NOT part of the suite either. They exist because the failures this section is about are one scenario in six hundred, never the same one twice — so the fact worth having is a CENSUS over thirty runs and not a log of one, and `underload.ts` reads the cucumber message streams back into exactly that: which scenarios went, how often, on which step, and what each said.

**The two knobs are two different questions, and mixing them answers neither.** `BUSY` pins the cores and leaves this the only suite on the box, so whatever fails under it failed on LOAD. `SUITES` starts several at once, which is what a box shared between worktrees actually looks like, and is the only way to reach the failures that need a STRANGER on the machine rather than a slow one — the shared-port collisions this suite used to have were found that way and nothing else would have found them.

```bash
OLAI_TEST_SLOW=20 bun run test packages/plugins/outlines/e2e/features/zoom_and_navigate.feature:113
```

**And a third question, which neither of those can ask: what does the PAGE lose when the page is slow?** `OLAI_TEST_SLOW` is Chromium's own CPU throttle, and it slows the renderer alone — the server, the harness and the wire keep full speed. That is what makes it a load *simulator* rather than a load test, and it is exactly the right instrument for a race between what the page does and what the page is asked about, because it widens that window and nothing else. It is also the only one of the three a REVIEWER can re-run: `BUSY=48` needs a box to spare and thirty runs to say anything, while the scroll-restore race this arrived with went 1/30 green at `=20` and 30/30 green after the fix, on the same laptop, in a quarter of an hour each way. A number a reviewer can reproduce is worth more than a number they have to believe.

**And the hold that outlasts a connection check, without waiting for one.** A scenario that holds a tab's socket can run the tab's clock ahead instead of waiting out the check: `this browser tab's clock can be run ahead`, before the first page opens, puts the page's timers on Playwright's clock (still at real speed), and `the tab's connection check comes due` runs it one check interval ahead, waits until the route has seen the tab's next `system/live` request and its answer, then runs it past the check's deadline. Both numbers are the framework's own (`DEFAULT_HEARTBEAT_INTERVAL_MS`, `DEFAULT_HEARTBEAT_TIMEOUT_MS`). Under a hold of updates the check is answered and nothing happens; under a silent socket the tab replaces it, and `the tab replaces its silent socket` waits for that from the route's side. `draft_handoff.feature` uses both, in about a second of real time each: under a hold of updates the save waiting for its answer is answered on the same socket; under a silent socket the save is cut by the reconnect, and the page makes it again, with the same press, on the new one.

## Fixture corpora

Scenarios do not build their own outlines: they name a directory. A feature (or a scenario) carries a `@corpus:<name>` tag naming a directory under `fixtures/`, and `hooks.ts` starts a server on a copy of it the first time some scenario asks — then keeps it for the rest of the run. Untagged scenarios get `@corpus:good`.

That is why a server-per-corpus exists rather than a server-per-scenario: a server that has loaded a broken set cannot also serve a good one, and spawning one process per scenario would cost more than the assertions do. See `fixtures/README.md` for what each corpus contains and why.

A COPY, and one per worker, because `--parallel` is one process per worker: four workers asking for `good` are four olai, and olai enforces one per directory (`packages/server/src/lock.ts` — a second one over the same files refuses to boot, naming the first). So each worker serves `<its temp root>/<corpus>/served`, made on first ask and thrown away with the worker. Nothing about a scenario changes: the corpus is still shared by every scenario THAT worker runs, which is why writing to it still needs `@scratch:`.

**And the run asserts it afterwards.** Copies and `world.scratch()` make writing into the repository's own `fixtures/` hard, not impossible — a step that joins a raw path would still do it, silently, leaving the next run to read a changed baseline. So `hooks.ts` reads `git status --porcelain` over `fixtures/` before the run and again after it, and fails the run if they differ. Two readings rather than one clean-tree check: somebody ADDING a fixture has uncommitted work there and their run must not fail for it; what may not happen is a change across the run.

**`@scratch:<name>`** is the exception, and the live store is what asks for it. Those scenarios EDIT the served files while the server is watching them, so they get a temp copy of the named corpus that they may write to. By default that copy — and the server watching it — is private to the scenario and thrown away with it. A `@corpus:` server could not survive the edit (the next scenario would inherit it) and neither could the repository (the fixtures are tracked). `world.writeServed` refuses to write anywhere else, so "a scenario scribbled on the fixtures" is not a thing that can happen quietly.

**`@share-scratch`** is how a feature shares one copy and one server, per worker. Put it at the top of the feature; every `@scratch:` scenario in that file on this worker reuses the same process. Sharing never crosses workers: four workers running the same feature are still four olai, for the same lock as the corpus servers. After each sharing scenario the harness drains in-flight writes, puts the fixture back under the still-running server, and asks it to re-read (`POST /olai/resync`). Closing the tab can still have a write in flight (a blur commit, a last key still staging); restoring under that write left `.olai-<pid>-<n>.tmp` on the tree. The POST waits for those writes to finish (`Ops.idle`) before it probes, After drains then restores then probes again, and overlapping writers can share because the next scenario starts from the original corpus, not from the last one's leftovers. A restore that does not put the tree back fails naming the scenario and the files — never a silent flake. Bytes put back are not enough on their own: the store's cheap look is entitled to see nothing in a same-length rewrite that landed in the same second (`@olai/store`'s probe), which is exactly the shape a restore has. So the POST asks the store for its other freshness class — `refresh("verified")`, "a look you may believe against a tree something outside this process rewrote" — and what that costs the store is the store's business rather than the harness's; the POST does not return until idle, then published. A worker drops a feature's shared server once a sharing scenario from another feature starts there — cucumber deals scenarios out in feature order, so the old one has nothing left to serve; holding them all to the end kept ~160 olai alive (42 GB) on an unsharded run. AfterAll kills each server's process group (the olai and the ACP agent it spawned) and closes the pipes before the browser, so a leftover child cannot keep the worker alive past the cucumber summary.

**`@own-scratch`** on a scenario inside a sharing feature keeps a private copy, for the things restore cannot make true: a server restart, conversation state (chat lives in the process and in XDG), `@git` / `@kolu` / `@agent-stored`. It is refused without `@share-scratch`, because a tag that does nothing is how an author thinks they opted out and did not. Chat features stay private regardless of files.

**`@git:repo`** rides on top of `@scratch:`: the scratch copy becomes a git
repository with the prepared fixtures already committed. Every harness serve
uses the schema's `commit: manual` default unless an explicit policy fixture
says otherwise. Ordinary writes therefore appear in the ledger and never make
an automatic commit. `@git:none` and `@git:broken` select repository conditions,
not commit policy. `@policy:git.commit=off` exercises the disabled ledger.

The fixture pins `olai.log-format: logfmt` before boot so readiness has one
parseable format, even when the copied vault authored `pretty`. Other authored
fixture leaves keep their values. An exact `@rows:` selection retains default
reader rows. File `on` on reader owners is ignored; scenarios needing their
absence stop them through the panel.

A `@scratch:` scenario may also RESTART its server, which nothing else in the suite may do — a `@corpus:` server is running for every other scenario in the run, and a `@share-scratch` server is running for every other scenario in that feature on this worker, and `hooks.ts` refuses both rather than trusting the tag (the restarting scenario wants `@own-scratch`). That is what lets a feature ask the one question no other scenario could: what does an open page do when the process behind it is replaced? The restart comes back on the SAME port, because the page is already pointed at it — `startOwnServer` binds the exact port and fails loudly if the address it got back is a different one, so a port stolen in between reads as itself instead of as a mysteriously dead page.

**The first bind asks the OS.** No `--port` means the process default of 0, so two worktrees cannot pick the same number and cannot squat production. A restart still has to come back on the address the page is pointed at. `holdPort` keeps that socket across the kill; it is released before the replacement listens, so the remaining window is a `listen(0)` elsewhere on the box racing into the same ephemeral port — a hard scenario failure, no retry. The suite used to claim a band below the kernel's ephemeral range so that race was impossible; a worker id is unique inside ONE run and says nothing about the run beside it, so two worktrees both numbered their workers from zero and both scanned from 20000 — which is how one e2e lane dialed another's server, and is why the band went.

## Git and the fixture's repository

`@git:<repo|none|broken>` selects a real repository, no repository, or a git
executable that refuses requests with its own words. All use manual commit
policy unless the scenario authors another value. `packages/plugins/git/e2e/features/git_state.feature`
checks these states and the one Commit indicator that reports them.

Like `@kolu` and `@agent-stored`, it needs `@scratch:<corpus>` — what a server commits to is decided when it is started, and a `@corpus:` server is running for every other scenario in the run. The `Before` hook says so by name.

One of those scenarios goes the whole way rather than reading chrome: it asks the agent for a write under a broken git and opens the tool call's detail, which is the op's own reply as the reader gets it. That is the only assertion in the suite that follows one field (`Applied.why`) from the ops layer, through the internal MCP server and the transcript, onto a screen.

## What crossed the socket, as against what the page drew

**`@wire`** keeps every websocket frame of the scenario's life, in both directions, so a step can say what the server chose to send this reader — `the websocket carried "…"` and its negative — and what this tab ASKED FOR. Nothing else in the suite can answer either: `world.requests` is what the page FETCHED, and the surface's traffic makes no requests at all. Every procedure call and every subscription this client opens is a frame on that one socket (`@kolu/surface`'s links).

It is a tag rather than the default because unlike the request and error recorders it retains PAYLOADS — a transcript's token-by-token deltas, a document's whole body. A scenario that forgets it does not quietly pass a negative over an empty list: `world.socketCarried` throws, the way `world.requestsWatched` does for the same class of mistake. It also throws on a probe string carrying a character the framing escapes, since the frames are raw and such a probe would be absent whether or not the body was sent.

**What the server SENT.** Two scenarios are the halves of one rule (`html_previews.feature`): a previewed `.html`'s body must never cross the socket — the frame fetches the file over HTTP — while a `.md`'s body must, because that reader has no other way to have it.

**What the tab ASKED.** The other direction answers a claim no assertion about the DOM can make: that a gesture cost the wire nothing. A client that re-asks a question whose answer cannot have changed — a title looked up on every keystroke, a subscription re-opened on every frame that redraws the row it is about — draws exactly what a correct one draws. So those claims are counted: `I mark the wire`, the gesture, and then a step in that feature's own words (`node_context.feature`'s *the tab has asked what the armed nodes are called 0 times*, `move_to_picker.feature`'s *the tab has asked to judge this move 0 times*). Counted from a MARK, through `world.socketAskedSince`, because a count over the scenario's whole life is a count of the boot as well.

The probe those steps hold is a wire TAG — `<member>/<verb>`, which is how kolu addresses a surface member (`surfaceTag`, whose whole tag is `<prefix><member>/<verb>`; the prefix is left off, so the probe is a substring however the surface is composed). A second probe beside it narrows the same question to the ARGUMENT — a tag plus an id is *did this tab ask that member about that node* — which is what a claim about what a gesture asked ABOUT needs: a panel that opened asking about the rows the last one was showing sends the right member with the wrong argument, and the tag alone cannot tell the two apart.

And its mirror, `world.socketSaidSince`, is how a scenario says a tab STOPPED watching: a subscription nobody let go of leaves no other trace — nothing is drawn from an answer to a question nobody is asking, so the answer ARRIVING is the whole of the evidence. Both take several probes and want them all in one frame, because a field name alone is a substring of other members' frames.

**What the connection SAID about itself.** A drop is the one wire event whose claim is about the server's log rather than the page: each tab keeps a diary of its socket and posts it to the server, which logs every entry with `side=browser` beside its own `tab connected` / `tab disconnected` lines. So `features/the_link_diary.feature` stages each way a browser can see its connection drop — a man in the middle closing the socket, speaking a line the tab cannot decode or one over the frame cap, dropping every socket a second after it opens; the network going; the socket's row switched off; the heartbeat giving up on a held socket; a roster change; a restarted server — and that an ordinary tab, opened and closed, says nothing at the default level. It reads `world.serverLog` (`step_definitions/diary_steps.ts`): `the server logs "<message>" with "<k=v …>"`, and the steps that join a browser line to the server's by `tab` and `dial`. The middle is `routeWebSocket` on the socket's path, registered before the page dials, like `the wire can blink`. The diary posts on its own clock, so a post the network refused during an outage the suite staged is forgiven like the socket's own lines: the console ledger records it with its address (`world.ts`'s `consoleError`), and only a transport failure at `/olai/diary` is forgiven, never an HTTP status.

## A phone, and the two things it changes

**`@phone`** on a scenario gives it a handset context instead of a laptop one: 390×844 CSS pixels, a touch screen, no mouse. It is orthogonal to the corpus tags — a scenario carries both. `isMobile` is what makes Chromium honour the shell's `<meta name="viewport">` at all; without it the page is laid out as a very narrow desktop, which is a different thing that happens to fire the same media queries. It is not one of Playwright's `devices` presets, because those also install a Safari user agent on top of Chromium and none of these scenarios are about what the browser calls itself.

**`@zone:<IANA name>`** (`@zone:America/New_York`) runs the scenario's browser in that time zone. Without it the browser keeps the zone of the machine running the suite, which is fine for anything that asks the local day and wrong for a scenario that asserts the offset a write is stamped with — a CI box in UTC and a laptop in New York would expect two different files. Name a zone that moves its clocks, so an offset taken from today rather than from the moment shows up as a failure.

Those scenarios do two things nothing else in the suite does. They **tap** (`locator.tap()`, a real `touchstart`/`touchend` pair) rather than click, which is the only way to find out that a control a pointer can reach is reachable without one — and, for the row menu a phone opens by HOLDING a finger, they **hold** and **flick** (`world.hold()` / `world.flick()`), which Playwright has no verb for: those go in through `Input.dispatchTouchEvent` on a CDP session, so Chromium's own gesture recogniser sees the press. That is the point of the extra machinery rather than a synthetic `pointerdown` — the client's answer to a long press is only half of what happens, and the browser's own half (the `contextmenu` it raises mid-gesture, the text-selection callout with it, the click it makes up when the finger lifts) is exactly what that affordance has to coexist with. The hold is the client's `LONG_PRESS_MS` plus a margin, imported from the client for the reason every selector here is. And they **measure** when the promise is a property no attribute can carry: chrome that has to stay inside the header, a drawer that covers the outline. The rendered markdown a document draws (`document_steps.ts`, `app_steps.ts`) is the same exception — the tags are correct however badly they are set and the damage is only in the layout. An anchor jump (`sticky_header_steps.ts`, "the heading is clear of the header") is the same exception said about movement: a fragment that changes the address and scrolls nowhere leaves every attribute on the page exactly as it was, and only the heading's box says so.

The install surface — the manifest, the icons, the viewport, and WHICH of the framework's two `/sw.js` workers this origin serves — is the server's to pin (`packages/server/src/serve.test.ts`). An installer asks the process, not the page, and a browser scenario that only fetched URLs was not earning Chromium.

## The one client that is not a browser

`packages/plugins/chat/e2e/features/an_external_agent.feature` is about the tool surface a coding agent in a terminal reaches, so its steps are not a browser at all: `support/mcp.ts` POSTs JSON-RPC at that server's `/mcp` — the same URL a `.mcp.json` names. The client is hand-rolled and tiny on purpose; an MCP SDK here would be testing that SDK's framing against ours rather than ours.

The assertions afterward DO go through the browser, and that is the whole point of putting these scenarios in this suite instead of a unit test: the claim is not "the write happened" but "the page a person is looking at followed a write made by a client it has never heard of". They are `@scratch:` for the usual reason — the agent writes.

## The claim only the AGENT can make

`packages/plugins/chat/e2e/features/node_context.feature` is about a row handing the agent a node, and what has to be proved is not that a chip appeared — it is that the node reached the AGENT, in a form it can act on. No browser can say that. So the scripted agent says it: its `context` verb reads the id out of its own prompt, calls the real `outlines_read` with it over the real MCP route, and reports the title that came back. A sentence like *`order` is the node titled order the new cabinets* cannot be produced by a build where the id never left the browser.

The sentence had to be picked carefully, and a sabotage run is what said so: the chip on the sent message carries the node's TITLE too, so a step matching the bare title anywhere in the panel passed with the context stripped out of the prompt entirely. What it asserts on now is the agent's own phrasing, scoped to the answer. The same run caught an absence asserted before the thing it was about had arrived. Both are the ordinary failure of an e2e assertion — passing for a reason that is not the feature — and both are cheap to find by breaking the code on purpose and expensive to find any other way.

Two more of that shape were found by review, and both are pinned here now. A press that should stay on the page asserts the ADDRESS afterwards: "the row lit up" is also true of a row on the page a navigation just landed on, so the scenarios that mean *in place* now say which page they are still on — and the one that means *go there* was already saying it. And a PLACEMENT the agent named is its own scenario, written with `I rewrite` rather than into the fixture, because it is that scenario's subject and nobody else's: the mirror id has to arrive at the node it shows, or the reference names a row that does not exist. The scripted agent's `name <id>` verb exists for it — an id in prose, no tool call, because the id a scenario wants named is not always one a tool would accept.

## Colour, which is the one thing a step may not write down

`packages/plugins/theme/e2e/features/theming.feature` is about the named palettes, and not one of its steps names a colour. The paper is compared against ITSELF (before a pick, after a pick), against the browser chrome — the status-bar colour and the tab's own mark, both from the same table — and against what the manifest says — never against a hex, which would make the suite the place a design decision has to be changed. The default theme, the attribute, the storage key and the custom-property name are IMPORTED from the client that owns them — the same argument as `TESTID`, one level up: renaming any of them is a type error rather than a timeout, and markup added so a test can read a constant back is markup every reader ships. The only strings the feature spells are the two or three themes a scenario asks for by name, which is the scenario saying what it wants.

Two of its scenarios are about what does NOT happen. One records every request the page makes (`world.watchRequests`) and asserts a pick made none: "it works" and "it works without asking anybody" look identical on screen. The other installs a `MutationObserver` before any page script and reads `document.readyState` at the moment `data-theme` appears — `loading` is the parser still going, and it is the only evidence that a stored theme beat the first paint rather than flashing the default at everybody on every load.

Its round trip picks every row of the imported table and reads all eleven colours and the `color-scheme` back off the page, against the table and never against a hex. The picker's lines are measured rather than pictured. On a desktop screen every light swatch stands on one line, every dark one on a line below it, and the four darks a scenario names are centred under their light siblings. On a phone the light line may wrap, so what is held there is that every light swatch stands above every dark one, inside the panel and at least 44px. One scenario saves a picture of an outline in each theme (`theme-<name>.png`), once its typefaces have loaded, and one of the picker (`theme-picker.png`); the phone scenario saves the picker at that size (`theme-picker-phone.png`). All go through `support/screenshot.ts`, the same code as `I save a screenshot as`, which waits until no CSS transition is in flight before it takes a picture: evidence for a person to judge, asserting nothing about colour.

Its last scenario opens a SECOND page in the same context, which is what makes it a second tab of the same browser rather than a second browser: one origin, one `localStorage`, and a `storage` event fired in every document of it except the one that wrote. The second tab is left open on purpose — a preference that only crossed once the other tab was gone would pass a scenario that closed it.

The chips themselves are a ROW of the preferences panel (`packages/plugins/preferences/e2e/features/preferences.feature`), so every scenario here opens that panel to reach one — `showPreferences` in `preferences_steps.ts` is shared for exactly that. What the retired header pill promised, and what the theming feature still asserts under a new name, is that something NAMES the theme in force: it is the name beside the Theme row's label now (`prefs-value`). Mutation-tested both times — hard-coding the name to "chalk" passed every theming scenario until a step asked.

`packages/plugins/preferences/e2e/features/preferences.feature` carries the same second-tab scenario for the OTHER preference, and it is worth its own sentence because a reload cannot ask the question: deleting `followDonePrefs()` outright passes every other Done scenario in the file, and fails this one. Done is the setting with TWO homes — the panel row stores the reader's default (`olai.done.hidden`), and each outline's flip beside its own filter stores its out-vote (`olai.done.overrides`) — and the scenarios fence both: the default's stored row, the map holding BOTH words (a page can out-vote a shown default), each page keeping its own pick (two and a split, both fences — the same node answered differently by which pane's file its row stands in), the release (the mark's door, not a second press of the strip), the reload fence of the boot read, and the zoom fence of the inheritance — a zoomed view is the same page, minting nothing of its own. It also holds the two ends of the panel's TAB CYCLE — Shift+Tab out to the trigger, Tab back in to the first control — which is the promise a portalled panel cannot get from document order.

## The one thing this suite's browser cannot draw

Playwright's Chromium ships **no PDF viewer**, and neither does its Firefox (which disables pdf.js by preference). Both were checked rather than assumed. That is a fact about the harness and not about olai — real Chrome draws `fixtures/good/reports/q3.pdf` in its own viewer, toolbar and all — so `features/pdf_csv_and_pictures.feature` asserts the disjunction it can honestly make: **the viewer drew it, or the page says it cannot and hands over the file**.

The half that is worth having is the second one, and it is only assertable *because* this browser has no viewer. A `.pdf` page is an `<object>` rather than an `<embed>` for exactly one word — fallback — so a browser that will not draw a PDF must land on a sentence and a link to the file rather than on an empty rectangle. This is the one browser in the house that can produce that failure, and it does, on every run.

What the viewer itself looks like is evidence rather than a scenario: the PR's own pass drives real Chrome (`google-chrome-stable`, through Playwright's `executablePath`) against the same fixture.

## Breaking the client on purpose

`packages/plugins/layout/e2e/features/the_client_breaks.feature` is the one scenario whose subject is a bug in olai rather than in an outline, and it is the only place in this suite that reaches past the app's own surface. Every other error here is DATA — a fixture that does not validate — while a fault in a render is not data, and the app deliberately offers no way to ask for one: a fault switch shipped is a fault switch in production.

So it is injected with `addInitScript`, into `String.prototype.padStart` and only for the exact call the date arithmetic under the client makes (`@olai/format`'s `calendar.ts`), which every page runs through before it can draw. Narrow because a builtin broken for everybody would take out a dependency's module initialisation or the fault card itself, and the scenario would be proving something else. The coupling is answered rather than hidden: if that call stops happening the app draws itself perfectly, and the step fails in a second saying exactly that instead of timing out with nothing to say.

## The UI contract

Steps address the app through `data-testid` and `data-*` attributes, never a CSS class — a class is a styling decision a refactor is entitled to change; a `data-testid` is a promise. Every selector is a named constant, never a string in a step — in the ROW's own `e2e/selectors.ts` when that row's steps are the only readers, and in `support/world.ts` when more than one row reads it.

The names are not written down twice. A row's `e2e/selectors.ts` imports that row's own `src/testids.ts` — one package, no door — and `support/world.ts` imports the complete `TESTID` record through `@olai/bundle/testids` for the shared half. Each plugin owns its own pure identifier table; the bundle combines those tables with boot and shared-widget identifiers, and checks that keys and values never collide. The combined table is the harness's to hand on (`support/testids.ts`): a plugin may not import the registry, because `@olai/bundle` imports every plugin and the edge back is a cycle. No feature catalogue lives in the permanent web host. The same rule covers the handful of other constants a step would otherwise re-spell — the day arithmetic, the theme table's attribute, storage key and default — but never MACHINERY: these tests drive the client through a browser, and nothing one imports here may need one. The furthest an import goes is a PURE READ of the client — the door's own two such reads are named in its header as the exception to names-only, one rule and one class. A renamed testid is therefore a type error at `bun run typecheck`, not a thirty-second timeout in a scenario that no longer says why it failed. `#root` stays spelled out locally: it is `index.html`'s mount point, which the client does not own.

**Narrowing a selector by an attribute value goes through one helper.** `support/selectors.ts`' `attr(name, value, match?)` — re-exported by `support/world.ts`, so a step imports it beside every other selector name — builds `[data-file="…"]` with the value QUOTED SAFELY. `match` is the CSS matcher and defaults to `=`; `~=` is the other one that exists, for the step asking whether a blocker is among the several `data-blocked` lists. Sixty steps across seventeen files used to paste the value straight between two quotes, and what that is one value away from is not a missed row: a `"` ends the CSS string early, Playwright refuses the whole selector, and the step dies naming a parse error rather than the thing it could not find. Nothing in the app was ever at risk — Solid writes dynamic attributes through `setAttribute`, so the DOM is escaped by construction — which is why this is a rule about test selectors and lives here. `selectors.test.ts` holds the grammar (the quote and the backslash are escaped, a newline becomes `\a `, and *nothing else* is, because escaping more than the grammar asks for is how a selector quietly stops matching); `it_stays_live.feature`'s scenario about an outline whose file name carries a quote is a real Chromium agreeing with it. Four selectors are built inline instead, and each says why where it is: they sit inside a `page.evaluate` callback, which runs in the browser where `attr` does not exist, and all four interpolate a value from a closed table. **The rule is a sweep, not a sentence** — `selectors.test.ts` reads every step and support file and requires the hand-built set to be exactly those four, because `data-from` was the *fourth* spelling of this idiom when #182 met it and a suite where some steps are careful and some are not teaches the next step to be careless. **And the sweep's own pattern is tested**, which is not belt-and-braces: its first draft read `[` + a literal name + `="${…}"` and was blind to five real call sites — a matcher other than `=` (`[data-blocked~="${blocker}"]`), and four with an interpolated *name*, among them `expectAttribute`'s `[${attribute}="${expected}"]`, which is how most steps reach the DOM at all. None was safe by design; they were safe because no scenario had yet typed a quote. All five go through `attr` now, the pattern reads the shape rather than one spelling of it, and a test spells out both what it must catch and what it must leave alone.

| selector | what it marks |
|---|---|
| `#root` | the mount point |
| `[data-testid="outline-list"]` | the outline-only sidebar tree; reference files use their own region |
| `[data-testid="sidebar-reference"][data-count]` | Reference region and total file count, absent when empty |
| `[data-testid="reference-toggle"][aria-expanded]` | persisted Reference fold button |
| `[data-testid="reference-list"]` | reference file tree, mounted only while expanded |
| `[data-testid="outline-link"][data-file]` | one outline entry in that tree |
| `[data-testid="outline-tree"]` | the outline tree pane (nodes of one file) |
| `[data-testid="node"][data-node-id]` | one node; also `data-status`, `data-collapsed`, `data-mirror` |
| `[data-testid="node-title"]` | the title text — inline-only markdown (bold/links/code), never block elements |
| `[data-testid="tag"]` | a styled inline `#tag` |
| `[data-testid="date"]` | the date badge; `data-occasion` is which of the node's dates it is (`date`, or the mark carrying one) |
| `[data-testid="desc"]` | a node's note — one clamped plain line under the title when closed (`data-preview="true"`, `data-open="false"`), full markdown when open (`data-open="true"`); always full on a zoomed page |
| `[data-testid="node"][data-note-open]` | note expansion: `true` while click/tap-opened |
| `[data-testid="toggle"]` | the collapse/expand control on an outline node (hover-reveal on a pointer device; always drawn on a phone) |
| `[data-testid="node-menu"]` | the `•••` menu trigger left of the triangle — pointer devices only (not laid out on a phone, where a long press on the row opens the same menu) |
| `[data-testid="node-menu-panel"]` | the open menu panel (`absolute` under the trigger, or under the row itself on a phone) |
| `[data-testid="node-menu-item"][data-action]` | one verb in that panel: the reads (zoom, expand/collapse, expand/collapse all, copy link), then the writes it applies to (the marks, clear date, remove placement, trash) and `Copy as text`. The two buttons of a confirm are items too (`data-action="cancel"` is the way out) |
| `[data-testid="node-menu-confirm"]` | the question that panel asks before `Move to Trash`, naming the row and how many rows go with it — present only while it is asking |
| `[data-testid="node-menu-said"][data-tone]` | what the last verb said, beside the `•••`: `alarm` for a refusal (the ops layer's own words, or a clipboard the browser refused), `aside` for news about something that happened — a nudge from a write that landed, or a copy confirming it reached the clipboard (`link copied` / `text copied`), which is the one case where the page itself shows nothing |
| `[data-testid="file-dir"][data-path]` | one folder in the sidebar file tree; `data-collapsed` says whether its children are hidden |
| `[data-testid="file-dir-toggle"]` | the fold control on that folder |
| `[data-testid="document-link"][data-file]` | one document entry in the file tree |
| `[data-testid="document-page"][data-file]` | one document, as a page |
| `[data-testid="document-body"]` | a document's rendered markdown, on its page or as a day's note |
| `[data-testid="day-note"][data-file]` | THE day's note on a day page: the document named for that date, drawn above the dated nodes |
| `[data-testid="day-note-link"]` | its heading — the way from the day to that document's own page |
| `[data-testid="toc"]` | a document's table of contents, above its body — a `<details>`, so whether it is open is the element's own state; ABSENT on anything that is not a document's own page, and on a document with fewer than two headings |
| `[data-testid="toc-link"]` | one line of it: a link to a heading in the same page, its `href` naming the id that heading carries |
| `[data-testid="node-gutter"]` | one row's own line — its controls and title, and nothing from the rows nested under it |
| `[data-testid="zoom"]` | a row's bullet: the link to that node's own page; `data-halo="true"` when the row is collapsed with children |
| `[data-testid="checkbox"][data-status][data-face]` | the status box beside that bullet: `data-face` is `checked` / `doing` / `empty` (CSS squares, not Unicode glyphs) — and NOT PRESENT on a node carrying none of them, which is how a bullet is told from an unstarted task |
| `[data-testid="node"][data-blocked]` | the ids a node is waiting on, space-separated and in the promised order; ABSENT when nothing is in its way |
| `[data-testid="blocked"]` | what draws that: the mark column's waiting face (`data-face="waiting"`) on a row or a day entry, the named blockers on a zoomed page |
| `[data-testid="tip"]` | this app's own hover tip; what it says is also the control's `aria-label`, and where it goes is clamped to the window |
| `[data-testid="see-refs"]` | a node's free cross-references (`see`) |
| `[data-testid="node-ref"]` | one link from a node to another node inside either of those rows; the target id rides `data-ref` on a span inside it |
| `[data-testid="zoom-title"][data-node-id]` | the heading of a zoomed page — the CANONICAL node's id |
| `[data-testid="breadcrumbs"]` / `[data-testid="crumb"]` | the ancestry above a zoomed node, and one link in it |
| `[data-testid="empty-under"]` | said on a zoomed page with no rows: a leaf, or a subtree Prefs has hidden |
| `[data-testid="nothing"]` | the first line of an empty page (`@olai/web`'s `Empty.tsx`): `Page not found` when the address names no file the directory holds (the line under it names what was asked for), `No outlines yet` in an empty directory. Absent while the pane is still on `Loading…`. Steps read the whole block with `the empty page says … over …` (`step_definitions/app_steps.ts`) |
| `[data-testid="page-go-home"]` / `[data-testid="nothing-go-home"]` | `Go home` on a `Page not found` page — navigation's, for an address no row claims, and the outlines row's, for a missing outline |
| `[data-testid="not-found"][data-reason]` | shown when `/#<id>` names no node |
| `[data-testid="error-view"]` | shown INSTEAD of sidebar + tree when the store never published a set. No corpus provokes it since the per-file ruling — a broken file degrades in place, and a directory that cannot be listed fails the store's boot |
| `[data-testid="error-file-group"][data-file]` | one group per file with errors |
| `[data-testid="error"][data-code]` | one error row; its text names `<file>:<line>` |
| `[data-testid="cross-file-errors"]` | errors implicating two files |
| `[data-testid="stale-banner"]` | shown OVER pages that are LIVE: which files of the directory are broken. It keeps the name it had when it meant "showing the last good version", which is now only what it says for a directory that could not be READ |
| `[data-testid="broken-file-line"][data-file][data-state]` | ONE broken file's line inside that summary — its path, its state (`unreadable`/`unparsed`/`invalid`) and a row COUNT. Never the rows: it is drawn over somebody else's page |
| `[data-testid="broken-file-link"][data-file]` | …and the door on that line, to the broken file's own page |
| `[data-testid="broken-file-more"]` | …and the tail, when more files are broken than the summary draws |
| `[data-testid="outline-failure"][data-file]` | shown in ONE outline's place: that file is broken — its lines would not parse, or it reads and says something the set cannot hold |
| `[data-testid="outline-link"][data-broken]` | the sidebar entry of a file that will not parse |
| `[data-testid="health"][data-health][data-connection]` | the desktop bar's one health dot: `data-health` is `healthy` / `notice` / `alarm`, `data-connection` the wire's state (`connecting`, `live`, `reconnecting`, `retired`, `degraded`), and its `aria-label` is `Status: all good` or `Status: <news> · <news>`. Its popover (`health-panel`) holds the connection, the Commit row, every plugin readout, the uptime line and the `Plugins` row; steps go through `world.openStatus` / `readStatus`. A phone has no dot |
| `[data-testid="offline"][data-connection]` | THE FREEZE: over everything, with everything under it inert — the wire cannot carry a question, so the app takes no gesture at all. `data-connection` is the state that froze it; the card says `Connection lost` over `Reconnecting…`, `Connecting…`, or `The server restarted` over its `Reload` |
| `[data-testid="reload"]` | `Reload`, in that surface and on the fault card — the whole of the recovery |
| `[data-testid="commit-pill"][data-state][data-uncommitted][data-repo][data-auto][data-push-refused]` | the Commit pill, ALWAYS drawn, and the header's ONE indicator for git; `data-state` is the face — `off`, `no-repo`, `error`, `never`, `committed`, `waiting`, `blocked`, or `unknown` before the first frame. Two facts ride BESIDE the face because they are different questions about the same directory: `data-auto` is what the server's quiet window is doing (`off`, `armed`, `paused`) and `data-push-refused` is present when the last push was refused, which turns a healthy face's dot red (its `[data-health]` reads `alarm`). What git SAID is its `aria-label` and its tip, never a colour; the inert faces carry `aria-disabled` and stay focusable |
| `[data-testid="uptime"]` | how long the olai SERVER has been up (`Running for 2h`, tip `Running since <instant>`) — process start, not this tab's. A line of the health popover on a desktop; `data-started` is the ISO instant once `app.get` has answered |
| `[data-testid="commit-last"]` | what olai last recorded here, or the words saying it never has |
| `[data-testid="commit-panel"]` | the panel it opens |
| `[data-testid="commit-change"][data-node-id][data-sort]` | one node that changed, and WHAT changed about it — never the phrase it is rendered as |
| `[data-testid="commit-blocked"]` | why the repository cannot take a commit right now |
| `[data-testid="commit-message"]` / `[data-testid="commit-now"]` | the message box, and the button |
| `[data-testid="prefs-trigger"]` | the **Preferences** line in the health dot's list (on a phone, a row at the foot of the sidebar drawer) |
| `[data-testid="prefs-panel"]` | the panel it opens |
| `[data-testid="prefs-row"][data-pref]` | one preference on it, grouped under Appearance (`theme`, `font`, `size`), Outlines (`density` — Row density, `done` — Show finished), Notifications (`alerts`, `alert-sound`, and the journal's reminders) and, for a promoted config leaf, `plugin-<plugin>-<key>` under a heading named after the plugin |
| `[data-testid="prefs-hint"]` | that row's one short quiet line, where the label alone does not say what the control does; most rows have none |
| `[data-testid="prefs-choice"][data-value]` | one segment of a named choice (Compact / Cozy / Open); `aria-pressed` says which is in force (`support/preferences.ts`'s `pickChoice`) |
| `[data-testid="prefs-switch"]` | a yes-or-no row's switch — `role="switch"`, its state `aria-checked` (`support/preferences.ts`'s `setSwitch`) |
| `[data-testid="prefs-value"]` | the choice in force named beside a row's label where the control does not spell it out (the theme swatches) |
| `[data-testid="prefs-run"][data-scope]` | one run: the container holding the groups of one scope and then their scope line. Hidden when no group of the run drew a row (`:not(:has([data-pref]))`), which is what keeps a group whose body drew nothing from taking the line with it |
| `[data-testid="prefs-scope"][data-scope]` | that run's scope line: `browser` (these are this browser's, and are never sent) or `shared` (written to `_olai/Settings.olai` for everybody using this directory) |
| `[data-testid="theme-chip"][data-value]` | one swatch of the Theme row, with the palette's name as its accessible name; `aria-pressed` says whether it is the one in force |

## Adding a test

1. Write the scenario in a `.feature` file under the row that PROMISES it (`packages/plugins/<name>/e2e/features/`), in the language of the promise rather than of the DOM. Check it against **What earns a scenario** first, and **Where a scenario lives** for which row. A scenario no single row promises stays in `packages/tests/features/`.
2. Run it. Cucumber prints a snippet for every step it does not recognise.
3. Implement the step in the step file for the SURFACE it drives, inside the row that owns that surface (`packages/plugins/<name>/e2e/steps/`), as `function (this: OlaiWorld)` — never an arrow function, which would not get a `this`. Assertions are `node:assert`; there is no `expect`.
4. If it needs an outline no corpus has, add it to `fixtures/good` rather than inventing a corpus — the fixtures are documentation too, and three small readable directories beat thirty single-purpose ones.
5. If it needs to CHANGE a file, tag it `@scratch:<corpus>` and write through `world.writeServed`. Put `@share-scratch` at the top of the feature rather than paying a process spawn per scenario — overlapping writers share too, because After restores the fixture. Tag `@own-scratch` only when restore cannot make the next scenario's baseline true (a server restart, conversation state, git). The assertions that follow such a write usually need to wait for something to change or disappear, which a Playwright selector cannot state — `world.waitUntil` is what those steps are built on.
6. If the edit changes WHICH records exist — an insert, a delete, a reorder — assert the id multiset (`the outline "x.olai" shows exactly the nodes "…"`), not that some title eventually reads a certain way. A tree that has lost one node and drawn another twice still has all the right titles in it, which is how a broken live view stayed green through a whole feature file.
7. Read the section below before writing a step that reads the disk or presses a key. All three mistakes it names pass on an idle laptop.

The `ime_confirmation` feature uses Chromium’s `Input.imeSetComposition` and native key dispatch to confirm candidate text. The step asserts that Chromium reports `isComposing` on the confirming key; it does not fabricate a composition flag. Confirmation uses a raw keydown followed by the committed candidate, since ordinary Playwright Enter also emits a newline. This exercises browser composition handling, not an operating system candidate-picker UI.

## Waiting, which is the whole of being honest under load

This suite runs parallel, on machines that are also doing something else, so every assertion in it is a race unless it was written not to be. A run on a saturated box is the only way to find out — `sh underload.sh` is that run, and it counts what it dropped rather than leaving five logs to read — and there are exactly seven ways to get it wrong. All seven are green on an idle laptop.

**A value read on its way to its final one.** Most assertions here WAIT: they poll until the page or the file says the thing, and fail saying what they were waiting for. The ones that cannot are the NEGATIVES, and a negative is two different steps that read almost the same:

| the claim | the shape | example |
|---|---|---|
| nothing was written, and stays unwritten | HOLD: assert repeatedly across the commit window | `"house.olai" holds no node titled "…"` |
| the write took it away | WAIT: poll for it to go | `"house.olai" no longer holds a node titled "…"` |

Asking the holding form of a write passes only when the round trip happens to land inside one animation frame. Asking the waiting form of "nothing was written" passes instantly and proves nothing. Where a count is the claim, it is both: wait for the number, then hold it, because the second of two writes lands a moment after the first.

A one-shot `isVisible()` to pick WHICH element to wait on is the same mistake: the overlay is always in the DOM and always carries `data-connection`, so `the connection is "retired"` waits on that attribute (and, after a restart, on the handshake in the server log) rather than sampling whether the freeze dialog is up this tick. A miss on a phone has no pill to fall through to (`on_a_phone.feature:79`).

**A file the write has not minted yet** — `_olai/Trash.olai`, which the first trash creates, and `_olai/Inbox.olai`, which the first capture does. A waiting reader goes through `world.servedNodesSoFar`, which answers "nothing there yet" for a file that is not there; a step that WRITES the served directory goes through `world.servedNodes`, which throws. The reason either is right is on the method.

**A key pressed before the page has answered the last one.** The one that costs the most to debug, because it fails four steps later on something that reads nothing like the cause: `Escape` closes a draft that has not opened yet and the draft opens behind it, so every ⌘Z after that is dead; `Tab` walks the browser's focus ring out of the row, so the next key finds no editor; `⌘A` selects the page, so the title typed after it lands beside the old one instead of replacing it.

**The client says when it has finished with a key, and that is the whole of the contract now.** `data-keys-settling` rides the app shell and counts down to `"0"`: how many keys this tab has not finished with (`@olai/web`'s `client/quiescence.ts`, where what holds the count and what deliberately does not is argued out one edge at a time). `support/settling.ts` is this side of it — `pressed`, `typed`, and `keysSettled` for a key aimed at a box through a locator — and there is ONE wait after every key in this suite, the same wait whichever key it was.

What it promises when it returns: every handler the key reached has run; every procedure the key SENT has been answered, refused or not; the write queue has drained everything the key put on it, which means the file was written AND the inverse ⌘Z spends is on the stack; and the frames that draw all of it are committed.

What it does not, and so what still needs a wait of its own:

| not covered | why | what waits instead |
|---|---|---|
| a debounce — the idle commit, a search settle — AND the write at the end of it | the timer is cancelled and restarted by the next keystroke, so waiting it out is waiting for the reader to stop typing; and the write it eventually makes lands in a task of its own, where no key is being handled, so it goes on the write queue uncounted exactly as a pointer's does | `IDLE_COMMIT`; `data-asked` through `support/shortlist.ts` |
| what another writer did — a watcher, a second tab, the agent | not this key's effect, however soon after it lands | the disk and the row, which poll |
| a turn | `Enter` in the composer is settled when the server has TAKEN the message | the transcript's own steps |
| an animation, a transition, a measured collapse | the count is about the DOM the key committed | the geometry, where the geometry is the claim |
| a POINTER | the count is about keys | `support/caret.ts`, which is what is left of the per-key receipts: the click-away's, and the two reads that were never waits |

`I press "…" without waiting` and `I press "…" twice without waiting` are how the two scenarios that MEAN the race say so, and they are the whole of the exception.

Opening an interactive page also waits for the offline dialog to close. A
painted header alone is insufficient: during connecting or reconnecting the
dialog deliberately swallows application shortcuts, so a key sent then is
lost even if the page becomes live a moment later. `world.open()` waits for
that actual affordance; `world.settle()` remains available to scenarios that
intentionally inspect connecting or fault states. The held-reconnect case in
`palette_startup.feature` checks that opening stays pending behind the dialog,
then spends the first shortcut and verifies its command writes the file.

A first paint that never comes fails on its time limit, and the locator it
waited for is not the reason. So the error carries the page's own account
(`world.whatThePageHad`): whether `#root` is empty, the host's "olai couldn't
start" notice if it is up, the connection card if the frame is drawn, the
requests still unanswered or refused, and the last browser connection-diary
lines the server logged since the scenario began. `shell_rows.feature` asks for the same
account directly from a page whose boot answer was refused.

For cross-tab plugin changes, the controlling tab's switch is not a receipt
that the editing tab has applied the change. `feature_plugin_lifetimes.feature`
waits for each capability's actual contribution to leave or return in the
editing tab, then verifies the offline dialog has closed and the surviving
editor has regained keyboard focus. The test never refocuses that editor.
Row identity, exact draft text, and the committed file remain separate claims.
The same holds within one tab for anything another plugin republishes after
the switch: chat's engine table lands on its own, so the row menu's `Start an
agent` is waited into its one-engine or several-engine shape
(`node_menu_agent_steps.ts`), never read once after the panel closes.

Pending-write scenarios hold incoming WebSocket messages only after the control
under test is ready. The route matcher compares `/rpc/ws` by pathname: a redial
adds `?pid=…`, which must not bypass the hold. Daily-note tests also observe the
created file on disk before releasing replies, proving the request reached the
server while the browser still awaits its result.

`edge_search_pending.feature` holds the next search answer after the debounced
request reaches the wire. Retained rows must remain unlabelled as an answer to
that new query. This catches an actual reactive ordering bug: resetting a
subscription in an effect let a memo label the old value with the new input.
Search now gives each query its own scoped subscription and captures that
query with its response. After release, the test spends Enter and verifies the
requested edge on disk.

`undo_delayed_page.feature` separately holds outline page frames while allowing
the structural write's acknowledgement through. Clicking away during that
window must close the editor; a late redraw must not take focus back and turn
the next application undo into native text undo. Both indent and outdent are
covered. Nesting assertions check direct children: a grandchild already lies
inside its grandparent before an outdent and cannot acknowledge that change.

**What this replaced** was a proxy per key shape, kept in this package: the caret leaving a line for `Enter`, the caret arriving for `Tab`, a draft closing for `Escape`, a list going for a completion. Each was a guess at the thing rather than the thing, and two keys had no proxy at all — `Control+Enter` redraws a row without moving the caret, so nothing visible changes when the client takes the caret back from where it already is, and two of those in a row was a race nobody could write a wait for.

**A gesture aimed at the tab across a DISK assertion.** The newest one, and the one that reads most like a passing step. A write goes: the server writes the file, publishes the new set, and only then answers the tab that asked (`packages/store/src/store.ts` — *rename them all → re-probe and publish → the caller's post-publish hook*). So a step that polls the disk is reading a fact the server has, and the tab has not — and the tab has rules that turn on having been answered:

| the rule | where | what it does to a gesture aimed too early |
|---|---|---|
| the inverse is filed when the answer comes back | `writes.ts` → `edit/undoing.ts`'s `record` | ⌘Z spends an empty stack: it draws `nothing to undo`, and the late `record` wipes even that, so the page keeps no trace |
| one write at a time | `palette/Palette.tsx`, `edges/editing.tsx`, `date/DatePicker.tsx` — all `sending` | the second write is dropped where it stands: no op, no sentence, nothing on screen |

Both were measured under load, and both failed fifteen seconds later on a file that never changed. So a scenario that makes a write and then aims something ELSE at the same tab needs the tab's own receipt in between, not the disk's: the palette's remark (`I capture …` now waits for it), the row the page redrew (`the node "…" comes after "…"`), the box re-primed. One of those receipts is a message SHORT, and takes a frame on top: what the edge steps watch is the refs the snapshot drew (`edge_steps.ts`'s `drawnOrSaid`), and the snapshot is one message ahead of the answer on the same wire — so the happy path waits a frame after the chip moves, which is the same ritual `support/settling.ts` now performs for the keys. The disk assertion is still worth making — it is the claim about what LANDED — it just is not a gate. A cold `goto` after a write is the same class: `page.goto` aborts the in-flight apply, so the node leaving the outline is the receipt, not the navigation.

**A press aimed at a control something is pinned over.** Playwright hit-tests the point it is about to press, and when something else is on top the action is RETRIED — every attempt re-running "scroll into view if needed", so a press that could not land where it was aimed is rescued by scrolling the page to wherever the browser had to put it for the press to reach. Nothing says so; the step passes. It stays invisible until a scenario is about WHERE THE PAGE IS, and then it is fatal: `zoom_and_navigate.feature`'s scroll restore scrolled to the bottom, pressed a bullet lying under the pinned `kitchen` section heading (`client/Tree.tsx` — a section holds its place while its own branch scrolls past), and was rescued to the top before the navigation, so the client remembered 0 and put the reader back at 0, correctly, against a number the step had sampled before any of it. `world.press` measures it first now — `elementFromPoint` at the point the press would land — and the test is `sticky` ALONE, which is the app's own distinction rather than a guess. Something sticky holds its place IN THE FLOW (`AppHeader.tsx` argues that choice for the bar): it is chrome the page scrolls under, it will still be where it is next frame, and moving the page is what a reader does to reach what it covers — so one arithmetic scroll clears the control, the short way out among the directions the page has room for. Something `fixed` is an overlay over the whole app (the drawer, its scrim, both faces of the chat panel) and scrolling the page out from under one is not a reader's answer to it; neither is anything else on top, which is on its way somewhere. Both are left exactly alone, because waiting for them to go is what Playwright already does and does correctly. What is NOT left alone is a control whose centre is off the screen — `elementFromPoint` answers `null` there, which is not a cover but is not pressable either, so it is scrolled into view first and then asked again: a press that needs a scroll to reach at all is the very case the retry would have rescued silently. A scenario that RECORDS where the reader is must record it after that reach, which is what `I scroll to the bottom of the page, keeping the bullet of "…" pressable` says and the plain sentence does not.

**A search asserted before the query it typed has been answered.** The shortlist, the filter bar, the ⌘K palette and the `@` list all publish `data-asked` — which query the rows on screen answer. `support/shortlist.ts` waits on it. A negative (`the palette lists no document`) that held after one frame was reading the previous query's rows.

**A hold that starved the connection check.** A scenario that holds a tab's updates means "the answers are late", and the tab is checking all the while whether the connection is there: a `Request` ending in `system/live` every fifteen seconds, given up on ten seconds after it goes unanswered (`@kolu/surface`'s `heartbeat.ts`). A hold that queued the answer to that check as well turned a late answer into a reconnect once the hold outlasted one check — which is exactly what a slow machine does to a hold — and every call in flight was cut: `draft_handoff.feature`'s save came back as *the connection this call was on went before the server answered it*, the caret went back to the old draft, and the text typed for the clicked row landed in the wrong one. `support/wire_hold.ts` is the one owner of the hold now, and it says which of two things a scenario means. `I hold incoming updates to the original browser tab` holds everything but the `Pong` and the answers to the check, so a hold of any length is a slow tab; `this tab's socket stops answering` holds everything, which is the half-open link `the_wire_recovers.feature` and `the_link_diary.feature` are about. Two narrower shapes take a predicate a row's own step supplies over the tab's `Request` frames (tag and payload): the answers to the requests it accepts wait for the release, by request id, while every other frame arrives when it does; or the next request it accepts is kept from the server altogether, which is a save the server never heard.

None of the seven mistakes is fixed by a longer timeout, and a step that needed one was asking the wrong question. This one is the sharpest case: the gesture was *lost*, so the fifteen seconds are the budget and not the latency, and a minute would fail the same way.

**What the first four were worth, measured** (2026-08-16, 32-core box, five suites at once, six rounds each — thirty full runs both sides; the fifth, a search asserted before `data-asked`, is this file's 2026-08-24 addition, and the sixth, a press rescued by a scroll, its 2026-08-25 one):

| | drops | runs that dropped something |
|---|---|---|
| before | 27 | 20 of 30 |
| after | 6 | 6 of 30 |

The seventeen port drops went to zero, and so did the four faces of the disk-as-receipt mistake. The one scenario this suite had not answered — `A rename staged by hand reads as a rename`, which burned a thirty-second wait and still could not pin the pill — is gone. It never answered, and keeping it was the wait budget talking.

**Re-baselined** 2026-08-21 on `kolu-ci-6` (32-core Intel i9-14900K, 125 GiB), SHA `399cf308`, after the ~150-scenario cut and `#281`'s scratch-sharing. Two knobs, never mixed — LOAD pins the cores; STRANGER is five suites at once:

| knob | settings | runs | with a drop | scenarios dropped | port/lock |
|---|---|---|---|---|---|
| LOAD | `RUNS=20 BUSY=48` | 20 | 11 | 19 | 0 |
| STRANGER | `RUNS=20 SUITES=5` | 100 | 17 | 18 | 0 |

Port/lock did not move: it is still zero, the way the 2026-08-16 wait-honesty run left it. The remaining drops are other classes (a scroll-restore that missed 267px, a CSP-picture assertion, 15s waits); they are counted, not fixed, here. Taken on `399cf308`, before `#296` restored overlapping writers onto a shared scratch.

The scroll-restore drop counted there is closed: it was the sixth waiting mistake above, and it is measured under `OLAI_TEST_SLOW=20` rather than by waiting for a loaded box to lose the race again.

A later Darwin-only miss of the same scenario (221px asked, 77px held, retry green) was the product's clamped-restore hang waiting on a clock from Back rather than on the arriving page — `client/scroll.ts` keeps asking until the page can hold the place, arms the quiet hang only after a shrink (the swap), and bounds a page that never swaps with a 30s ceiling, and `scroll.test.ts` is the pin.

## The scripted agents

There are several — one per engine that has a fake — and that is the point
rather than an accident of history: each is shaped like its own adapter (the
Claude Code one, opencode, Oh My Pi, codex, omp, Antigravity CLI's `agy`), and what they share is the
transport (`support/scripted.ts`, `support/ndjson.ts`) and the generic core
`agent/scripted-acp.ts`, which takes an engine's tool vocabulary and flavour
(`scripted({ tool, flavour })`) and nothing else. Every frame shape each fake
sends — where a tool's name is said, how an MCP server's tools are spelled,
which methods are refused, the order of a permission's options — is that
engine's own file, so the fakes are independent witnesses to the same
protocol. A fake whose shape is chosen by a flag is one that can agree with
the client by construction.

### The Claude-shaped one

Scripted commands use the prompt's first line, in both ordinary turns and steering. The complete prompt remains available for binding, node-context and attachment assertions. In particular, a node moved between files can receive fresh binding instructions after `done hinges`; those instructions must never become part of the node id sent to MCP.

`packages/plugins/claude/e2e/fake/` is a deterministic ACP agent: the Claude
flavour of the generic `scripted-acp` core, line-delimited JSON-RPC on stdio,
just enough of the protocol to be indistinguishable from a real one as far as
the server's client is concerned. Every server this suite spawns is pointed at
it (the harness sets `KOLU_ACP_AGENT` to its executable from the generated
fakes roster, and `OLAI_CLAUDE` to the stand-in `claude` beside it, which the
scripted adapter refuses to start without), for the same reason the Chromium
flags are not branched on `CI` — a server configured differently for one
feature than for another is a class of bug that only reproduces where it is
hardest to see.

What makes it worth having is the last thing it does: it calls the **real** internal MCP server, over the real HTTP route, with the token the real `session/new` handed it. So a chat scenario drives the real panel, the real ops layer and the real store — everything except the part that would need a language model, which is the one thing a CI lane cannot afford to be non-deterministic about. Behaviour is keyed on the prompt text (`done <id>`, `add <title>`, `edit [file]`, `hunks [file]`, `bash [long]`, `servers`, `slow`, `hold`, `model <id>`, `crash`), so a scenario asks for what it needs.

`edit` is the one verb that deliberately does NOT reach the ops layer: it reports a direct file edit the way a real adapter does, as a tool call carrying a `diff` content block, and writes nothing to the disk. What is under test there is the panel's reading of the protocol, and a scripted agent that also wrote the file would be testing the store on the way past. The diff rides the announcement and the completion carries only a status, which is the shape a real one has and the one that catches the merge rule — a row that read a status-only report as "no diffs now" would drop the change at the moment the call finished.

`hunks` is that verb's other shape, and it is the one the panel had never been shown. A real `Edit` is reported twice by two different builders: the announcement is optimistic (one `diff` block, built from the tool's own arguments), and then the adapter's PostToolUse hook walks the patch the tool actually made and sends **one block per hunk, every one of them carrying the same path**. So an edit that landed in three places is three blocks under one name. Its scenario asserts the COUNT and that the page is still standing, because both halves broke: two blocks sharing a name were one of them silently dropped, and three were a keyed `<For>` handing the framework one element three times, which its list reconciliation does not survive.

`bash` is the shell call in the shape the pinned adapter actually sends one, and both of the things it pins are things the panel got wrong. The ANNOUNCEMENT carries `rawInput: {}` and the title "Terminal", because the adapter emits it when the tool use starts and before a byte of the arguments has parsed; the refining update carries the command, and that is what the row must be called. The RESULT branches on what the client said at `initialize`: with `_meta.terminal_output` it is terminal metadata plus a `{ type: "terminal" }` block, and without it the whole output is fenced into a markdown `console` block and sent as text. Both arms are written because the second one is the regression — a leg that stopped asking for terminals lands there, and the scenario fails on the backticks a person would have read rather than passing quietly. `bash long` is the same sequence with an argument longer than the fold, which is what the detail block has to wrap rather than scroll.

`watch` — the background command — takes the SAME branch, and that is the point of sharing it (`terminalsAdvertised`). A background launch answers the moment the command is running, so the adapter builds its result with the very reader an ordinary one uses: the terminal corners carry the harness's *Command running in background with ID …* notice and `exit_code: 0`, about the LAUNCH, while the task runs on. The fixture carries them because a client really is handed them, and the scenario asserts the panel draws no pane at all — an *Exit 0* under a row the strip says is still running is the panel contradicting itself.

One behaviour is keyed on the prompt's SHAPE rather than its first word: a prompt naming an attached FILE opens it and says how many bytes it found. A scripted agent cannot look at a picture or parse a PDF and does not have to — what an e2e can prove is that the bytes the browser pasted are the bytes at the path the agent was handed, and a size read off the disk is the only way to say so. The paste itself is DISPATCHED rather than performed (`chat_steps.ts`): Playwright cannot put an image on the system clipboard portably, so the step builds the `ClipboardEvent` the browser would have built, with a real `File` in a real `DataTransfer`, and everything after that line is the app.

A DROP is dispatched for the same reason — no portable way to make the desktop drag a file into a headless browser — and the events are aimed at the TRANSCRIPT, the part of the panel furthest from the composer: a drop that only worked over the box would pass a test aimed at the box and fail the person aiming at the panel. The `dragenter`/`dragover` pair with no drop after it is what the drop-state affordance is asserted on.

`hold` is the one worth knowing about: it starts a tool call, streams a chunk, and goes on streaming until the scenario touches `.agent-release` in the served directory. A turn that finishes in a millisecond can only be asserted about afterwards, and afterwards is when a panel's own bugs stop being visible — a row rebuilt on every frame looks perfect once the frames stop. Waiting on a file rather than a clock is what makes "mid-turn" a state a scenario ENDS instead of one it races; the file is a dot-file, which the store's walk prunes, so waiting for one is not itself an edit.

It lives in its own plugin's `e2e/fake/` rather than in `support/` for two
reasons: Cucumber imports everything under `support/` as part of the world,
and importing this reads stdin — which, in the runner's own process, ends
immediately and takes the run down with it — and an engine owns its fake the
way it owns its wire, reached through the generated `@olai/bundle/e2e-fakes`
roster rather than through `support/`. The generic core imports the other way
round freely: `support/ndjson.ts` is a function and nothing else, so there is
nothing for Cucumber's import of it to start.

`@no-agent` sets every engine's own variable — its adapter knob and its program knob — to the empty string, which is each row's own off switch. Engine rows remain enabled, but every one of them is switched off, so the panel explains each absence. Disabling engine rows through file policy is a separate scenario.

`@fetch:<engine>` (repeatable, or a comma list) is how a scenario gets an engine DOWNLOADED rather than handed over. olai looks for an agent on no `PATH` at all: an engine's own variable (`OLAI_CLAUDE`, `OLAI_OPENCODE`, `OLAI_OMP`, `OLAI_AGY`, `OLAI_PI`) is a copy of the person's own, the empty string is that engine switched off, and NOT SET means olai fetches agent-distro's copy on first use. The tag is the third of those: the harness deletes that engine's variable from the child, and points the server at a stand-in index of its own.

That index is the agent downloads row's own (`olai-plugin-agent-distro/testlib`, which the harness imports the way it imports kolu's padi and google's fake Google: what agent-distro publishes, and the variables a serve reads it through, are that row's statements and not this package's). The harness owns its LIFETIME — one HTTP server per worker, started on the first scenario that fetches and closed with the run, reset for each such scenario. It serves `latest/<system>/<harness>.json` for each harness it has an entry for and 404 for the rest, over store paths it built itself: `<tmp>/<harness>-<n>/bin/<harness>`, a short `sh` script that exports `OLAI_FAKE_COPY=<n>` and execs that engine's scripted fake, added to this machine's store with `nix-store --add` (the e2e dev shell has nix). Nothing is ever copied from a cache — Nix's warm check finds the path already valid — so the cache the server is handed is an un-routable loopback port, and a download that reached for one would fail loudly rather than quietly talk to the real agent-distro.

What a step can then do, through the world: `publishAgentCopy(harness, n)` points the entry at a different copy (what a newer agent-distro run makes true), with an optional third argument for how that copy behaves when it is CHECKED — `"refuses"` is a copy that downloads, prints its version and will not answer `initialize`, `"slow"` is one that answers late enough for the *checking* line to be read, and both export `OLAI_FAKE_ANSWERS` into the engine's fake beside `OLAI_FAKE_COPY`. `agentIndexUnreachable(harness)` / `agentIndexReachable(harness)` make the index answer 503 for one harness and then answer again; `agentIndexPublishesNothing(harness)` makes it answer 404, the machine agent-distro builds nothing for; `agentIndexSlow(harness, ms)` makes it sit on its answer, which is the one step a real download spends most of its time in; and `agentIndexAsked(harness)` is how many times this server went to the index, which is what tells one download shared by two conversations from two downloads that both happened to work. Which copy a conversation is running is a question a scenario can ASK: every fake answers a prompt carrying `which copy` with `copy: <OLAI_FAKE_COPY or "none">`.

The schedule the server is given is one second, so a look for a newer copy is due at every conversation start a second after the last. It needs a private `@scratch:<corpus>` (and `@own-scratch` inside a sharing feature): a download changes what this MACHINE holds — a record and a GC root under the spawn's own state directory — and a sibling scenario sharing the process would inherit an agent no feature of its own mentions.

`@on-path:<engine>` is its negative twin, and one scenario's: that engine's scripted executable goes FIRST on the child's `PATH`, under its own name, and the claim is that olai goes on ignoring it.

`@off:<engine>` sets that engine's own program variable to the empty string while its adapter half stays on — the fourth state, and the one a person reaches by setting the variable to nothing. `@fetch:` deletes the variable, `@<engine>` points it at the fake, and an engine the scenario did not name is switched off too; `@off:` is the one that leaves the row present with the engine's own switched-off sentence when the engine would otherwise be handed a program because it is the default agent. The value is written by the same code that composes every program knob, so no descriptor's `env` can disagree with it, and naming one engine in both `@fetch:` and `@off:` is refused. So is a word whose fake has no program at all (`kolu`, `browsing`): the tag would write no variable, and a scenario carrying it would pass without testing what its name says.

`@agent-stored` is the second knob: with it, the agent answers `session/list` with two stored conversations, so boot loads one and replays it. Without it, nothing is stored and boot opens a fresh session. The two boot paths, chosen by a property of the machine the agent woke up on rather than by anything the client says. Whichever way it boots, the list is the live half too: a session that has carried a turn in this process is something `session/list` names from that moment, the transcript a real agent's disk picked up while it was running — a fresh vault is a vault whose list is empty, not one whose agent cannot say so. Every ask can be COUNTED: arm it by writing the empty `.agent-list-asks` and the fake appends one line per call from then on — refused or not, the asking is the asking — so a scenario can note the count and say the answer naming a conversation is where asking stops, which is what `the list-asks have not grown` asserts. Existence is the arming and nothing counts unarmed, because the commit pill counts the whole repository: a counter that rode into every served directory unasked would add one to every count the suite asserts.

`.agent-says-nothing` is the same idiom over what an agent ADVERTISES: armed, the next handshake carries neither the queue capability nor the steering one, which is the panel's face for an agent it has been told nothing about — no promise that a message sent mid-turn will be got to, and no `interrupt` control to press. It is a dot-file rather than a tag because the handshake happens once, before the client has said anything, so a scenario arms it and restarts. What it must NOT change is the sending: the words still go at once, the row still says it is waiting, and the agent still gets to them.

`refuse busy` is the third leg of that world, and it is a prompt verb rather than a dot-file because it is a property of the turn rather than of the handshake: from then on a `session/prompt` arriving while a turn RUNS is answered with an error, off the read loop, without joining the queue. The pinned Claude adapter holds a mid-turn prompt and advertises the queue, so an agent with no queue at all was the one shape THIS file could not produce, and "a busy send degrades honestly" was a sentence rather than a scenario. It does: the row keeps the words, wears *not sent*, and offers to send them again. It is the opencode wire's ordinary behaviour too, which is the other reason to have it here rather than only next door.

WHICH of the two is loaded is the thing several of those scenarios are about. A first boot has nothing written down, so it takes the most recently updated — the fallback, and once the whole rule. After a conversation has been PICKED, the server remembers it and a restart comes back to that one however much fresher its sibling is (`chat-restore-wrong`), and falls back to the newest again only when the remembered one has gone. A scenario takes one away with `.agent-forgot-<sessionId>`, a dot-file in the served directory like the `hold` release — the store's walk prunes those, so arming one is not an edit.

The real Claude adapter is for driving the panel by hand: `just serve` resolves the pinned one on demand.

### The opencode-shaped one

`packages/plugins/opencode/e2e/fake/opencode` is an executable named exactly
that, and it is what `OLAI_OPENCODE` names for a scenario tagged `@opencode` —
the variable that says which copy of opencode olai runs. Every OTHER server
this suite spawns gets that variable set to the EMPTY string, which is this
engine switched off: which agents a server has decides whether its panel ASKS
which one a conversation is with, so a developer with the real opencode
installed would otherwise run a different suite than a CI lane does. A
`@fetch:opencode` scenario is the third state — the variable deleted, and a
copy of this same executable DOWNLOADED through the stand-in index. The fake
`kolu` in its own plugin makes the same argument about PATH.

Before anything else it does, it answers `--version` with one line and exit 0:
that is the first thing agent-distro asks a copy it has just put in the store.

Its differences from the file above are opencode's own, captured live against
2.2.7 and read again from source at 2.6.7 (not recorded), and the fake is only
worth having while it keeps saying exactly what that wire says. The SHAPE it
has to be faithful to: a tool's name is a `name` field on `tool_call` and a
permission request's `toolCall`, while
the `toolCallId` is an opaque `chatcmpl-tool-<hex>` that says nothing (a child
session's is that behind the child's own session id) and the `title` moves
under a running call; olai's MCP tools never arrive as tool calls at all but
inside one `execute` whose `rawInput.code` is JavaScript against
`tools.<server>.<tool>`, whose completion reports what it ran in
`rawOutput.metadata.toolCalls` and returns the script's value as a `content`
text block — with no `structuredContent` and no `output` anywhere, and more
than one call in one script as an ordinary case rather than an exotic one;
permission options that lead with an ALLOW (`once`/`always`/`reject`, kinds
`allow_once`/`allow_always`/`reject_once`, `always` left out of a request with
nothing to save), asked ONCE PER INNER CALL with the
same frame each time, a refusal coming back as `Permission.DeclinedError` on
the `execute` rather than as a failed turn; `_session/steering` answered
(`injected` mid-turn, `promptRequired` when idle) while a second
`session/prompt` during a running turn is REFUSED outright; subagents as real
child sessions on `opencode/session/child_update`, sent only to a client whose
`initialize` asked for them, with a child's permission request stamped with the
ROOT session and the child named in the call's own `_meta`; a subagent that
always runs in the background, its `subagent` call completing at once with the
child `running`, the children working after the prompt is answered and the
main agent's report arriving after them with no prompt unanswered;
`session/set_mode` refused; the model in `configOptions`, labelled `<provider>
/ <model>`, changes answered in the method response; and a `session/list` that
marks a subagent's own conversation with `_meta["opencode/child-session"]`.

Those are the facts a scenario about lanes, Code Mode rows or a refused busy
send is actually asserting on, so a fake that drifted from any of them would
make the suite agree with a client rather than with opencode. The old 1.x
shape — a tool's name at the head of the call id, `<server>_<tool>` MCP
spellings, a queued mid-turn prompt, a provider failure as a SUCCESSFUL silent
turn — is not this wire and is deliberately not produced here: olai does not
support that line, and a fake that still spoke it would be testing a reading
olai no longer has.

Behaviour is keyed on the prompt text: `hello` (prose), `shell` (a builtin
whose title moves), `context <id>` / `done <id>` (one of olai's tools through
Code Mode), `batch <id>` (two of them in one script), `fail` (one of them
refused by olai's own ops layer), `throw` (a script that gave up before any
tool ran), `permit <id>` / `foreign` / `dynamic <id>` / `nameless` (the four
doors of the auto-allow rule), `agents` / `agent-asks` / `agent-fails` /
`agent-nests` / `agent-calls-olai` / `agents-later` / `agents-slow` (a
two-child fan-out, a child that stops to ask, children that end `failed` and
`interrupted`, a child of a child at `depth: 2`, a child running one of olai's
own tools, a child still out after the turn ended until `the agent is
released`, and a turn that keeps working while its child is out, for a cancel
to land in), `deaf` (a turn that goes idle
in the instant a steer arrives, so the steer answers `promptRequired`),
`slow` / `hush` (a held turn with and without something announced), `silent`
(a turn that produced nothing) and `quota` (a
provider out of quota, answered `-32003` as opencode does). A message STEERED into a running
turn is acted on by that turn — `done <id>` marks the node before anything is
released — which is the whole difference between the interrupting gesture and
an ordinary send, and the one thing a fake that merely answered the steer
could not witness. It honours the shared `MARKER.holdOpen`, `MARKER.holdLoad`
and `MARKER.release` markers, and with `OLAI_FAKE_OPENCODE_STORED` set it
stores one conversation — `an opencode conversation` — whose `session/list`
entry it answers only for the directory it was started in.

A `.agent-hold-open` dot-file makes the next session open sit on the wire until
`the agent is released`, which is how a scenario reaches the seconds between
picking an agent and having a conversation: on a laptop that window is too short
to aim at, and it is the window a message typed into it used to be lost in.

### The Oh My Pi-shaped one

`packages/plugins/omp/e2e/fake/omp` is an executable named exactly that, and
it is what `OLAI_OMP` names for a scenario tagged `@omp` — the same three
states, and the same empty-string default everywhere else, that the
opencode-shaped one has, and `@fetch:omp` is its downloaded form. The fake
`kolu` in its own plugin makes the same argument about PATH, and the reason
this engine is handed over by variable rather than found is the product's own:
olai looks on no `PATH` for an agent, so a machine with a real `omp` installed
must not run a different suite than a CI lane does. It answers `--version`
before anything else, for the reason the opencode-shaped one does.

Its differences from the two files above are omp 19.8.6's own, recorded live:
a call's `name` rides its announcement and no later frame, and its id is the
model provider's own opaque id, which names nothing (the fake mints invented
ones); the `title` of a command
is its `$ <command>` line and does not move; MCP tools spelled
`mcp__<server>_<tool>`; permission options that lead with an ALLOW, and a
request's `toolCall` that carries no name; `session/set_mode` refused; steering
advertised at `initialize`; the
model, mode and thinking level in `configOptions`, a change answered in the
method response AND pushed back as a `config_option_update`. Three of its
behaviours are not that shape at all, and they are why a third file is worth
having:

- **an olai tool runs as a command of omp's own shell.** With omp's default
  `tools.commands` on, `mcp__olai_outlines_read` is not announced as itself:
  the frame is a `bash` whose command line names the tool, run on omp's own
  shell rather than a client terminal, and what the line ran comes back as
  `rawOutput.details.toolCommands` — one record per command, the tool's own
  result under each execute record's `inner` — on a live update per command
  (the records so far) and on the finished line's result last (all of them,
  beside `wallTimeNoticeEmitted`, which only a finished line carries). The
  fake stages every frame through the engine's own fixtures
  (`plugins/omp/src/testlib.ts`'s `announced`, `executed`, `helped`, `live`
  and `finished`), which is what keeps the panel's reading of the records —
  rather than a hand-written shape that agrees with it — the thing under test.
  `both <id>` runs two of olai's tools on one line, the write first; `todo
  <id>` runs one of olai's and then a tool command of omp's own; `help` only
  asks one for its usage.
- **it steers, and a plain mid-turn prompt CANCELS the running turn.** omp
  advertises steering and no prompt queue: `_session/steering` answers
  `injected` while a turn streams, and the turn says the steered words before
  it ends; `promptRequired` when nothing streams; `failed`, with a reason and no
  queue, once `fail steering` is asked for; and, once `slow steering` is, only
  after the turn the steer arrived in has ended or been cancelled. A plain
  `session/prompt` arriving while a turn streams makes omp cancel that turn and
  run the new one: the running call ends `failed`, its terminal is killed, and
  the cancelled prompt request answers `stopReason: "cancelled"` — which is
  why olai steers every busy send here (`omp_steering.feature`). A prompt
  arriving during an AUTONOMOUS turn refuses instead — `-32000` `session_busy`
  with `data.hint = "steer|followUp|wait"` — which is the `busy` verb, and the
  row that keeps the words. `ask` is omp's question as it arrives: one form
  elicitation (a one-of field and its `__other` string) sent before the `ask`
  call it belongs to, which names no call. To a client advertising
  `auth.terminal` it lists omp's `terminal` sign-in method, and started with
  that method's `--acp-terminal-auth` it writes `.omp-setup-ran` in the
  directory it was started in and exits, so a scenario can say olai started no
  sign-in. `authenticate` answers `{}` for a method it listed.
- **its terminals are olai's own processes.** With olai's `terminal: true` on
  the handshake, a plain `bash` command is spawned by the CLIENT — the fake
  announces the call, asks with `terminal/create`, names the process on the
  call's first update in a `{ type: "terminal", terminalId }` content block, and
  waits, drains and releases it the way the real one does.
  There is no `terminal_info` / `terminal_output` / `terminal_exit` `_meta` to
  read, because nothing in omp's ACP mapper writes one: the output a scenario
  watches stream under the row is the real child's real bytes.

Behaviour is keyed on the prompt text (`hello`, `bash`, `context <id>`,
`done <id>`, `both <id>`, `todo <id>`, `help`, `ask`, `permit`, `nameless`, `slow`,
`fail steering`, `slow steering`, `hush`, `silent`, `error-silent`, `busy`), it honours the shared `MARKER.holdOpen`, `MARKER.holdLoad` and
`MARKER.release` markers exactly as the opencode-shaped one does, and with
`OLAI_FAKE_OMP_STORED` set it stores one conversation — `an Oh My Pi
conversation` — whose `session/list` entry carries a real `{ messageCount: 21,
size: 8192 }` and whose `session/load` replay says `omp remembers this
conversation`.

### The Antigravity-shaped one

`packages/plugins/antigravity/e2e/fake/agy` is what `OLAI_AGY` names for a
scenario tagged `@antigravity`. It answers `--version` and otherwise refuses
to start under any command line but
`acp --process-per-session`, so every turn it answers is also the proof that
olai started it that way, and started as `acp --login` it writes
`.agy-login-ran` in its directory, which is how a sign-in scenario says
nothing was started. The shapes it speaks for a tool call were recorded from
`agy` 1.6.4 in one turn: before calling a tool, two `read_file` lookups of
`agy`'s own copy of the tool's description; then the builtin `call_mcp_tool`
naming `ServerName` and `ToolName` apart, a `pending` update and a permission
request (**Allow** first, **Deny** second) carrying `agy`'s auto-review
`_meta`, and a completion whose `rawOutput` is the tool's text, which for an
olai tool is its JSON answer. The model is a `configOptions` select of
category `model`. It keeps 1.5.19's up-front call too, a `name` spelled
`mcp_<server>_<tool>`. Every value in it is invented. A refused question,
`session/load`, `session/cancel` and a mid-turn prompt are the ACP
specification's plain shape, because nothing recorded them. Every session
opens in an ordinary mode, so a session found in `auto` is one olai moved;
with `REFUSE_MODE_MARKER` (`testlib`) in its directory it refuses
`session/set_mode`, which is a host without that mode. Behaviour is keyed on
the prompt text: `hello`, `done <node>` (on demand: olai answers the
question and the node is marked), `foreign` (on demand, a server olai did not
hand), `nameless` (on demand, no server stated), `eager done <node>` and
`eager shadow <node>` (up front) and `settings`.

## The fake kolu

`packages/plugins/kolu/e2e/fake/kolu` is an executable named exactly that,
and its directory goes FIRST on the PATH of every server this suite spawns. Olai looks for a `kolu` when it opens a conversation and hands the session kolu's terminals if a padi daemon answers it, so without this the suite would ask the laptop it is running on — and a developer working inside a kolu terminal would get a different run than a CI lane does.

It answers the probe two ways, and the DEFAULT is the unhelpful one: it speaks the protocol and reaches no daemon, which is both "no kolu here" and what a wrong build looks like (a padi-spawned terminal prepends its own bundled copy, and one of those was an older build reporting the same version while missing most of the verbs). `@kolu` is the knob that makes a daemon answer. So a scenario that says nothing about kolu is one whose session gets olai's own tool server and nothing else, deterministically.

`@kolu` needs `@scratch:<corpus>`, the same way `@agent-stored` does: what a server finds on PATH is decided when it is started, and a `@corpus:` server is running for every other scenario in the run — not this one's to repoint. The `Before` hook says so by name rather than letting the scenario fail later about a transcript.

Nothing about a terminal is simulated. What a scenario can ask is which MCP servers the SESSION was given, and the scripted agent answers that when asked (`servers`).

## Reading a pipe, once

Three things here speak newline-framed JSON-RPC down or up a pipe — the MCP client, the scripted agent, the fake kolu — and each used to carry its own copy of the same six lines: keep what has not ended in a buffer, cut on newlines, parse each whole line. That is `support/ndjson.ts` now, and the copies were the bug: a chunk boundary is not a message boundary, which is the one thing this is easy to get wrong about, and getting it right in three places means fixing it in three places.

It is framing and nothing more. Who a message is for and what to do about it is each caller's own, which is why it takes a callback and knows no method names. A line that will not parse goes to a caller's handler — and the MCP client passes none on purpose, so a frame that is not one throws rather than being skipped: that client is reading a protocol *we* serve.
