/**
 * DICTATION IN PREFERENCES, under a heading of this plugin's own and kept in
 * this browser: one line saying where speech is recognised here, and the one
 * switch that lets audio leave the computer.
 *
 * The line is asked of the browser when the rows are drawn, because what it
 * can do changes under it: a speech pack downloads, a language is added.
 */
import { onSettled } from "solid-js"
import { Row } from "@olai/ui-primitives/SettingRow.tsx"
import { Switch } from "@olai/ui-primitives/Switch.tsx"
import { TESTID as PRIMITIVES } from "@olai/ui-primitives/testids.ts"
import type { Voice } from "./contract.ts"
import { whereSaid } from "./policy.ts"
import { TESTID } from "./testids.ts"

export function DictationRows(props: { readonly voice: Voice }) {
  const voice = props.voice
  onSettled(() => voice.survey())
  return (
    <>
      <p class="py-1 text-label leading-snug text-muted md:py-2" data-testid={TESTID.prefsDictationWhere}>
        {whereSaid(voice.where())}
      </p>
      <Row label="Use the browser maker's servers" pref="dictation-servers" hint="Lets your voice leave this computer">
        <Switch
          label="Use the browser maker's servers"
          on={voice.servers()}
          frozen={voice.where().kind === "nowhere"}
          testid={PRIMITIVES.prefsSwitch}
          onPick={(value) => voice.setServers(value === "on")}
        />
      </Row>
    </>
  )
}
