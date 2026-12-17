/** Navigation accepts palette intent even before its layout integration mounts. */
import { isEditingTarget, matchKey } from "@olai/web/client/keys.ts"
import { closePalette, openPalette, paletteOpen } from "./state.ts"

export function followPaletteShortcut(): () => void {
  const key = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return
    const chord = matchKey(event)?.action === "palette"
    const slash = event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey
      && !isEditingTarget(event.target) && !paletteOpen()
    if (!chord && !slash) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (paletteOpen()) closePalette()
    else openPalette()
  }
  window.addEventListener("keydown", key)
  return () => window.removeEventListener("keydown", key)
}
