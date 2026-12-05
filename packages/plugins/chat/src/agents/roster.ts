/**
 * WHICH ENGINES THIS SERVE MOUNTED, how this machine answers for each of them,
 * and how to start the ones it has.
 *
 * One row per mounted engine, over a list this package is HANDED. A row says
 * who an agent is (an id, a name a person reads) and then either what to spawn
 * — which leg reads its wire, which channel its standing prompt rides — or the
 * SENTENCE a machine that has not got it is owed. Everything else in this
 * package takes the answer: {@link ../chat.ts} publishes the whole table so the
 * panel can ask which one a conversation is for, {@link ../memory.ts} writes the
 * chosen id down beside the conversation, and `@kolu/acp-client`'s `agent.ts` spawns what
 * the row says.
 *
 * ## THE TABLE IS GONE, and that is the phase
 *
 * There was a `KINDS` array here — three rows, each naming a leg and a probe —
 * beside `@olai/surface`'s `AGENTS` record, which made every agent id a CLOSED
 * UNION that only a core PR could widen. Adding another engine was an edit in two
 * general packages, and a bump of ONE adapter's pin was an edit in a file the
 * other two shared.
 *
 * Each engine is a PLUGIN now — `packages/plugins/claude/`, `codex/`, `opencode/`,
 * `pi/`, `omp/`, `antigravity/`, one row each in `olai.yml` — and what arrives here is whatever
 * those plugins registered on the `Agents` service (`@olai/plugin-api`'s
 * `services.ts`). This package never learns that a plugin system exists: it is
 * handed `ReadonlyArray<Engine>` by the composition root, exactly as it is
 * handed the session-start thunks, and an id it has no entry for is the same
 * absence a missing binary is.
 *
 * ## Found, rather than configured
 *
 * The roster is DETECTED (the human's ruling, 2026-08-21): olai looks for each
 * engine it has, and what it finds is what you can choose between. There is no
 * list to maintain and no path to set for an agent that is simply installed.
 * Finding nothing is a state with a face of its own — the panel says so, out of
 * each row's own sentence — because a chat panel that silently is not there
 * cannot be told apart from one that is broken.
 *
 * HOW each engine is found is the engine's own file rather than a row here:
 * one is a variable the packaged wrapper bakes a pin into, and the rest are a
 * variable of the person's own or, unset, the copy agent-distro's cache gives
 * this machine. Each `server.ts` says which, beside the leg it belongs to.
 *
 * ## PUBLISH THE WHOLE READING, and never drop a row
 *
 * A probe answers `Adapter | NotHere` and BOTH arms become a row
 * ({@link Standing}). The second arm used to be `null` and a `null` row was
 * dropped here, which is how a panel came to offer two engines while a third sat
 * enabled, installed-adjacent and unexplained: the fact was computed in the one
 * fiber that could compute it and thrown away at the boundary, where no consumer
 * downstream could recover it. So the table keeps every row and the readers
 * NARROW it on purpose — {@link here} for "startable", {@link pickable} for
 * "a person may choose it", {@link offBecause} for "why there is nothing to
 * talk to", {@link choiceOf} for what crosses the wire.
 *
 * ## A program fetched on first use
 *
 *   - **Nothing is looked for on `PATH`.** An engine whose program is fetched
 *     names agent-distro's harness ({@link Registering.harness}) and asks
 *     {@link Where.found} for it, which answers the copy the `agent-distro`
 *     plugin holds ({@link Fetching}). A person who wants another copy names
 *     it in that engine's own variable, and the engine never asks.
 *   - **An engine that asked and got nothing is `to-fetch`**: pickable, and
 *     the conversation that picks it downloads it first (`../server.ts`'s
 *     `prepare`). With the `agent-distro` plugin off there is nothing to fetch
 *     with, and the row is `not-here` with {@link FETCHER_OFF}.
 *   - **An engine resolves a name with the lookup it is HANDED**
 *     ({@link Where.found}), never against its own idea of an environment.
 *
 * ## TWO HALVES, AND ONLY ONE OF THEM WAS EVER MEANT TO MOVE
 *
 * The MACHINE's half stays frozen under a reader, and that is a deliberate
 * refusal rather than a defect left in place: which agents are INSTALLED is what
 * decides whether the panel has an agent at all, and re-deciding it under a
 * reader would flip the panel's whole face — from a conversation to install
 * instructions and back — because a file was being written to, or because a
 * download was half done. An agent that arrives while olai runs is offered when
 * a person asks again, which is the same bargain `KOLU_ACP_AGENT` has always
 * made.
 *
 * The BUILD's half moves. Which engine PLUGINS are mounted is a fact about the
 * fibers, and a fiber can be turned off at the panel — so a row that leaves
 * leaves the picker and a row that arrives enters it, with no restart.
 *
 * ## {@link detecting} IS WHAT LETS BOTH BE TRUE AT ONCE
 *
 * A live reading over a frozen probe. The detector holds what each engine id
 * answered — the whole {@link Standing}, absences included, because "not here,
 * and here is why" is an ANSWER and re-asking it is the re-probing this
 * arrangement exists to avoid — so recomputing the list when the table moves
 * costs a walk over a map, and the machine's half is frozen by construction
 * rather than by everybody remembering not to re-probe.
 *
 * WHAT "LOOK AGAIN" IS, and who may say it: the cache is not for the life of the
 * process. {@link Detection.forget} drops exactly one id's row, and each of its
 * callers in `../server.ts` is a person's own act:
 *
 *   - the UNREGISTER finalizer in the `AgentsDoor`: turning an engine plugin
 *     off and on again is a person asking for a fresh answer about it;
 *   - the `Harnesses` attachment coming or going: the `agent-distro` plugin
 *     switched on or off decides whether a fetched engine can be offered;
 *   - `prepare`, after the copy a person picked has been fetched and checked:
 *     the row moves from `to-fetch` to `here` at that person's own pick, and
 *     a held copy replaced by a newer one is re-read so the next start spawns
 *     the newer one.
 *
 * Nothing else calls it, on purpose: no clock or file watcher is a person, and
 * an engine nobody touched keeps the answer it gave.
 *
 * What the cache must not do is outlive the PROCESS, and it cannot: it is closed
 * over by the detector the composition root builds once.
 */

