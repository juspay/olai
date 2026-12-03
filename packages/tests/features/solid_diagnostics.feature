Feature: A Solid diagnostic fails the scenario that raised it
  On the development binary (`just e2e`), Solid names its mistakes on the page:
  a read that will never update, a write inside an owned scope, an effect that
  writes its own source. The client hands those findings to the page, the
  suite hears them from before the app boots, and any finding the allowance
  ledger does not name fails the scenario that raised it, quoting the step it
  arrived in (`support/solid_diagnostics.ts`).

  Every other scenario is judged that way without saying so. This one shows the
  judge hearing a finding raised on purpose, by a vault plugin's face that
  reads a signal in its component's body, where the read is taken once and
  never updates.

  @scratch:plugins
  Scenario: A face that reads a signal where it never updates is heard, with the step that drew it
    Given I open the outline "colours.olai"
    When I go to the plugin "swatch"
    And I rewrite "plugins/swatch/browser.tsx" as:
      """
      import { definePlugin, Slots } from "@olai/plugin-api"
      import { Effect } from "effect"
      import { createSignal } from "solid-js"

      const [tint] = createSignal("#ff8800")

      // ON PURPOSE: the read is in the component's body, so it is taken once
      // and the swatch never follows the signal. Solid says so.
      const Swatch = (context: { readonly entry: { readonly value: string } }) => {
        const now = tint()
        return <span data-swatch={context.entry.value} style={{ background: now }} class="inline-block h-3 w-3 rounded" />
      }

      export default definePlugin({
        name: "swatch",
        needs: [Slots],
        apply: Effect.gen(function*() {
          const slots = yield* Slots
          yield* slots.register("outline.row.chip", "hex", Swatch)
        }),
      })
      """
    And I read the plugin "swatch" again
    And I press the plugin page verb
    Then the plugin page is "on"
    When I click sidebar file "colours.olai"
    Then the row "amber" wears a swatch for "#ff8800"
    And Solid has raised "STRICT_READ_UNTRACKED" from "Swatch" on this page, which alone would fail this scenario
