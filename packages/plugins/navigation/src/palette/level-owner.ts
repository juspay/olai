/**
 * THE OWNER OF THE PALETTE'S OPEN LEVELS — the path, the live scope that
 * computes each level's rows, and every way a level opens, stands, answers and
 * goes. `./Palette.tsx` composes it with the root list and the box; the
 * drawing of a level is `./LevelView.tsx`'s; the pure rules are
 * `./levels.ts`'s.
 *
 * Two lifetimes, each with one owner:
 *
 * - The PATH (`Step`s) is this module's memory, owned by navigation's
 *   activation: `resetLevelMemory` is called where the palette's own memory is
 *   reset. A draft typed in a level, its chosen option and a submit in flight
 *   survive the overlay being redrawn. Each step's controller is the level's
 *   lifetime — aborted when it is popped, closed or stops standing, never by a
 *   redraw.
 * - The ROWS (`Live`) are Solid roots owned by the drawing that called
 *   {@link createLevelOwner}: rebuilt from each step's kept level when the
 *   drawing is, disposed when the step goes or the drawing does — one
 *   `onCleanup`, here.
 */
import { createEffect, createMemo, createRoot, createSignal, getOwner, mapArray, onCleanup, runWithOwner, untrack, type Accessor } from "solid-js"
import type { JSX } from "@solidjs/web"
import type { Said } from "@olai/web/client/saying.ts"
import { sameList } from "@olai/web/client/same.ts"
import type { PaletteAdapter } from "../index.ts"
import { filterItems, type PaletteItem } from "./items.ts"
import {
  chosenOption,
  drill,
  type LevelRows,
  type LevelScope,
  openStep,
  type PaletteLevel,
  type PaletteOption,
  type PaletteValue,
  popTo,
  resolvePath,
  rootStands,
  standing,
  type Step as StepOf,
  stepOption,
  submitting,
  updateStep,
} from "./levels.ts"
import type { OpenAt } from "./state.ts"

/** An open level, remembered with the adapter its path came from. */
export type Step = StepOf<PaletteAdapter>

/** One open level's live rows, in a Solid root the drawing owns. */
export interface Live {
  readonly serial: number
  /** The step's own level and adapter, for the drawing's convenience. */
  readonly level: PaletteLevel
  readonly adapter: PaletteAdapter
  readonly rows: Accessor<ReadonlyArray<PaletteItem>>
  readonly options: Accessor<ReadonlyArray<PaletteOption>>
  /** What a value level's `open` returned in this scope, handed to its body
   *  and its submit (`./levels.ts`'s `PaletteValue.open`). */
  readonly held: unknown
  readonly dispose: () => void
}

/** THE OPEN LEVELS, root first — and the same levels as a plain value beside
 *  the signal that publishes them. Every verb below decides from what the verb
 *  before it in the same frame wrote (a chord opens a level inside another; a
 *  submit raises the busy flag and lowers it again), and a read of the signal
 *  answers with the frame before. The plain record is the memory: every verb
 *  writes it, and {@link putPath} writes it and publishes it together.
 *  `takeDown` writes it itself, and the effect that takes down a withdrawn
 *  level trims it there without publishing (see `takeDown`). */
const memory = createSignal<ReadonlyArray<Step>>([], { name: "levels.path" })
let openNow: ReadonlyArray<Step> = []
const putPath = (next: ReadonlyArray<Step>): void => { openNow = next; memory[1](next) }

/** End these levels' lifetimes: whatever they started is told to stop, and
 *  any answer they get from here on is dropped. */
const abortSteps = (steps: ReadonlyArray<Step>) => { for (const step of steps) step.controller.abort() }

/** Navigation's activation starting or stopping: every level ends. */
export const resetLevelMemory = (): void => {
  abortSteps(openNow)
  putPath([])
}

/** What the box around the levels does when they move — the palette's own
 *  state, which this module asks for rather than holds. */
