/**
 * How this suite occupies the machine: how many workers, how a restart
 * holds its port, and what a spawned olai is allowed to inherit from the
 * host.
 *
 * Cucumber `--parallel` is one process per worker. Each process already has
 * its own `servers` map, browser and scratch copies — including the
 * feature-shared scratches `@share-scratch` opts into, which are per-worker
 * for the same reason the corpus servers are: one olai per directory. After
 * each sharing scenario the tree is restored and the server re-reads, so
 * overlapping writers share too. What is NOT isolated by
 * that, and used to be shared mutable state across workers, is:
 *
 *   - the address a restarted server has to come back on, so the open page
 *     is still pointed at it — {@link holdPort} keeps that port across the
 *     kill. The hold ends before the replacement listens, so the remaining
 *     window is a bet on the ephemeral pool, not a closed gap. A claimed
 *     band below `ip_local_port_range` used to make it structural; that
 *     walk died with the initial bind asking the OS;
 *   - the host's XDG cache / state / runtime / `PADI_SOCKET`, so a cache
 *     keyed on the served path (recall does this), a padi on the laptop, or
 *     the one-brain lock files would be one thing every worker wrote. HOME
 *     is left alone (see `isolateEnv`).
 *
 * Initial binds ask the OS (`--port` omitted; the process default is 0).
 * Two worktrees therefore cannot pick the same number and cannot squat
 * production. The port-band walk this file used to own died with that:
 * a band computed from the worker id put every run's worker 0 on the same
 * two hundred ports, which is the other half of the same defect.
 *
 * Ports and env live here. The count lives in `parallelism.js` — the profile
 * `cucumber.js` is loaded by cucumber-js's own ESM loader rather than by the
 * suite's, so it imports plain JS and this module re-exports it. One formula,
 * two loaders, and the profile does not depend on whose loader it got.
 */

import * as fs from "node:fs";
import * as net from "node:net";
import * as path from "node:path";
import type { EventEmitter } from "node:events";
// THE MAIL ROW'S DOOR NAMES, for the strip list below — derived rather than
// remembered, so a door this row adds later cannot be inherited by a scenario.
import { DOORS as MAIL_DOOR_NAMES } from "olai-plugin-mail/appliance/testlib";
// ...AND THE GOOGLE ROW'S, for the same reason: a developer who pointed their
// own olai at a real Google account has its credentials in the environment.
import { DOORS as GOOGLE_DOOR_NAMES } from "olai-plugin-google/appliance/testlib";
// EVERY KNOB THE WRAPPER COULD BAKE, for the strip list below — derived from
// the fold's `olai.knobs` so a plugin that declares one cannot be inherited
// by a scenario. {@link KNOBS} in `@olai/bundle/knobs`, a module of its own
// beside the fake roster it does not share with.
import { KNOBS } from "@olai/bundle/knobs";

export { defaultWorkers, WORKER_CAP, workerCount } from "./parallelism.js";

/**
 * How a spawned server was configured, as a cache key. Two scenarios that
 * share a scratch must be the same shape of server: a `@kolu` one cannot
 * reuse a server started without it. Lives here with {@link isolateEnv}
 * because the volatility is "what this child is", not "may these scenarios
 * share". Different fingerprints are different slots, not a refusal.
 */
