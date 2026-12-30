/**
 * DRIVE, as one service of this plugin: Drive's tool server and the one
 * permission olai asks for it, `drive.readonly`. Nothing here writes. A Google
 * document is Docs' own service (`../docs/`).
 */

import type { Service } from "../service.ts"
import { DRIVE_READ, driveTools } from "./tools.ts"

export const drive: Service = {
  word: "drive",
  label: "Drive",
  host: "drivemcp",
  permissions: [DRIVE_READ],
  tools: [...driveTools],
}