import type { Adapter, Leg, NotHere, PromptChannel, Where } from "@kolu/acp/engine"
import type { Registering } from "@olai/plugin-api/services"
import type { AgentChoice, OffBecause } from "olai-plugin-chat/wire"

/** ONE ENGINE AS THE TABLE HOLDS IT — the registration an engine plugin handed
 *  `Agents`, with the word its fiber was bound under stamped on it. olai's own
 *  rather than `@kolu/acp/engine`'s `Engine` because olai's registration is
 *  wider by {@link Registering.compacting}. */
export interface Engine extends Registering {
  readonly id: string
}

/** An agent that is installed: who it is, what to spawn, and how to read what
 *  comes back. The whole of what the rest of the package needs. */
export interface Installed {
  /** Stable, lower-case, never shown: the id a memory writes down and the
   *  browser sends back when a person picks. It is the ENGINE PLUGIN'S OWN WORD
   *  — the row's `id` — stamped by the registry from the fiber's binding, so no
   *  plugin can offer an engine under another's name. */
  readonly id: string
  /** What a person reads — in the picker, and in the header beside the model.
   *  The engine plugin's own, because "Claude Code" is a name rather than the
   *  word `claude` with a capital letter. */
  readonly name: string
  readonly adapter: Adapter
  readonly leg: Leg
  /** Which channel this engine's standing prompt rides — read by
   *  {@link ../chat.ts} when a node agent's session is taught its contract. */
  readonly prompt: PromptChannel
  /** How to tell this engine where to compact, when it can be told — read by
   *  {@link ../chat.ts} at each bring-up against the chat's `auto-compact` and
   *  `compact-at` settings. The registration's own static value, carried as
   *  is: absent, the engine is opened with {@link leg} and {@link adapter}. */
  readonly compacting?: Registering["compacting"]
  /** Which spelling of olai's tool names this engine is handed, carried from
   *  the registration as {@link compacting} is. `"jointless"` means
   *  {@link ../chat.ts} hands the `ToolServer.jointless` address; absent is the
   *  ordinary one. */
  readonly toolNames?: Registering["toolNames"]
  /** What a message sent while this engine works does, carried from the
   *  registration as {@link compacting} is. Absent is "not said". */
  readonly midTurn?: Registering["midTurn"]
  /** The agent-distro harness this row runs a FETCHED copy of, when it does:
   *  the engine asked {@link Where.found} for its {@link Registering.harness}
   *  and was answered. Absent for a shipped adapter, and for an engine pointed
   *  at a copy of the person's own. Read by `../server.ts`'s `prepare`, which
   *  makes sure the copy is held and checked before a conversation opens. */
  readonly fetched?: string
}

