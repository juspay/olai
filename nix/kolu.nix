# The vendored TypeScript sources olai consumes — TWELVE SEED NAMES, and kolu
# computes the rest.
#
# This file used to carry the whole closure: a hand-written 32-entry `members`
# list, an `attrOf` slug rule with five exceptions written out because a rule
# with five exceptions is a rule nobody can read, an overlay built from it, the
# hydrate argv, the source-dir list, and the flake's `packages` output. All of
# it was correct, and all of it was a SECOND COPY of something kolu already
# computes from its own manifests — kept in step by hand, with nothing checking.
# The survey that found it measured the copy: 32 members out of 32, and 16 root
# dependencies out of 16, exact.
#
# kolu#2217 shipped `nix/consumer.nix` and `nix/consumer-closure.json`;
# kolu#2219 declared the last two seeds olai needs (`@kolu/detect` and
# `terminal-themes`) vendorable, which is what let this file finally become the
# seed list it always wanted to be. An unknown seed is a loud error rather than
# a quiet nothing, and the closure walk IS the sibling-closure check that
# `scripts/check-hydrated-deps.sh`'s ancestor used to perform by hand.
#
# WHAT IS STILL OLAI'S, and it is exactly two things:
#
#   - the SEEDS: the packages olai's own source imports directly. Everything
#     they depend on arrives on its own. Adding an import that reaches a new
#     kolu package is still one line here — it is just no longer thirty.
#   - the GRAFTS, for the four packages that are not in the kolu repository at
#     all (gitignored there, and therefore absent from the archive npins
#     fetches), each supplied from olai's own pin of the repo it belongs to:
#
#       * `osfacts-client` — kolu's supervisor manifest names it even though no
#         published entry compiles it; olai's `osfacts` pin.
#       * `@juspay/agent-distro` — kolu's agents work (#2273–#2303) made
#         agent-distro a pinned workspace member, and `@kolu/agent-distro`
#         imports its runtime tree; olai's `agent-distro` pin.
#       * `@odu/run-client`, `@odu/run-history`, `@odu/service-client` — odu's
#         own service contract, carried beside `@kolu/padi-client`; olai's
#         `odu` pin, at the revision kolu's closure was built against.
#
#     kolu names each in the closure and says which pin and revision it must
#     come from; olai supplies the tree and kolu REFUSES AT EVAL if the two
#     revisions disagree. That refusal is what retired
#     `scripts/check-osfacts-pin.sh`: the check moved from a shell script
#     running in one `just` leg to the moment the build graph is evaluated,
#     which is every leg. The kolu pin only decides WHICH revisions those are;
#     it is not the reason any of them is a graft.
#
# The sources are consumed as raw TypeScript — there is no build step, which is
# also why every one of them is compiled by olai's own `tsc` and why a source
# that will not typecheck here is a blocker rather than a nuisance. That is the
# whole reason this arrangement is worth its cost, and it is unchanged.
#
# The kolu pin tracks master directly, without local patches.
# `npins/sources.json` records its exact revision.
#
# What the pin is depended on FOR, which does not move with every bump:
#   * PR #2228 — a redial retains the connection and every surviving client,
#     replacing only the wire underneath. `packages/web/src/client/wire.ts` and
#     `website/docs/architecture/plugin-system.md`'s reconnection contract both rest on it.
#     https://github.com/juspay/kolu/pull/2228
#   * PR #2234 — a rooted bundle, so each sibling's own spec and resource map go
#     in under its own key and `reroster` re-composes the whole bundle on a
#     roster move. https://github.com/juspay/kolu/pull/2234
#
#   * PR #2235 — parameterized collection streams share a subscription by
#     static input until their last owner leaves.
#     https://github.com/juspay/kolu/pull/2235
#
#   * PR #2312 — a slow link no longer kills a connection: a collection snapshot
#     or over-budget delta is split into ack-gated frames, a probe is voided by
#     any frame that arrived since it launched, and the readout carries
#     `presentingDown`, the grace-windowed down-state. `connection/status.ts`
#     gates the freeze on that bit (the roster latch is olai's own), and the
#     window's `conversation.earlier` no longer has a first-open frame to fear.
#     https://github.com/juspay/kolu/pull/2312
#
#   * PR #2350 — `@kolu/acp`, the Agent Client Protocol's words, moved there
#     from olai's own `packages/acp`, which this bump DELETES. kolu is the
#     vocabulary's owner now (it seats an ACP conversation of its own), and
#     olai is a consumer of it the way it already is of `@kolu/surface*`: the
#     ask / diff / usage / terminal shapes on `./wire`, the projections over
#     the protocol's own payloads on `.`, and what an engine plugin registers
#     on `./engine` — including `AGENT_ENV`, which the move respelled from
#     olai's old `OLAI_ACP_AGENT` to `KOLU_ACP_AGENT`. That old name is
#     history and this line is the only place left that says it: a person
#     with it still exported in a shell profile is pointing at nothing.
#     https://github.com/juspay/kolu/pull/2350
#     MERGED, so the pin is back on `master` where it belongs; the branch it
#     rode while the PR was open (`acp-global`) is gone from here.
#
#   * PR #2415 — `compactingAt` and `COMPACTION_OVERRIDES` in `@kolu/acp-claude`:
#     a leg that opens every Claude session with auto-compaction on at a token
#     count the product chooses, and the host variables that would override it.
#     `olai-plugin-claude`'s `compacting` is built on both, and chat's
#     `auto-compact` / `compact-at` settings choose the number.
#     https://github.com/juspay/kolu/pull/2415
#
#   * PR #2431 — the Claude adapter olai ships is kolu's own derivation.
#     `packages/plugins/claude/default.nix` builds `nix/packages/acp-adapter.nix`
#     (the wrapper and its env) bare, with no Claude Code in its closure, and
#     names the `claude` when a conversation starts: the one the `agent-distro`
#     plugin downloaded, or the one `OLAI_CLAUDE` names. The file is imported
#     by path, so a rename in kolu fails olai's eval at the bump.
#     https://github.com/juspay/kolu/pull/2431
#
#   * PR #2457 — kolu's adapter carries no Claude Code of its own. Whoever
#     builds it names the `claude` it drives in `CLAUDE_CODE_EXECUTABLE`
#     (`passthru.driving` fixes one at build time, for kolu's own floor);
#     `packages/plugins/claude/default.nix` builds the adapter bare and
#     `src/server.ts` names the `claude` at start.
#     https://github.com/juspay/kolu/pull/2457
#
#   * PR #2458 — `@kolu/acp-claude` no longer restates the launcher's
#     `--settings` (`LAUNCHER_SETTINGS` is gone, and `compactingAt` takes the
#     token count alone): agent-distro's `claude` adds its own defaults to the
#     session's settings, so a person's own Claude Code attribution setting
#     wins. `olai-plugin-claude`'s `compacting` sends only the compaction
#     settings, as kolu does. https://github.com/juspay/kolu/pull/2458
#
#   * PR #2443 — `kolu-antigravity`: the Antigravity CLI (`agy`) as an agent
#     kind. A kolu terminal running `agy` reaches the kolu plugin's Dock row
#     with kolu's "A" mark and its states, through `@kolu/solid-dockrow`'s
#     closure and nothing of olai's; and `kolu-antigravity/schemas` gives
#     `olai-plugin-antigravity` the name, the mark and the binary's name its
#     chat engine shows and looks for. https://github.com/juspay/kolu/pull/2443
#
#   * PR #2438 — the kolu libraries move to Solid 2. olai compiles their
#     sources with its own `tsc` and runs them on its own Solid, so the pin and
#     olai's Solid move together. The root manifest carries the Solid ranges
#     this closure declares (`solid-js` and `@solidjs/web` ^2.0.6 since #2489,
#     `rootless` and `scheduled` ^2.0.0), which `just kolu-deps` checks.
#     https://github.com/juspay/kolu/pull/2438
#
#   * PR #2473 — the surface health tracker no longer trips Solid's
#     development-build wide-scope warning on a page holding 50+ standing
#     streaming subscriptions: each chunk's rows get their own memo, so a chunk
#     is one source per row. No exported signature changed; the hydrated
#     sources compile here as they are.
#     https://github.com/juspay/kolu/pull/2473
#
#   * PR #2477 — a roster move re-runs no reader of `connectSurfaces`'
#     `readout` or `health`: the signal behind them carries only whether the
#     connection is given up, so `live` → `redialing` → `live` wakes none of
#     them. olai's page holds such a reader per row.
#     https://github.com/juspay/kolu/pull/2477
#
#   * PR #2479 — a feed that binds to a wire generation and first reaches its
#     link after a roster move has started releasing it fails as the
#     superseded transport error the retry fence retries on, so it starts
#     again on the new wire instead of stopping for good (juspay/olai#770).
#     https://github.com/juspay/kolu/pull/2479
#
#   * PR #2478 — `conn.redial` keeps the standing wire until the replacement
#     is OPEN, then hands over: the connection never reads `connecting` for a
#     roster move, and a replacement retired before it opens is released with
#     the connection left on its wire and roster. `redial` resolving now means
#     the roster is on an open wire; olai's `wire.ts` awaits it as before. No
#     exported signature changed. https://github.com/juspay/kolu/pull/2478
#
#   * PR #2493 — `resolve` is told whether the command changes anything
#     (`resolve(values, request)`, `request.mutates`), so a host may refuse a
#     write that named no server as a usage error instead of dialling a default;
#     `--json` is accepted by every command. A host endpoint flag named `json`
#     is refused at build. `olai surface` rests on all three.
#     https://github.com/juspay/kolu/pull/2493
#
#   * PR #2495 — a message of the OTHER opener waits in the harness, unsent,
#     until every turn ahead of it has ended and that ending has been reported
#     through `onChange({kind: "turn"})`: a person's message behind a turn
#     olai started goes out after olai has processed that turn's end, and a
#     turn olai starts behind a person's does the same in reverse. The row is
#     marked `queued` while it waits, `cancel` reaches only the turns at the
#     agent, and a waiting turn whose conversation ends is marked `refused`.
#     `packages/plugins/chat/src/chat.ts`'s `personTurn` reads the turn in
#     flight from that row, and `send` lets the words wait rather than steer
#     them into olai's own turn. No new option, verb or exported signature.
#     https://github.com/juspay/kolu/pull/2495
#
#   * PR #2497 — the Claude adapter is claude-agent-acp 0.117.1 (from 0.81.2).
#     It asks Claude Code for the context window when a session starts, so the
#     limit chat draws is right from the first reply. A steer is taken in at
#     the turn's next step instead of cutting the turn off, a steer into a
#     session that has held a queued message is answered (the harness's latch
#     is gone), a cancel also ends the prompts queued behind the turn, and a
#     typed `/clear` is refused. It compacts a conversation left idle on a
#     one-hour cache, which olai leaves as the adapter ships it.
#     `compactingAt` sends its settings in the `--settings` flag. A person's
#     own Claude Code must be 2.1.328 or newer.
#     https://github.com/juspay/kolu/pull/2497
#
#   * PR #2499 — a tab's missed liveness check drops nothing by itself: the
#     link tries a second connection and replaces the first only when the
#     second is answered while the first stays silent. `packages/tests`'
#     `support/wire_hold.ts` models a silent socket that way.
#     https://github.com/juspay/kolu/pull/2499
#
#   * PR #2501 — `@kolu/acp-claude`'s `compactingAt` also takes
#     `"model-limit"`, its `compacts` is one function of the model's window,
#     and `REPORTING_COMPACTION` and the picker's `windowIn` are gone: Claude
#     Code reports the running model's window on `usage_update`. olai calls
#     `compactingAt` with a number and reads its own point off the window it
#     told (`packages/plugins/claude/src/server.ts`), so nothing here moved.
#     https://github.com/juspay/kolu/pull/2501
#
#   * PR #2502 — each choice of a question (`AskChoice` in `@kolu/acp/wire`)
#     carries `preview`, the text the Claude adapter puts under an option's
#     `_meta["_claude/askUserQuestionOption"]`, or `null`; a saved choice
#     without the key decodes to `null`. kolu's adapter build also sends the
#     "Other" box's question marker to every client. Chat's question form
#     draws the preview under the options (`AskControl.tsx`, which option by
#     `askPreview.ts`).
#     https://github.com/juspay/kolu/pull/2502
#
#   * PR #2503 — `Delivery` (`@kolu/acp/wire`) gains `cancelled`: a message
#     that waited behind a turn and was ended by a cancel before the agent took
#     it up. The harness keeps a person's words for the retry. Chat's
#     `Entry.tsx` draws it as an ordinary bubble with *Cancelled before it ran*
#     under it, and offers *Send again* on a person's row, as for a refusal.
#     https://github.com/juspay/kolu/pull/2503
#
#   * PR #2489 — kolu on Solid 2.0.6, so olai is too (`solid-js` and
#     `@solidjs/web` ^2.0.6). Solid 2.0.5 and later refuse a signal or store
#     write from an `onCleanup`; the rule olai's browser code follows is in
#     `website/docs/architecture/adding-a-plugin.md`. kolu's `NoFn` is gone;
#     olai never imported it. https://github.com/juspay/kolu/pull/2489
#
#   * PR #2515 — the chat fixes olai waited on. A tool event carries a call's
#     arguments and answer apart, and the transcript keeps each until a frame
#     states it again; a call's panes come from its content alone; a helper's
#     card says its end comes on its own channel. Every steering leg here
#     declares `Steering.noTurn`, so a steer an agent with no queue did not
#     take stays on its row, not sent. Pi's leg declares
#     `terminalAuth.program`, and OpenCode's `listedIn` answers `childOf`.
#     https://github.com/juspay/kolu/pull/2515
#
#   * PR #2516 — the fold under a tool row is kolu's, from the two halves it
#     keeps. `packages/plugins/chat/src/read-call.ts` writes no `detail` and
#     answers `drawsAnswer` for the one reply olai draws; the client's
#     `advertised` option and the frame's `row` / `reply` are gone, and chat's
#     browser draws no reply on a failed row.
#     https://github.com/juspay/kolu/pull/2516
#
# NOTE THE ATTR RENAME. Members are `kolu-surface`, not `kolu-src-surface`:
# the slug is kolu's now, and a consumer inventing its own would be one more
# thing to keep in step.

