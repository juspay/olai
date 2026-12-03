/** Approval history belongs to this inspector activation, independently of
 * its rendered door. An unrelated provider or shell replacement must not
 * silently approve a source version the reader has not acknowledged.
 *
 * Which groups this reader has opened lives here too, and so does which rows
 * they have expanded: a switch rebuilds the shell the panel is drawn in, and a
 * walk that folded back up on that remount would be the same unusable panel
 * the live roster already was. Closing the activation forgets both. */
import type { FileLink } from "@olai/plugin-api"
import { createSignal, createStore } from "solid-js"
import type { HeldOpen } from "@olai/web/client/popover.ts"
/** Empty a record store through its draft: every key goes. */
const forgetAll = (all: Record<string, unknown>): void => { for (const key of Object.keys(all)) delete all[key] }
export const createInspectorState = () => {
  const [open, setOpen] = createSignal(false)
  const [versions, setRead] = createStore<Record<string, string | undefined>>({})
  const read = () => ({ get: (name: string) => versions[name], get size() { return Object.keys(versions).length } })
  const [groups, setOpened] = createStore<Record<string, boolean | undefined>>({})
  const opened = () => groups
  const [rows, setExpandedRows] = createStore<Record<string, boolean | undefined>>({})
  const expanded = () => rows
  const [file, setFile] = createSignal<FileLink>()
  // The link the release compares itself against, kept plainly: a read of the
  // signal would answer only after a flush.
  let linked: FileLink | undefined
  const [requested, setRequested] = createSignal<string>()
  let active = true
  const door: HeldOpen = { open, setOpen }
  return {
    door, read, opened, expanded, file, requested,
    reveal: (name: string) => {
      if (!active) throw new Error("The inspector activation has closed")
      setRequested(name)
      setOpen(true)
    },
    revealed: (name: string) => { if (requested() === name) setRequested(undefined) },
    link: (value: FileLink) => {
      if (!active) throw new Error("The inspector activation has closed")
      linked = value
      setFile(() => value)
      return () => {
        if (linked !== value) return
        linked = undefined
        setFile(undefined)
      }
    },
    nowRead: (name: string, version: string) => {
      if (!active) throw new Error("The inspector activation has closed")
      setRead((all) => { all[name] = version })
    },
    setGroupOpen: (label: string, open: boolean) => {
      if (!active) throw new Error("The inspector activation has closed")
      setOpened((all) => { all[label] = open })
    },
    /** A row's detail shown or hidden, by the row's plugin name. Absent is the
     *  row's own default: expanded while it needs attention, shut otherwise. */
    setExpanded: (name: string, open: boolean) => {
      if (!active) throw new Error("The inspector activation has closed")
      setExpandedRows((all) => { all[name] = open })
    },
    close: () => { active = false; setRequested(undefined); setFile(undefined); setOpen(false); setRead(forgetAll); setOpened(forgetAll); setExpandedRows(forgetAll) },
  }
}
export type InspectorState = ReturnType<typeof createInspectorState>
