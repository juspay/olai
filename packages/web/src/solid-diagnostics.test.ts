/**
 * THE LEDGER'S ONE QUESTION, on the findings it exists to tell apart.
 *
 * Every judge — the browser suite's and the unit tests' — asks `isAllowed`, so
 * a row that matched too much would wave a defect through everywhere at once.
 * The rows today are Kobalte's own findings (kobaltedev/kobalte#824 item
 * registration, #828 list state, #829 a menu item's data attributes), each of
 * which may pass its code from inside Kobalte's own component and nothing
 * else.
 */
import { describe, expect, test } from "bun:test"

import { ALLOWANCES, isAllowed } from "./solid-diagnostics.ts"

describe("the allowance ledger", () => {
  test("Kobalte's item registration passes from a menu item and a submenu trigger", () => {
    const item = ["<DropdownMenu.Item>", "<MenuItemBase>", "<provider>", "computed", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "div.spread"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: item })).toBe(true)
    expect(isAllowed({ code: "EFFECT_RELAY_TEAR", severity: "info", ownerPath: item })).toBe(true)
    const trigger = ["<provider>", "computed", "<DropdownMenu.SubTrigger>", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "div.spread"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: trigger })).toBe(true)
  })

  test("the same effect under any other Kobalte element fails", () => {
    const popper = ["<PopperRoot>", "<provider>", "computed", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "div.spread"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: popper })).toBe(false)
    expect(isAllowed({ code: "EFFECT_RELAY_TEAR", severity: "info", ownerPath: popper })).toBe(false)
    const bare = ["<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "div.spread"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: bare })).toBe(false)
  })

  test("Kobalte's list state passes from inside its Menu", () => {
    const ownerPath = ["<Anonymous>", "computed", "<DropdownMenu>", "<MenuRoot>", "<provider>", "computed", "<Menu>", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath })).toBe(true)
    expect(isAllowed({ code: "EFFECT_RELAY_TEAR", severity: "info", ownerPath })).toBe(false)
    const sub = ["<Show>", "value", "<Sub>", "<DropdownMenu.Sub>", "<Menu>", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: sub })).toBe(true)
  })

  test("a menu item's data attributes pass from inside Kobalte's item, and only there", () => {
    const item = ["<Polymorphic>", "<Dynamic>", "<DropdownMenu.Item>", "<MenuItemBase>", "computed"]
    expect(isAllowed({ code: "UNSTABLE_MEMO_OUTPUT", severity: "warn", ownerPath: item })).toBe(true)
    expect(isAllowed({ code: "EFFECT_RELAY_TEAR", severity: "info", ownerPath: item })).toBe(true)
    const olai = ["<Panel>", "<For>", "computed"]
    expect(isAllowed({ code: "UNSTABLE_MEMO_OUTPUT", severity: "warn", ownerPath: olai })).toBe(false)
  })

  test("the same code from olai's own effect, or another code from Kobalte's, fails", () => {
    const olai = ["<AgentLine>", "<Show>", "value", "<StripChips>", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: olai })).toBe(false)
    const kobalte = ["<DropdownMenu.SubTrigger>", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "div.spread"]
    expect(isAllowed({ code: "STRICT_READ_UNTRACKED", severity: "warn", ownerPath: kobalte })).toBe(false)
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: kobalte.slice(2) })).toBe(false)
  })

  test("every row names the issue that removes it", () => {
    for (const row of ALLOWANCES) expect(row.issue).toMatch(/^[\w-]+\/[\w-]+#\d+$/)
  })
})