{ pkgs, extraSeeds ? [ ], pinnedSources ? { } }:

let
  npins = import ../npins;

  consumer = import "${npins.kolu}/nix/consumer.nix" {
    inherit pkgs;
    src = npins.kolu;

    # THE SEEDS — what olai's own source imports by name. The list is in TWO
    # halves, and the halves are different owners: the ROOT's eight are what
    # olai's app is built on wherever it likes — the framework (`@kolu/surface*`,
    # imported anywhere, like `effect`), the protocol vocabulary
    # (`@kolu/acp`, whose `./wire` half `@olai/surface` re-exports and whose
    # `./engine` half every engine plugin registers against), the ACP client
    # and conversation every agent runs through (`@kolu/acp-client`,
    # `@kolu/acp-harness`), the Claude engine's own leg (`@kolu/acp-claude`)
    # and the subprocess socket under all of them
    # (`@kolu/child`) — and the rest is
    # the padi INTEGRATION the `kolu` plugin owns. A tenant seed is declared
    # beside the tenant, in `packages/plugins/kolu/default.nix`'s `koluSeeds`,
    # and arrives here as `extraSeeds` through the fold — so this file's own
    # list may name only what the framework asks for, and a tenant's needs
    # never have to migrate up to the root to be seen.
    #
    # `@kolu/padi-client` and `@kolu/terminal-vocab` are not here because they
    # are not seeds: they arrive through `@kolu/solid-dockrow`, whose closure is
    # 41 of the 48. That naming is load-bearing and was wrong here for a round —
    # it credited `@kolu/detect`, whose closure is ONE member, itself. Nothing
    # was missing, because the twelve-seed union is the same 48 either way; but an
    # edit that believed it and dropped the dock row would hydrate a tree with no
    # `@kolu/padi-client` in it while `olai-plugin-kolu/appliance` still imports it, and
    # the sibling walk that used to catch exactly that is gone by design.
    #
    # `@kolu/acp` is a LEAF — its closure is one member, itself — so the seed
    # buys exactly the directory it names. `@kolu/acp-claude` adds nothing to
    # the union — it is in `@kolu/acp-harness`'s closure already — and is named
    # anyway, because `olai-plugin-claude` imports it directly and a member that
    # arrives only through another package's closure is the hazard the dock-row
    # paragraph above describes: the day that other seed moves, the import
    # nobody declared hydrates nothing.
    seeds = [
      "@kolu/acp"
      # the Claude engine's own leg, model table and pinned adapter, which
      # `olai-plugin-claude`'s server, install and testlib halves import.
      "@kolu/acp-claude"
      # the ACP client chat runs every agent through: the subprocess, the
      # handshake, sessions, turns, sign-in.
      "@kolu/acp-client"
      # the conversation above that client: the turns, the rows a panel draws,
      # and the bodies held for a conversation nobody is in.
      "@kolu/acp-harness"
      # every subprocess olai starts — chat's agent, a pane's `git`, the
      # browser's chromium, the web build — comes from this one socket.
      "@kolu/child"
      "@kolu/surface-app"
      "@kolu/surface-cli"
      "@kolu/surface-mcp"
    ] ++ extraSeeds;

    # The second pin, grafted. `revision` is not decoration: kolu compares it
    # against the revision its own closure records and throws if they differ,
    # naming both — so the two repositories cannot drift apart silently, which
    # is precisely what the retired shell check was watching for. The kolu
    # plugin declares it as `koluPins."osfacts-client"` (its own manifest),
    # and the fold hands it here.
    inherit pinnedSources;
  };
in
consumer
