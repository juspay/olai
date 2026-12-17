/**
 * THE PALETTE'S TWO DOORS — `New outline` and `New document`, reachable with
 * `Cmd` + `K` and a name, without opening the sidebar's `+` menu.
 *
 * A ROW PER KIND, built from the kinds that can mint right now
 * (`./making.ts` and `../contract.ts`'s `FileType.make`), so a directory with
 * no outline row configured offers no `New outline` — the same condition that
 * leaves the item out of the `+` menu.
 *
 * ## The palette asks for the path in its own box
 *
 * `app.command` is a row that runs something; a name is a second thing to ask
 * for, and the palette already has the shape for that (`levels.ts`): choosing
 * the row replaces the list with a value level, the answer is typed where the
 * query was, and `Enter` submits it. So these rows are value levels, not
 * commands.
 *
 * ## One place makes the file
 *
 * What the row does with the answer is exactly what the path box does: the
 * door's own completion (`../contracts/completing.ts`) decides what the name
 * means, and the KIND's `make` is the single write both surfaces call. There
 * is no second creation path here — a refusal is the ops layer's sentence,
 * handed back in the palette's alarm mood, and a write that landed closes the
 * palette because the kind has already opened the file.
 *
 * THE ID is the door's own `data-testid` (`new-outline`, `new-document`):
 * a stable word for one door, already a contract between packages that never
 * import each other, rather than a second spelling minted here.
 */
import type { Claims } from "@olai/format"
import type { PaletteItem, PaletteRunResult } from "olai-plugin-navigation/contract"
import { atOnce } from "@olai/web/client/settled.ts"

import { meantAt } from "../contracts/completing.ts"
import type { Making } from "./making.ts"

/** A kind that can mint, as the palette reads it: its words and its write. */
export interface FileDoor {
  readonly making: Making
  readonly make: (file: string) => Promise<string | null>
}

/** The rows the palette lists for the doors that can mint now. */
export const newFileRows = (
  doors: ReadonlyArray<FileDoor>,
  /** The served set's claims, read when the answer is submitted rather than
   *  when the row was drawn: a name is judged against the directory as it is
   *  at the moment of the write, the way the box judges it. */
  claims: () => Claims | undefined,
): ReadonlyArray<PaletteItem> =>
  doors.map(({ making, make }) => ({
    id: making.testids.open,
    label: making.label,
    action: {
      kind: "level" as const,
      level: {
        kind: "value" as const,
        placeholder: making.placeholder,
        submitLabel: "Create",
        // The box's own "nothing typed is nothing asked" rule, said as a
        // sentence here because a level's Enter is a submit and a silent one
        // would look like a broken key.
        validate: (text: string) => text.trim() === "" ? `Type a name, like ${making.placeholder}.` : null,
        submit: async (text: string, _option, signal: AbortSignal): Promise<PaletteRunResult> => {
          const available = claims()
          // Unreachable from a drawn row (the tree is drawn from the same
          // set), but a level can outlive a directory: answer rather than
          // submit nothing.
          if (available === undefined) return { keepOpen: true, said: { tone: "alarm", text: "The directory is not ready yet." } }
          const meant = meantAt(available, making.of, text)
          if (signal.aborted) return { keepOpen: true }
          if (meant === null) return { keepOpen: true }
          if ("refused" in meant) return { keepOpen: true, said: { tone: "alarm", text: meant.refused } }
          const refused = await make(meant.file)
          if (signal.aborted) return { keepOpen: true }
          return refused === null ? {} : { keepOpen: true, said: { tone: "alarm", text: refused } }
        },
      },
    },
    taking: atOnce,
    section: "Commands",
    search: `${making.label.toLowerCase()} create add file`,
  }))
