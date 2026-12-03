/** Glyph contributions are derived once per location change, owned by the
 * sidebar activation. Claim lookup still reads the current vault snapshot. */
import { forFileClaim } from "@olai/plugin-api/file-kinds"
import type { Locations } from "@olai/plugin-api/contracts"
import { heldService } from "@olai/ui-primitives/held.ts"
import { createMemo, createRoot, runWithOwner, type Accessor } from "solid-js"
import { fileKinds, type FileKindDrawing } from "./contract.ts"
import { servedDirectory } from "./vault.ts"

const drawings = heldService<Accessor<readonly FileKindDrawing[]>>()
// The memo is made in a root of its own; the hold is a write, so it is made
// outside that root, once the root has handed back what it made.
export const holdKindDrawings = (read: Locations["read"]): (() => void) => {
  const made = runWithOwner(null, () => createRoot(dispose => ({
    dispose,
    entries: createMemo(() => read(fileKinds).map(entry => entry.value), { equals: (a, b) => a.length === b.length && a.every((one, i) => one === b[i]) }),
  })))
  const release = drawings.hold(made.entries)
  return () => { release(); made.dispose() }
}
export const drawingOf = (kind: string) => forFileClaim(
  servedDirectory()?.claims().byKind.get(kind),
  drawings.read()?.() ?? [],
)
