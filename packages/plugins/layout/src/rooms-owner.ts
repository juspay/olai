import { createEffect, createMemo, onCleanup, runWithOwner } from "solid-js"
import type { Navigation } from "olai-plugin-navigation/contract"
import { hrefOfWorkspace, panesOf } from "olai-plugin-navigation/workspace"
import { readPreference, writePreference } from "@olai/web/client/preference.ts"
import type { Room } from "./index.ts"
import { holdMemory } from "./layout/live.ts"
import { frontOf, noted, parseMemory, printMemory, ROOMS_KEY, type Memory } from "./rooms.ts"

export const paneHrefs = (router: Navigation): readonly string[] =>
  panesOf(router.workspace()).map((pane) => router.routes.href(pane.route))

export const followRooms = (all: () => readonly Room[], router: Navigation): void => {
  const seed = parseMemory(readPreference(ROOMS_KEY))
  const memory = createMemo<Memory>((was = seed) =>
    noted(was, frontOf(all(), paneHrefs(router)), hrefOfWorkspace(router.workspace())), { name: "layout.rooms" })
  createEffect(memory, (next) => {
    writePreference(ROOMS_KEY, printMemory(next))
  }, { name: "layout.rooms.write" })
  const release = runWithOwner(null, () => holdMemory(memory))
  onCleanup(release)
}
