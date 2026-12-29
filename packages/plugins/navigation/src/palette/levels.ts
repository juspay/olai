/**
 * LEVELS — a palette row that opens a list of its own, and a level that takes
 * a line of text and one choice.
 *
 * The flat list could not ask a command for more than one thing. A verb that
 * needs a place, a line and an agent grew its own page or menu instead. A
 * level is that question asked inside the box: the row's children replace the
 * list, its name becomes a crumb before the input, and Backspace on an empty
 * box (or a press on the crumb) goes back.
 *
 * This module is the CONTRACT (what a plugin hands the palette, over
 * `paletteAdapters`, as an ordinary {@link PaletteItem} whose action is
 * `{ kind: "level" }`) and the pure model of the open path. How a level is
 * drawn, and who owns its live work, is `./Palette.tsx`'s.
 *
 * ## Two kinds
 *
 * A GROUP lists rows. They are ordinary palette rows, so a child may route,
 * run, write or open a further level. Static rows are filtered by the typed
 * text the way the root list is; a function of the typed text does its own
 * matching (a node search is the case that wants it). Under the rows stands
 * one line at most, its hint or what its empty list says
 * ({@link underRows}).
 *
 * A VALUE level makes the box a free-text field. Its rows are OPTIONS: one is
 * always chosen, the arrows move the choice, and typing never filters them.
 * Enter submits the text with the chosen option, after an optional validator
 * whose sentence the palette draws in its refusal line.
 *
 * ## Ownership
 *
 * A level is a lifetime. `children`/`options` given as a function run ONCE,
 * inside a scope the palette owns for that open level: anything they create
 * (memos, subscriptions, `onCleanup`) is disposed when the level is popped,
 * when the palette closes, or when the contributing adapter is withdrawn. A
 * submit is handed an `AbortSignal` that aborts at the same moments, and its
 * answer is ignored once it has.
 */
import type { Accessor } from "solid-js"
import type { JSX } from "@solidjs/web"
import type { Said } from "@olai/web/client/saying.ts"
import type { PaletteItem } from "./items.ts"

/** What a `run` row and a value level's submit answer with: stay open, and
 *  say something or not. Nothing (`{}`) closes the palette. */
export interface PaletteRunResult {
  readonly keepOpen?: boolean
  readonly said?: Said
  /** A value level that stays open EMPTIES ITS BOX: what was typed went, and
   *  the next line starts blank. Without it the text stays, which is what a
   *  refusal wants. */
  readonly clear?: boolean
}

/** What a level's own function is handed, once, when the level opens. */
export interface LevelScope {
  /** The text typed in the box at this level. */
  readonly typed: Accessor<string>
  /** Aborted when this level is gone: popped, closed, or withdrawn. */
  readonly signal: AbortSignal
}

/** Rows a level shows: a fixed list, or a function run once per opening,
 *  inside the level's own scope, returning the rows as they change. */
export type LevelRows<R> = ReadonlyArray<R> | ((scope: LevelScope) => Accessor<ReadonlyArray<R>>)

/** One choice in a value level. */
export interface PaletteOption {
  /** Stable among the level's options; what `submit` gets back. */
  readonly id: string
  readonly label: string
  readonly hint?: string
  readonly place?: string
  readonly section?: string
}

interface LevelBase {
  /** What the box says while it is empty at this level. */
  readonly placeholder?: string
  /** A non-interactive line under the rows ("Type to find any node").
   *
   *  READ WHERE IT IS DRAWN: a getter that reads signals is followed, so the
   *  line says what is true now. It is not handed the typed text; a group's
   *  {@link PaletteGroup.unmatched} is what speaks to a search that found
   *  nothing. */
  readonly hint?: string
  /** Drawn in front of this level's crumb — a mark that says what the level
   *  is about at a glance, such as a state dot. The crumb's words are the
   *  row's label either way. */
  readonly mark?: () => JSX.Element
}

