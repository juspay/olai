/**
 * THIS ROW'S SELECTORS — its own ids, spelled once, for its own steps.
 *
 * They were in the harness's `support/world.ts`, which is where every row's
 * were: one table three thousand lines long that a change to any row appended
 * to. What made that the wrong place is not its size but its OWNER — a new
 * testid for this row was a diff in a package this row does not own, reviewed
 * by people who were not changing anything.
 *
 * The ids come from `../src/testids.ts`, which is this package's own file, so
 * a rename here is a type error in the package that renamed it rather than a
 * scenario that times out thirty seconds later saying nothing about why.
 * `selector()` is the client's, through the one door the suite may spell.
 *
 * WHAT IS NOT HERE is anything more than one row's steps read — the header, the
 * sidebar shell, the outline rows every page draws, the waits. Those are the
 * harness's, and a step imports them from `@olai/tests/harness/world.ts`
 * beside these. The rule is the one the shared helpers follow: what more than
 * one row's steps stand on is the harness's.
 */

import { selector } from "@olai/web/testlib";

import { TESTID as NOW_TESTID } from "olai-plugin-dashboard/testids";
import { TESTID } from "../src/testids.ts";

/** The rail's way to the agenda — the collapsed column's face of the **Now**
 *  row, carrying the same `data-owed` as a dot. It is the Now plugin's icon:
 *  what is owed is drawn on it out of the seat this row fills. */
export const RAIL_AGENDA = selector(NOW_TESTID.nowRail);
/** The `/agenda` face that stands when the Now row is off — the only thing
 *  left at that address, since the page it named was retired. */
export const AGENDA_PAGE = selector(TESTID.agendaPage);
/** THE AGENDA PART on the Now page: the whole part, `data-folded` saying which
 *  way it is; its one line; and the chevron that folds it. */
export const AGENDA_PART = selector(TESTID.agendaPart);
export const AGENDA_PART_LINE = selector(TESTID.agendaPartLine);
export const AGENDA_PART_FOLD = selector(TESTID.agendaPartFold);
/** THE LINE OF TIME, which the kit draws exactly when something is on it —
 *  so its absence is a claim the drawing makes (a lone today dot over an
 *  empty page is a diagram of nothing) and not a layout accident. A class,
 *  like the four below: the line is the kit's and the kit spells no testid. */
export const AGENDA_SPINE = ".wk-line-of-time";
/**
 * WHAT THE WIDGET KIT DRAWS, by the classes it draws it with
 * (`@olai/widgets`' `solid/Spine.tsx`). The kit spells no testids — it is a
 * standalone package and knows nothing of this app — so the four things a
 * scenario asks about on a line of time are named here, once, beside the ids
 * this row owns. The FACTS on them are this row's own: `data-when`,
 * `data-date`, `data-days`, and the `data-` facts a row carries.
 */
export const AGENDA_DAY = ".wk-rung";
/** A silence worth naming beside the line; `data-days` is how long the wait
 *  was. Absent wherever a gap is too short to be worth a word. */
export const AGENDA_QUIET = ".wk-quiet";
/** Said in place of the line when nothing is due. */
export const AGENDA_EMPTY = ".wk-empty";
/** The pill a row wears where its day cannot say what it says — `data-late` is
 *  present on a lateness pill and absent on a time. */
export const AGENDA_PILL = ".wk-pill";
/** The row's own words on the line of time: the node's title, drawn by the
 *  kit's line rather than by the tree's row. */
export const AGENDA_LABEL = ".wk-label";
/** The quiet second line under a row: what a task torn out of its outline is
 *  about. One string in the trail's own order — the kit holds one `trail` per
 *  item, where a day page draws a crumb per ancestor. */
export const AGENDA_TRAIL = ".wk-trail";
/** WHAT THE **Now** ROW REPORTS about what is owed: the Now plugin's own
 *  wrapper, wearing the facts this row hands it through `now.entry-mark` —
 *  `data-owed` is the face (`overdue` / `today` / `quiet`) and
 *  `data-overdue` / `data-today` are the two counts, whichever is on screen. */
export const AGENDA_OWED = selector(NOW_TESTID.nowEntry);
/** The row's own link, which says both counts out loud. */
export const AGENDA_LINK = selector(NOW_TESTID.nowLink);
/** ...and the word inside it, whose colour is what "on fire" means. */
export const AGENDA_WORD = selector(NOW_TESTID.nowWord);
/** The phone's **Now** button, carrying the same count. */
export const THUMB_NOW = selector(NOW_TESTID.nowThumb);
/** The day the Now page stands on, carried as `data-date` beside its heading. */
export const NOW_DAY = selector(NOW_TESTID.nowDay);
/** The number on it. Absent when nothing is owed — a quiet entry wears no chip
 *  rather than a zero. */
export const AGENDA_COUNT = selector(TESTID.agendaCount);
/** THE ROWS UNDER THE DOOR — what is owed, drawn in the column. The list's own
 *  box, so its absence is one count; each row inside is `AGENDA_ROW`. */
export const AGENDA_ROWS = selector(TESTID.agendaRows);
/** ONE owed row. `data-node-id` is the node it stands for, `data-when` is which
 *  side of now its day is on, `data-date` is the day itself. */
export const AGENDA_ROW = selector(TESTID.agendaRow);
/** "N more on the agenda" — the line that says the cap left rows behind, and a
 *  link to the page that holds them all. */
export const AGENDA_MORE = selector(TESTID.agendaMore);
/** The chevron beside the door that folds the rows away. */
export const AGENDA_FOLD = selector(TESTID.agendaFold);

/** THE day's note, above those groups: a document named for the date itself.
 *  `data-file` is which. */
export const DAY_NOTE = selector(TESTID.dayNote);
/** Its heading — the way from the day to the document's own page. */
export const DAY_NOTE_LINK = selector(TESTID.dayNoteLink);