/**
 * ONE ROW OF THE TABLE: a mounted engine, and how this machine answers for it.
 *
 * The arms are the one reading the probe gives ({@link Engine.at} answers
 * `Adapter | NotHere`), split rather than filtered: the second arm used to be
 * `null`, and a `null` row was DROPPED — which is how a panel came to offer two
 * engines while a third sat enabled, installed-adjacent and unexplained. An
 * absence with the sentence attached is a row a person can act on; an absence
 * with nothing is a row nobody can even see was owed.
 *
 * `to-fetch` is the third: the engine asked for its fetched program and this
 * machine does not hold it yet, while the `agent-distro` plugin is there to
 * fetch it. A person may pick it, and the conversation they start downloads it.
 */
export type Standing =
  | { readonly standing: "here"; readonly installed: Installed }
  | { readonly id: string; readonly name: string; readonly standing: "to-fetch"; readonly midTurn?: Registering["midTurn"] }
  | { readonly id: string; readonly name: string; readonly standing: "not-here"; readonly missing: NotHere }

/**
 * ...AND THE WHOLE TABLE: one row per MOUNTED engine, in the order the engines
 * were given — the bundle's own order, which is the order the picker draws and
 * the order the log names.
 *
 * An array rather than the two-shape union it used to be, for the Löwy reason:
 * how this machine answers for each engine is computed exactly once, in the
 * build fiber that owns the probe — publishing it FILTERED threw the fact away
 * at the boundary, and no consumer downstream could recover it. The folds below
 * are where a reader narrows it on purpose.
 */
export type Roster = ReadonlyArray<Standing>

/**
 * The rows a reader that means "startable" is after — the picker's pickable
 * entries, the memory's resolution, the listings fan-out. THE FOLD rather than
 * a second reading: same table, one place that decides what "here" means.
 */
export const here = (roster: Roster): ReadonlyArray<Installed> => {
  const installed: Installed[] = []
  for (const row of roster) if (row.standing === "here") installed.push(row.installed)
  return installed
}

/** A row a person may choose: one that starts now, or one that downloads
 *  first. The picker's rows, a memory's resolution and a verb naming an
 *  agent all resolve against this. */
export interface Pickable {
  readonly id: string
  readonly name: string
  /** {@link Installed.midTurn}, so the conversation it starts can say it. */
  readonly midTurn?: Registering["midTurn"]
}

/** The rows a person may choose, `here` and `to-fetch`, in the table's
 *  order. */
export const pickable = (roster: Roster): ReadonlyArray<Pickable> =>
  roster.flatMap((row) =>
    row.standing === "here"
      ? [{ id: row.installed.id, name: row.installed.name, ...(row.installed.midTurn === undefined ? {} : { midTurn: row.installed.midTurn }) }]
      : row.standing === "to-fetch"
      ? [{ id: row.id, name: row.name, ...(row.midTurn === undefined ? {} : { midTurn: row.midTurn }) }]
      : []
  )

