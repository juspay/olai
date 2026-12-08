/**
 * THE ONE RECORD ON DISK — the refresh token, and the few facts beside it the
 * line shows after a restart: the address, the permissions granted, and when
 * the account was connected; and the mail alert's mark, the newest mail it has
 * seen. The access token is never written: it lives in the account machine's
 * memory and dies with the activation.
 *
 * Core chooses the path (`LocalState`: one JSON record per plugin per served
 * directory, in olai's state directory, never in the served directory). This
 * module's permit orders this plugin's own read-modify-write against itself,
 * because the next activation of the same row (a person flipping the switch)
 * is the caller that would otherwise slip between a load and a save.
 *
 * A record that does not parse reads as no account rather than stopping the
 * row: one press of Connect repairs it. Only a record holding somebody else's
 * fields is worth a warning; core's own `{cwd}` after a disconnect is not.
 */

import type { LocalState, Refusal } from "@olai/plugin-api/services"
import { Effect, Semaphore } from "effect"

export interface MemoryRecord {
  readonly refreshToken: string
  readonly address: string | null
  readonly scope: string | null
  readonly connectedAt: string
  /** The mail alert's mark: the time of the newest inbox mail it has seen, or
   *  `null` before its first check. It belongs to one connection. */
  readonly mark?: string | null
  /** The threads already seen at the mark's own time: Google's times have whole
   *  seconds, so a mail in the same second as the newest seen is told apart by id. */
  readonly markSeen?: ReadonlyArray<string>
}

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value : null

/** The record a raw object holds, or `undefined`. Only the refresh token is required. */
export const recordOf = (raw: Record<string, unknown> | null): MemoryRecord | undefined => {
  if (raw === null) return undefined
  const refreshToken = text(raw["refreshToken"])
  if (refreshToken === null) return undefined
  return {
    refreshToken,
    address: text(raw["address"]),
    scope: text(raw["scope"]),
    connectedAt: text(raw["connectedAt"]) ?? "",
    mark: text(raw["mark"]),
    markSeen: Array.isArray(raw["markSeen"]) ? raw["markSeen"].filter((one): one is string => typeof one === "string") : [],
  }
}

export interface Memory {
  /** The record as of the last successful write, or `undefined`. */
  readonly current: () => MemoryRecord | undefined
  /** Keep a record; the alert's mark carries over while the connection is the same one. */
  readonly remember: (record: MemoryRecord) => Effect.Effect<void, Refusal>
  readonly forget: () => Effect.Effect<void, Refusal>
  /** Move the alert's mark and the threads seen at it, if `connectedAt` is still the stored connection's. */
  readonly mark: (connectedAt: string, mark: string | null, seen?: ReadonlyArray<string>) => Effect.Effect<void, Refusal>
}

/** Open the record once and keep it behind one write permit for the activation. */
export const openMemory = (door: LocalState, warn: (line: string) => void): Effect.Effect<Memory> =>
  Effect.gen(function*() {
    const raw = yield* door.load
    const loaded = recordOf(raw)
    if (loaded === undefined && raw !== null && Object.keys(raw).some((key) => key !== "cwd")) {
      warn("google: the stored record is not one olai wrote, so it reads as no account")
    }
    let held: MemoryRecord | undefined = loaded
    const writing = yield* Semaphore.make(1)
    return {
      current: () => held,
      remember: (record) =>
        writing.withPermit(Effect.gen(function*() {
          const same = held?.connectedAt === record.connectedAt
          const kept = { ...record, mark: same ? held?.mark ?? null : null, markSeen: same ? held?.markSeen ?? [] : [] }
          yield* door.save({ ...kept })
          held = kept
        })),
      forget: () =>
        writing.withPermit(Effect.gen(function*() {
          yield* door.save({})
          held = undefined
        })),
      mark: (connectedAt, mark, seen = []) =>
        writing.withPermit(Effect.gen(function*() {
          if (held === undefined || held.connectedAt !== connectedAt) return
          const kept = { ...held, mark, markSeen: mark === null ? [] : [...seen] }
          yield* door.save({ ...kept })
          held = kept
        })),
    }
  })
