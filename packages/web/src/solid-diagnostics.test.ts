/**
 * THE LEDGER'S ONE QUESTION, on the findings it exists to tell apart.
 *
 * Every judge — the browser suite's and the unit tests' — asks `isAllowed`, so
 * a row that matched too much would wave a defect through everywhere at once.
 * The rows today are Kobalte's own findings (kobaltedev/kobalte#829 a menu
 * item's data attributes), each of which may pass its code from inside
 * Kobalte's own component and nothing else.
 */
import { describe, expect, test } from "bun:test"

import { ALLOWANCES, isAllowed } from "./solid-diagnostics.ts"

describe("the allowance ledger", () => {
  test("Kobalte's item registration and list state no longer pass", () => {
    const item = ["<DropdownMenu.Item>", "<MenuItemBase>", "<provider>", "computed", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: item })).toBe(false)
    expect(isAllowed({ code: "EFFECT_RELAY_TEAR", severity: "info", ownerPath: item })).toBe(false)
    const trigger = ["<provider>", "computed", "<DropdownMenu.SubTrigger>", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: trigger })).toBe(false)
    const menu = ["<Anonymous>", "computed", "<DropdownMenu>", "<MenuRoot>", "<provider>", "computed", "<Menu>", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: menu })).toBe(false)
    const sub = ["<Show>", "value", "<Sub>", "<DropdownMenu.Sub>", "<Menu>", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: sub })).toBe(false)
  })

  test("a menu item's data attributes pass from inside Kobalte's item, and only there", () => {
    const item = ["<Polymorphic>", "<Dynamic>", "<DropdownMenu.Item>", "<MenuItemBase>", "computed"]
    expect(isAllowed({ code: "UNSTABLE_MEMO_OUTPUT", severity: "warn", ownerPath: item })).toBe(true)
    expect(isAllowed({ code: "EFFECT_RELAY_TEAR", severity: "info", ownerPath: item })).toBe(false)
    const olai = ["<Panel>", "<For>", "computed"]
    expect(isAllowed({ code: "UNSTABLE_MEMO_OUTPUT", severity: "warn", ownerPath: olai })).toBe(false)
  })

  test("the same code from olai's own effect, or another code from Kobalte's, fails", () => {
    const olai = ["<AgentLine>", "<Show>", "value", "<StripChips>", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: olai })).toBe(false)
    const kobalte = ["<DropdownMenu.SubTrigger>", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "effect"]
    expect(isAllowed({ code: "STRICT_READ_UNTRACKED", severity: "warn", ownerPath: kobalte })).toBe(false)
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: kobalte.slice(2) })).toBe(false)
  })

  test("every row names the issue that removes it", () => {
    for (const row of ALLOWANCES) expect(row.issue).toMatch(/^[\w-]+\/[\w-]+#\d+$/)
  })
})
