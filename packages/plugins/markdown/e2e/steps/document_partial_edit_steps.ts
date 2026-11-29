/**
 * ONE PASSAGE OF A DOCUMENT, and the `version` that stands in for its text —
 * the terminal agent's half of `markdown_edit` and of a read shaped by
 * `fields`.
 *
 * Two kinds of call, as the outlines row's agent steps have: `calls`, through
 * `callTool`, which throws on a refusal, and `tries`, through `tryTool`, which
 * keeps the refusal as the answer for `the terminal refusal says` to read. And
 * one thing those steps do not keep: the `version` the agent last read, so a
 * scenario can write AT it after a person changed the file underneath.
 */

import * as assert from "node:assert";
import { Then, When } from "@olai/tests/harness/runner.ts";
import { callTool, tryTool } from "@olai/tests/harness/mcp.ts";
import type { OlaiWorld } from "@olai/tests/harness/world.ts";

/** The `version` each scenario's agent last read, by world. */
const lastRead = new WeakMap<OlaiWorld, string>();

const agentOf = (world: OlaiWorld) => {
  assert.ok(world.terminalAgent, "no terminal agent is connected; the scenario needs the Given step first");
  return world.terminalAgent;
};

const versionIn = (answer: Record<string, unknown> | undefined): string => {
  const version = (answer?.["structuredContent"] as { version?: unknown } | undefined)?.version;
  assert.equal(typeof version, "string", `the answer carries no version: ${JSON.stringify(answer)}`);
  return version as string;
};

const atLastRead = (world: OlaiWorld, args: string): Record<string, unknown> => {
  const version = lastRead.get(world);
  assert.ok(version !== undefined, "the agent has read no version yet");
  return { ...(JSON.parse(args) as Record<string, unknown>), version };
};

When("the terminal agent tries {string} with:", async function (this: OlaiWorld, name: string, args: string) {
  this.toolAnswer = await tryTool(agentOf(this), name, JSON.parse(args));
});

/** The cheap read: `fields: []`, the version alone — kept for the writes
 *  below, and left as the answer for the steps that read one. */
When("the terminal agent reads the version of {string}", async function (this: OlaiWorld, file: string) {
  this.toolAnswer = await callTool(agentOf(this), "markdown_read", { file, fields: [] });
  lastRead.set(this, versionIn(this.toolAnswer));
});

When(
  "the terminal agent calls {string} at the version it last read, with:",
  async function (this: OlaiWorld, name: string, args: string) {
    this.toolAnswer = await callTool(agentOf(this), name, atLastRead(this, args));
  },
);

When(
  "the terminal agent tries {string} at the version it last read, with:",
  async function (this: OlaiWorld, name: string, args: string) {
    this.toolAnswer = await tryTool(agentOf(this), name, atLastRead(this, args));
  },
);

/** THE CHAIN: what a write answered is what the next read reports, so an
 *  agent can make its next write conditional without reading in between. The
 *  read is kept as the last one, so a scenario goes on writing at it. */
Then(
  "a read of {string} answers the version the write did",
  async function (this: OlaiWorld, file: string) {
    const wrote = versionIn(this.toolAnswer);
    const read = await callTool(agentOf(this), "markdown_read", { file, fields: [] });
    assert.equal(versionIn(read), wrote);
    lastRead.set(this, wrote);
  },
);