export interface LevelHost {
  readonly adapters: Accessor<ReadonlyArray<PaletteAdapter>>
  /** A newer interaction began: a late action from before may not answer. */
  readonly touched: () => void
  /** The root's own query, emptied when the first level opens. */
  readonly leaveRoot: () => void
  /** The list starts over at the top. Whether a row is LIT is the palette's
   *  own reading of how deep the levels stand — not said here, because a
   *  level taken down by the effect below would then be answered a flush
   *  late (`./Palette.tsx`'s `chosen`). */
  readonly relist: () => void
  /** Nothing said and nothing refused any more. */
  readonly hush: () => void
  readonly say: (said: Said) => void
  readonly refuse: (sentence: string) => void
  readonly close: () => void
  readonly focus: () => void
}

export interface TopLevel { readonly live: Live; readonly step: Step }
export interface ValueTop extends TopLevel {
  readonly level: PaletteValue
  readonly options: ReadonlyArray<PaletteOption>
  readonly chosen: PaletteOption | undefined
}
export interface Crumb {
  readonly serial: number
  readonly id: string
  readonly label: string
  /** The level's own mark, drawn in front of the label ({@link PaletteLevel}'s `mark`). */
  readonly mark?: () => JSX.Element
}

/** The deepest live level, paired with the step that opened it. The steps are
 *  read only when a level stands, as the memo over them always did. */
const topOf = (lives: ReadonlyArray<Live>, steps: () => ReadonlyArray<Step>): TopLevel | undefined => {
  const live = lives.at(-1)
  if (live === undefined) return undefined
  const step = steps().find((one) => one.serial === live.serial)
  return step === undefined ? undefined : { live, step }
}

/** A top level that is a value level, with its options and the one chosen. */
const valueOf = (at: TopLevel | undefined): ValueTop | undefined => {
  if (at === undefined || at.live.level.kind !== "value") return undefined
  const level = at.live.level
  const options = at.live.options()
  return { ...at, level, options, chosen: chosenOption(options, at.step.option, level.chosen) }
}

export interface LevelOwner {
  /** How many levels stand. */
  readonly depth: Accessor<number>
  readonly top: Accessor<TopLevel | undefined>
  /** The top level's live rows; changes only when another level is on top. */
  readonly topLive: Accessor<Live | undefined>
  /** The top level when it is a value level, with its options and choice. */
  readonly valueTop: Accessor<ValueTop | undefined>
  readonly crumbs: Accessor<ReadonlyArray<Crumb>>
  /** A submit is in flight at the top level. */
  readonly busy: Accessor<boolean>
  /** The top value level's options, or `undefined` at a group. */
  readonly options: Accessor<ReadonlyArray<PaletteOption> | undefined>
  /** The id of the option chosen at the top value level. */
  readonly chosenId: Accessor<string | undefined>
  /** What a screen reader is told when the level changes. */
  readonly announced: Accessor<string>
  /** Type at the top level. */
  readonly type: (text: string) => void
  readonly drill: (item: PaletteItem, level: PaletteLevel) => void
  /** Back to `to` levels open. */
  readonly pop: (to: number, focus?: boolean) => void
  /** A drawing rebuilt over open levels. */
  readonly restore: () => void
  /** `showAt`'s path, onto a box already blank. */
  readonly openAt: (at: OpenAt) => void
  /** The arrows at a value level. */
  readonly move: (by: 1 | -1) => void
  readonly choose: (option: PaletteOption | undefined) => void
  /** Submit the top value level, with `option` when the press that submits
   *  is also the one that chose it: the choice it just wrote is not read
   *  back until the next flush. `second` is the level's second way — nothing
   *  at a level that offers none. */
  readonly submit: (option?: PaletteOption, second?: boolean) => void
}

