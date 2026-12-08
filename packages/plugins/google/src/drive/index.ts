/**
 * DRIVE AND DOCS, as one service of this plugin: Drive's tool server, with
 * Docs' beside it for reading a Google document, and the one permission olai
 * asks for both, `drive.readonly`. Nothing here writes.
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
