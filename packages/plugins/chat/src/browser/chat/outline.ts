/** Chat spends the vault.files method held by its activation. Parsing belongs
 * to the vault; cancelling the drawing cancels this request too. */
import type { FileDiff } from "@kolu/acp/wire"
import type { Directory } from "olai-plugin-vault/file-state"
import type { OutlineDiff } from "olai-plugin-vault/surface"
import { Effect } from "effect"
import { createEffect, createMemo, createSignal, type Accessor } from "solid-js"
export const outlineDiffOf = (vault: Pick<Directory, "outlineDiff">, diff: FileDiff) =>
  vault.outlineDiff(diff.path, diff.oldText, diff.newText)

export const createOutlineDiff = (vault: Accessor<Pick<Directory, "outlineDiff"> | undefined>, diff: Accessor<FileDiff>) => {
  const [read, setRead] = createSignal<OutlineDiff | undefined>()
  const [failed, setFailed] = createSignal(false)
  const request = createMemo(diff, { equals: (a, b) => a.path === b.path && a.oldText === b.oldText && a.newText === b.newText })
  // THE CHANGE AS A PLAIN VALUE: the request is a row of the wire's store, and
  // the fields the vault is asked about are read HERE, in the compute, rather
  // than inside the apply — which is not a tracking scope, so a read there
  // would answer once and never again.
  createEffect(() => ({ directory: vault(), change: { ...request() } }), ({ directory, change }) => {
    setRead(undefined)
    setFailed(false)
    if (directory === undefined) { setFailed(true); return }
    const controller = new AbortController()
    void Effect.runPromise(outlineDiffOf(directory, change), { signal: controller.signal }).then(
      answer => { if (!controller.signal.aborted) setRead(answer) },
      () => { if (!controller.signal.aborted) setFailed(true) },
    )
    return () => { controller.abort() }
  })
  return { read, line: () => failed() ? "Can't read the outline to show changes" : "Loading…" }
}