/** Call inside the drawing's owner: the rows' roots are disposed with it. */
export function createLevelOwner(host: LevelHost): LevelOwner {
  const [path] = memory
  // ...and the rows' scopes the same way, for the same reason: they are opened
  // and taken down by the verbs, which read them back in the frame they wrote.
  const [lives, publishLives] = createSignal<ReadonlyArray<Live>>([])
  let liveNow: ReadonlyArray<Live> = []
  const putLives = (next: ReadonlyArray<Live>): void => { liveNow = next; publishLives(next) }
  onCleanup(() => { for (const live of liveNow) live.dispose() })
  // A LEVEL OPENS FROM A KEYSTROKE, A CHORD OR AN EFFECT — none of which is
  // this drawing's owner at the moment it runs. Its rows' scope is parented
  // here by hand, so the level reads the palette's context and dies with the
  // drawing whichever of them opened it; `pop` and `install` take it down
  // first, as they always did.
  const owner = getOwner()

  // ONE empty list, the same array every read: a fresh `[]` each time is a
  // value the options memo can never call unchanged, and a value level with no
  // options of its own reads this one.
  const EMPTY: ReadonlyArray<never> = []
  const NONE: Accessor<ReadonlyArray<never>> = () => EMPTY
  const openLive = (step: Step): Live =>
    runWithOwner(owner, () => createRoot((dispose) => {
      const { level, source: adapter } = step
      const typed = createMemo(() => path().find((one) => one.serial === step.serial)?.text ?? "", { name: "level.typed" })
      const scope: LevelScope = { typed, signal: step.controller.signal }
      const computed = <R,>(rows: LevelRows<R>, filter: (text: string, rows: ReadonlyArray<R>) => ReadonlyArray<R>): Accessor<ReadonlyArray<R>> => {
        if (typeof rows !== "function") return createMemo(() => filter(typed(), rows), { name: "level.rows" })
        try {
          return rows(scope)
        } catch (fault) {
          console.error(`olai: the palette level "${step.label}" failed to list its rows`, fault)
          return NONE
        }
      }
      // WHAT THE STEP HOLDS, opened before its options in the same scope, so
      // anything it started ends with them.
      let held: unknown
      if (level.kind === "value" && level.open !== undefined) {
        try {
          held = level.open(scope)
        } catch (fault) {
          console.error(`olai: the palette level "${step.label}" failed to open`, fault)
        }
      }
      return {
        serial: step.serial,
        level,
        adapter,
        rows: level.kind === "group" ? computed(level.children, (text, rows) => filterItems(text, rows)) : NONE,
        options: level.kind === "value" && level.options !== undefined ? computed(level.options, (_text, rows) => rows) : NONE,
        held,
        dispose,
      }
    }))

  /**
   * DOES THIS STEP STILL STAND? The root of the path stands while its adapter
   * is contributed, `available`, and still offers that row id as a level —
   * or, while a submit of its own is in flight, without the row (`./levels.ts`'s
   * `rootStands` says why a send that takes its own row away does not end the
   * level); a deeper step stands while its adapter is contributed — its
   * parent's rows may move under it without anything being withdrawn.
   *
   * A STEP THAT HAS BEEN ABORTED IS DEAD whatever the table says: its work was
   * told to stop and its rows' scope disposed, so a contribution that comes
   * back does not reopen the level it took away. That is the rule the trim
   * used to stand in for, said where the question is asked.
   */
  const stands = (live: ReadonlyArray<PaletteAdapter>) => (depth: number, step: Step) =>
    !step.controller.signal.aborted && (depth === 0
      ? rootStands(
        live.includes(step.source),
        step.source.available?.() !== false,
        step.source.items?.() ?? [],
        step.id,
        step.busy,
      )
      : live.includes(step.source))
  /** The levels still standing: cut at the first that does not, so nothing is
   *  drawn from a dead or withdrawn contribution even for the moment before
   *  the effect below takes it down. */
  /**
   * THE PATH'S SHAPE — which levels are open, not what is typed in them. A
   * keystroke replaces the path (a step's text is a field of it), and every
   * question below about WHICH levels stand reads this instead, so typing
   * re-runs none of them: not the standing check, which asks the root
   * adapter's `items()`, and not the crumbs.
   *
   * A SUBMIT STARTING OR SETTLING IS A CHANGE OF SHAPE, because it is half of
   * whether the root still stands: it is read here and nowhere else, so the
   * standing check runs again exactly when the flag moves.
   */
  const shape = createMemo(() => path(), {
    equals: (was, now) =>
      was.length === now.length
      && was.every((step, at) => step.serial === now[at]!.serial && step.busy === now[at]!.busy),
    name: "levels.shape",
  })
  /** THE LAST CUT, kept so the same cut of the same list is the SAME ARRAY.
   *  A cut mints a fresh array on every run, and the reading below runs
   *  whenever a contribution moves — so by identity the depth, the crumbs and
   *  every row under them re-answered a question whose answer had not moved
   *  (Solid says so: UNSTABLE_MEMO_OUTPUT). An EQUALITY GATE is the wrong
   *  spelling of it: the lives are republished whole when a level opens or
   *  goes, and a gate over their contents swallows that news. */
  let cutOf: ReadonlyArray<Live> | undefined
  let cutAt = -1
  let cutWas: ReadonlyArray<Live> | undefined
  const standingLives = createMemo(() => {
    const steps = shape()
    const all = lives()
    const aligned = all.findIndex((one, at) => steps[at]?.serial !== one.serial)
    const upTo = Math.min(standing(steps, stands(host.adapters())), aligned === -1 ? all.length : aligned)
    if (upTo === all.length) return all
    if (cutOf === all && cutAt === upTo && cutWas !== undefined) return cutWas
    cutOf = all
    cutAt = upTo
    cutWas = all.slice(0, upTo)
    return cutWas
  }, { name: "levels.standing" })
  const depth = () => standingLives().length
  /** The top level's live rows — the same object for as long as that level is
   *  on top, so what draws it is not woken by typing. */
  const topLive = createMemo(() => standingLives().at(-1), { name: "levels.topLive" })
  /**
   * One `{ serial, id, label }` per standing level, read by the crumb buttons
   * and the box's name. `mapArray` over the serials makes each crumb ONE
   * OBJECT for as long as its level stands, so a `<For>` over these keeps the
   * crumbs it already drew when a level is added or popped.
   */
  const serials = createMemo(() => standingLives().map((live) => live.serial), {
    equals: sameList,
    name: "levels.serials",
  })
  const crumbs = createMemo(mapArray(serials, (serial): Crumb => {
    const step = untrack(shape).find((one) => one.serial === serial)!
    return { serial, id: step.id, label: step.label, ...(step.level.mark === undefined ? {} : { mark: step.level.mark }) }
  }), { name: "levels.crumbs" })
  const top = createMemo(() => topOf(standingLives(), path), { name: "levels.top" })
  const valueTop = (): ValueTop | undefined => valueOf(top())
  /**
   * THE TOP LEVEL AS IT STANDS, for the verbs: the deepest level open now,
   * read off the plain records rather than through the memos, which answer
   * with the frame before the write that opened it. The standing cut is not
   * asked here — a level whose contribution has gone is taken down by the
   * effect below, in the flush it went in.
   */
  const topNow = (): TopLevel | undefined => topOf(liveNow, () => openNow)
  const valueTopNow = (): ValueTop | undefined => valueOf(topNow())
  /** The top level's own few facts, each its own memo so a keystroke — which
   *  replaces the step — wakes only what reads the text. */
  const busy = createMemo(() => top()?.step.busy ?? false, { name: "levels.busy" })
  const chosenId = createMemo(() => valueTop()?.chosen?.id, { name: "levels.chosenId" })
  const options = createMemo(() => {
    const at = top()
    return at?.live.level.kind === "value" ? at.live.options() : undefined
  }, { name: "levels.options" })

  const [announced, setAnnounced] = createSignal("")
  const announce = (to: ReadonlyArray<Step>) =>
    setAnnounced(to.length === 0 ? "All commands" : to.map((step) => step.label).join(", "))
  /** The level named was withdrawn under the person: say so, in the aside
   *  tone — nothing they did was refused. */
  const fellBack = (step: Step) => host.say({ tone: "aside", text: `“${step.label}” is no longer available.` })
  /** Root rows that open a level, with the adapter that contributed each. */
  const levelRoots = () =>
    host.adapters().flatMap((adapter) =>
      adapter.available?.() === false ? [] : (adapter.items?.() ?? []).map((item) => ({ item, adapter })))

  /**
   * TAKE DOWN everything past `to`: what is dropped is aborted and its rows'
   * scope disposed, so no work a level started outlives it.
   *
   * `publish` is whether the signals are told. A VERB tells them: going back
   * is the act a person made, and the levels are shorter because of it. The
   * effect that takes down a WITHDRAWN level does not: the cut is already on
   * screen — `standingLives` stops at the first level that does not stand —
   * so publishing a shorter path there would be the effect correcting the
   * state its own reading is derived from. The plain record is the memory
   * either way, and the next verb publishes the trim with its own write.
   */
  const takeDown = (to: number, how: { readonly focus: boolean; readonly publish: boolean }) => {
    const { kept, dropped } = popTo(openNow, to)
    if (dropped.length === 0) return
    abortSteps(dropped)
    const gone = liveNow.slice(kept.length)
    const remaining = liveNow.slice(0, kept.length)
    host.touched()
    openNow = kept
    liveNow = remaining
    // A VERB STARTS THE LIST OVER; the effect that takes a WITHDRAWN level
    // down does not, for the same reason it does not publish: the cut is
    // already on screen, and a cursor written from there would be a second
    // frame of the list the reader is already looking at.
    if (how.publish) { memory[1](kept); publishLives(remaining); host.relist() }
    host.hush()
    announce(kept)
    for (const live of gone) live.dispose()
    if (how.focus) host.focus()
  }

  /** GO BACK to `to` levels open — Backspace on an empty box, a crumb, a
   *  close. */
  const pop = (to: number, focus = true) => takeDown(to, { focus, publish: true })

  /** Open the level a row names, on top of the path. */
  const drillInto = (item: PaletteItem, level: PaletteLevel) => {
    const below = topNow()
    const adapter = below?.step.source
      ?? untrack(levelRoots).find((one) => one.item.id === item.id && one.item.action.kind === "level")?.adapter
    if (adapter === undefined) return
    const step = openStep(item.id, item.label, level, adapter)
    const live = openLive(step)
    const steps = drill(openNow, step)
    host.touched()
    if (below === undefined) host.leaveRoot()
    putPath(steps)
    putLives([...liveNow, live])
    host.relist()
    host.hush()
    announce(steps)
    host.focus()
  }

  /**
   * Open a path of row ids against the LIVE contributions, level by level —
   * what `showAt` does with a requested one. Each id is looked up in the rows
   * the level below lists AT THAT MOMENT, so it resolves through levels whose
   * rows are listed synchronously; it stops at the first id that does not
   * resolve. (A redraw does not come through here: it already knows what was
   * open — {@link restore}.)
   */
  const resolveLevels = (ids: ReadonlyArray<string>): ReadonlyArray<TopLevel> => {
    const opened: Array<TopLevel> = []
    const found = resolvePath(ids, (_at, id) => untrack(() => {
      const below = opened.at(-1)?.live
      const candidates = below === undefined
        ? levelRoots()
        : below.level.kind === "group"
          ? below.rows().map((item) => ({ item, adapter: below.adapter }))
          : []
      const hit = candidates.find((one) => one.item.id === id && one.item.action.kind === "level")
      if (hit === undefined || hit.item.action.kind !== "level") return undefined
      const step = openStep(hit.item.id, hit.item.label, hit.item.action.level, hit.adapter)
      opened.push({ step, live: openLive(step) })
      return step
    }))
    return opened.slice(0, found.length)
  }

  /** Put a resolved path in place of whatever was open. */
  const install = (opened: ReadonlyArray<TopLevel>) => {
    const gone = liveNow
    host.touched()
    putPath(opened.map((one) => one.step))
    putLives(opened.map((one) => one.live))
    host.relist()
    announce(opened.map((one) => one.step))
    for (const live of gone) live.dispose()
  }

  /**
   * A drawing rebuilt over open levels. The remembered steps already carry the
   * level each opened and the adapter its path came from, so only the rows'
   * scope is rebuilt — nothing is looked up again among rows that may not have
   * arrived yet, and the text, option and busy flag are the steps' own. What no
   * longer stands — its adapter was withdrawn, or stopped offering the row —
   * falls back and says so; its return will not reopen it.
   */
  const restore = () => {
    const remembered = openNow
    if (remembered.length === 0) return
    const kept = untrack(() => standing(remembered, stands(host.adapters())))
    abortSteps(remembered.slice(kept))
    install(remembered.slice(0, kept).map((step) => ({ step, live: openLive(step) })))
    if (kept < remembered.length) fellBack(remembered[kept]!)
  }

  /** `showAt`: a path of ids, as deep as it resolves, with `text` in the
   *  deepest level when the whole path did. */
  const openAt = (at: OpenAt) => {
    const opened = resolveLevels(at.path)
    const last = opened.at(-1)
    const full = opened.length === at.path.length
    install(
      full && last !== undefined && at.text !== undefined
        ? [...opened.slice(0, -1), { ...last, step: { ...last.step, text: at.text } }]
        : opened,
    )
    queueMicrotask(host.focus)
  }

  /**
   * THE CONTRIBUTION BEHIND AN OPEN LEVEL STOPPED STANDING: take down what it
   * opened (its scopes, its submits) and stand at the deepest level that is
   * still there. `standingLives` already stopped drawing it.
   *
   * The compute does the reading — which levels are open (their SHAPE, so
   * typing at one is not a frame in which anything could have fallen), what
   * is contributed, and what those contributions offer now. It measures the
   * cut against the levels as they STAND, so once the apply has taken them
   * down there is nothing left to answer, and the apply ends lifetimes
   * instead of correcting the state the compute reads.
   */
  createEffect(
    () => {
      const open = shape()
      const cut = standing(open, stands(host.adapters()))
      return cut < liveNow.length ? { to: cut, lost: open[cut] } : null
    },
    (fall) => {
      if (fall === null) return
      takeDown(fall.to, { focus: false, publish: false })
      if (fall.lost !== undefined) fellBack(fall.lost)
    },
    { name: "levels.fall" },
  )

  const type = (text: string) => {
    const at = topNow()
    if (at === undefined) return
    host.touched()
    putPath(updateStep(openNow, at.step.serial, (step) => ({ ...step, text })))
  }
  const choose = (option: PaletteOption | undefined) => {
    const at = topNow()
    if (at === undefined || option === undefined) return
    putPath(updateStep(openNow, at.step.serial, (step) => ({ ...step, option: option.id })))
  }
  const move = (by: 1 | -1) => {
    const value = valueTopNow()
    if (value !== undefined) choose(stepOption(value.options, value.chosen, by))
  }

  /**
   * SUBMIT A VALUE LEVEL — the typed text with the chosen option. Refused in
   * place by the level's validator; refused while one is in flight; and its
   * answer, like a `run` row's, closes the palette or keeps it up with
   * something said. An answer for a level that is gone — popped, closed,
   * withdrawn — changes nothing.
   *
   * The busy flag it raises is also what holds the level up while the send is
   * out, so a send that takes its own row away still gets to answer (`stands`
   * above); lowering it hands the level back to the ordinary rule.
   */
  const submit = (option?: PaletteOption, second = false) => {
    const at = valueTopNow()
    if (at === undefined) return
    if (second && at.level.second === undefined) return
    const step = option === undefined ? at.step : { ...at.step, option: option.id }
    const verdict = submitting(at.level, step, at.options)
    if (verdict.kind === "busy") return
    if (verdict.kind === "refused") {
      host.refuse(verdict.sentence)
      return
    }
    const { serial, controller } = at.step
    const settle = () => putPath(updateStep(openNow, serial, (step) => ({ ...step, busy: false })))
    putPath(updateStep(openNow, serial, (step) => ({ ...step, busy: true })))
    host.hush()
    void Promise.resolve()
      .then(() => at.level.submit(verdict.text, verdict.option, controller.signal, second, at.live.held))
      .then(
        (result) => {
          if (controller.signal.aborted) return
          settle()
          // A box that stays open after what was typed went starts the next
          // line blank; a refusal keeps the words where they were.
          if (result.clear) putPath(updateStep(openNow, serial, (step) => ({ ...step, text: "" })))
          if (result.said) host.say(result.said)
          else if (!result.keepOpen) host.close()
        },
        (fault: unknown) => {
          if (controller.signal.aborted) return
          settle()
          console.error(`olai: the palette level "${at.step.label}" failed to submit`, fault)
          host.say({ tone: "alarm", text: "That didn't work. Try again." })
        },
      )
  }

  return {
    depth,
    top,
    topLive,
    valueTop,
    crumbs,
    busy,
    options,
    chosenId,
    announced,
    type,
    drill: drillInto,
    pop,
    restore,
    openAt,
    move,
    choose,
    submit,
  }
}
