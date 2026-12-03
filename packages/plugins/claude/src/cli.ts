/**
 * THE VARIABLE THE CLAUDE ADAPTER READS ITS `claude` FROM, spelled once.
 *
 * kolu's adapter carries no Claude Code. It refuses to start until the spawner
 * names one in this variable: an absolute path to an executable regular file,
 * or one sentence on stderr and exit 78 before node starts. {@link ./server.ts}
 * sets it on every spawn, from the copy the `agent-distro` plugin downloaded or
 * the one `OLAI_CLAUDE` names; `./adapter.check.ts` starts the shipped wrapper
 * with this same variable to prove the two still agree.
 *
 * IMPORTS NOTHING, and that is a contract rather than an accident: the build
 * check is handed this file and itself, so a name that reached another module
 * would drag that module's graph into the sandbox.
 */
export const CLAUDE_CLI_ENV = "CLAUDE_CODE_EXECUTABLE"
