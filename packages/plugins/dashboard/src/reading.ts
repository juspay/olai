/**
 * ONE READING OF EVERYTHING WAITING — every source the `Attention` door holds,
 * read for one day, in the door's order (`order`, then the registry's), each
 * cut to what the page may receive (`./lines.ts`).
 */
import { dayOf, stampOf } from "@olai/format"
import type { AttentionEntry } from "@olai/plugin-api/services"
import { Effect } from "effect"

import { sourceOf } from "./lines.ts"
import type { Source } from "./wire.ts"

/** Read every source at once; the answer keeps the sources' order. */
export const readSources = (
  entries: ReadonlyArray<AttentionEntry>,
  day: string,
): Effect.Effect<ReadonlyArray<Source>> =>
  Effect.forEach(entries, (entry) => Effect.map(entry.read(day), (reading) => sourceOf(entry, reading)), {
    concurrency: "unbounded",
  })

/** The server's own day, for an instant `Clock` reported. */
export const localDay = (now: string): string => dayOf(stampOf(new Date(now)))
