/**
 * THE BROWSER SUITE JUDGES SOLID'S DIAGNOSTICS.
 *
 * On the development client (`olai-solid-dev`, which `just e2e` runs), Solid
 * names every mistake it sees on `OBSERVE.diagnostics`: a read that will never
 * update, a write inside an owned scope, an effect that writes its own source.
 * The client hands that channel to the page (`@olai/web`'s
 * `client/solid-diagnostics.dev.ts`); this module subscribes to it before the
 * app boots, stamps each finding with the scenario's current step, and fails
 * the scenario in its `After` hook on any finding the allowance ledger does
 * not name (`@olai/web`'s `src/solid-diagnostics.ts` through `./testlib`, the
 * one ledger the unit tests read too).
 *
 * - SUBSCRIBED BEFORE BOOT. An init script runs before any page script, so it
 *   cannot read a global the client has not written yet: it OWNS the global
 *   and subscribes the moment the client assigns it. Written as source text,
 *   so no compiler wraps it in helpers the page does not have.
 * - THE STACK RIDES WITH THE FINDING. Taken inside the subscriber, which runs
 *   inside the read or the write that raised it: the only locator a finding
 *   with no owner has, and what an owner's exception is matched against.
 * - A VERDICT SURVIVES A RETRY. A scenario that raised a finding is remembered
 *   by its place in its feature for the rest of this worker's run, and a later
 *   attempt of it fails on the earlier attempt's findings even if it raises
 *   none itself.
 * - THE LANE SAYS WHICH CLIENT IT EXPECTS. `OLAI_E2E_SOLID=development`
 *   (`just e2e`) fails a scenario at its start if the client its server serves
 *   does not hand the diagnostics over, so a lane handed a production client
 *   fails rather than passing for having nothing to report;
 *   `OLAI_E2E_SOLID=production` (`just e2e-shipped`) fails one that does.
 */

import { appendFileSync } from "node:fs"

import type { BrowserContext } from "playwright"

import { isAllowed, SOLID_OBSERVE_GLOBAL } from "@olai/web/testlib"

/** The binding the init script calls with each finding. */
const BINDING = "__olaiSolidDiagnostic"

/** One finding as the page hands it over: the serialisable part of Solid's
 *  event, and the stack its subscriber ran on. */
export interface PageFinding {
  readonly code?: unknown
  readonly severity?: unknown
  readonly message?: unknown
  readonly ownerPath?: unknown
  readonly loc?: unknown
  readonly nodeName?: unknown
  readonly data?: unknown
  readonly stack?: unknown
}

/** ...and the step the scenario was on when it arrived. */
export interface StampedFinding extends PageFinding {
  readonly step: string
}

/** Which client the lane asserts its servers serve, or `undefined` for none. */
export const expectedClient = (): "development" | "production" | undefined => {
  const said = process.env.OLAI_E2E_SOLID
  if (said === undefined || said === "") return undefined
  if (said === "development" || said === "production") return said
  throw new Error(`OLAI_E2E_SOLID must be "development", "production" or unset, got "${said}"`)
}

/** THE INIT SCRIPT: own the global, subscribe when the client writes it, and
 *  hand each finding, with its stack, to the binding. */
const initScript = (): string => `(function () {
  var held;
  var subscribe = function (observe) {
    if (!observe || !observe.diagnostics) return;
    observe.diagnostics.subscribe(function (event) {
      var data;
      try { data = JSON.parse(JSON.stringify(event.data)); } catch (e) { data = undefined; }
      window[${JSON.stringify(BINDING)}]({
        code: event.code, severity: event.severity, message: event.message,
        ownerPath: event.ownerPath, loc: event.loc, nodeName: event.nodeName,
        data: data, stack: new Error().stack,
      });
    });
  };
  Object.defineProperty(window, ${JSON.stringify(SOLID_OBSERVE_GLOBAL)}, {
    configurable: true,
    get: function () { return held; },
    set: function (value) { held = value; subscribe(value); },
  });
})();`

/** Install the judge's ears on a context, before its first page. `stamp`
 *  answers the scenario's current step; `record` takes each finding the
 *  ledger does not name. */
export const listenForSolid = async (
  context: BrowserContext,
  stamp: () => string,
  record: (finding: StampedFinding) => void,
): Promise<void> => {
  await context.exposeBinding(BINDING, (_source, finding: PageFinding) => {
    const stack = typeof finding.stack === "string" ? finding.stack : undefined
    if (isAllowed(finding, stack)) return
    record({ ...finding, step: stamp() })
  })
  await context.addInitScript(initScript())
}

/** One finding in a failure's words: what, where, under which owners, at
 *  which step, and the stack it was raised on. */
