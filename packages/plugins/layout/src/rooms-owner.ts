import { createEffect } from "solid-js"
import type { Navigation } from "olai-plugin-navigation/contract"
import { hrefOfWorkspace, panesOf } from "olai-plugin-navigation/workspace"
import type { Room } from "./index.ts"
import { rememberRooms, roomMemory } from "./layout/live.ts"
import { frontOf, noted } from "./rooms.ts"

export const paneHrefs = (router: Navigation): readonly string[] =>
  panesOf(router.workspace()).map((pane) => router.routes.href(pane.route))

export const followRooms = (all: () => readonly Room[], router: Navigation): void => {
  createEffect(
    () => ({ front: frontOf(all(), paneHrefs(router)), address: hrefOfWorkspace(router.workspace()) }),
    ({ front, address }) => {
      const memory = roomMemory()
      const next = noted(memory, front, address)
      if (next !== memory) rememberRooms(next)
    },
    { name: "layout.rooms" },
  )
}
