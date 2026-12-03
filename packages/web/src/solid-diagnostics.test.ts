/**
 * THE LEDGER'S ONE QUESTION, on the findings it exists to tell apart.
 *
 * Every judge — the browser suite's and the unit tests' — asks `isAllowed`, so
 * a row that matched too much would wave a defect through everywhere at once.
 * The rows today: the owner's named exception for the two `flush()` calls
 * around kobaltedev/kobalte#826, which may pass that code raised from those
 * two functions and nothing else; and Kobalte's own findings (kobaltedev/
 * kobalte#824 item registration, #828 list state, #829 a menu item's data
 * attributes), each of which may pass its code from inside Kobalte's own
 * component and nothing else.
 */
import { describe, expect, test } from "bun:test"

import { ALLOWANCES, isAllowed } from "./solid-diagnostics.ts"

/** A stack as Chromium writes it, with `fn` the frame that called `flush`. */
const stackThrough = (fn: string): string =>
  ["Error", "    at subscriber (http://127.0.0.1:1/_olai/assets/main.js:10:5)",
    "    at flush (http://127.0.0.1:1/_olai/assets/main.js:20:5)",
    `    at ${fn} (http://127.0.0.1:1/_olai/assets/Dropdown.js:30:5)`,
    "    at HTMLDivElement.handler (http://127.0.0.1:1/_olai/assets/main.js:40:5)"].join("\n")

describe("the allowance ledger", () => {
  test("the flush exception passes from the two functions it names", () => {
    const event = { code: "FLUSH_IN_EFFECT_CALLBACK", severity: "warn" }
    expect(isAllowed(event, stackThrough("rememberFocus"))).toBe(true)
    expect(isAllowed(event, stackThrough("rememberSubFocus"))).toBe(true)
  })

  test("the same code from any other function fails", () => {
    const event = { code: "FLUSH_IN_EFFECT_CALLBACK", severity: "warn" }
    expect(isAllowed(event, stackThrough("somethingElse"))).toBe(false)
    expect(isAllowed(event, stackThrough("rememberFocusLater"))).toBe(false)
    expect(isAllowed(event, undefined)).toBe(false)
  })

  test("another code from those functions fails", () => {
    expect(isAllowed({ code: "STRICT_READ_UNTRACKED", severity: "warn" }, stackThrough("rememberFocus"))).toBe(false)
  })

  test("Kobalte's item registration passes from a menu item and a submenu trigger", () => {
    const item = ["<DropdownMenu.Item>", "<MenuItemBase>", "<provider>", "computed", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: item }, undefined)).toBe(true)
    expect(isAllowed({ code: "EFFECT_RELAY_TEAR", severity: "info", ownerPath: item }, undefined)).toBe(true)
    const trigger = ["<provider>", "computed", "<DropdownMenu.SubTrigger>", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: trigger }, undefined)).toBe(true)
  })

  test("the same effect under any other Kobalte element fails", () => {
    const popper = ["<PopperRoot>", "<provider>", "computed", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: popper }, undefined)).toBe(false)
    expect(isAllowed({ code: "EFFECT_RELAY_TEAR", severity: "info", ownerPath: popper }, undefined)).toBe(false)
    const bare = ["<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: bare }, undefined)).toBe(false)
  })

  test("Kobalte's list state passes from inside its Menu", () => {
    const ownerPath = ["<Anonymous>", "computed", "<DropdownMenu>", "<MenuRoot>", "<provider>", "computed", "<Menu>", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath }, undefined)).toBe(true)
    expect(isAllowed({ code: "EFFECT_RELAY_TEAR", severity: "info", ownerPath }, undefined)).toBe(false)
    const sub = ["<Show>", "value", "<Sub>", "<DropdownMenu.Sub>", "<Menu>", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: sub }, undefined)).toBe(true)
  })

  test("a menu item's data attributes pass from inside Kobalte's item, and only there", () => {
    const item = ["<Polymorphic>", "<Dynamic>", "<DropdownMenu.Item>", "<MenuItemBase>", "computed"]
    expect(isAllowed({ code: "UNSTABLE_MEMO_OUTPUT", severity: "warn", ownerPath: item }, undefined)).toBe(true)
    expect(isAllowed({ code: "EFFECT_RELAY_TEAR", severity: "info", ownerPath: item }, undefined)).toBe(true)
    const olai = ["<Panel>", "<For>", "computed"]
    expect(isAllowed({ code: "UNSTABLE_MEMO_OUTPUT", severity: "warn", ownerPath: olai }, undefined)).toBe(false)
  })

  test("the same code from olai's own effect, or another code from Kobalte's, fails", () => {
    const olai = ["<AgentLine>", "<Show>", "value", "<StripChips>", "effect"]
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: olai }, undefined)).toBe(false)
    const kobalte = ["<DropdownMenu.SubTrigger>", "<Polymorphic>", "<Dynamic>", "<Anonymous>", "computed", "effect"]
    expect(isAllowed({ code: "STRICT_READ_UNTRACKED", severity: "warn", ownerPath: kobalte }, undefined)).toBe(false)
    expect(isAllowed({ code: "EFFECT_WRITES_OWN_SOURCE", severity: "info", ownerPath: kobalte.slice(2) }, undefined)).toBe(false)
  })

  test("every row names the issue that removes it, or what it measures", () => {
    for (const row of ALLOWANCES) {
      if (row.kind === "measurement") expect(row.measures.length).toBeGreaterThan(0)
      else expect(row.issue).toMatch(/^[\w-]+\/[\w-]+#\d+$/)
    }
  })
})
