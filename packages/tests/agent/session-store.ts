/** Optional disk-backed ACP sessions for lifecycle scenarios. Only a new
 * session ({@link ./session-id.ts}) that has been prompted can be listed or
 * loaded, and replay contains that session's actual messages. The canned
 * protocol fixtures remain available for tests that need their precise
 * frames. */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { isNewSessionId } from "./session-id.ts"

export const SESSION_STORE_MARKER = ".agent-persistent-sessions"
interface Saved {
  title: string
  updatedAt: string
  updates: Array<Record<string, unknown>>
}
export const sessionStore = (cwd: string) => {
  const directory = join(cwd, SESSION_STORE_MARKER)
  const file = (id: string) => join(directory, `${id}.json`)
  const read = (id: string): Saved | null =>
    isNewSessionId(id) && existsSync(file(id)) ? JSON.parse(readFileSync(file(id), "utf8")) as Saved : null
  const write = (id: string, saved: Saved) => {
    mkdirSync(directory, { recursive: true })
    writeFileSync(file(id), JSON.stringify(saved))
  }
  return {
    enabled: existsSync(directory),
    read,
    // ONLY WHERE A SCENARIO MADE THE STORE: every new id is a valid name, so
    // without this the first prompt would create the store for everyone.
    prompt: (id: string, text: string) => {
      if (!existsSync(directory) || !isNewSessionId(id)) return
      const saved = read(id) ?? { title: text.split("\n")[0] ?? text, updatedAt: "", updates: [] }
      saved.updatedAt = new Date().toISOString()
      saved.updates.push({ sessionUpdate: "user_message_chunk", content: { type: "text", text } })
      write(id, saved)
    },
    update: (id: string, update: Record<string, unknown>) => {
      const saved = read(id)
      if (saved === null) return
      if (!["agent_message_chunk", "tool_call", "tool_call_update"].includes(String(update["sessionUpdate"]))) return
      saved.updates.push(update)
      write(id, saved)
    },
    list: () => !existsSync(directory) ? [] : readdirSync(directory).flatMap((name) => {
      const id = name.replace(/\.json$/, "")
      const saved = read(id)
      return saved === null ? [] : [{
        sessionId: id, cwd, title: saved.title, updatedAt: saved.updatedAt,
        _meta: { claudeCode: { messageCount: saved.updates.filter((update) => String(update["sessionUpdate"]).endsWith("message_chunk")).length } },
      }]
    }),
  }
}
