# CLAUDE'S NIX HALF — the plugin's own `default.nix`, in the fold's contract.
#
# The Claude Code engine ships its ACP adapter Pinned — every documented way of
# starting olai must come with one. The adapter is KOLU'S DERIVATION, built here
# from olai's own pin: kolu's `nix/packages/acp-adapter.nix` (the npm shim, the
# patches and names from `@kolu/acp-claude`, the wrapper and the env it arms).
# It carries no Claude Code: `src/server.ts` names the `claude` when it starts
# the adapter — the copy the `agent-distro` plugin downloads the first time a
# conversation with Claude starts, or the one `OLAI_CLAUDE` names.
#
# THIS file owns only olai's own lines: the knob `KOLU_ACP_AGENT`, a `file` the
# fold bakes into the `olai` wrapper with `--set-default` as it does for every
# plugin knob, the flake output `.#claude-agent` — `packages.claude-agent`,
# arrived at through the fold's disjoint-union merge rather than a root line —
# and the sandboxed check that the variable this plugin's server sets is the one
# the shipped wrapper reads.
{ pkgs, pins, ... }:
let
  # kolu's adapter, bare. Whoever starts it names the `claude` it drives in the
  # variable `src/cli.ts` spells; the check below proves the shipped wrapper
  # reads that spelling.
  adapter = pkgs.callPackage "${pins.kolu}/nix/packages/acp-adapter.nix" { };
in
{
  # THE PACKAGE THIS ENGINE'S SOURCE IMPORTS out of the kolu pin — the leg, the
  # model table, the remote signals and the name — folded into the root's
  # seeds the way every tenant's `koluSeeds` are.
  koluSeeds = [ "@kolu/acp-claude" ];
  # THE CLAUDE ROW'S EXECUTABLE RESOURCE. `file` kind: the knob points at the
  # adapter itself, so the `just nix` lane can assert it is executable.
  knobs.KOLU_ACP_AGENT = {
    kind = "file";
    path = "${adapter}/bin/claude-agent-acp";
  };
  # Exported by the flake as `.#claude-agent`.
  packages.claude-agent = adapter;
  # SANDBOXED ADAPTER CHECK — `checks.plugin-claude-adapter`: the built wrapper,
  # started in the build sandbox with only `CLAUDE_CODE_EXECUTABLE` set, naming
  # a stub script, must answer `--cli --version` with the stub's own line
  # (`src/adapter.check.ts` says why). It reads the variable's name out of
  # `src/cli.ts`, the module `src/server.ts` reads, so a kolu bump that renames
  # the wrapper's variable fails here. The two files are the check's whole
  # source: nothing else of this repository is on its graph.
  checks = { ... }: {
    adapter = pkgs.runCommand "olai-plugin-claude-adapter"
      {
        nativeBuildInputs = [ pkgs.bun ];
        probe = pkgs.linkFarm "olai-plugin-claude-adapter-probe" [
          {
            name = "adapter.check.ts";
            path = ./src/adapter.check.ts;
          }
          {
            name = "cli.ts";
            path = ./src/cli.ts;
          }
        ];
        inherit adapter;
      } ''
      export HOME=$TMPDIR
      # A real directory rather than the link farm itself: bun resolves a
      # module's real path, so `./cli.ts` beside a SYMLINK named
      # `adapter.check.ts` would be looked for beside the store file.
      mkdir $TMPDIR/probe
      cp $probe/adapter.check.ts $probe/cli.ts $TMPDIR/probe/
      bun $TMPDIR/probe/adapter.check.ts $adapter/bin/claude-agent-acp $TMPDIR
      mkdir -p $out
      echo "$adapter/bin/claude-agent-acp" > $out/ok
    '';
  };
}
