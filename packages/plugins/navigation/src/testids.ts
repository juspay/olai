/** Stable DOM identifiers owned by this renderer. Shared consumers import
 * this static contract; no provider state or activation is loaded with it. */
export const TESTID = {
  addressName: "address-name",
  addressFilter: "address-filter",
  shortcuts: "shortcuts",
  shortcut: "shortcut",
  palette: "palette",
  paletteInput: "palette-input",
  paletteList: "palette-list",
  paletteItem: "palette-item",
  paletteItemPlace: "palette-item-place",
  paletteItemProp: "palette-item-prop",
  paletteSaid: "palette-said",
  paletteConfirm: "palette-confirm",
  paletteCrumb: "palette-crumb",
  paletteLevel: "palette-level",
  paletteLevelStatus: "palette-level-status",
  paletteSection: "palette-section",
  paletteHint: "palette-hint",
  /** What a step's empty list says in its hint's place: "No matches", or
   *  the step's own `unmatched` words. */
  paletteUnmatched: "palette-unmatched",
  paletteOption: "palette-option",
  paletteSubmit: "palette-submit",
  /** A typed step's second way to submit, where it offers one. */
  paletteSubmitSecond: "palette-submit-second",
  /** …and the key that takes it, drawn only where the device has one. */
  paletteSubmitSecondKey: "palette-submit-second-key",
  paletteFooter: "palette-footer",
  pane: "pane",
  searchRefusal: "search-refusal",
  paletteAskError: "palette-ask-error",
  paletteSearchError: "palette-search-error",
  pageGoHome: "page-go-home",
} as const

export type TestId = (typeof TESTID)[keyof typeof TESTID]

import type {} from "@olai/ui-primitives/testids.ts"
type OwnedTestIds = typeof TESTID
declare module "@olai/ui-primitives/testids.ts" {
  interface TestIdTables { readonly "plugins/navigation": OwnedTestIds }
}
