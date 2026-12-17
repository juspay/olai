/**
 * The served directory as a TREE rather than a flat list.
 *
 * ONE tree of every file it is handed, outlines and every other kind
 * together: the kind a row is shows in its glyph, not in which list it sits
 * in. Folders are created only for a file beneath them, so a folder with no
 * file never appears, and directory paths are the fold keys.
 *
 * Pure: paths in, rows out. Collapse, active marking and the link each file
 * is are the drawer's business, not this one's. Order is by name at each
 * level, which is what segment-by-segment path order (`./paths.ts`) produces
 * for the flat lists this replaces.
 *
 * Every row carries a `key` (`dir:<path>` / `file:<path>`) so the drawer can
 * hold each place across frames the way the outline tree does (`Tree.tsx`):
 * this walk mints fresh objects every time, and `<For>` would compare them by
 * reference and rebuild the whole sidebar on one membership change.
 */
import type { Claims } from "@olai/format"
import { fileKind, inOlaiDir, isTrashed, nameOf } from "@olai/format"

/** One row of the tree. A directory carries its own root-relative path so
 *  collapse state can key on it without re-walking parents; a file carries
 *  the full path the rest of the app already names pages by. `key` is the
 *  stable identity of the PLACE — unique across dirs and files. */
export type FileRow =
  | {
      readonly kind: "dir"
      /** Stable place id for `<For keyed>` — `dir:<path>`. */
      readonly key: string
      readonly name: string
      /** Root-relative path of this directory (`notes`, `Daily/2026`). */
      readonly path: string
      readonly children: ReadonlyArray<FileRow>
    }
  | {
      readonly kind: "file"
      /** Stable place id for `<For keyed>` — `file:<path>`. */
      readonly key: string
      /** The name the row draws, the tab's too (`nameOf`): a document drops
       *  its suffix, so `AGENTS.md` is `AGENTS`; `report.pdf` keeps it. */
      readonly name: string
      /** Root-relative path the page routes already use. */
      readonly file: string
      /** Which kind of served file it is — the format's own answer, read off
       *  the name (`@olai/format`'s registry) rather than carried in from
       *  whichever list this path arrived on. */
      readonly of: string
    }

/** Mutable under construction; frozen into `FileRow` on the way out. */
interface Building {
  readonly dirs: Map<string, Building>
  readonly files: Map<string, { readonly file: string; readonly of: string }>
}

const empty = (): Building => ({ dirs: new Map(), files: new Map() })

const put = (root: Building, file: string, of: string): void => {
  const segments = file.split("/")
  let at = root
  for (let i = 0; i < segments.length - 1; i++) {
    const name = segments[i] as string
    let next = at.dirs.get(name)
    if (next === undefined) {
      next = empty()
      at.dirs.set(name, next)
    }
    at = next
  }
  const name = segments[segments.length - 1] as string
  at.files.set(name, { file, of })
}

/** Children of one directory, sorted by name — dirs and files together, so
 *  `a/` sits where `a` sorts among the files beside it. */
const freeze = (claims: Claims, node: Building, prefix: string): ReadonlyArray<FileRow> => {
  const rows: FileRow[] = []
  for (const [name, child] of node.dirs) {
    const path = prefix === "" ? name : `${prefix}/${name}`
    rows.push({
      kind: "dir",
      key: `dir:${path}`,
      name,
      path,
      children: freeze(claims, child, path),
    })
  }
  for (const [, entry] of node.files) {
    rows.push({
      kind: "file",
      key: `file:${entry.file}`,
      name: nameOf(claims, entry.file),
      file: entry.file,
      of: entry.of,
    })
  }
  // File and folder names share the same ordering in each tree.
  rows.sort((left, right) => {
    const a = sortKey(left)
    const b = sortKey(right)
    return a < b ? -1 : a > b ? 1 : left.key < right.key ? -1 : left.key > right.key ? 1 : 0
  })
  return rows
}

const sortKey = (row: FileRow): string =>
  row.name

