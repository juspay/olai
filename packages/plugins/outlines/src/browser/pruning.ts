/** Reactive views of store rows. mapArray gives each source row one owner;
 * pruning changes membership and children, never copies its other fields. */
import { createMemo, createRoot, getOwner, runWithOwner, untrack, mapArray, type Accessor } from "solid-js"
import { createMembership } from "@olai/ui-primitives/membership.ts"
import { shownRecord, type Row } from "@olai/format"

const sameRows = (a: readonly Row[], b: readonly Row[]) => a.length === b.length && a.every((row, i) => row === b[i])
const view = (row: Row, children: Accessor<readonly Row[]>): Row => new Proxy(row, {
  get: (target, key, receiver) => key === "children" ? children() : Reflect.get(target, key, receiver),
})

/** Descendant readers are born only when a consumer asks for children. They
 * are born under an owner made up front, as a child of the source row's, so
 * removal disposes even a lazily opened arm. Up front, because the first ask
 * comes from a reader running under the row: work made on the row's own owner
 * from there is work on an ancestor of the code that is running, which Solid's
 * development build reports (`RUN_WITH_ANCESTOR_OWNER`). */
const lazy = <T>(make: () => Accessor<T>): Accessor<T> => {
  const home = createRoot(() => getOwner())
  let read: Accessor<T> | undefined
  return () => {
    read ??= untrack(() => runWithOwner(home, make))
    return read()
  }
}

/** How many rows one gathering memo reads. */
const BLOCK = 64

interface Branch {
  readonly row: Row
  readonly shown: Accessor<boolean>
}

/**
 * THE SHOWN ROWS, GATHERED IN BLOCKS. Each row decides in a memo of its own
 * whether it is shown; one memo gathering every decision read every row, so a
 * page of three hundred was a memo of three hundred sources — re-run whole for
 * one row's change, and what Solid's development build reports as too wide
 * (`WIDE_SCOPE_DEPS`). Gathered a block at a time, a row's change re-runs its
 * block and the join of the blocks, and no memo reads more than a block. A
 * block is kept while the number of blocks stands; it reads its slice of the
 * branches, so a row arriving or leaving re-gathers the blocks it moved.
 */
const gathered = (branches: Accessor<readonly Branch[]>): Accessor<readonly Row[]> => {
  const count = createMemo(() => Math.ceil(branches().length / BLOCK))
  const blocks = mapArray(
    () => Array.from({ length: count() }, (_, at) => at),
    (at) => createMemo(
      () => branches().slice(at * BLOCK, (at + 1) * BLOCK).filter(branch => branch.shown()).map(branch => branch.row),
      { equals: sameRows },
    ),
  )
  return createMemo(() => blocks().flatMap(block => block()), { equals: sameRows })
}

const prune = (rows: Accessor<readonly Row[]>, visible: (row: Row) => boolean): Accessor<readonly Row[]> =>
  gathered(mapArray(rows, row => ({
    row: view(row, lazy(() => prune(() => row.children, visible))),
    shown: createMemo(() => visible(row)),
  })))

export function createDoneRows(rows: Accessor<readonly Row[]>, hidden: Accessor<boolean>, kept: Accessor<ReadonlySet<string> | undefined>): Accessor<readonly Row[]> {
  const revealed = createMembership(() => kept() ?? [])
  return prune(rows, row => !hidden() || row.status !== "done" || revealed(row.key))
}

export function createMatchedRows(rows: Accessor<readonly Row[]>, found: Accessor<Iterable<string> | null>): Accessor<readonly Row[]> {
  // The selector in two halves, so that a row asks one cheap question and a
  // filter that moved wakes only the rows whose answer moved with it: "nothing
  // narrows the page, so every row is in" is one memo every row shares, and
  // membership of the ids that were found is a projection keyed by them. The
  // ids are handed in rather than a `has`, because a membership has to know
  // which keys came in and which went out to wake those rows and no others.
  const everyRow = createMemo(() => found() === null)
  const selectedNode = createMembership(() => found() ?? [])
  const walk = (rows: Accessor<readonly Row[]>, ancestor: Accessor<boolean>): Accessor<readonly Row[]> => {
    const branches = mapArray(rows, row => {
      const matches = createMemo(() => ancestor() || everyRow() || selectedNode(shownRecord(row).node.id))
      const children = lazy(() => walk(() => row.children, matches))
      return { row: view(row, children), shown: createMemo(() => matches() || children().length > 0) }
    })
    return gathered(branches)
  }
  return walk(rows, () => false)
}