/**
 * WHY THERE IS NOTHING TO TALK TO, or `null` when there is — the fold behind
 * the panel's `off` face and the log's sentence.
 *
 * THREE OUTCOMES, and the distinction is the whole point of the fold: `null`
 * when at least one engine is `here` or `to-fetch` (a panel with an agent to
 * pick); `{kind: "no-engine"}` when the table is EMPTY (a serve that mounted no
 * engine plugin, so nothing was ever probed and no install sentence exists to
 * draw); and `{kind: "none-installed"}` otherwise — engines were mounted, every
 * one of them was asked, and none can start or be fetched here, which is the
 * one arm where "here is how to get one" is groundable off the rows' own
 * sentences.
 */
export const offBecause = (roster: Roster): OffBecause | null => {
  if (roster.some((row) => row.standing !== "not-here")) return null
  // NOTHING, and the two ways of getting here are not the same sentence: an
  // engine that was never mounted was never asked, and there is no install
  // sentence to draw for it either, because the sentence is the plugin's own.
  return roster.length === 0 ? { kind: "no-engine" } : { kind: "none-installed" }
}

/**
 * ...AND THE ROW AS THE BROWSER HEARS IT — the third fold, and the only one
 * that crosses a wall.
 *
 * THE SERVER'S EXECUTION DETAILS STAY HERE: the adapter, the leg and the
 * prompt channel belong to opening a conversation, not to drawing a choice.
 * A browser sends back the engine's ID, never a command to execute. What
 * crosses is that ID, a NAME to draw and — on the `not-here` arm — the
 * engine's own sentence about what prevents it from starting.
 *
 * IT LIVES HERE, beside {@link here} and {@link offBecause}, because it is the
 * same kind of thing: one reader's narrowing of one table, and the third place
 * that decides what an arm MEANS. It was `said` in `../chat.ts` for a revision,
 * which cost twice over — `said` in this package already means what an agent
 * last uttered (`../heard.ts`'s `lastSaid`, `NodeAgentRow.said`, the
 * transcript's `SaidLine`), and `../server.ts` had to import a panel
 * constructor to reach a five-line mapping it wanted for the engines cell
 * before any panel exists.
 *
 * The MARK is not here either, and that is this decision read from the other
 * side: which glyph to draw for an engine is a fact about the drawing, so the
 * browser keeps the marks and looks them up by id.
 */
export const choiceOf = (row: Standing): AgentChoice => {
  switch (row.standing) {
    case "here":
      return { id: row.installed.id, name: row.installed.name, standing: "here" }
    case "to-fetch":
      return { id: row.id, name: row.name, standing: "to-fetch" }
    case "not-here":
      return { id: row.id, name: row.name, standing: "not-here", missing: row.missing }
  }
}

/**
 * WHERE A FETCHED PROGRAM IS, as the `agent-distro` plugin answers it: the
 * program in the copy held for a harness, or `null` when none is held. A
 * detector handed no `Fetching` is a serve whose `agent-distro` plugin is
 * off, and nothing can be fetched.
 */
export interface Fetching {
  readonly held: (harness: string) => string | null
}

/** Why a fetched engine cannot be offered while the `agent-distro` plugin is
 *  off: chat's own sentence, because which plugin fetches is chat's fact and
 *  not the engine's. */
export const FETCHER_OFF =
  "it is downloaded by the Agent downloads plugin, which is switched off: switch it on in the Plugins panel, " +
  "or set this agent's own variable to a copy of yours"

/** ...and the same fact said to somebody who was IN a conversation with such
 *  an engine when the fetcher left: the engine plugin is still on, so a
 *  sentence naming IT would send a person to switch on a row that is already
 *  switched on. What went is the plugin that holds the program.
 *  (`../chat.ts`'s `enginesMoved`.) */
export const fetcherLeftMidConversation = (name: string): string =>
  `Agent downloads was switched off at the plugins panel, so this conversation with ${name} ended. `
  + `Turning it back on lets you start another.`

