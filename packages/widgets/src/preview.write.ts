/** Saves the kit's preview where the website reads it. Run by `just website-widgets`. */
import { PREVIEW_FILE, previewText } from "./preview.tsx"

await Bun.write(PREVIEW_FILE, previewText())
