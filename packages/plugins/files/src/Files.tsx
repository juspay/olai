import { createCarry } from "@olai/web/client/carry.ts"
import { type MenuOpening, openingOfPress } from "@olai/web/client/menu-focus.ts"
import { Tip } from "@olai/web/client/Tip.tsx"
import { landings } from "./landings.ts"
import type { CarriedPath } from "./carry.ts"
/** THE FILE LIST of the directory column: the Files heading and its `+`, one
 *  tree of every file the reader keeps, and the vault's own `_olai/` files.
 *  The Trash is not drawn here — it is the trash row's own entry at the
 *  column's foot. */

import { TESTID } from "olai-plugin-files/testids"
import { type BrokenFile, inOlaiDir, isTrashed, nameOf } from "@olai/format"
import type { JSX } from "@solidjs/web"
import {
createMemo,
createSignal,
For,
lazy,
Loading,
Match,
Show,
Switch,
} from "solid-js"
import { createMembership } from "@olai/ui-primitives/membership.ts"
import { sameList } from "@olai/web/client/same.ts"
import { servedDirectory } from "./vault.ts"


import { CONTROL } from "@olai/ui-primitives/touch.ts"
import { Glyph } from "./glyphs.tsx"
import { drawingOf } from "./drawings.ts"
import { ancestorDirs,dirsIn,type FileGroup,type FileRow,fileGroups,fileTree,listed } from "olai-plugin-files/fileTree.ts"
import { openFolders,toggleFolder } from "olai-plugin-files/fold/folders.ts"

import { ENTRY_INK,ENTRY_SHAPE,HEAD_ACTION,QUIET_INK,REGION,REGION_HEAD,REGION_LABEL,ROW_GAP } from "olai-plugin-layout/entry"
import { atFile,type Route } from "olai-plugin-navigation/routes"
import { Link } from "olai-plugin-navigation/routing"
import { useServed } from "./vault.ts"


import type { SidebarRegionProps } from "olai-plugin-sidebar/contract"
import { fileTypes } from "./contract.ts"
import type { Making } from "olai-plugin-files/making"
import { openNewFile } from "./file/NewFile.tsx"
import { listen } from "@olai/ui-primitives/listen.ts"
const NewMenu = lazy(() => import("./NewMenu.tsx"))

const ENTRY = `${ENTRY_SHAPE} ${ENTRY_INK} ${ROW_GAP}`
const DOOR = `${ENTRY_SHAPE} ${QUIET_INK} ${ROW_GAP}`

/** A directory row: folds, does not navigate. Same SHAPE and ink as a file —
 *  the padding, the gap, the type — because a muted folder in a column of
 *  files was two lists. Current-page wash is a file's, and a button does not
 *  carry it. */
const DIR = `${ENTRY_SHAPE} ${ENTRY_INK} ${ROW_GAP}`

const NO_BROKEN: ReadonlyMap<string, BrokenFile> = new Map()
const NO_GROUPS: ReadonlyArray<FileGroup> = []

interface TreeView {
  readonly isActive: (file: string) => boolean
  readonly broken: ReadonlyMap<string, BrokenFile>
  /** Directories the reader has unfolded, and this browser remembers. Absent =
   *  collapsed (the default). */
  readonly expanded: () => ReadonlySet<string>
  /** Directory chain of the open file — always drawn open so the selection
   *  is reachable. Does not write into `expanded`; a preference the reader
   *  set earlier still sits there for when the selection moves away. */
  readonly openAncestry: () => ReadonlySet<string>
  readonly toggle: (path: string) => void
}