/** A level that lists rows. */
export interface PaletteGroup extends LevelBase {
  readonly kind: "group"
  /** Static rows are filtered by the typed text; a function does its own
   *  matching. Rows may carry a `section` heading and a second-line `place`. */
  readonly children: LevelRows<PaletteItem>
  /** OPENS WITH NOTHING CHOSEN, as the root list does: no row is lit and
   *  Enter does nothing until a character or an arrow chooses one. For a
   *  level whose rows are things a person must aim at on purpose. Absent, the
   *  first row is lit, as every level's has been. */
  readonly unchosen?: boolean
  /** WHAT THE LIST SAYS WHEN TYPING FINDS NOTHING ("No awake chat matches"),
   *  drawn in the hint's place while something is typed and no row is
   *  listed. Absent, a fixed list says "No matches" and a function's list
   *  keeps its hint ({@link underRows}).
   *
   *  READ WHERE IT IS DRAWN, like the hint: a getter that reads signals is
   *  followed. It is not handed the typed text; the level's rows are the
   *  only thing that reads it.
   *
   *  LEAVE IT OUT, OR ANSWER `undefined`, WHILE THE LIST WAITS. A list still
   *  waiting for its answer is empty too, and the palette cannot tell waiting
   *  from nothing found: a step that names these words on such a list shows
   *  them flashing while it waits. A step whose rows arrive late answers
   *  nothing until its answer is in, and the palette treats that as absent. */
  readonly unmatched?: string
}

/** What stands under a group's rows: its hint, the line its empty list says
 *  (the level's `unmatched`, or {@link NO_MATCHES}), or nothing. */
export type UnderRows =
  | { readonly kind: "hint"; readonly text: string }
  | { readonly kind: "empty"; readonly text: string }
  | undefined

/** What an empty list says when nothing names other words: a level's list,
 *  and the palette's own top list. */
export const NO_MATCHES = "No matches"

/**
 * THE ONE LINE UNDER A GROUP'S ROWS, never two. `listed` is how many rows
 * the level lists now; `typed` is whether the box at this level holds
 * anything but spaces. In this order:
 *
 * 1. Rows are listed: the hint, if the level has one.
 * 2. Nothing listed, something typed, the level names its `unmatched`: that.
 * 3. Nothing listed, something typed, the rows are a fixed list: the palette
 *    did the matching, so "No matches".
 * 4. Nothing listed, the level has a hint: the hint.
 * 5. Nothing listed and no hint: "No matches".
 *
 * It reads `hint` and `unmatched` itself, so a caller that asks inside a
 * reactive scope follows a getter's signals.
 */
export const underRows = (group: PaletteGroup, listed: number, typed: boolean): UnderRows => {
  if (listed > 0) {
    const hint = group.hint
    return hint === undefined ? undefined : { kind: "hint", text: hint }
  }
  if (typed) {
    const unmatched = group.unmatched
    if (unmatched !== undefined) return { kind: "empty", text: unmatched }
    if (typeof group.children !== "function") return { kind: "empty", text: NO_MATCHES }
  }
  const hint = group.hint
  return hint === undefined ? { kind: "empty", text: NO_MATCHES } : { kind: "hint", text: hint }
}

/** A level that takes a line of text and at most one option. `H` is what it
 *  holds while it is open ({@link PaletteValue.open}). */
