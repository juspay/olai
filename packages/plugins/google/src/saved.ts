/**
 * THE ACTIVATION'S DIRECTORY OF SAVED FILES — mail attachments, and later Drive
 * downloads — outside the served directory, made when the plugin starts and
 * removed with everything in it when the plugin stops.
 *
 * It also keeps which attachments a thread read showed, so a save can refuse
 * one that was never seen and can name its file. A file is written in one
 * step, once its bytes are all in memory, so a call cut while downloading
 * leaves nothing behind.
 */

import { createHash } from "node:crypto"
import { writeFileSync } from "node:fs"
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { Effect, type Scope } from "effect"

/** The largest file olai saves. */
export const MAX_FILE = 50 * 1024 * 1024

/** A filename as a path component: safe characters only, at most 120 of them. */
export const safeFilename = (name: string): string => name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120) || "attachment"

/** WHAT A LONG ID BECOMES IN A PATH: Gmail's attachment ids run past a path
 *  component's 255 bytes, so sixteen hex characters of SHA-256 stand for one,
 *  the same every time. */
export const idDigest = (id: string): string => createHash("sha256").update(id).digest("hex").slice(0, 16)

/** An attachment a thread read showed. */
export interface Seen {
  readonly filename: string
  readonly mimeType: string
}

export interface Saved {
  readonly root: string
  /** Remember the attachments one message listed. */
  readonly remember: (message: string, attachments: ReadonlyArray<{ readonly id: string } & Seen>) => void
  readonly seen: (message: string, attachment: string) => Seen | undefined
  /** Write `bytes` under `folder` (one path component, encoded) as `name`; the path. */
  readonly write: (folder: string, name: string, bytes: Uint8Array) => Effect.Effect<string, Error>
  /** Forget every attachment seen and remove every file saved, keeping the directory. */
  readonly forget: () => Effect.Effect<void>
}

export const openSaved = (runtime: string | undefined): Effect.Effect<Saved, never, Scope.Scope> =>
  Effect.gen(function*() {
    const root = yield* Effect.acquireRelease(
      Effect.promise(() => mkdtemp(join(runtime?.trim() || tmpdir(), "olai-google-saved-"))),
      (made) => Effect.promise(() => rm(made, { recursive: true, force: true })),
    )
    const known = new Map<string, Seen>()
    return {
      root,
      remember: (message, attachments) => {
        for (const one of attachments) known.set(`${message}/${one.id}`, { filename: one.filename, mimeType: one.mimeType })
      },
      seen: (message, attachment) => known.get(`${message}/${attachment}`),
      write: (folder, name, bytes) =>
        Effect.tryPromise({
          try: async () => {
            const directory = join(root, encodeURIComponent(folder))
            await mkdir(directory, { recursive: true, mode: 0o700 })
            const path = join(directory, name)
            writeFileSync(path, bytes, { mode: 0o600 })
            return path
          },
          catch: (error) => error instanceof Error ? error : new Error(String(error)),
        }),
      forget: () =>
        Effect.promise(async () => {
          known.clear()
          for (const entry of await readdir(root)) await rm(join(root, entry), { recursive: true, force: true })
        }),
    }
  })