export function Files(props: SidebarRegionProps & {readonly active: string | undefined}) {
  // The open file's parent chain, as a set for O(1) membership in each Dir.
  // Memoised on the active path alone: folding a folder must not rewalk it.
  const active = createMemo(() => props.active)
  const openAncestry = createMemo(() => {
    const file = active()
    return file === undefined ? new Set<string>() : new Set(ancestorDirs(file))
  }, { equals: (a, b) => a.size === b.size && [...a].every(key => b.has(key)) })

  // A membership projection rather than `props.active === file` in each row:
  // that form subscribes every entry to the open page. This notifies exactly
  // the entry that lit and the one that went out.
  const isActive = createMembership(() => [props.active])
  // THE PATHS, out of the context that holds them under a MEMBERSHIP equality
  // (`./served.tsx`) — not off the faces, and that is the difference between a
  // tree rebuilt when a file arrives and one rebuilt on every keystroke
  // anywhere in the directory. A face changes when its file's content does;
  // this tree is a function of the NAMES.
  const served = useServed()
  // ONE TREE: outlines and every other kind together, by name at each level,
  // each row saying what it is with its own glyph. What it leaves out — the
  // archive, olai's own `_olai/` files, a kind reached elsewhere — is
  // `listed`'s ruling (`./fileTree.ts`), filtered here rather than upstream
  // because every other reader of `files` — the page model, the trash
  // itself — wants the whole list.
  // Both walks are compared by CONTENTS. Each is minted afresh on every run,
  // and a directory that has not answered yet, or a vault whose `_olai/` files
  // did not move, hands back a list holding exactly what it held before — a
  // fresh one of those means "this changed" to the whole column.
  const tree = createMemo(() => {
    const claims = servedDirectory()?.claims()
    return claims === undefined ? [] : fileTree(claims, served().filter(file => listed(claims, file)))
  }, { equals: sameList })
  // THE TOP LEVEL, GROUPED FOR THE READER: outlines, documents, folders and
  // other files. The classifier is read off the kind table — an outline holds
  // nodes, a kept text kind is a document — so no kind's id is spelled here.
  const groups = createMemo<ReadonlyArray<FileGroup>>(() => {
    const claims = servedDirectory()?.claims()
    if (claims === undefined) return NO_GROUPS
    return fileGroups(tree(), (row) => {
      const claim = claims.byKind.get(row.of)
      if (claim?.holds === "nodes") return "outlines"
      if (claim?.holds === "text" && claim.kept) return "documents"
      return "other"
    })
  })

  // THE VAULT'S OWN FILES — the `_olai/` outlines, every one the directory
  // holds except the archive (the Trash entry is its door): the quiet group
  // at the column's foot. No records are walked here;
  // the directory supplies path membership.
  const vault = createMemo(() => {
    const claims = servedDirectory()?.claims()
    return claims === undefined ? [] : served().filter(file => !isTrashed(claims, file) && inOlaiDir(file))
  }, { equals: sameList })

  // Folding a folder is remembered, and the write drops folders that are not in
  // the directory any more (./fold/folders.ts). Which those are is read off the
  // TREE — one answer to "what folders are there", the walk that decides what is
  // on screen — and asked on the click rather than memoised, because that is the
  // only moment anybody wants it.
  const toggle = (path: string) => toggleFolder(path, dirsIn(tree()))

  const view: TreeView = {
    isActive,
    get broken() {
      return (servedDirectory()?.broken() ?? NO_BROKEN)
    },
    expanded: openFolders,
    openAncestry,
    toggle,
  }

  // THE KINDS A READER CAN START HERE, as the `+` menu lists them: each kind's
  // own row contributes its item (`files.types`), and a kind that cannot mint
  // right now (no outline row configured) has none. No kinds, no `+` — a
  // button that opens an empty menu is a dead control.
  const kinds = () => props.slots.read(fileTypes)
  const makings = createMemo(() => kinds().flatMap(({ value }) => { const making = value.making(); return making === undefined ? [] : [making] }), { equals: sameList })

  return <>
          <section class={REGION} data-testid={TESTID.sidebarFiles}>
            <Show when={props.page !== true}>
              <div class={REGION_HEAD}>
                <h2 class={REGION_LABEL}>Files</h2>
                <Show when={makings().length > 0}>
                  <NewFileButton items={makings()} />
                </Show>
              </div>
            </Show>
            {/* The path boxes the `+` menu opens — an outline's
                (./outline/NewOutline.tsx) and a document's
                (./document/NewDocument.tsx), both the one box
                (./file/NewFile.tsx). Drawn under the heading that asked for
                them, above the list they will add to; each draws nothing until
                its item is picked. */}
            <For each={kinds()}>{({ value: kind }) => <kind.Create />}</For>
            <ul class="m-0 list-none p-0" data-testid={TESTID.fileList}>
              <For each={groups()} keyed={(group) => group.id}>{(group) =>
                <li class="mt-2 first:mt-0" data-testid={TESTID.fileGroup} data-group={group().id}>
                  <h3 class={REGION_LABEL}>{group().label}</h3>
                  <ul class="m-0 list-none p-0">
                    <For each={group().rows} keyed={(row) => row.key}>
                      {(row) => <Entry row={row()} view={view} />}
                    </For>
                  </ul>
                </li>
              }</For>
            </ul>
          </section>

          {/* THE VAULT'S OWN FILES — the `_olai/` outlines (Settings, the
              Inbox), under ONE special parent named after the house
              itself (ruled 2026-08-31: one mechanism, one parent for the
              vault's own furniture). The parent is no page: the rows under
              it are the doors, each in the quiet ink of a door rather than
              the list's — not this reader's corpus, but pages this reader
              may well open (the watch's config is the one the preferences
              wrench lands on).

              DRAWN ONLY WHEN IT HOLDS SOMETHING. The Trash used to nest here
              too and kept the group always drawn; it is the trash row's own
              `foot` entry now (2026-09 simplification), pinned at the
              column's foot by the sidebar, so a directory with no `_olai/`
              file shows no empty parent (the shelf's own rule: never an
              empty box). */}
          <Show when={vault().length > 0}>
          <section class={REGION}>
            <ul class="m-0 list-none p-0">
              <li class="mb-0.5">
                {/* THE PARENT — the door in name only: no page behind it,
                    so it is not a `DoorRow`; the underlined rows are the
                    doors. It reads as the tree's folders read (the DIR
                    register) so the furniture looks nested the way
                    everything nested looks — there is no fold in this one,
                    though: a parent you could collapse is the hiding
                    switch wearing a tree's clothes. */}
                <div class={DIR} data-testid={TESTID.vaultGroup}>
                  {/* No glyph, no page: `FileAnatomy` reads `of: null` as
                      the plain name — the one component, the one column
                      it is about. */}
                  <FileAnatomy of={null} name="olai" broken={false} />
                </div>
                <ul class="m-0 ml-2.5 list-none border-l border-rule p-0 pl-1.5">
                  <For each={vault()} keyed={(file) => file}>
                    {(file) => (
                      <VaultFile
                        file={file()}
                        isActive={isActive}
                        broken={(servedDirectory()?.broken() ?? NO_BROKEN)}
                      />
                    )}
                  </For>
                </ul>
              </li>
            </ul>
          </section>
          </Show>
</>
}
/** THE `+` ON THE FILES HEADING: a real button (Tab reaches it, Enter and
 *  Space press it) that opens the new-file menu (`./NewMenu.tsx`) under
 *  itself. Picking an item opens that kind's path box under the heading. */
