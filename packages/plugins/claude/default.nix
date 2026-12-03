# CLAUDE'S NIX HALF — the plugin's own `default.nix`, in the fold's contract.
#
# The Claude Code engine ships its ACP adapter Pinned — every documented way of
# starting olai must come with one. The adapter is KOLU'S DERIVATION, built
# here from olai's own pins: kolu's `nix/packages/acp-adapter.nix` (the npm
# shim, patches and names from `@kolu/acp-claude`, the wrapper and the env it
# arms), which carries no Claude Code of its own, paired through its
# `passthru.driving` with `bin/claude` of agent-distro's Claude launcher, built
# from olai's `agent-distro` pin. So the Claude Code olai's Claude talks to is
# the one agent-distro ships, the one kolu's terminals and kolu's own adapter
# run, and a kolu pin bump moves adapter and CLI together. kolu's adapter file
# says in its header that another repository imports it by path and names its
# own `claude` through `driving`.
#
# THE LAUNCHER ALONE, not agent-distro's whole package. kolu's
# `packages/agent-distro/package.nix` returns only the package, which links
# every harness, so an adapter handed it would carry all of them. This file
# makes the same `mkLaunchers` call that file makes — agent-distro's flake
# `lib` over olai's pin, with agent-distro's OWN locked nixpkgs imported
# exactly as upstream's flake does (same revision, same system, `allowUnfree`
# for Claude Code, no overlays), because a byte off is a different store path
# from the one agent-distro's cache serves, and a compile — and takes its
# `claude` launcher. The other harnesses are fetched at run time by the
# `agent-distro` plugin, and are in no olai closure.
#
# THE FLOOR'S REVISION IS CHECKED HERE. kolu builds its own floor from one
# `agent-distro` revision, which it publishes for consumers in
# `nix/consumer-closure.json`; a different pin here would be a different
# Claude Code from the one kolu's terminals and adapter run. So this file
# refuses at eval when olai's `agent-distro` pin and that record disagree,
# naming both. It does not lean on the kolu plugin's graft guard: that one
# compares only while the kolu plugin's seeds happen to reach
# `@juspay/agent-distro`.
#
# THIS file owns only olai's own lines: that revision check, the launcher
# call, the knob `KOLU_ACP_AGENT`, a `file` the fold bakes into the `olai`
# wrapper with `--set-default` as it does for every plugin knob, the flake
# output `.#claude-agent` — `packages.claude-agent`, arrived at through the
# fold's disjoint-union merge rather than a root line — and the sandboxed
# check that the built adapter answers a model picker.
{ pkgs, pins, ... }:
let
  src = pins.agent-distro;
  koluFloor = (builtins.fromJSON (builtins.readFile "${pins.kolu}/nix/consumer-closure.json")).members."@juspay/agent-distro".pin.revision;
  # agent-distro's flake outputs with olai's nixpkgs as its `nixpkgs` input.
  # Only `lib` is read: a plain value, so this never instantiates the flake's
  # own per-system package sets.
  distro = (import "${src}/flake.nix").outputs {
    nixpkgs = { outPath = pkgs.path; inherit (pkgs) lib; };
  };
  lockedNixpkgs = (builtins.fromJSON (builtins.readFile "${src}/flake.lock")).nodes.nixpkgs.locked;
  nixpkgsSource = builtins.fetchTarball {
    url = "https://github.com/NixOS/nixpkgs/archive/${lockedNixpkgs.rev}.tar.gz";
    sha256 = lockedNixpkgs.narHash;
  };
  pkgsUpstream = import nixpkgsSource {
    inherit (pkgs.stdenv.hostPlatform) system;
    config = { allowUnfree = true; };
  };
  # The Claude Code launcher, `bin/claude`, as the store path agent-distro
  # publishes inside its package.
  launcher =
    if pins.agent-distro.revision != koluFloor then
      throw "claude plugin: olai's agent-distro pin is ${pins.agent-distro.revision}, but the kolu pin (${pins.kolu.revision}) builds its floor from ${koluFloor}; move the agent-distro pin to ${koluFloor}"
    else
      (distro.lib.mkLaunchers {
        pkgs = pkgsUpstream;
        # The shape upstream's flake passes as `nixpkgs`: its `rev` and
        # `narHash` let the launcher name nixpkgs by a locked reference
        # rather than hold its source.
        nixpkgs = { outPath = nixpkgsSource; inherit (lockedNixpkgs) rev narHash; };
      }).claude;
  # kolu's adapter carries no `claude`; `driving` fixes this launcher's
  # `bin/claude` as the one it starts, and runs it once at build time.
  adapter = (pkgs.callPackage "${pins.kolu}/nix/packages/acp-adapter.nix" { }).passthru.driving "${launcher}/bin/claude";
in
{
  # THE PACKAGE THIS ENGINE'S SOURCE IMPORTS out of the kolu pin — the leg, the
  # model table, the remote signals and the name — folded into the root's
  # seeds the way every tenant's `koluSeeds` are.
  koluSeeds = [ "@kolu/acp-claude" ];
  # THE CLAUDE ROW'S EXECUTABLE RESOURCE. `file` kind: the knob points at the
  # wrapper itself, so the `just nix` lane can assert it is executable.
  knobs.KOLU_ACP_AGENT = {
    kind = "file";
    path = "${adapter}/bin/claude-agent-acp";
  };
  # Exported by the flake as `.#claude-agent`.
  packages.claude-agent = adapter;
  # SANDBOXED ADAPTER CHECK — `checks.plugin-claude-adapter`: the built adapter,
  # spoken to over ACP in the build sandbox with an empty `HOME`, no
  # credentials and no network, must answer `session/new` with a `model`
  # picker of at least one row (`src/adapter.check.ts` says why, and why it
  # names no model). It reads no other source of this repository, so it takes
  # the probe file alone rather than the staged `tree` the other plugins'
  # surface checks run in.
  checks = { ... }: {
    adapter = pkgs.runCommand "olai-plugin-claude-adapter"
      {
        nativeBuildInputs = [ pkgs.bun ];
        probe = ./src/adapter.check.ts;
        inherit adapter;
      } ''
      export HOME=$TMPDIR
      mkdir $TMPDIR/empty-home
      bun $probe $adapter/bin/claude-agent-acp $TMPDIR/empty-home
      mkdir -p $out
      echo "$adapter/bin/claude-agent-acp" > $out/ok
    '';
    # ONE HARNESS IN THE CLOSURE — `checks.plugin-claude-closure`: the built
    # adapter's closure holds no other agent-distro launcher and not
    # agent-distro's whole package. Those are fetched at run time, and an
    # adapter that carried them again would put every agent back into olai.
    closure = pkgs.runCommand "olai-plugin-claude-closure"
      { closure = pkgs.closureInfo { rootPaths = [ adapter ]; }; } ''
      if grep -E '^/nix/store/[a-z0-9]{32}-(agent-distro|agy|codex|omp|opencode|pi)$' $closure/store-paths; then
        echo "the Claude adapter's closure carries the launchers above, which olai fetches instead" >&2
        exit 1
      fi
      grep -qE '^/nix/store/[a-z0-9]{32}-claude$' $closure/store-paths
      mkdir -p $out
      cp $closure/store-paths $out/store-paths
    '';
  };
}