const words = (finding: StampedFinding, count: number): string => {
  const code = typeof finding.code === "string" ? finding.code : "(no code)"
  const grade = typeof finding.severity === "string" ? finding.severity : "(no severity)"
  const at = typeof finding.loc === "string" ? ` at ${finding.loc}` : ""
  const owners = Array.isArray(finding.ownerPath) ? `\n    owner: ${finding.ownerPath.join(" › ")}` : ""
  const node = typeof finding.nodeName === "string" ? ` on "${finding.nodeName}"` : ""
  const said = typeof finding.message === "string" ? `: ${finding.message}` : ""
  const times = count > 1 ? ` (×${count})` : ""
  const stack = typeof finding.stack === "string"
    ? `\n    raised from:\n${finding.stack.split("\n").slice(2, 14).map((line) => `      ${line.trim()}`).join("\n")}`
    : ""
  return `  [${grade}] ${code}${at}${node}${times}${said}\n    step: ${finding.step}${owners}${stack}`
}

/** Identical findings folded to one with a count: one site raising on every
 *  keystroke is one entry, not a wall. Keyed by code, place, owners, node and
 *  message, keeping the first occurrence. */
const folded = (findings: ReadonlyArray<StampedFinding>): ReadonlyArray<readonly [StampedFinding, number]> => {
  const by = new Map<string, [StampedFinding, number]>()
  for (const finding of findings) {
    const key = JSON.stringify([finding.code, finding.loc, finding.ownerPath, finding.nodeName, finding.message])
    const seen = by.get(key)
    if (seen === undefined) by.set(key, [finding, 1])
    else seen[1] += 1
  }
  return [...by.values()]
}

/** What this worker's earlier attempts of a scenario raised, by the
 *  scenario's place in its feature: the memory that lets a verdict survive a
 *  retry. */
const verdicts = new Map<string, string>()

/** How many distinct findings a verdict spells out; the rest are counted. A
 *  scenario that raises hundreds is one defect upstream more often than
 *  hundreds, and a log of every one is a log nobody reads. */
const SPELLED = 30

/** What the judge says of `findings`, or `undefined` for none: the sentence
 *  a scenario fails with. Pure, so a step can show what the judge hears. */
export const solidWords = (findings: ReadonlyArray<StampedFinding>): string | undefined => {
  if (findings.length === 0) return undefined
  const distinct = folded(findings)
  const rest = distinct.length - SPELLED
  return `Solid raised ${findings.length} diagnostic(s) the allowance ledger does not name:\n`
    + distinct.slice(0, SPELLED).map(([finding, count]) => words(finding, count)).join("\n")
    + (rest > 0 ? `\n  …and ${rest} more distinct finding(s)` : "")
}

/** WHERE EVERY FINDING OF A RUN CAN BE KEPT: `OLAI_E2E_SOLID_FINDINGS` names a
 *  file each finding is appended to as one JSON line, with its scenario, for
 *  reading a whole run's findings by the place that raised them. Unset, nothing
 *  is written. */
export const keepFindings = (scenario: string, findings: ReadonlyArray<StampedFinding>): void => {
  const file = process.env.OLAI_E2E_SOLID_FINDINGS
  if (file === undefined || file === "" || findings.length === 0) return
  appendFileSync(file, findings.map((finding) => `${JSON.stringify({ scenario, ...finding })}\n`).join(""))
}

/** THE VERDICT: the sentence that fails the scenario, or `undefined`. A
 *  scenario whose earlier attempt raised findings fails on those as well. */
export const solidVerdict = (where: string, findings: ReadonlyArray<StampedFinding>): string | undefined => {
  const now = solidWords(findings)
  const before = verdicts.get(where)
  if (now !== undefined && before === undefined) verdicts.set(where, now)
  if (now !== undefined) return now
  return before === undefined ? undefined : `an earlier attempt of this scenario raised Solid diagnostics, and a retry does not erase them:\n${before}`
}

/** Does the client at `baseUrl` hand the diagnostics over? Read from the
 *  scripts its shell loads up front — the entry and its module preloads —
 *  once per server: the global's name is in the development client and
 *  nowhere in the production one (`@olai/web`'s build check holds both). */
const handsOver = new Map<string, Promise<boolean>>()
export const clientHandsOver = (baseUrl: string): Promise<boolean> => {
  let known = handsOver.get(baseUrl)
  if (known === undefined) {
    known = (async () => {
      const shell = await (await fetch(new URL("/", baseUrl))).text()
      const scripts = [
        ...shell.matchAll(/<script type="module"[^>]* src="([^"]+)"/g),
        ...shell.matchAll(/<link rel="modulepreload" href="([^"]+)"/g),
      ].map((hit) => hit[1]!)
      if (scripts.length === 0) throw new Error(`the shell at ${baseUrl} names no module script`)
      for (const script of scripts) {
        if ((await (await fetch(new URL(script, baseUrl))).text()).includes(SOLID_OBSERVE_GLOBAL)) return true
      }
      return false
    })()
    handsOver.set(baseUrl, known)
  }
  return known
}