export interface PaletteValue<H = unknown> extends LevelBase {
  readonly kind: "value"
  /** What the box starts holding. */
  readonly initial?: string
  /**
   * WHAT THE STEP HOLDS WHILE IT IS OPEN — a lease, a subscription, a draft
   * kept in step with what is typed. Run once, in the step's own scope, when
   * the step opens; anything it starts there (an effect, an `onCleanup`) ends
   * when the step closes, or when the palette is drawn anew over it, which
   * runs it again in the new scope. What it returns is handed to {@link body}
   * and to {@link submit}, so the step's two halves share one of it. A level
   * that holds nothing leaves it out, and is handed `undefined`.
   */
  readonly open?: (scope: LevelScope) => H
  /** Never filtered by typing. The first is chosen unless `chosen` names one.
   *  A level with a body and no options draws no list. */
  readonly options?: LevelRows<PaletteOption>
  readonly chosen?: string
  /** The word on the submit button and the footer's Enter hint. */
  readonly submitLabel?: string
  /** THE LEVEL'S OWN FACE, drawn under the options and above the footer, in
   *  the drawing's owner: what the text is about to go to, read live. A level
   *  without one draws its options and nothing more; one with a body and no
   *  options draws no list at all.
   *
   *  IT IS GIVEN THE ROOM THE BOX HAS LEFT. The palette's box owns the height
   *  on every width: the window less its top and a margin, and on a desktop
   *  no more than its cap (`./box.ts`'s `BOX_HEIGHT`), so that room is
   *  capped too. Its typed line and its footer keep theirs, and the body is a
   *  flex column handed what remains. A body states no height of its own: the
   *  one thing in it that scrolls takes `min-h-0 flex-1` and scrolls inside
   *  that room.
   *
   *  THERE IS NO FLOOR. In a window too short for it, that scroller is given
   *  no room at all and gives way first; the typed line, the body's own fixed
   *  lines and the footer keep theirs, so a submit is still in the window. A
   *  body that keeps padding on its scroller keeps that much, so it puts it on
   *  what the scroller holds.
   *
   *  A METHOD, NOT A `readonly` PROPERTY, and {@link submit} likewise: the two
   *  take `held: H`, and TypeScript checks a method's parameters both ways
   *  where a function property's are checked strictly. That is what lets a
   *  level holding a particular `H` (the quick send's chat) still be a
   *  `PaletteLevel`, whose value is `PaletteValue<unknown>`. TypeScript has no
   *  `readonly` for a method signature; nothing reassigns either. */
  body?(held: H): JSX.Element
  /**
   * A SECOND WAY TO SUBMIT, named: drawn as a second button beside the first
   * and taken by `⌘Enter` / `Ctrl+Enter` in the box (`@olai/web`'s `listKey`,
   * its `second` answer). `submit` is told which way was used. A level without
   * one has one button, and the key does nothing in its box.
   */
  readonly second?: { readonly label: string }
  /** A sentence refuses the submit and keeps the level up. */
  readonly validate?: (text: string, option: PaletteOption | undefined) => string | null
  /** Asynchronous; answers like a `run` row. A second submit while this is in
   *  flight is refused. Check `signal.aborted` before acting on anything the
   *  palette no longer shows. `second` is whether it came by the
   *  {@link second} way. `held` is what {@link open} returned. */
  submit(
    text: string,
    option: PaletteOption | undefined,
    signal: AbortSignal,
    second: boolean,
    held: H,
  ): Promise<PaletteRunResult>
}

export type PaletteLevel = PaletteGroup | PaletteValue

// ── the open path, as data ────────────────────────────────────────────────

/**
 * ONE OPEN LEVEL, as the palette remembers it — everything except its live
 * rows, which are rebuilt from {@link Step.level} whenever the palette is
 * drawn again.
 *
 * Kept as a value, apart from the Solid scope that computes its rows, because
 * the two have different owners: the steps live as long as the palette's
 * memory (navigation's activation), so a draft typed at a level survives the
 * palette being redrawn when an unrelated plugin changes; the rows' scope lives
 * as long as the drawing. `controller` is the level's lifetime: aborted when
 * the level is popped, closed or withdrawn, never by a redraw.
 *
 * A step keeps the LEVEL it opened and the SOURCE its path came from (the
 * contributing adapter), because a redraw already knows what was open: it
 * rebuilds the rows' scope from these rather than finding the row again among
 * rows that may not have arrived yet. Both are released with the step.
 */
export interface Step<S = unknown> {
  /** Unique per opening, so a late answer can tell its level from a later
   *  opening of the same row. */
  readonly serial: number
  /** The row id that opened it — the path is ids, never labels. */
  readonly id: string
  /** The crumb. */
  readonly label: string
  /** What is typed at this level. */
  readonly text: string
  /** A value level's chosen option id, once somebody has moved it. */
  readonly option?: string
  /** A submit is in flight. */
  readonly busy: boolean
  readonly controller: AbortController
  /** The level this step opened. */
  readonly level: PaletteLevel
  /** Where the root of the path came from; its withdrawal is the step's. */
  readonly source: S
}

let serials = 0
/** A fresh opening of `level`. A value level starts with its own `initial`
 *  text unless `text` says otherwise. */
export const openStep = <S>(
  id: string,
  label: string,
  level: PaletteLevel,
  source: S,
  text: string = level.kind === "value" ? level.initial ?? "" : "",
): Step<S> => ({
  serial: ++serials,
  id,
  label,
  text,
  busy: false,
  controller: new AbortController(),
  level,
  source,
})

/** Push a level. */
export const drill = <S>(path: ReadonlyArray<Step<S>>, step: Step<S>): ReadonlyArray<Step<S>> => [...path, step]

/**
 * Back to `depth` levels open: what stays, and what went. The caller aborts
 * what went — kept apart so this stays a value.
 *
 * The level left on top has nothing typed: going back is going back to the
 * list, not to the words that were in the box when the next level opened.
 */
