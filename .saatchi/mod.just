# env from saatchi: PORT (bind), HOME (already .saatchi/home), DATA (serve this)
#
# The spec's recipe is `bun run olai web --port "$PORT" --dir "$DATA"`. olai's
# CLI is `web <directory> --port` (positional directory, no `--dir`), there is
# no package.json `olai` script, and the working-tree server will not boot
# without OLAI_DIST_DIR. `bun` is a flake input, so outside a devShell the
# exec has to re-enter one — the same `nix_shell` the root justfile uses.
root := justfile_directory() + "/.."
nix_shell := if env('IN_NIX_SHELL', '') != '' { '' } else { 'nix develop ' + root + ' --accept-flake-config -c' }

serve:
    #!/usr/bin/env bash
    set -euo pipefail
    cd {{root}}
    # saatchi points HOME at .saatchi/home (olai's state). Caches must not
    # follow it: `git clean -fx .saatchi/` would then cold-start nix+bun
    # inside the 30s readiness deadline.
    user_home=$(getent passwd "$(id -un)" | cut -d: -f6)
    : "${user_home:?could not resolve the real home directory}"
    export XDG_CACHE_HOME="${XDG_CACHE_HOME:-$user_home/.cache}"
    export BUN_INSTALL_CACHE_DIR="${BUN_INSTALL_CACHE_DIR:-$user_home/.bun/install/cache}"
    # saatchi serves DATA in place. When that's the tracked fixtures, a
    # writing section would mutate them. Copy into data/ (throwaway) and
    # serve the copy.
    fixtures="{{root}}/.saatchi/fixtures"
    scratch="{{root}}/.saatchi/data"
    if [[ "$(realpath "$DATA")" == "$(realpath "$fixtures")" ]]; then
        rm -rf "$scratch"
        mkdir -p "$scratch"
        cp -a "$DATA"/. "$scratch"/
        DATA="$scratch"
    fi
    {{ nix_shell }} just build-client
    # The one place the server is told to look (justfile:25).
    export OLAI_DIST_DIR="$PWD/packages/web/dist"
    # The one law for every knob that reaches the served server: THE CALL
    # ANSWERS, the recipe passes through, EMPTY IS OFF — the recipe itself
    # decides nothing. A pi row needs BOTH HALVES HANDED IN SEPARATELY, and
    # they are two different programs: OLAI_ACP_PI is the adapter (PI_AGENT),
    # OLAI_PI is the `pi` the adapter wraps (PI). One input for both would
    # tell the adapter to run itself as `pi`.
    # THE CALL ANSWERS: AGENT/PI_AGENT/PI/CLAUDE from the environment, else a
    # seed file in HOME. Empty switches that engine off.
    if [[ -z "${AGENT:-}" && -f "$HOME/olai-acp-agent" ]]; then
        AGENT="$(cat "$HOME/olai-acp-agent")"
    fi
    export KOLU_ACP_AGENT="${AGENT:-}"
    # THE CALL ANSWERS: ODU_WEB_ORIGIN from the environment, else a seed
    # file in HOME. Empty leaves the plugin's own default origin.
    if [[ -z "${ODU_WEB_ORIGIN:-}" && -f "$HOME/odu-web-origin" ]]; then
        export ODU_WEB_ORIGIN="$(cat "$HOME/odu-web-origin")"
    fi
    export OLAI_ACP_PI="${PI_AGENT:-}"
    if [[ -z "${PI:-}" && -f "$HOME/olai-pi" ]]; then
        PI="$(cat "$HOME/olai-pi")"
    fi
    # Nothing handed in is OFF, not a download: a screenshot run reaches
    # agent-distro's index only when the call names a `pi` to reach it with.
    export OLAI_PI="${PI:-}"
    # CLAUDE NAMES THE `claude` CLAUDE CODE'S ADAPTER DRIVES — the other half
    # of the row, on Pi's rule: a scripted `AGENT` needs a `CLAUDE` handed in,
    # and nothing handed in is OFF rather than a download.
    if [[ -z "${CLAUDE:-}" && -f "$HOME/olai-claude" ]]; then
        CLAUDE="$(cat "$HOME/olai-claude")"
    fi
    export OLAI_CLAUDE="${CLAUDE:-}"
    # The pinned Himalaya the mail row spawns, the same value default.nix bakes
    # on the packaged wrapper — the row runs the pin, never one off PATH.
    export OLAI_HIMALAYA="$(sh scripts/nix-out.sh .#himalaya-bin)/bin/himalaya"
    # A PATH prefix for binaries under evidence — odu under a pin, or any
    # fixture build that should sit in front of the plugin's probes. The
    # one law holds: the call answers, empty is off.
    [[ -n "${EXTRA_PATH:-}" ]] && export PATH="$EXTRA_PATH:$PATH"
    # Policy is authored in $DATA/_olai/Settings.olai before this run.
    exec {{ nix_shell }} bun packages/server/src/main.ts web "$DATA" --port "$PORT"