/** One engine asked, as a row of the table. THE ONE PLACE the union is
 *  split: every other reader folds ({@link here}, {@link pickable},
 *  {@link offBecause}, {@link choiceOf}) rather than re-deriving what a
 *  probe's answer means.
 *
 *  WHETHER IT ASKED FOR ITS FETCHED PROGRAM is read off the lookup it was
 *  handed rather than off the engine's own variable, which is the engine's
 *  business: an engine that asked for its harness and got nothing is one
 *  that would run agent-distro's copy, and one that never asked was pointed
 *  at a copy of the person's own or switched off.
 *
 *  IT KEYS ON `why`, which is the field that carries the MEANING of the arm it
 *  belongs to: an absence is a sentence, and this package owns the reading that
 *  a sentence is what a `not-here` row is made of. Keying on `command` instead
 *  sniffed the OTHER package's shape — `@kolu/acp`'s `Adapter`, whose fields are
 *  a spawn's business and not this table's. */
const standingOf = (engine: Engine, env: Where["env"], cwd: string, fetching: Fetching | null): Standing => {
  // Widened on purpose: the lookup below writes it, which narrowing cannot see.
  let asked = "no" as "no" | "held" | "missing"
  const at: Adapter | NotHere = engine.at({
    env,
    cwd,
    found: (name) => {
      const program = fetching?.held(name) ?? null
      if (name === engine.harness?.name) asked = program === null ? "missing" : "held"
      return program
    },
  })
  if (!("why" in at)) {
    return {
      standing: "here",
      installed: {
        id: engine.id,
        name: engine.name,
        adapter: at,
        leg: engine.leg,
        prompt: engine.prompt,
        ...(engine.compacting === undefined ? {} : { compacting: engine.compacting }),
        ...(engine.toolNames === undefined ? {} : { toolNames: engine.toolNames }),
        ...(engine.midTurn === undefined ? {} : { midTurn: engine.midTurn }),
        ...(asked === "held" && engine.harness !== undefined ? { fetched: engine.harness.name } : {}),
      },
    }
  }
  if (asked === "missing" && engine.harness !== undefined) {
    return fetching === null
      ? { id: engine.id, name: engine.name, standing: "not-here", missing: { ...at, why: FETCHER_OFF } }
      : { id: engine.id, name: engine.name, standing: "to-fetch", ...(engine.midTurn === undefined ? {} : { midTurn: engine.midTurn }) }
  }
  return { id: engine.id, name: engine.name, standing: "not-here", missing: at }
}

/**
 * THE SAME READING, ASKABLE AGAIN — the door this package's live half is
 * built on, over a list of engines that MOVES, which is what an engine plugin
 * being turned on or off at the panel makes of it. The caller keeps the
 * detector and asks it whenever the table changes; what comes back is a fresh
 * {@link Roster} over the engines mounted at that moment.
 *
 * ## What it remembers, and what it refuses to
 *
 * WHAT EACH ENGINE ID ANSWERED, once, until a person asks again — see the
 * header's sections for why that is the refusal rather than the shortcut, and
 * for who may call {@link Detection.forget}. Asking twice with the same id in
 * the list does no work at all, so a flip costs a map walk. Asking with an id
 * never seen before probes once, which is a plugin arriving. Absences are
 * cached too: a missing map entry alone means the engine has not been asked.
 *
 * `fetching` is asked at each probe rather than captured, because the
 * `agent-distro` plugin comes and goes on its own scope.
 */
export interface Detection {
  /** The whole table, over the engines mounted at this moment. */
  readonly read: (engines: ReadonlyArray<Engine>) => Roster
  /** Drop one engine's cached answer, so the next `read` asks it again. */
  readonly forget: (id: string) => void
}

export const detecting = (
  vars: Record<string, string | undefined>,
  cwd: string,
  fetching: () => Fetching | null,
): Detection => {
  const asked = new Map<string, Standing>()
  return {
    read: (engines) =>
      engines.map((engine) => {
        const cached = asked.get(engine.id)
        if (cached !== undefined) return cached
        const standing = standingOf(engine, vars, cwd, fetching())
        asked.set(engine.id, standing)
        return standing
      }),
    forget: (id) => {
      asked.delete(id)
    },
  }
}
