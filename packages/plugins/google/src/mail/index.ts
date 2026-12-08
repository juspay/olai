/**
 * GMAIL, as one service of this plugin: its tool server and the one
 * permission olai asks for it, `gmail.modify`, which covers reading, labels,
 * archiving, Trash and drafts, and does not cover deleting for good.
 */

import type { Service } from "../service.ts"
import { labelTools } from "./labels.ts"
import { MODIFY, readTools } from "./tools.ts"
import { writeTools } from "./writes.ts"

export const mail: Service = {
  word: "mail",
  label: "Mail",
  host: "gmailmcp",
  permissions: [MODIFY],
  tools: [...readTools, ...writeTools, ...labelTools],
}
