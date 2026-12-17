import type { Room } from "./index.ts"

export const ROOMS_KEY = "olai.rooms"
export type Memory = Readonly<Record<string, string>>

export const inOrder = (rooms: readonly Room[]): readonly Room[] =>
  [...rooms].sort((a, b) => a.order - b.order)

export const frontOf = (rooms: readonly Room[], panes: readonly string[]): Room | undefined => {
  for (const href of panes) {
    const room = rooms.find((one) => one.holds?.(href) === true)
    if (room !== undefined) return room
  }
  return rooms.find((one) => one.holds === undefined)
}

export const hrefOf = (room: Room, front: Room | undefined, memory: Memory): string =>
  room.id === front?.id ? room.home : memory[room.id] ?? room.home

export const noted = (memory: Memory, front: Room | undefined, address: string): Memory => {
  if (front === undefined || memory[front.id] === address) return memory
  return { ...memory, [front.id]: address }
}

export const parseMemory = (raw: string | null): Memory => {
  if (raw === null) return {}
  let held: unknown
  try { held = JSON.parse(raw) } catch { return {} }
  if (typeof held !== "object" || held === null || Array.isArray(held)) return {}
  const entries = Object.entries(held).filter((entry): entry is [string, string] => {
    const value = entry[1]
    return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
  })
  return Object.fromEntries(entries)
}

export const printMemory = (memory: Memory): string => JSON.stringify(memory)

export const stepped = (rooms: readonly Room[], front: Room | undefined, delta: 1 | -1): Room | undefined => {
  const order = inOrder(rooms)
  if (order.length === 0) return undefined
  const at = front === undefined ? -1 : order.findIndex((one) => one.id === front.id)
  if (at < 0) return order[0]
  return order[(at + delta + order.length) % order.length]
}

/** The room whose list is drawn beside the page, or none. */
export const besideOf = (front: Room | undefined, panes: readonly string[]): Room | undefined => {
  if (front?.List === undefined) return undefined
  return panes.some((href) => href !== front.home) ? front : undefined
}