function NewFileButton(props: { readonly items: ReadonlyArray<Making> }) {
  const [menu, setMenu] = createSignal<{ anchor: HTMLElement; opening: MenuOpening } | null>(null)
  // A press on the `+` while its menu is up is the menu's outside-press: it
  // has already shut by the time the click lands, and the click must not open
  // it again.
  let shutting = false
  /** THE CHUNK FIRST, THEN THE ANCHOR. The menu's code is loaded on the first
   *  press (`./NewMenu.tsx`), and a boundary asked for it while it is in the
   *  air shows its fallback for the millisecond that takes — a flicker, and
   *  nothing a reader can act on. So the press waits for the module and opens
   *  the menu once it is here: the same wait, with nothing drawn over it, and
   *  the boundary below is left for the load that FAILS. */
  const openMenu = (anchor: HTMLElement, opening: MenuOpening): void => {
    const show = () => { if (anchor.isConnected) setMenu({ anchor, opening }) }
    void NewMenu.preload().then(show, show)
  }
  return <>
    {/* What the `+` makes, which its name ("New file") does not say — so the
        sentence is the NAME here, and the tip repeats it rather than being
        the only copy of it. The glyph is `aria-hidden`, so there are no
        visible words for a different name to contradict. */}
    <Tip text="New outline or document">
      <button type="button" class={HEAD_ACTION} data-testid={TESTID.newFile}
        aria-label="New outline or document" aria-haspopup="menu" aria-expanded={menu() === null ? "false" : "true"}
        onPointerEnter={() => { void NewMenu.preload() }}
        onFocus={() => { void NewMenu.preload() }}
        onPointerDown={() => { shutting = menu() !== null }}
        onClick={(event) => {
          if (shutting) { shutting = false; setMenu(null); return }
          if (menu() !== null) { setMenu(null); return }
          openMenu(event.currentTarget, openingOfPress(event))
        }}>
        <PlusGlyph />
      </button>
    </Tip>
    <Show when={menu()}>{open => <Loading><NewMenu anchor={open().anchor} opening={open().opening} items={props.items}
      close={() => setMenu(null)} pick={(making) => { setMenu(null); openNewFile(making.of) }} /></Loading>}</Show>
  </>
}

