/** Chat owns both the machine reading and the sentence drawn from it.
 *
 * The activation-owned roster indexes absence once per revision. Composer and
 * inspector read that same answer; each engine receives an ordinary
 * PluginsRowFace, not the wire schema or a second narrowing of its union.
 */
import { Show } from "solid-js"
import type { EnginesService } from "../browser-engines.ts"
import type { Roster } from "./agents/answered.tsx"
import { TESTID } from "../testids.ts"
import { EngineAbsence } from "./agents/EngineAbsence.tsx"

export const enginesService = (roster: Pick<Roster, "missing" | "engines">): EnginesService => ({
  // THE ROSTER'S OWN FOLD, not a second one: `engines` is the memo every
  // startable consumer in this row already reads (`./agents/answered.tsx`),
  // and what crosses the door is it narrowed to the two fields another row may
  // know — the id it would start and the name a person reads.
  installed: () => roster.engines().map(({ id, name }) => ({ id, name })),
  row: engine => ({
    // The row needs the agent's command line tool PUT THERE, which is the one
    // thing nobody can do from this tab — so the words name the absence and
    // the body below spells out which tool and where it comes from.
    needs: () => roster.missing(engine) === null ? null : "Not installed",
    body: () => <Show when={roster.missing(engine)}>{reason =>
      <p class="text-label leading-relaxed text-muted">
        <EngineAbsence id={engine} missing={reason()} testid={TESTID.engineMissing} />
      </p>
    }</Show>,
  }),
})
