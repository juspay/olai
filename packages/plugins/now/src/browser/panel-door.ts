/**
 * THE PLUGINS PANEL'S OPENER, held while the inspector runs — what the Now
 * line's **Open plugins** and its `every` press reach. Optional: with no
 * inspector mounted both are plain words.
 */
import { heldService } from "@olai/ui-primitives/held.ts"
import type { ConfigurationPanel } from "olai-plugin-plugin-inspector/contract"

const provider = heldService<ConfigurationPanel>()

/** Told by `../browser.tsx`'s `panel` component, for that activation. */
export const holdPanelDoor = provider.hold

/** The inspector's opener, or `undefined` while it is not running. */
export const panelDoor = provider.read