export const spawnFingerprint = (opts: {
  readonly stored: boolean;
  /** False for `@no-agent`, otherwise true. */
  readonly agent: boolean;
  /** The engine words this server guesses AT — each a fake that fold put
   *  somewhere the server can reach it. Sorted, and the whole vocabulary the
   *  fingerprint used to spell as `opencode=/pi=/omp=/codex=/kolu=`: two
   *  scenarios share a server exactly when the same set of fakes answers. */
  readonly fakes: ReadonlyArray<string>;
  /** ...and the engine words this server DOWNLOADS (`@fetch:`) rather than is
   *  handed, which is a different machine from one holding the same engine:
   *  its variable is not there at all, and what it runs arrives over an index.
   *  A fetching scenario owns its server anyway, so this is belt and braces —
   *  and the kind that costs nothing and catches a tag that stops being
   *  gated. */
  readonly fetching?: ReadonlyArray<string>;
  /** ...and the engine words this server switches OFF by their own variable
   *  (`@off:`) — the program knob empty while the adapter half stays on, so
   *  the row is present with the engine's own switched-off sentence. A
   *  different machine from one handed the program, so a different slot. */
  readonly off?: ReadonlyArray<string>;
  /** ...and the ones whose executable is first on its `PATH` (`@on-path:`). */
  readonly onPath?: ReadonlyArray<string>;
  readonly git?: string;
  /** Authored git policy belongs in the reuse key: scenarios with different
   *  file properties must never share a server. */
  readonly pin?: { readonly commit?: string; readonly push?: string };
  /** The avatar URL template this server was started with, if any. Part of
   *  the key because a server that pictures people from a template answers
   *  `GET /olai/who` differently — a scenario about the rung below it may not
   *  reuse one. */
  readonly avatar?: string;
  /**
   * WHICH PADI this server was pointed at (`@padi:<fleet>`), if any.
   *
   * Part of the key for the sharpest version of this function's whole reason:
   * a server dialed at one padi is showing one FLEET, and a scenario that
   * wants another must not reuse it — it would draw the first scenario's
   * terminals and pass or fail on them.
   *
   * It also stops a `@padi:` server being shared BEYOND its own scenario at
   * all, and that is not a side effect but the point: the padi dies in that
   * scenario's After hook, so the next scenario would inherit a server whose
   * link has gone — a page that draws hollow chips for a reason nothing in
   * the feature says. Each socket is a fresh temp path, so the fingerprint is
   * unique per scenario by construction.
   */
  readonly padiSocket?: string;
  /** WHICH ODU SERVICE this server was pointed at (`@odu-service:<fleet>`). */
  readonly oduOrigin?: string;
  /**
   * WHICH HIMALAYA this server spawns (`@mail-himalaya:<fixture>`), as the
   * absolute path of the fake's executable.
   *
   * Part of the key for the padi socket's reason one field up: the mail row
   * runs `$OLAI_HIMALAYA`, so a scenario whose mailbox is a fake must not
   * reuse a server that was handed another one — and the untagged case is a
   * VALUE here (the empty string is the row's own off switch), not an absent
   * field, because a server started with no binary at all is a different
   * serve from one started with the packaged pin.
   */
  readonly himalaya?: string;
  /** WHICH GOOGLE this server talks to (`@mail-google:<fixture>`), as the
   *  fake's loopback origin — always set, for `ODU_WEB_ORIGIN`'s reason. */
  readonly mailGoogle?: string;
  /** Whether this server was given an OAuth client and secret (`@mail-doors`).
   *  A boolean rather than the pair: the values are the same two constants for
   *  every scenario that asks, and a key carrying them would be a fingerprint
   *  with a secret in it (`olai-plugin-mail/appliance/testlib` spells them). */
  readonly mailDoors?: boolean;
  /** WHICH GOOGLE the google row talks to (`@google:<fixture>`), as the fake's
   *  loopback origin, always set for `ODU_WEB_ORIGIN`'s reason. */
  readonly googleEndpoint?: string;
  /** Whether the google row was given an OAuth client and secret
   *  (`@google-doors`), a boolean for `mailDoors`' reason. */
  readonly googleDoors?: boolean;
  /** WHICH INTEGRATIONS this server composed (the file’s row selection), if the scenario
   *  said. Part of the key for the padi socket's reason one field up: a server
   *  running fewer plugins serves a different WIRE — the disabled one's members
   *  are not on it — so a scenario that wants the full set may not reuse one,
   *  and a scenario that wants one off may not be handed a server running it. */
  readonly plugins?: string;
  readonly rowsOn?: string;
  readonly rowsOff?: string;
}): string =>

  `stored=${opts.stored ? 1 : 0},agent=${opts.agent ? 1 : 0},fakes=${[...opts.fakes].sort().join("+")},git=${opts.git ?? "off"}` +
  `,commit=${opts.pin?.commit ?? "-"},push=${opts.pin?.push ?? "-"},avatar=${opts.avatar ?? "-"}` +
  `,padi=${opts.padiSocket ?? "-"},odu=${opts.oduOrigin ?? "-"},plugins=${opts.plugins ?? "-"}` +
  // MAIL'S THREE follow `odu=` and are named the same way. `himalaya` is the
  // one that is NOT "absent means off": the harness sets the variable on every
  // spawn, so "" (no fake, the row's fault arm) and a fake's path are two
  // different servers and the fingerprint says so. `google` is a fake's origin
  // or the harness's own un-routable default, and `doors` whether the two
  // credential values were handed over.
  `,himalaya=${opts.himalaya ?? "(unset)"},google=${opts.mailGoogle ?? "-"},maildoors=${opts.mailDoors === true ? 1 : 0}` +
  // THE GOOGLE ROW'S TWO, on mail's reasoning.
  `,googleendpoint=${opts.googleEndpoint ?? "-"},googledoors=${opts.googleDoors === true ? 1 : 0}` +
  `,extra=${opts.rowsOn ?? "-"},without=${opts.rowsOff ?? "-"}` +
  `,fetch=${[...opts.fetching ?? []].sort().join("+")},onpath=${[...opts.onPath ?? []].sort().join("+")}` +
  `,off=${[...opts.off ?? []].sort().join("+")}`;

