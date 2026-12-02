/**
 * THE STAND-IN FOR WHAT AGENT-DISTRO PUBLISHES — one HTTP server and a handful
 * of store paths per worker, so a scenario can watch olai download an agent
 * without a network, a cache or anybody's signing key.
 *
 * ## What olai actually does, and what is left to stand in for
 *
 * The `agent-distro` plugin reads `<OLAI_AGENT_DISTRO_INDEX>/latest/<system>/
 * <harness>.json` for `{ rev, ia, ca? }`, decides which of the two store paths
 * this machine can verify, and asks Nix to put it in the local store. Nix's
 * own warm check comes first: a path that is ALREADY VALID here is not copied
 * from anywhere (`@kolu/surface-remote`'s `pullClosure`). So a stand-in copy
 * that was added to this machine's store with `nix-store --add` needs no cache
 * and no key material — the cache this suite hands over is an un-routable
 * loopback port, and a scenario that reached for it would fail loudly rather
 * than quietly talk to the real one.
 *
 * Everything after that is the product's: the GC root, `<program> --version`,
 * the engine's own `initialize` check, and the record this machine keeps.
 *
 * ## What a copy IS
 *
 * `<tmp>/<harness>-<n>/bin/<harness>`, a two-line `sh` script that exports
 * `OLAI_FAKE_COPY=<n>` and execs that engine's scripted fake. That number is
 * the whole of what makes two copies tell apart: the fake answers a prompt
 * carrying `which copy` with it, so a scenario can see which copy a
 * conversation is running rather than inferring it from a store path nobody
 * draws.
 *
 * ## Why one per WORKER, and why it is this package's
 *
 * `nix-store --add` is a process spawn and a store write; a server per
 * SCENARIO would pay it per scenario, and the paths it mints are identical
 * anyway (the same bytes hash the same). The index is a resource with a
 * lifetime — a listening port and a temp tree — which is the rule this
 * directory keeps: the owner of a resource is the module with the
 * `BeforeAll`/`AfterAll` around it, and nothing here names an engine. Which
 * harness a word stands for, and which executable it wraps, arrive as the
 * resolver {@link standInIndex} is built with.
 */
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as http from "node:http";
import * as os from "node:os";
import * as path from "node:path";

import { workerId } from "./workers.ts";

/** One harness's entry, in the shape `@kolu/surface-remote`'s reader decodes:
 *  a 40-hex revision and a store path, as built and content-addressed. Both
 *  fields name the same stand-in path, so the entry answers whichever route
 *  the Nix on this machine takes. */
interface Entry {
  readonly rev: string;
  readonly ia: string;
  readonly ca: string;
}

/** What a scenario may do to the index its server reads. */
export interface StandInIndex {
  /** `OLAI_AGENT_DISTRO_INDEX` for a spawned server. */
  readonly origin: string;
  /** Serve copy `n` of `harness` from now on, building and storing that copy
   *  the first time it is asked for. */
  readonly publish: (harness: string, copy: number) => Promise<void>;
  /** The state every fetching scenario starts from: copy 1 of each harness it
   *  named, nothing else published, and nothing refused. */
  readonly reset: (harnesses: ReadonlyArray<string>) => Promise<void>;
  /** This index stops answering for `harness` — HTTP 503, the shape an index
   *  that is up and cannot serve has. */
  readonly refuse: (harness: string) => void;
  /** ... and answers again. */
  readonly reach: (harness: string) => void;
  /** ...and answers `harness` only after `millis` — a download a person has
   *  time to watch, which is every real one and none of the stand-in's. */
  readonly slow: (harness: string, millis: number) => void;
  readonly stop: () => Promise<void>;
}

const standIn = async (exeOf: (harness: string) => string): Promise<StandInIndex> => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `olai-distro-w${workerId()}-`));
  /** The store path of each copy built so far, by `<harness>:<n>`. */
  const built = new Map<string, string>();
  /** What the index answers for each harness right now. */
  const serving = new Map<string, Entry>();
  const refused = new Set<string>();
  /** How long this index sits on an answer, by harness. */
  const slowly = new Map<string, number>();

  const copyOf = (harness: string, copy: number): string => {
    const key = `${harness}:${copy}`;
    const already = built.get(key);
    if (already !== undefined) return already;
    const dir = path.join(root, `${harness}-${copy}`);
    fs.mkdirSync(path.join(dir, "bin"), { recursive: true });
    const program = path.join(dir, "bin", harness);
    fs.writeFileSync(
      program,
      `#!/bin/sh\nexport OLAI_FAKE_COPY=${copy}\nexec ${JSON.stringify(exeOf(harness))} "$@"\n`,
    );
    fs.chmodSync(program, 0o755);
    // INTO THIS MACHINE'S STORE, which is what makes the download need no
    // cache: `pullClosure` checks validity before it copies anything.
    const stored = execFileSync("nix-store", ["--add", dir], { encoding: "utf8" }).trim();
    built.set(key, stored);
    return stored;
  };

  const server = http.createServer(async (request, response) => {
    // `/latest/<system>/<harness>.json`, and the system is the asking
    // machine's own — this index publishes every harness it holds for
    // whichever system asks, because what a scenario is about is never which
    // box the run landed on.
    const parts = (request.url ?? "").split("?")[0]?.split("/") ?? [];
    const file = parts.length === 4 && parts[1] === "latest" ? parts[3] : undefined;
    const harness = file?.endsWith(".json") === true ? file.slice(0, -".json".length) : undefined;
    if (harness !== undefined && refused.has(harness)) {
      response.writeHead(503, { "content-type": "text/plain" });
      response.end(`the stand-in index is not serving ${harness}`);
      return;
    }
    const waiting = harness === undefined ? undefined : slowly.get(harness);
    if (waiting !== undefined) await new Promise((wake) => setTimeout(wake, waiting));
    const entry = harness === undefined ? undefined : serving.get(harness);
    if (entry === undefined) {
      response.writeHead(404, { "content-type": "text/plain" });
      response.end("not published");
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(entry));
  });
  const up = Promise.withResolvers<void>();
  server.listen(0, "127.0.0.1", () => up.resolve());
  await up.promise;
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("the stand-in agent-distro index did not come up on a port");
  }

  const publish = async (harness: string, copy: number): Promise<void> => {
    const stored = copyOf(harness, copy);
    // The revision is 40 hex, which is all the decoder asks of it, and what
    // it says here is the copy number.
    serving.set(harness, { rev: String(copy).padStart(40, "0"), ia: stored, ca: stored });
  };

  return {
    origin: `http://127.0.0.1:${address.port}`,
    publish,
    reset: async (harnesses) => {
      refused.clear();
      slowly.clear();
      serving.clear();
      for (const harness of harnesses) await publish(harness, 1);
    },
    refuse: (harness) => {
      refused.add(harness);
    },
    reach: (harness) => {
      refused.delete(harness);
    },
    slow: (harness, millis) => {
      slowly.set(harness, millis);
    },
    stop: async () => {
      const down = Promise.withResolvers<void>();
      server.close(() => down.resolve());
      await down.promise;
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
};

/** The one this worker has, started the first time a scenario asks for a
 *  download and kept for the rest of the run. */
let only: Promise<StandInIndex> | null = null;

export const standInIndex = (exeOf: (harness: string) => string): Promise<StandInIndex> => {
  only ??= standIn(exeOf);
  return only;
};

/** Stop it, if this worker ever started one — the run's teardown. */
export const stopStandInIndex = async (): Promise<void> => {
  const started = only;
  only = null;
  if (started !== null) await (await started).stop();
};
