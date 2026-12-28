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

### What the move to 2.18.0 found (2026-12-26)

2.18.0 is the latest stable `@agentclientprotocol/codex-acp`. Its lockfile
resolves Codex CLI **0.180.0** and ACP SDK 2.16.0 (2.16.0 had 0.177.4 and
2.15.0), the Codex olai downloads today. Both hashes were recalculated by Nix;
the dependency hash covers the four native tarballs, as before. The three
Vitest files pass unchanged.

**No patch is applied.** The steering opt-in is upstream's since 2.4.0
([PR #593](https://github.com/agentclientprotocol/codex-acp/pull/593)): a
steer sent with `_meta.steering.idleBehavior: "promptRequired"` that finds no
turn answers `{outcome: "promptRequired", reason: "noRunningTurn"}`, consumes
nothing and starts no turn, also while a plan approval is pending. Without the
opt-in the adapter starts the turn itself (`startedNewTurn`).

Fixes a person feels, from `CHANGELOG.md`: a cancelled turn stops its
foreground commands (2.16.2) and the subagents it started (2.18.0); an open
session keeps working when reopening it fails; auth status updates stay in
order with query answers.

What changed for what olai reads, for a protocol-1 client sending the AIR
client meta, read from source at `v2.16.0` and `v2.18.0`, not recorded:

| Surface | 2.18.0 | olai |
| --- | --- | --- |
| a finished command whose streamed output fell short | when part had streamed, the completion now carries the whole output again as a text `content` block beside `terminal_exit` ([PR #830](https://github.com/agentclientprotocol/codex-acp/pull/830)); 2.16.0 sent only `terminal_exit` then, and lost the rest. When nothing streamed, both send the whole output as one `terminal_output` chunk | when nothing streamed, the output shows once, then the exit status; when part had streamed, the whole output shows once, as text, and no exit status is shown: a call's panes come from its content alone, and this content names no terminal |
| token usage | `token_usage` per model call only to a client that advertises `tokenUsage`; `usage_update` unchanged | advertises none; reads `usage_update` |
| modes | `AgentMode.all()` adds a fifth mode only under `CODEX_ACP_EXTERNAL_SANDBOX=true` | sets nothing there; sets `agent-full-access` on every open |
| oldest Codex | `minimumCodexVersion: "0.166.0"` in `package.json` (2.17.0) | downloads 0.180.0 |
| Codex sleep items | reported as tool calls (2.17.0) | drawn as ordinary tool calls |
| steering reply, MCP startup report, MCP call title, read/search/list output, Speed select, auth methods, `_auth/status_update`, `_meta.steering.supported`, `CODEX_PATH`, `CODEX_CONFIG`, AIR activity updates, `model` config option | unchanged | unchanged |
