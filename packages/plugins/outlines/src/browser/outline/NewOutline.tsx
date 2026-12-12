/**
 * The sidebar's way to an outline that does not exist yet.
 *
 * MCP could mint one — `files_create` — and a person could not: the tree
 * listed every file in the directory and offered no way to start another. A
 * standing consistency deviation rather than a missing feature
 * (`parity-create-outline`), and this closes it.
 *
 * The BOX is `../file/NewFile.tsx`, shared with the document's door, so what is
 * left here is the two things that are actually this file's: the op it sends,
 * and where a write that landed goes. Every rule about the path belongs to
 * neither — `files_create` judges it and its sentence is what is drawn. The
 * box settles the SUFFIX before it asks, because that half is the door's own
 * and this file is the door (`../file/completing.ts`).
 *
 * IT SENDS NO SEED, and that is the one place this verb says less than the tool
 * it maps to. The op may mint an outline holding a whole tree, which is what
 * saves an agent a second call; a person types the first row where it will live
 * — the empty outline's page offers exactly that line (`../edit/StartLine.tsx`,
 * the `first` anchor) — so there is nothing here for a seed to be filled from.
 * Nothing this face can reach is out of the agent's reach, which is the
 * direction the consistency rule runs.
 *
 * It lands on the new outline's page, and the sidebar lists it on the same
 * frame — both off the collection the write published, never an echo.
 */

import { Show } from "solid-js"
import { servedDirectory } from "../vault.ts"
import { Result } from "effect"

import { useUndo, type Undo } from "../edit/undoing.ts"
import { MAKING_OUTLINE } from "olai-plugin-files/making"
import { NewFile } from "../files.tsx"
import { useRouter, type Router } from "olai-plugin-navigation/routing"
import { applied } from "../writes.ts"
import { atFile } from "olai-plugin-navigation/routes"
import { screenStill } from "olai-plugin-navigation/places"

/** The item this door puts in the Files heading's `+` menu — none while no
 *  outline row is configured, the same condition the box below is drawn on. */
export const outlineMaking = () => {
  const row = servedDirectory()?.outlineRow()
  return row ? MAKING_OUTLINE(row) : undefined
}

/** MINT AN OUTLINE AT `file` AND OPEN ITS PAGE — the write behind both doors
 *  that name one (`../files.tsx`'s path box and the palette's row), so they
 *  cannot mint differently. Answers the refusal to draw, verbatim, or `null`
 *  when the write landed. */
export const makeOutline = async (file: string, undo: Undo, router: Router): Promise<string | null> => {
  const still = screenStill(router)
  const outcome = await applied({ verb: "outlineNew", file }, undo.record)
  if (Result.isFailure(outcome)) return outcome.failure.message
  // WHERE it landed is the ANSWER's, not the box's: the ops layer says
  // which file the write produced, and reading it back off what was typed
  // would be a second spelling of a path (`../document/minted.ts`'s rule).
  // It opens as a place: a tab of its own (`olai-plugin-navigation/places`).
  if (still()) router.goTo({ page: atFile(outcome.success.file) })
  return null
}

export function NewOutline() {
  const undo = useUndo()
  const router = useRouter()

  return (
    // KEYED ON THE ROW, and the box below is handed a plain value rather than
    // a reading of one. `NewFile` keeps its draft per kind, which it looks up
    // in its own body — so what it is handed has to be settled by the time it
    // is made, and a row that changed is a different door with its own draft.
    // The condition is read here, which is where a tracking scope is.
    <Show when={servedDirectory()?.outlineRow()} keyed>
      {row => {
        const making = MAKING_OUTLINE(row)
        return <NewFile making={making} create={(file) => makeOutline(file, undo, router)} />
      }}
    </Show>
  )
}