/** The page heading's `+`: the same control the list heading draws. */
export function FilesPageNew(props: { readonly slots: SidebarRegionProps["slots"] }) {
  const kinds = () => props.slots.read(fileTypes)
  const makings = createMemo(() => kinds().flatMap(({ value }) => { const making = value.making(); return making === undefined ? [] : [making] }), { equals: sameList })
  return <Show when={makings().length > 0}><NewFileButton items={makings()} /></Show>
}

function PlusGlyph() {
  return <svg viewBox="0 0 16 16" class="size-3.5" aria-hidden="true" fill="currentColor">
    <path d="M8 2.75a.75.75 0 0 1 .75.75v3.75h3.75a.75.75 0 0 1 0 1.5H8.75v3.75a.75.75 0 0 1-1.5 0V8.75H3.5a.75.75 0 0 1 0-1.5h3.75V3.5A.75.75 0 0 1 8 2.75z" />
  </svg>
}

function DoorRow(props: {
  readonly route: Route
  readonly testid: string
  readonly current: boolean
  readonly tip?: string
  /** The row's NAME, where the words it draws are not the whole fact — a
   *  basename over a path. The tip says the same thing to a pointer, so this
   *  is what keeps the tip a convenience rather than the only copy. */
  readonly label?: string
  readonly broken?: boolean
  readonly children: JSX.Element
}) {
  return (
    <li class="mb-0.5">
      <Link
        route={props.route}
        class={DOOR}
        testid={props.testid}
        current={props.current}
        tip={props.tip}
        label={props.label}
        broken={props.broken}
      >
        {props.children}
      </Link>
    </li>
  )
}

/** ONE FILE-ROW BODY, for every row that opens a file page — the
 *  fold-control's own seat (held even where nothing folds, so the glyph
 *  lands in the tree's one column), the kind's glyph, the truncating
 *  name and the ⚠ a file that could not be read wears. The tree's `File`
 *  and the `olai` parent's `VaultFile` rows both wear it: two lists
 *  agreeing about one anatomy is not two lists that remembered the same
 *  four elements by luck, it is one. */