export const popTo = <S>(
  path: ReadonlyArray<Step<S>>,
  depth: number,
): { readonly kept: ReadonlyArray<Step<S>>; readonly dropped: ReadonlyArray<Step<S>> } => {
  const at = Math.max(0, Math.min(depth, path.length))
  if (at === path.length) return { kept: path, dropped: [] }
  const kept = path.slice(0, at)
  const top = kept.at(-1)
  return {
    kept: top === undefined ? kept : [...kept.slice(0, -1), { ...top, text: "" }],
    dropped: path.slice(at),
  }
}

/** Replace the step with this serial; the path is unchanged if it is gone. */
export const updateStep = <S>(
  path: ReadonlyArray<Step<S>>,
  serial: number,
  change: (step: Step<S>) => Step<S>,
): ReadonlyArray<Step<S>> => path.map((step) => (step.serial === serial ? change(step) : step))

/** How many leading steps still resolve — `stands(depth, step)` asks the
 *  live contributions about one. The rest is what falls back. */
export const standing = <S>(
  path: ReadonlyArray<Step<S>>,
  stands: (depth: number, step: Step<S>) => boolean,
): number => {
  const miss = path.findIndex((step, depth) => !stands(depth, step))
  return miss === -1 ? path.length : miss
}

/** Resolve a requested path of row ids level by level: `find(depth, id)` is
 *  the row at that depth, or `undefined` once the path stops resolving. */
export const resolvePath = <R>(
  ids: ReadonlyArray<string>,
  find: (depth: number, id: string) => R | undefined,
): ReadonlyArray<R> => {
  const found: Array<R> = []
  for (const [depth, id] of ids.entries()) {
    const row = find(depth, id)
    if (row === undefined) break
    found.push(row)
  }
  return found
}

/**
 * DOES THE ROOT OF A PATH STILL STAND? Its source must still be contributed,
 * still `available`, and still offer that row id as a level. A deeper step
 * asks only the first of those: its parent's rows may change under it (a
 * search answering again, a filter typed in), and that is not a withdrawal.
 *
 * WHILE A SUBMIT IS IN FLIGHT the row list is not asked: `busy` stands in for
 * the row until the submit settles. A level's send is often exactly what takes
 * its own row away — *Chat about this page* is offered while the page has no
 * chat, and starting one is what it does — and a level that fell mid-send
 * would abort its own step and drop the answer that closes the palette. The
 * contribution's withdrawal is still a withdrawal: `present` and `available`
 * are not waived, so nothing is drawn from a source that is gone.
 */
export const rootStands = (
  present: boolean,
  available: boolean,
  offered: ReadonlyArray<PaletteItem>,
  id: string,
  busy: boolean,
): boolean =>
  present && available && (busy || offered.some((item) => item.id === id && item.action.kind === "level"))

// ── a value level's choice and submit ─────────────────────────────────────

/** The option that is chosen: the one named, else the level's default, else
 *  the first. Exactly one whenever there are any. */
export const chosenOption = (
  options: ReadonlyArray<PaletteOption>,
  named: string | undefined,
  fallback?: string,
): PaletteOption | undefined =>
  options.find((option) => option.id === named)
    ?? options.find((option) => option.id === fallback)
    ?? options[0]

/** The option one step on or back, wrapping — the arrows. */
export const stepOption = (
  options: ReadonlyArray<PaletteOption>,
  from: PaletteOption | undefined,
  by: 1 | -1,
): PaletteOption | undefined => {
  if (options.length === 0) return undefined
  const at = from === undefined ? -1 : options.findIndex((option) => option.id === from.id)
  if (at === -1) return by === 1 ? options[0] : options.at(-1)
  return options[(at + by + options.length) % options.length]
}

/** What Enter at a value level does: refused while one is in flight, refused
 *  in the level's own words, or sent. */
export type Submitting =
  | { readonly kind: "busy" }
  | { readonly kind: "refused"; readonly sentence: string }
  | { readonly kind: "send"; readonly text: string; readonly option: PaletteOption | undefined }

export const submitting = (
  level: PaletteValue,
  step: Step<unknown>,
  options: ReadonlyArray<PaletteOption>,
): Submitting => {
  if (step.busy) return { kind: "busy" }
  const option = chosenOption(options, step.option, level.chosen)
  const sentence = level.validate?.(step.text, option) ?? null
  if (sentence !== null) return { kind: "refused", sentence }
  return { kind: "send", text: step.text, option }
}
