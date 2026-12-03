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
#         own service contract, carried beside `@kolu/padi-client`, supplied
#         by the ODU PLUGIN from olai's `odu` pin (below). Kolu's closure still
#         records the revision it was built against, but it no longer copies
#         these three: a second copy would be a second revision in one `tsc`.
#
#     kolu names each in the closure and says which pin and revision it must
#     come from; olai supplies the tree and kolu REFUSES AT EVAL if the two
#     revisions disagree. That refusal is what retired
#     `scripts/check-osfacts-pin.sh`: the check moved from a shell script
#     running in one `just` leg to the moment the build graph is evaluated,
#     which is every leg. The kolu pin only decides WHICH revisions those are;
#     it is not the reason any of them is a graft. A member another plugin
#     hydrates is that plugin's to copy, and the root says which those are
#     (`hydratedElsewhere`); one with no owner is still a named throw.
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
#     (the wrapper, its env, and which `claude` it drives) over the floor that
#     `packages/agent-distro/package.nix` builds from olai's `agent-distro` pin,
#     so olai's Claude drives the Claude Code agent-distro ships, the one kolu
#     drives, and offers the models it offers. `LAUNCHER_SETTINGS` from
#     `@kolu/acp-claude` is what that launcher passes as `--settings`;
#     `olai-plugin-claude`'s `compacting` restates it, because session
#     settings replace it. Both Nix files are imported by path, so a rename in
#     kolu fails olai's eval at the bump. https://github.com/juspay/kolu/pull/2431
#
#   * PR #2443 — `kolu-antigravity`: the Antigravity CLI (`agy`) as an agent
#     kind. A kolu terminal running `agy` reaches the kolu plugin's Dock row
#     with kolu's "A" mark and its states, through `@kolu/solid-dockrow`'s
#     closure and nothing of olai's; and `kolu-antigravity/schemas` gives
#     `olai-plugin-antigravity` the name, the mark and the binary's name its
#     chat engine shows and looks for. https://github.com/juspay/kolu/pull/2443
#
# NOTE THE ATTR RENAME. Members are `kolu-surface`, not `kolu-src-surface`:
# the slug is kolu's now, and a consumer inventing its own would be one more
# thing to keep in step.

{ pkgs, extraSeeds ? [ ], pinnedSources ? { }, hydratedElsewhere ? [ ] }:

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

    # The pinned members kolu cannot ship and this tree supplies. `revision`
    # is not decoration: kolu compares it against the revision its own closure
    # records and throws if they differ, naming both — so the two repositories
    # cannot drift apart silently, which is precisely what the retired shell
    # check was watching for. The kolu plugin declares osfacts-client and
    # `@juspay/agent-distro` in its own manifest, and the fold hands them here.
    inherit pinnedSources;
  };

  # WHICH PIN OWNS A PINNED MEMBER. Kolu's closure names members it cannot
  # ship (gitignored upstream) and refuses a `pinnedSources` revision that
  # disagrees with the record. That check keeps one revision of a grafted
  # package in the tree kolu builds. A member ANOTHER plugin hydrates is
  # already supplied from its own pin: odu's three `@odu/*` packages are the
  # standing case, hydrated by the odu plugin from the odu pin, so kolu must
  # not copy a second (and possibly older) tree over them. Those names arrive
  # as `hydratedElsewhere` — the fold's own hydrate destinations.
  adopted = builtins.filter (name: builtins.elem name hydratedElsewhere) (builtins.attrNames consumer.pins);

  # NOTHING MAY FALL BETWEEN THE OWNERS. A pinned member is either supplied
  # here (`pinnedSources`) or copied by the plugin that owns its pin; a member
  # neither owned nor supplied would otherwise reach the copier as an absent
  # source and fail minutes into a build. This says so at eval.
  unowned = builtins.filter
    (name: !(builtins.elem name hydratedElsewhere) && !(builtins.hasAttr name pinnedSources))
    (builtins.attrNames consumer.pins);
  _ownedOk =
    if unowned == [ ] then true
    else
      throw ''
        kolu/nix/consumer.nix: these pinned members belong to no pin this tree supplies:

          ${builtins.concatStringsSep "\n        " unowned}

        Pass each from its own pin in `pinnedSources`, or hydrate it from the
        plugin that owns that pin (the fold's `hydrate` destinations).
      '';

  # KOLU'S OWN ARGV, rebuilt rather than taken verbatim: `consumer.hydrateArgs`
  # forces every member's source path, which for an adopted member would ask
  # kolu's `sourceFor` for a tree it no longer owns. The shape stays kolu's own
  # (store path then package name); the source is the pin that owns it.
  hydrateArgFor = name:
    let
      src =
        if builtins.hasAttr name pinnedSources then pinnedSources.${name}.src
        else "${npins.kolu}/${consumer.dirs.${name}}";
    in
    "${src} ${name}";
  hydrateNames = builtins.filter (name: !(builtins.elem name adopted)) consumer.names;
  hydrateArgs = builtins.concatStringsSep " " (map hydrateArgFor hydrateNames);
in
assert _ownedOk;
consumer // { inherit hydrateArgs; }