function FileAnatomy(props: {
  readonly of: string | null | undefined
  readonly name: string
  readonly broken: boolean
}) {
  return (
    <>
      {/* The fold control's box, empty: a file has no triangle, and leaving
          the cell out put its glyph where a folder's triangle sits — so the
          four drawings that were supposed to be one column
          (`./file/icons.tsx`) never were. The outline tree already holds
          this seat open (`./Tree.tsx`'s HOVER_CELL fallback). */}
      <span class={CONTROL} aria-hidden="true" />
      {/* Which kind of file this is — the thing four characters of extension
          were carrying on their own (`./file/icons.tsx`). */}
      <Show when={props.of ?? undefined}>{(of) => <Glyph of={of()} />}</Show>
      <span class="min-w-0 truncate">{props.name}</span>
      <Show when={props.broken}>
        {/* No margin of its own: the row has one gap and this is on it. The
            ⚠ is the ONLY visible mark that the file could not be read, so the
            sentence cannot live in a tip alone — a tip is drawn
            `role="presentation"` and reaches nobody who does not hover. The
            row's own name is spent on the file's path, so the sentence rides
            a `role="img"` here, the way a waiting mark's does
            (`outlines/src/browser/Glyph.tsx`): a bare span's `aria-label` is
            not a name the platform exposes. */}
        <Tip text="This file couldn't be read">
          <span class="text-alarm" role="img" aria-label="This file couldn't be read">
            ⚠
          </span>
        </Tip>
      </Show>
    </>
  )
}

/**
 * ONE OF THE VAULT'S OWN FILES — nested under the foot's `olai` parent,
 * the `DoorRow` dressed as a file page. The body is the tree's own
 * (`FileAnatomy`): tests assert the rows' agreement by asking one
 * component of both.
 *
 * It is a FILE PAGE, not a page of its own the way Trash is: `Settings.olai`
 * opens like any outline, so the seat lights the current-page wash off the
 * open page's file exactly as a tree row does, and wears the same ⚠ when
 * the file will not read — an unreadable `_olai/Settings.olai` used to be the
 * one exception the hiding switch kept a row for, precisely because
 * swallowing the mark would be the silent failure the corpus's own rules
 * refuse.
 *
 * NESTED, so the foot marks it the way a tree's child is marked (the
 * spine on the left), and the quiet ink says what stays true of any of
 * these: the house's furniture, not another outline of the reader's own
 * parked lower.
 */
function VaultFile(props: {
  readonly file: string
  readonly isActive: (file: string) => boolean
  readonly broken: ReadonlyMap<string, BrokenFile>
}) {
  const name = () => {
    const claims = servedDirectory()?.claims()
    return claims === undefined ? props.file : nameOf(claims, props.file)
  }
  const of = () => servedDirectory()?.kindOf(props.file) ?? null
  const unreadable = () => servedDirectory()?.claims().byKind.get(of() ?? "")?.holds === "nodes" && props.broken.has(props.file)
  return (
    <DoorRow
      route={atFile(props.file)}
      testid={TESTID.vaultLink}
      current={props.isActive(props.file)}
      broken={unreadable()}
      tip={props.file}
      // WHERE THE FILE IS, which the row's basename does not say. It was the
      // anchor's `title`, which answered a pointer and nothing else; the tip
      // is the pointer's half and this is everybody else's.
      label={props.file}
    >
      <FileAnatomy of={of()} name={name()} broken={unreadable()} />
    </DoorRow>
  )
}

function Entry(props: {
  readonly row: FileRow
  readonly view: TreeView
}) {
  // THE BRANCH IS THE KIND, not the row. A tree rebuilt by a directory frame
  // hands back rows that are equal field for field and new by identity, so a
  // condition that WAS the row made every entry a different entry on every
  // frame — the component torn down and built again for a row that did not
  // move. The kind is a word, and a word that did not change closes the gate.
  return (
    <Switch>
      <Match when={props.row.kind === "dir"}>
        <Dir row={props.row as Extract<FileRow, { readonly kind: "dir" }>} view={props.view} />
      </Match>
      <Match when={props.row.kind === "file"}>
        <File row={props.row as Extract<FileRow, { readonly kind: "file" }>} view={props.view} />
      </Match>
    </Switch>
  )
}

