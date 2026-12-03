/**
 * DOES THE SHIPPED CLAUDE ADAPTER READ THE VARIABLE THIS PLUGIN SETS — asked of
 * the built `claude-agent-acp`, in the build sandbox, with no Claude Code.
 *
 * ## Why this exists as its own leg
 *
 * kolu's adapter carries no Claude Code. It refuses to start until a spawner
 * names one in `CLAUDE_CODE_EXECUTABLE`, an absolute path to an executable
 * regular file. `../src/server.ts` sets that variable on every spawn, from the
 * copy the `agent-distro` plugin downloaded or the one `OLAI_CLAUDE` names.
 * The name lives in `./cli.ts`, which both sides read — but the wrapper is
 * kolu's, built from olai's kolu pin, and a kolu bump that renames its side
 * would leave this plugin setting a variable nothing reads. Nothing else in
 * CI would notice: every browser scenario runs the scripted adapter, and the
 * live scripts need an account.
 *
 * ## What it asks, and what it does not
 *
 * It writes a stand-in `claude` that answers `--version` with a line of its
 * own, starts the BUILT wrapper with only `CLAUDE_CODE_EXECUTABLE` set to that
 * file, and asks it `--cli --version`. The only way the stand-in's line can
 * come back is that the wrapper read this variable, so the check passes on the
 * pair and needs no real Claude Code at build time. It does not open a session:
 * the adapter answers a handshake by itself, which is a different claim, and
 * the downloaded copy is held to that in chat.
 *
 * Run by `checks.plugin-claude-adapter` (`../default.nix`), which hands it
 * this file and `./cli.ts` and nothing else:
 *
 *     bun adapter.check.ts <claude-agent-acp> <work dir>
 *
 * The second argument is a fresh directory the check writes its stand-in
 * `claude` into; it is not `HOME`, and it is not the adapter's store path.
 */

import { spawn } from "node:child_process"
import { chmodSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { CLAUDE_CLI_ENV } from "./cli.ts"

const [adapter, work] = process.argv.slice(2)
if (adapter === undefined || work === undefined) {
  console.error("usage: adapter.check.ts <claude-agent-acp> <work dir>")
  process.exit(2)
}

/** What the stand-in prints, and the only thing this check looks for in the
 *  adapter's answer. */
const MARK = "olai-adapter-check-stub"
const stub = join(work, "claude")
writeFileSync(
  stub,
  `#!/bin/sh
case "$1" in
  --version)
    echo "${MARK} 0.0.0"
    exit 0
    ;;
esac
echo "this stand-in claude answers --version and nothing else" >&2
exit 1
`,
)
chmodSync(stub, 0o755)

const fail = (why: string): never => {
  console.error(`claude adapter check: ${why}`)
  child.kill()
  process.exit(1)
}

// The variable and nothing else: an empty environment is the claim that the
// wrapper's own lookup is the only thing that can supply a `claude`.
const child = spawn(adapter, ["--cli", "--version"], {
  env: { [CLAUDE_CLI_ENV]: stub },
  stdio: ["ignore", "pipe", "pipe"],
})

const deadline = setTimeout(() => fail("no answer to `--cli --version` within 60s"), 60_000)
let said = ""
let complained = ""
child.stdout.on("data", (chunk: Buffer) => {
  said += chunk.toString()
})
child.stderr.on("data", (chunk: Buffer) => {
  complained += chunk.toString()
})
// A path that does not exist or cannot run is the adapter not starting, said in
// this check's own words rather than as an unhandled spawn error.
child.on("error", (error) => fail(`the adapter did not start: ${error.message}`))
child.on("exit", (code, signal) => {
  clearTimeout(deadline)
  if (code !== 0) {
    fail(
      `the adapter exited (${code ?? signal}) asking the ${CLAUDE_CLI_ENV} program for its version, and said: ${complained.trim()}`,
    )
  }
  if (!said.includes(MARK)) {
    fail(`the adapter did not answer with the stand-in's own line (${MARK}); it said: ${said.trim()}`)
  }
  console.log(said.trim())
  process.exit(0)
})
