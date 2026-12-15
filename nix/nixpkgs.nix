# Pinned nixpkgs import — managed by npins (the kolu convention: zero flake
# inputs; sources arrive via fetchTarball). To update: `just update-pins`.
#
# The kolu sources are not an overlay: `nix/kolu.nix` is a function of `pkgs`
# (kolu's `consumer.nix` builds its copies from one), and an overlay that
# needs the package set it is extending is a cycle. Consumers take the
# sources from `(import ./nix/kolu.nix { inherit pkgs; }).packages` —
# already-realized derivations reached by name, not spliced into `pkgs`.
let
  sources = import ../npins;
in
args: import sources.nixpkgs args
