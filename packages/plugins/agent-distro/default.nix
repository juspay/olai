# AGENT-DISTRO'S NIX HALF — the plugin's own `default.nix`, in the fold's
# contract.
#
# The plugin fetches one coding agent at a time from agent-distro's binary
# cache, the first time a conversation with it starts. Where to look is
# agent-distro's own answer, read here from its `lib` at olai's
# `agent-distro` pin and baked into the `olai` wrapper as knobs, so nothing in
# TypeScript spells an index, a cache or a schedule:
#
#   * the index's `rawBase` (`lib/ca-index.nix`), which names each published
#     agent at `latest/<system>/<name>.json`;
#   * the cache's URL and signing key (`lib/cache.nix`), which `nix copy`
#     reads a signed path from;
#   * the update schedule (`lib/schedule.nix`): a period and the offset of its
#     first boundary, in seconds, which upstream's `updateDue` reads.
#
# `nix` goes on the wrapper's PATH BEHIND the machine's own, as kolu's wrapper
# does: the machine's `nix` (whose daemon and trust settings a person chose)
# answers when there is one, and this one only where there is none.
#
# Every knob is a `--set-default`, so a person (or a test) setting the
# variable wins, and an empty value is the off switch: with no index there is
# nothing to fetch, and each agent's own variable is the only way to run it.
{ pkgs, pins, ... }:
let
  src = pins.agent-distro;
  caIndex = import "${src}/lib/ca-index.nix";
  cache = import "${src}/lib/cache.nix";
  schedule = import "${src}/lib/schedule.nix" pkgs.lib;
in
{
  # THE READER, THE ROUTE AND THE PULL — `readPublishedClosure`,
  # `closureRoute` and `pullClosure`, the same three kolu's own agent delivery
  # is built on — and upstream's own `updateDue`, the rule its schedule is read
  # with. The second is the `@juspay/agent-distro` graft, whose pin the kolu
  # plugin supplies at this same revision.
  koluSeeds = [ "@kolu/surface-remote" "@juspay/agent-distro" ];
  knobs = {
    OLAI_AGENT_DISTRO_INDEX = { kind = "value"; path = caIndex.rawBase; };
    OLAI_AGENT_DISTRO_CACHE = { kind = "value"; path = cache.url; };
    OLAI_AGENT_DISTRO_KEY = { kind = "value"; path = cache.publicKey; };
    OLAI_AGENT_DISTRO_SCHEDULE = {
      kind = "value";
      path = "${toString schedule.updatePeriodSeconds} ${toString schedule.updateOffsetSeconds}";
    };
    OLAI_AGENT_DISTRO_NIX = { kind = "fallback-dir"; path = "${pkgs.nix}/bin"; holds = "nix"; };
  };
}
