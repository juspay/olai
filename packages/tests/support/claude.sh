# THE LIVE DRIVERS' ONE REQUIREMENT — a real, signed-in Claude Code.
#
# `tasks.sh`, `node-live.sh` and `panel-live.sh` all drive the pinned adapter
# against a real agent, and each must stop at once with the same sentence when
# no copy is handed in. One guard rather than three copies: what a live driver
# needs is one fact, and it revs when the product's variables change rather
# than with any driver's own subject.
#
#   . support/claude.sh
#   require_claude "$0"    # reads CLAUDE; exits 2 with one sentence if unset
require_claude() {
  if [ -z "${CLAUDE:-}" ]; then
    echo "${1##*/} needs a real, signed-in Claude Code: set CLAUDE=/path/to/claude" >&2
    exit 2
  fi
}