/** Cucumber numbers workers from 0. Unset means this process is the only
 *  one — a serial run, or a unit test. Used to name the per-worker temp
 *  root, not to pick a port. */
export const workerId = (env: NodeJS.ProcessEnv = process.env): number => {
  const raw = env.CUCUMBER_WORKER_ID;
  if (raw === undefined || raw === "") return 0;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

/** `bun-types`' `node:net` is missing EventEmitter's methods. Same gap
 *  `hooks.ts` already names; one copy here so this module does not import
 *  the World. */
const events = (source: object): EventEmitter =>
  source as unknown as EventEmitter;

/** Bind `port` and keep it, so the kernel cannot hand it to anyone else
 *  between a kill and the replacement's listen. Incoming sockets are
 *  reset: a page reconnecting during the gap must see a refused
 *  connection, not a silent accept from the placeholder. */
export const holdPort = (port: number): Promise<net.Server> =>
  new Promise((resolve, reject) => {
    const holder = net.createServer((socket) => {
      socket.resetAndDestroy();
    });
    holder.unref();
    events(holder).once("error", reject);
    holder.listen(port, "127.0.0.1", () => resolve(holder));
  });

export const releasePort = (holder: net.Server): Promise<void> =>
  new Promise((resolve, reject) => {
    holder.close((cause) => (cause ? reject(cause) : resolve()));
  });

/**
 * The environment a spawned olai is allowed to see.
 *
 * Spreads the host env so PATH and the nix-built binary's own variables
 * still work, then takes back the shared stores: XDG cache (recall and
 * friends), XDG state (which conversation this directory's panel was in),
 * XDG runtime (the one-brain lock), `PADI_SOCKET`, and the git identity
 * variables that would make a scratch repo survey THIS checkout. HOME is
 * left alone: overriding it emptied the server's git/user identity and the
 * apply inverse came back empty, so ⌘Z had nothing to replay.
 *
 * State is SHARED between a scenario's boots and private to that scenario,
 * which is exactly what the memory under test needs: a restarted server is
 * handed the same `stateRoot`, so it can read back what the first one wrote,
 * and no other worker's server can see it.
 *
 * `stateRoot` is the caller's to delete. Both directories are created here.
 * Scratch servers put it *beside* the scratch copy (never inside — that
 * would pollute a `@git:repo` work tree); shared corpus servers put it
 * in a per-worker temp directory.
 */
/** WHERE A SPAWNED SERVER KEEPS WHAT SURVIVES A RESTART — `$XDG_STATE_HOME`,
 *  under the isolation root {@link isolateEnv} is given. */
export const stateHomeIn = (stateRoot: string): string =>
  path.join(stateRoot, "state");

export const isolateEnv = (
  stateRoot: string,
  extras: NodeJS.ProcessEnv = {},
): NodeJS.ProcessEnv => {
  const cache = path.join(stateRoot, "cache");
  const state = stateHomeIn(stateRoot);
  const runtime = path.join(stateRoot, "runtime");
  fs.mkdirSync(cache, { recursive: true });
  fs.mkdirSync(state, { recursive: true });
  fs.mkdirSync(runtime, { recursive: true, mode: 0o700 });
  const host: NodeJS.ProcessEnv = { ...process.env };
  // WHERE PADI IS goes the same way and for the same reason, one variable over:
  // a developer running kolu would otherwise hand every spawned server their
  // own live padi, and the scenario that says a laptop without kolu draws
  // hollow chips would draw their actual terminals. Taken off the HOST here
  // rather than deleted after `extras`, which is where it used to be — that
  // spelling also deleted the socket a `@padi:` scenario had just spawned, so
  // the tag could not work at all.
  delete host.PADI_SOCKET;
  delete host.ODU_WEB_ORIGIN;
  // EVERY KNOB THE WRAPPER COULD HAVE BAKED, the same way, for that argument
  // one row over, and derived: the fold's `olai.knobs` is the one place a
  // plugin declares a wrapper variable, so a host mid-test of their own odu,
  // ACP adapter or himalaya would otherwise point EVERY spawned server at a
  // laptop's pin — which answer a server returns is the suite's to answer,
  // and the default answer is the wrapper's own. The harness overwrites them
  // per spawn (`hooks.ts`), so deleting here is not "absent", it is "the
  // scenario's to decide": a fake, or the off switch, or the un-routable
  // default. The list travels beside the roster, so a plugin that adds a
  // knob cannot be forgotten here.
  for (const knob of KNOBS) delete host[knob];
  // THE MAIL ROW'S FOUR DOORS go the same way, for exactly that argument one
  // row over, and they are the sharpest case of it in this file: a developer
  // who has pointed their own laptop at a real Gmail account has all four set,
  // and a scenario that inherited them would read THAT account's mailbox, on
  // THAT person's consent, and report it as the scenario's answer. The two
  // credential doors are the worse half — a scenario that forgot `@mail-doors`
  // would find Connect working and assert about a real OAuth client. The
  // harness sets `OLAI_HIMALAYA` and `OLAI_MAIL_GOOGLE` on every spawn
  // (`hooks.ts`), so deleting them here is not "absent", it is "the scenario's
  // to decide": a fake, or the off switch, or the un-routable default.
  // ...and the LIST is the row's (`olai-plugin-mail/appliance/testlib`, which
  // re-exports the names its own declaration reads), so a door this row adds in
  // a later phase cannot be forgotten here and inherited by every scenario.
  for (const door of MAIL_DOOR_NAMES) delete host[door];
  // THE GOOGLE ROW'S THREE, the same way: the harness sets the endpoint on
  // every spawn and the credentials only for `@google-doors` (`hooks.ts`).
  for (const door of GOOGLE_DOOR_NAMES) delete host[door];
  const env: NodeJS.ProcessEnv = {
    ...host,
    ...extras,
    // Omitting this env is not "derived and absent": odu's client defaults
    // to `127.0.0.1:18440`, which is this machine's real service on CI.
    // A tagged `@odu-service:` extra still wins.
    ODU_WEB_ORIGIN: extras.ODU_WEB_ORIGIN ?? "http://127.0.0.1:1",
    XDG_CACHE_HOME: cache,
    XDG_STATE_HOME: state,
    // A private runtime directory per spawn, so a scratch vault's lock
    // lands next to that spawn's state and dies with it, rather than in
    // the developer's `$XDG_RUNTIME_DIR/olai` — which is how 151k leftover
    // `.lock` files accumulated there.
    XDG_RUNTIME_DIR: runtime,
  };
  for (const key of [
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_INDEX_FILE",
    "GIT_OBJECT_DIRECTORY",
    "GIT_COMMON_DIR",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  ] as const) {
    delete env[key];
  }
  return env;
};