function Dir(props: {
  readonly row: Extract<FileRow, { kind: "dir" }>
  readonly view: TreeView
}) {
  // Ancestry wins over the default (collapsed) so the open file is never
  // buried; a reader preference in `expanded` still wins over the default for
  // every other folder (#105).
  const folded = createMemo(
    () =>
      !props.view.openAncestry().has(props.row.path) &&
      !props.view.expanded().has(props.row.path),
  )

  return (
    <li
      class="mb-0.5"
      data-testid={TESTID.fileDir}
      data-path={props.row.path}
      data-collapsed={String(folded())}
    >
      <Tip text={props.row.path}>
        <button
          type="button"
          class={DIR}
          data-testid={TESTID.fileDirToggle}
          aria-expanded={folded() ? "false" : "true"}
          aria-label={folded() ? `Expand ${props.row.name}` : `Collapse ${props.row.name}`}
          onClick={() => props.view.toggle(props.row.path)}
        >
          <span class={`${CONTROL} text-muted`} aria-hidden="true">
            {/* Same weight as the glyphs beside it, not a font triangle at
                0.55rem: that mark sat in the same cell and still read as a
                different drawing. */}
            <svg
              class={["size-2.5 shrink-0 transition-transform duration-100", { "-rotate-90": folded() }]}
              viewBox="0 0 10 10"
              fill="currentColor"
            >
              <path d="M2 3.25 L8 3.25 L5 7.25 Z" />
            </svg>
          </span>
          {/* The triangle says whether it is OPEN; this says it is a folder at
              all — which the triangle cannot, because every fold control in the
              app is one (`./file/icons.tsx`). The triangle sits in CONTROL, and
              a file row holds that same box empty, so this glyph and a file's
              occupy one column.
              IT IS ALSO WHERE THE FOLDER IS. The button's own name is spent on
              what the press does ("Expand docs"), so the path — which used to
              be this row's `title` and is now its tip — rides a `role="img"`
              here, the way a waiting mark's sentence does
              (`outlines/src/browser/Glyph.tsx`): a bare span's `aria-label` is
              not a name the platform exposes. */}
          <span role="img" aria-label={props.row.path}>
            <Glyph of="folder" />
          </span>
          <span class="min-w-0 truncate">{props.row.name}</span>
        </button>
      </Tip>
      <Show when={!folded()}>
        <ul class="m-0 ml-2.5 list-none border-l border-rule p-0 pl-1.5">
          <For each={props.row.children} keyed={(child) => child.key}>
            {(child) => <Entry row={child()} view={props.view} />}
          </For>
        </ul>
      </Show>
    </li>
  )
}

function File(props: {
  readonly row: Extract<FileRow, { kind: "file" }>
  readonly view: TreeView
}) {
  const [carried, setCarried] = createSignal(false)
  const carry = createCarry(() => ({ kind: "files.path", path: props.row.file } satisfies CarriedPath), landings,
    { onLift: () => setCarried(true), onEnd: () => setCarried(false) })
  // Only the ⚠ is asked of the kind here, and it is not one of `./file/kinds.ts`
  // answers: a file that could not be READ is a fact about this row's file, and
  // only an outline's unreadability costs the reader a tree.
  const outline = () => servedDirectory()?.claims().byKind.get(props.row.of)?.holds === "nodes"

  return (
    <li class="mb-0.5" data-carried={carried() ? "" : undefined} onPointerDown={carry.grab} onContextMenu={carry.heldMenu} draggable="false" onDragStart={event => event.preventDefault()} ref={listen("click", carry.click, { capture: true })}>
      <Link
        route={atFile(props.row.file)}
        class={ENTRY}
        testid={drawingOf(props.row.of)?.testid ?? TESTID.fileLink}
        current={props.view.isActive(props.row.file)}
        broken={outline() && props.view.broken.has(props.row.file)}
        tip={props.row.file}
        // WHERE THE FILE IS — the row DRAWS its basename, and the path was
        // the anchor's `title`. The tip is the pointer's copy of it; this is
        // the one a keyboard and a screen reader get. The path ends in the
        // words the row draws, so the name still contains its visible label.
        label={props.row.file}
      >
        <FileAnatomy
          of={props.row.of}
          name={props.row.name}
          broken={outline() && props.view.broken.has(props.row.file)}
        />
      </Link>
    </li>
  )
}
