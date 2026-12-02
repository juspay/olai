# CODEX'S NIX HALF — the plugin's own `default.nix`, in the fold's contract.
#
# The Codex engine owns a separate pin and derivation from the patched
# Claude/Pi pair: its adapter moves on its own release clock, independently of
# the shared `acp/` shim. The adapter — the npm pin and the ACP wrapper olai
# spawns, with no Codex CLI inside it — lives in `./acp/default.nix` beside
# this file, and THIS file is the fold door that surfaces it: the
# `OLAI_ACP_CODEX` knob and the `codex-agent` package. The Codex it drives is
# fetched at run time (`agent-distro`), not built here.
{ pkgs, pins, kit, b2n ? null, ... }:
let
  # The plugin's adapter, a buildNpmPackage over its pin.
  codexAgent = pkgs.callPackage ./acp { };
in
{
  # THE CODEX ROW'S EXECUTABLE RESOURCE. `file` kind: the knob points at the
  # wrapper itself, so the `just nix` lane can assert it is executable.
  knobs.OLAI_ACP_CODEX = {
    kind = "file";
    path = "${codexAgent}/bin/codex-acp";
  };
  # Exported as `codex-agent`; the flake aliases `.#codex-agent` to this.
  packages.codex-agent = codexAgent;
}
