# The Codex adapter pin

This directory is the executable half of `olai-plugin-codex`: one Nix
derivation producing `bin/codex-acp`. It fetches a fixed upstream release and
uses that release's own manifest and lockfile. That lockfile also pulls in a
native `@openai/codex` CLI, which the build deletes: the adapter drives the
Codex the engine hands it as `CODEX_PATH`, which is agent-distro's copy,
downloaded on first use, or the one `OLAI_CODEX` names.

It is deliberately not built from the npm-shim builder pi's adapter comes
through (`kit.npmAdapter`, kolu's `nix/npm-adapter.nix`, read out of the kolu
pin, over a shim lockfile). Codex has its
own upstream release clock and native platform layout, so its derivation
belongs here, next to this plugin's `default.nix`, and a Codex bump rebuilds
only this output.

To update it, change the release, set both hashes in `default.nix` to fake
hashes, and build:

```sh
nix build .#codex-agent
```

Replace each fake hash with the value its failed fixed-output build reports.

The build runs three Vitest files inside the pinned source: upstream's
`steer-events.test.ts` and `plan-review-events.test.ts` (the steering
opt-in olai sends, including while a plan approval is pending), and olai's own
`permission-mode.test.ts.in`, copied in, which drives each of the four modes
through a new and a loaded session to the next `turn/start`. A move that
changes those contracts fails here, before any olai test runs.

### What the move to 2.16.0 found (2026-12-15)

2.16.0 is the latest stable `@agentclientprotocol/codex-acp`. Its lockfile
resolves Codex CLI **0.177.4** and ACP SDK 2.15.0 (1.13.1 had 0.156.1 and
1.5.0). Both hashes were recalculated by Nix; the dependency hash covers the
four native tarballs, as before.

**No patch is applied.** Upstream merged the steering opt-in as
[PR #593](https://github.com/agentclientprotocol/codex-acp/pull/593)
(released in 2.4.0), built on the commit of the closed
[PR #441](https://github.com/agentclientprotocol/codex-acp/pull/441) that olai
used to fetch. A steer sent with `_meta.steering.idleBehavior:
"promptRequired"` that finds no turn answers
`{outcome: "promptRequired", reason: "noRunningTurn"}`, consumes nothing and
starts no turn, also while a plan approval is pending. Without the opt-in the
adapter starts the turn itself (`startedNewTurn`).

What changed for what olai reads, for a protocol-1 client sending the AIR
client meta:

| Surface | 2.16.0 | olai |
| --- | --- | --- |
| steering reply | as above; `injected` is the only answer that took the message | `leg.ts` counts only `injected` |
| MCP startup report | id is `mcp_startup.<encoded server>.<uuid>` (since 2.0.0); title unchanged | `serversInUpdate` reads the name from the title and checks the id |
| MCP call title | `server: tool` for an AIR client (2.0.0 tool call contract) | fake and feature use the real title |
| modes | `read-only` (now a read-only sandbox), `workspace-write` (new), `agent`, `agent-full-access`; a loaded session restores its saved permissions until a mode is set | unchanged: olai sets `agent-full-access` on every open |
| read, search, list output | sent once as `rawOutput`, not as `terminal_output` chunks, to a client declaring only `terminal_output` | drawn in the call's details; shell commands still stream |
| fast mode | a **Speed** select (off, fast, ultrafast) instead of a switch | drawn as a choice list |
| auth methods, `_auth/status_update`, `_meta.steering.supported`, `CODEX_PATH`, `CODEX_CONFIG`, AIR activity updates, `model` config option | unchanged | unchanged |
