# ANTIGRAVITY'S NIX HALF — the plugin's own `default.nix`, in the fold's contract.
#
# One line, and it is a declaration rather than a build: this plugin's own
# source imports `kolu-antigravity/schemas` by name (the agent's name, its mark
# and the binary's name), and `nix/kolu.nix` rules that a package imported by
# name is a seed of its importer. The member is already in the hydrated tree
# through the kolu plugin's Dock row; naming it here keeps this import from
# resting on another package's closure.
#
# Nothing is shipped: `agy` is agent-distro's copy, which the agent-distro
# plugin fetches the first time it is used, like opencode and omp.
{ pkgs, pins, kit, ... }:
{
  koluSeeds = [ "kolu-antigravity" ];
}
