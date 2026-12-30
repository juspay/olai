/**
 * GOOGLE DOCS, as one service of this plugin: Docs' own tool server
 * (`docsmcp`) and the one permission olai asks for it, `documents`. Its page
 * lists what each tool accepts (Google's Docs MCP reference).
 */

import type { Service } from "../service.ts"
import { DOCUMENTS, docsTools } from "./tools.ts"

export const docs: Service = {
  word: "docs",
  label: "Docs",
  host: "docsmcp",
  permissions: [DOCUMENTS],
  tools: [...docsTools],
}
