/**
 * A SLOT'S FACES, WORKED OUT ONCE AND COMPARED (juspay/olai#766).
 *
 * Every plugin's `faces` reads pass through the facade this renderer offers,
 * and the facade answers each read by asking the table again under ONE
 * counter: the host's batched `reading`, which moves whenever ANY slot
 * changes. So a row that read the faces of one slot woke for a face hung in
 * any other — every row of a long outline, for a plugin switch that touched
 * none of their slots.
 *
 * This remembers one answer per slot: a memo over the facade's own read, made
 * the first time that slot is asked, compared by content — the same faces in
 * the same order for a list, the same face under each word for a map, the same
 * face for the one seat. A reader of a slot subscribes to that slot's answer;
 * the counter has one subscriber per slot that was ever read, which is each
 * memo.
 *
 * The memos live under a root made here, disposed by whoever made it: the
 * renderer's activation, with its own scope.
 */
import { createMemo, createRoot, getOwner, runWithOwner, type Accessor, type Owner } from "solid-js"
import type { Faces } from "@olai/plugin-api"
import { sameList, sameMap } from "@olai/web/client/same.ts"

/** The remembering faces, and how to let them go. */
export interface RememberedFaces {
  readonly faces: Faces
  readonly dispose: () => void
}

/** One memo per slot, made on its first read under `owner`. */
const perSlot = <V>(owner: Owner | null, equals: (one: V, other: V) => boolean) => {
  const memos = new Map<string, Accessor<V>>()
  return (slot: string, read: () => V): V => {
    let found = memos.get(slot)
    if (found === undefined) {
      found = runWithOwner(owner, () => createMemo(read, { equals }))
      memos.set(slot, found)
    }
    return found()
  }
}

export const rememberFaces = (facade: Faces): RememberedFaces =>
  runWithOwner(null, () => createRoot((dispose) => {
    const owner = getOwner()
    const hung = perSlot<ReturnType<Faces["hung"]>>(owner, sameList)
    const dressed = perSlot<ReturnType<Faces["dressed"]>>(owner, (one, other) => sameMap(one, other))
    const only = perSlot<ReturnType<Faces["only"]>>(owner, Object.is)
    const faces: Faces = {
      hung: ((slot) => hung(slot, () => facade.hung(slot))) as Faces["hung"],
      dressed: ((slot) => dressed(slot, () => facade.dressed(slot))) as Faces["dressed"],
      only: ((slot) => only(slot, () => facade.only(slot))) as Faces["only"],
    }
    return { faces, dispose }
  }))