/**
 * Build the tree from the paths the wire hands the client.
 *
 * ONE list, whichever collection each path arrived on, and WHAT KIND each one
 * is comes off its name. The alternative — a list per kind, tagged by the
 * caller — is what this replaces, and the reason is not tidiness: the caller's
 * tag would be a second answer to a question `@olai/format` already settles,
 * free to disagree with the glyph, the route and the page that read the
 * registry directly. What is handed in is the caller's choice; what kind each
 * path is, is the registry's.
 *
 * Order of the input does not matter, and a path repeated is still one row: the
 * files of a level are a map keyed by name. A path no kind claims is dropped —
 * the wire cannot produce one, since every collection it comes from is built
 * from the same registry, and a tree row with no kind would have no glyph and
 * nowhere to link.
 */
export const fileTree = (claims: Claims, files: Iterable<string>): ReadonlyArray<FileRow> => {
  const root = empty()
  for (const file of files) {
    const of = fileKind(claims, file)
    if (of !== null) put(root, file, of)
  }
  return freeze(claims, root, "")
}

export interface FileGroup {
  readonly id: "outlines" | "documents" | "folders" | "other"
  readonly label: string
  readonly rows: ReadonlyArray<FileRow>
}

const GROUPS: ReadonlyArray<{ readonly id: FileGroup["id"]; readonly label: string }> = [
  { id: "outlines", label: "Outlines" },
  { id: "documents", label: "Documents" },
  { id: "folders", label: "Folders" },
  { id: "other", label: "Other files" },
]

/**
 * THE TOP LEVEL OF THE TREE, GROUPED — outlines, documents, folders, then
 * other files. A folder stays whole: every kind inside it is drawn under it
 * as `fileTree` returned them. Each group keeps the tree's name order and a
 * group holding no row is not listed. The classifier is the caller's: this
 * module knows kinds by their suffix, not what a reader calls them.
 */
export const fileGroups = (
  rows: ReadonlyArray<FileRow>,
  kindOf: (row: FileRow & { kind: "file" }) => "outlines" | "documents" | "other",
): ReadonlyArray<FileGroup> => {
  const groupOf = (row: FileRow): FileGroup["id"] => row.kind === "dir" ? "folders" : kindOf(row)
  return GROUPS
    .map((group) => ({ ...group, rows: rows.filter((row) => groupOf(row) === group.id) }))
    .filter((group) => group.rows.length > 0)
}

/**
 * WHICH SERVED FILES THE TREE LISTS — every one a reader keeps, whatever its
 * kind, except three, each a ruling of its own:
 *
 *   - the archive (`_olai/Trash.olai`): the Trash entry at the column's foot is
 *     its one door;
 *   - olai's own `_olai/` files: the `olai` group below the tree is their home,
 *     so they do not sit among the reader's own;
 *   - a kind whose claim says its files are reached from somewhere of the
 *     claiming row's own (`Claim.elsewhere` — a plugin's two halves, opened from
 *     that plugin's page), which would otherwise be a second front door.
 *
 * A file no kind claims is not excluded here; {@link fileTree} drops it.
 */
export const listed = (claims: Claims, file: string): boolean =>
  !isTrashed(claims, file) && !inOlaiDir(file) && claims.byKind.get(fileKind(claims, file) ?? "")?.elsewhere !== true

/** Every directory the tree draws, by root-relative path.
 *
 *  Off the ROWS rather than off the paths they were built from, and that is the
 *  point: a folder exists exactly while `fileTree` above makes one, so the
 *  memory of which folders a reader left open (`fold/folders.ts`) is pruned
 *  against the same walk that decides what is on screen. Two derivations of
 *  "which folders are there" could disagree, and the way that shows is a
 *  folder quietly forgetting it was open while it is still being drawn. */
export const dirsIn = (rows: ReadonlyArray<FileRow>): ReadonlySet<string> => {
  const out = new Set<string>()
  const walk = (level: ReadonlyArray<FileRow>): void => {
    for (const row of level) {
      if (row.kind !== "dir") continue
      out.add(row.path)
      walk(row.children)
    }
  }
  walk(rows)
  return out
}

/** Directory paths that contain `file`, outermost first. Empty for a root
 *  file — there is no folder chain to open for `house.olai`. The sidebar
 *  uses this to keep the open file's ancestors unfolded so a collapsed-by-
 *  default tree never hides the selection. */
export const ancestorDirs = (file: string): ReadonlyArray<string> => {
  const segments = file.split("/")
  if (segments.length <= 1) return []
  const out: string[] = []
  for (let i = 1; i < segments.length; i++) {
    out.push(segments.slice(0, i).join("/"))
  }
  return out
}
