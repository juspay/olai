/**
 * WHAT EVERY SERVICE'S STORY LINE SHARES — the line's shape and the two ways
 * a count and a size are said — as a leaf each service folder imports, so no
 * service imports another's.
 */

/** One line under a call: what the call read or changed, or the refusal. */
export interface Story {
  readonly kind: string
  readonly text: string
}

/** `1 thread`, `3 threads`. */
export const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`

/** `54 bytes`, `1.2 KiB`. */
export const sizeOf = (bytes: number): string => bytes >= 1024 ? `${Math.round(bytes / 102.4) / 10} KiB` : `${bytes} bytes`
