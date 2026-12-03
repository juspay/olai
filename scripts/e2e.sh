#!/usr/bin/env bash
# THE BROWSER SUITE, as the justfile's `e2e` and `e2e-shipped` legs run it:
#
#   scripts/e2e.sh <attr> <solid> <retry> [cucumber args…]
#
# Build `attr`, assert its client is `solid`'s (`OLAI_E2E_SOLID`), run the
# suite with the remaining arguments, and print where a failure's evidence is.
# `retry`, when not empty, is the retry budget the leg fixes whatever the
# environment says; empty leaves `CUCUMBER_RETRY` to the caller.
# `OLAI_E2E_SHELL` is the command that enters the e2e dev shell (the
# justfile's `nix_shell_e2e`), empty when the caller is already in it.
#
# A script rather than a private recipe with arguments, so each leg has a body
# of its own and odu runs exactly what it ran before: one recipe per leg, its
# environment (and a shard's `ODU_SHARD_INDEX`/`ODU_SHARD_TOTAL`) inherited,
# the way `test` calls `scripts/test-shard.sh`.
#
# NOT `-e`: a failing suite is this script's whole subject, and the evidence
# below has to be printed BEFORE the status is handed on.
set -uo pipefail

attr=$1
solid=$2
retry=$3
shift 3

bin="$(sh scripts/nix-out.sh "$attr")/bin/olai"
export OLAI_E2E_SOLID="$solid"
if [[ -n "$retry" ]]; then export CUCUMBER_RETRY="$retry"; fi
#
# WHERE A FAILURE'S EVIDENCE GOES, and why the script chooses the name.
#
# Odu runs this leg in a COPY of the worktree and exports exactly one thing
# from it: the leg's stdout, to `.ci/<sha>/<platform>/<leg>.log`. There is no
# artifact interface (`odu logs <node>` is the whole of it), and the path is
# keyed by SHA alone — so a second attempt on one commit overwrites the first.
# A CI failure on this branch was lost exactly that way.
#
# So the suite writes its evidence OUTSIDE the sandbox, under a directory this
# script names with the commit AND a token no second attempt repeats, and the
# script prints the notes afterwards so the pointer rides out on the one stream
# that is exported. Printing from inside Cucumber does not work: it replaces
# the streams for the length of a test case to file their output as
# attachments, and this suite's formatter prints none.
export OLAI_E2E_ATTEMPT="${OLAI_E2E_ATTEMPT:-$(git rev-parse --short HEAD 2>/dev/null || echo nosha)-$(date -u +%Y%m%dT%H%M%SZ)-$$${ODU_SHARD_INDEX:+-shard$ODU_SHARD_INDEX}}"
export OLAI_E2E_EVIDENCE="${OLAI_E2E_EVIDENCE:-${XDG_STATE_HOME:-$HOME/.local/state}/olai/e2e-evidence}"
cd packages/tests || exit 2
# `cd` rather than `bun --cwd`: with --cwd, bun swallows the script name and
# prints its own help with status 0, which reads as a passing leg that ran no
# tests at all.
if [[ -n "${ODU_SHARD_TOTAL:-}" ]]; then
  export CUCUMBER_SHARD="$((ODU_SHARD_INDEX + 1))/$ODU_SHARD_TOTAL"
fi
# `OLAI_E2E_SHELL` is split into words on purpose: it is a command line.
# shellcheck disable=SC2086
OLAI_BIN="$bin" ${OLAI_E2E_SHELL:-} bun run test "$@"
status=$?
kept="$OLAI_E2E_EVIDENCE/$OLAI_E2E_ATTEMPT"
if [[ -d "$kept" ]]; then
  echo "olai-e2e-evidence: kept in $kept"
  # `|| true` on every line of this block: evidence that cannot be printed must
  # not turn a red leg green or a green one red.
  for note in "$kept"/*.txt; do [[ -e "$note" ]] && cat "$note" || true; done
  ls -1 "$kept" | sed 's/^/olai-e2e-evidence: file /' || true
fi
exit $status
