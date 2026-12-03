import { useShown } from "olai-plugin-navigation/routing"
/**
 * THE LIVE PANE — a window on a terminal, not a photograph of one.
 *
 * The pane opened as a snapshot: one `screen.text` read, a dashed border, a
 * refetch button that was the only thing that moved it. The human's word
 * (2026-08-26): "when user opens the terminal to look at snapshot, let's live
 * stream it! Why not?" — so it is a window now, and the border is SOLID and the
 * header says `● live`, which is the distinction the snapshot pane's own file
 * promised phase 6 would keep: two panes, two borders, and a reader never has
 * to remember which is which.
 *
 * ## The wall, from the browser's side
 *
 * THIS COMPONENT DOES NOT DIAL PADI AND COULD NOT. What it subscribes to is
 * `@olai/surface`'s own `streams.terminal`, an ordinary member of the same
 * surface every other page reads; the olai SERVER holds padi's `terminalAttach`
 * on the one connection the fleet already rides. Ten tabs watching one
 * terminal are ten subscribers to that member, ten attaches to padi, and ONE
 * connection — the attach is per pane because it is a WRITE that carries the
 * grid this box wants, and two panes at two sizes cannot share one. What the
 * wall buys is the DIAL.
 *
 * ## Why the subscription is UN-ENROLLED
 *
 * `.use()` is the default and it enrols a stream's pending/error into the app's
 * transport-health gate — the thing that draws the Disconnected overlay. A
 * pane's re-attach is normal and self-healing (see below: three ordinary things
 * re-open this stream), so enrolling it would flash an app-wide alarm every
 * time a terminal resized. `@kolu/surface`'s own note names this exact carve-out
 * — "a terminal re-attach ... must stay OUT of the health fact" — and the
 * `unenrolled` spelling at the call site is what keeps a deliberate hand-enrol
 * from ever reading as a forgotten one.
 *
 * ## The four rules, and where each is
 *
 * The rules are `@kolu/padi-client/attach`'s, the policy over them is
 * `./attaching.ts`'s, and this file is the part that needs a DOM: it measures
 * the grid, holds the terminal, runs the deadline timer, and re-opens the
 * stream when a verdict says to. The grid check is here rather than on the
 * server because the grid is the PANE'S OWN measurement — nothing server-side
 * knows how wide this box is.
 */

import { createEffect, createMemo, createSignal, Show } from "solid-js"

import type { FitAddon } from "@xterm/addon-fit"
import type { Terminal } from "@xterm/xterm"

import { gridsEqual } from "@kolu/terminal-vocab/schema"
import { DEFAULT_FONT_SIZE, FONT_FAMILY, getThemeByName } from "terminal-themes"
import { Effect, Fiber, Stream } from "effect"
import { Tip } from "@olai/web/client/Tip.tsx"

import { TESTID } from "../../contracts/appliance-testids.ts"
import {
  again,
  type Attaching,
  FIRST_FRAME_MS,
  onEnd,
  onFrame,
  onSilence,
  opening,
  REATTACH_MS,
  spent,
} from "./attaching.ts"
import { useFleet } from "./fleet.tsx"
import { mountLater } from "./mounting.ts"

export function LivePane(props: {
  readonly value: string
  /** The kolu theme this terminal was created with — `null` where padi has
   *  none recorded, which the catalog's own fallback answers. */
  readonly themeName: string | null
  readonly onClose: () => void
}) {
  const shown = useShown()
  const fleet = useFleet()
  /** THE TERMINAL'S OWN THEME, resolved once and read twice: xterm paints the
   *  glyphs with it, and the wrapper paints the padding around them with its
   *  background — which is what makes the breathing room read as terminal
   *  rather than as a light gutter of chrome (the human, on the second look). */
  /**
   * THE TERMINAL'S OWN THEME, with one key added.
   *
   * The scrollbar the human saw as a white block on the pane's right edge is
   * xterm's OVERLAY slider — not, as it looks, an unstyled native scrollbar.
   * xterm 6 stacks two: the browser's own on `.xterm-viewport`, which never
   * moves (`scrollHeight === clientHeight`; the page was asked), and its own
   * div, painted from `theme.scrollbarSliderBackground`. That key defaults to
   * this terminal's FOREGROUND at 20% — so on a dark theme the thumb is a pale
   * stub, and over a thousand lines of scrollback a very short one, which is
   * what read as a stray corner rather than as a scrollbar.
   *
   * Set from `brightBlack` instead: the palette's own dim grey is the nearest
   * thing a terminal theme has to the `edge` token kolu draws its scrollbars
   * from, and unlike the foreground it is a colour chosen to sit quietly. The
   * three states are xterm's three keys — a thumb that did not answer the
   * pointer would read as furniture rather than as a control.
   *
   * Through the THEME rather than CSS because xterm injects its own stylesheet
   * at runtime, after this app's: on `background-color` the two rules tie on
   * specificity and the later one wins. Colour is xterm's door; the shape
   * (`styles.css`) is the part it has no key for.
   */
  const themeName = createMemo(() => props.themeName)
  const theme = createMemo(() => {
    const base = getThemeByName(themeName() ?? undefined)
    const edge = base.brightBlack ?? base.foreground
    if (edge === undefined) return base
    return {
      ...base,
      scrollbarSliderBackground: withAlpha(edge, 0.85),
      scrollbarSliderHoverBackground: edge,
      scrollbarSliderActiveBackground: edge,
    }
  })
  const [says, setSays] = createSignal<string>()
  /** Bumped to re-attach. A SIGNAL rather than a call, so the effect below is
   *  the only thing that ever opens a stream — one place a subscription is
   *  born, which is what makes "drop it on cleanup" a fact rather than a rule. */
  const [generation, setGeneration] = createSignal(0)
  let host!: HTMLDivElement
  let term: Terminal | undefined
  let fit: FitAddon | undefined

  /**
   * FIT VISUALLY — the pane's half of "the monitor never claims the grid".
   *
   * The terminal is at the PTY'S size now, which has nothing to do with how
   * wide this box is. So the box does not argue: it scales what it was given
   * down until it fits, `transform` on the terminal element with the origin at
   * the top left, and never up — a terminal enlarged past its natural size
   * would be a monitor asserting a look the terminal does not have.
   *
   * DOWNSCALE RATHER THAN SCROLL, which is a choice and not the only defensible
   * one: a pane in an outline is something you GLANCE at while reading a lane,
   * and a horizontal scrollbar hides exactly the right-hand column an agent's
   * output runs into. Small-and-whole beats crisp-and-cropped for a glance;
   * the day this pane grows a "pop out" it can scroll at full size instead.
   *
   * ## ...and it mounts through {@link ./mounting.ts}, which is the other rule
   *
   * The emulator arrives in a chunk, so the mount has to WAIT — and this was an
   * `onMount(async …)` that awaited the import and registered its `onCleanup`
   * afterwards. Solid restores the owner at the first `await`, so that cleanup
   * was an empty statement: closing a pane left a live terminal and a live
   * `ResizeObserver` behind, every time, in every browser. The cleanup is
   * registered before the fetch now, and what makes the terminal is what hands
   * back the way to take it away.
   */
  mountLater(
    // IMPORTED HERE rather than at the top, and it is the pane's whole weight
    // argument: xterm is a terminal emulator, and a page that draws forty lanes
    // and opens no pane should not have paid for one. A dynamic import puts it
    // in its own chunk, fetched the first time somebody presses a row.
    () => Promise.all([import("@xterm/xterm"), import("@xterm/addon-fit")]),
    ([{ Terminal }, { FitAddon }]) => {
      // TWO SLOTS AND ONE UNDO, because there are two ways out of this block
      // and both of them put the same things back — the `return` at the bottom
      // and the `catch` beside it.
      let created: Terminal | undefined
      let observer: ResizeObserver | undefined
      const undo = (): void => {
        observer?.disconnect()
        created?.dispose()
        term = undefined
        fit = undefined
      }
      try {
        created = new Terminal({
        // READ-ONLY, which is the whole of what this pane is — confirmed as
        // design by the human on the live look: monitoring lives in olai and
        // typing stays in kolu until the actions phase. `disableStdin` is the
        // difference between a window and a session.
        disableStdin: true,
        // KOLU'S OWN THEME, and this is the whole of the theming decision: the
        // catalog is `terminal-themes`, the record carries the name its terminal
        // was created with, and the lookup falls back on its own. olai declares
        // no palette — a terminal that looked different here than in the Dock
        // would be the same drift the row's own extraction exists to prevent, one
        // surface down.
        theme: theme(),
        // ...and kolu's own type. The stack is the catalog's constant rather than
        // a string spelled here, for the reason the palette is.
        fontFamily: FONT_FAMILY,
        fontSize: DEFAULT_FONT_SIZE,
        convertEol: true,
        // The three rendering options kolu's own terminal sets and a reader would
        // notice the absence of. A block cursor while UNFOCUSED especially: this
        // pane is never focused, so xterm's default hollow outline would be the
        // one state a reader of olai always sees and a reader of kolu never does.
        cursorBlink: true,
        cursorInactiveStyle: "block",
        reflowCursorLine: true,
        // NOT `allowProposedApi`, which kolu sets for the serialize and image
        // addons: this pane loads neither, and an option that only unlocks APIs
        // nothing calls is a promise about a surface that does not exist here.
        //
        // The pane is a box in a document, not a full screen: kolu keeps fifty
        // thousand lines because its terminal is the window you work in, and this
        // one has no scrollback reader of its own — a line this pane cannot reach
        // is memory spent to look identical while scrolled to a place it does not
        // go.
        scrollback: 1_000,
        })
        const fitted = new FitAddon()
        created.loadAddon(fitted)
        created.open(host)
        if (shown() && host.clientWidth > 0 && host.clientHeight > 0) fitted.fit()
        term = created
        fit = fitted
        // A RESIZE IS A RE-ATTACH. The pane asks padi for the grid it can show, and
        // padi resizes the terminal to it — last-attach-wins on a shared pty, which
        // is what attaching MEANS: every client is looking at the same size.
        //
        // This lane spent a round going observe-only instead, on the theory that a
        // monitor must not perturb what it monitors. The human overruled it, and
        // the overruling is the simpler design as well as the ruled one: a pane
        // that renders 1:1 at the grid it asked for has no scaling, no adoption,
        // and none of the three ways the scaled version came apart on a real busy
        // terminal.
        observer = new ResizeObserver(() => {
        if (!shown() || !host || host.clientWidth === 0 || host.clientHeight === 0) return
        // ONLY WHEN THE GRID ACTUALLY MOVED. `fit()` resizes the terminal, which
        // resizes the DOM, which fires this observer again — so an unguarded
        // re-attach here is a loop that never settles: every attach is torn down
        // by the next one before its first-frame deadline can fire, and a pane
        // over a terminal with nothing to send sits open and silent forever
        // rather than spending its budget and saying so. Thirty seconds of that,
        // with no error anywhere, is what the probe found.
        const was = term === undefined ? undefined : { cols: term.cols, rows: term.rows }
        fit?.fit()
        const now = term === undefined ? undefined : { cols: term.cols, rows: term.rows }
        if (was === undefined || now === undefined) return
        if (generation() === 0 || !gridsEqual(was, now)) setGeneration((g) => g + 1)
        })
        observer.observe(host)
        // A hidden page has no grid to offer the shared terminal.
        if (shown() && host.clientWidth > 0 && host.clientHeight > 0) setGeneration(g => g + 1)
        // ...and the way back out, handed to the mount rather than registered here:
        // what made the terminal is what says how to take it away. The same
        // `undo` the failure path above spends, because there is one way to put
        // this block's work back and it should not be written twice.
        return undo
      } catch (reason) {
        // A HALF-BUILT TERMINAL IS THIS BLOCK'S TO PUT BACK. `mountLater` is
        // handed the way out only once there IS one, so a throw on the way
        // there would otherwise leave an emulator with its stylesheet in the
        // page and its timers armed, holding nothing.
        undo()
        throw reason
      }
    },
    // A CHUNK THAT WILL NOT FETCH is an ordinary thing on a flaky connection,
    // and it used to be nothing at all: the rejection went to the console as an
    // unhandled promise and the reader watched an empty box that never said
    // why. It says why now, in the same place every other refusal lands.
    () => { setSays("Couldn't load the terminal viewer. Check your connection and open it again.") },
  )

  // Retained hidden hosts can keep their size, so showing is also a fit edge.
  createEffect(() => shown(), (visible) => {
    if (!visible) return
    const frame = requestAnimationFrame(() => {
      if (!shown() || !term || !host || host.clientWidth === 0 || host.clientHeight === 0) return
      const before = { cols: term.cols, rows: term.rows }
      fit?.fit()
      if (generation() === 0 || !gridsEqual(before, term)) setGeneration(g => g + 1)
    })
    return () => { cancelAnimationFrame(frame) }
  })

  // Initial mount applies the current theme; later theme changes repaint
  // without coupling palette work to connection retries.
  createEffect(() => theme(), (palette) => {
    if (term !== undefined) term.options.theme = palette
  })

  /**
   * ONE ATTACH PER GENERATION.
   *
   * The compute reads the generation and WHICH TERMINAL this pane is about,
   * and nothing else: the effect must re-run when either moves and not when
   * anything else it touches does, because re-running is what tears a
   * subscription down and opens another one. The id was read in the apply —
   * untracked, so a pane handed a different terminal (the block's `<Show>`
   * resolves another row without remounting) went on streaming the old one,
   * and the read was a value nothing could follow.
   */
  createEffect(
    () => [generation(), props.value] as const,
    ([g, terminal]) => {
      if (g === 0 || term === undefined) return
      const watch = fleet.watch
      if (watch === undefined) {
        setSays("kolu isn't set up, so there's no terminal to show.")
        return
      }
      // WHAT THIS PANE CAN SHOW, measured from its own box — the size padi is
      // asked to put the terminal at.
      //
      // A GRID IS SENT ONLY WHEN IT IS A REAL ONE. padi's input declares both
      // numbers positive, so a degenerate measurement — a terminal in a box the
      // browser has not laid out yet — fails at ENCODE, which is a defect
      // rather than a declared failure and takes the whole attach down with no
      // frame and no refusal. The pane then sits open and empty, which is what
      // the e2e caught. Omitting the grid is a valid attach: padi serializes at
      // whatever size the terminal already has.
      const measured = term === undefined ? undefined : { cols: term.cols, rows: term.rows }
      const asked = measured !== undefined && measured.cols > 0 && measured.rows > 0
        ? measured
        : undefined
      // THE GATE `attaching.ts` WAS WRITTEN FOR, and which this caller was
      // skipping. `spent` says "asked before `again`, so a caller cannot spend
      // a seventh attempt by forgetting to check" — and the caller forgot: the
      // symbol was imported and never called, so the counter ran past the
      // budget and the verdict arrived from whichever arm happened to fire
      // next. Asked here, the budget's own sentence is what a reader sees, at
      // the moment it is true.
      if (carried !== undefined && spent(carried)) {
        halted = true
        setSays("This terminal stopped responding. It probably closed.")
        return
      }
      let state: Attaching = g === 1 ? opening() : again(carried ?? opening())
      carried = state
      setSays(undefined)

      /** THE DEADLINE. Cleared by the first frame; fired by silence, which is a
       *  failure mode with no event of its own — a stream can open, never fail,
       *  never end and never deliver, and a pane that trusted that would sit
       *  blank over a live agent forever. */
      const deadline = setTimeout(() => {
        act(onSilence(state))
      }, FIRST_FRAME_MS)

      /** THE OTHER TIMER, and its handle used to be thrown away at the call.
       *  The write it carries wakes nothing once this effect has been disposed
       *  — the generation has no observer left — so it was never a runaway; it
       *  was simply a callback with a lifetime nobody had written down, which
       *  is the one thing a pane that closes may not leave behind. */
      let reattach: ReturnType<typeof setTimeout> | undefined

      const act = (next: ReturnType<typeof onFrame>["next"]): void => {
        // A STOP IS TERMINAL FOR THE PANE, and this guard is what makes it so.
        // Without it a refusal arrives, the pane says why — and then the same
        // stream ENDS (a refusal is one frame and then the end), which rule 3
        // reads as a recoverable end and re-attaches, six times, before landing
        // on its own budget-spent sentence. The reader would watch a correct
        // answer be replaced by a vaguer one. Found by the e2e, which asserted
        // the words padi gave and got the budget's instead.
        if (halted) return
        switch (next.kind) {
          case "write":
            // THE DECLARED GRID SIZES THE RENDERER, and it is the ONE thing the
            // finding-7 field is still for: a snapshot says what size its bytes
            // were laid out at, and a terminal at a different size would fold
            // them wrong on the way in — nothing afterwards unfolds them.
            //
            // Usually it agrees with what this pane asked for. It disagrees
            // when somebody ELSE attached at their own size between the request
            // and the answer, and then the honest thing is to render the size
            // the bytes are actually for. No scaling: 1:1, wrapped, exactly as
            // kolu's own client draws the same terminal.
            if (next.grid !== undefined && term !== undefined) {
              if (!gridsEqual(term, next.grid)) {
                term.resize(next.grid.cols, next.grid.rows)
              }
            }
            if (next.reset) term?.reset()
            term?.write(next.data)
            return
          case "reattach":
            // ON A LATER TURN OF THE EVENT LOOP, never inline: a stream that
            // ends synchronously would otherwise re-enter the very effect that
            // owns it (see `./attaching.ts`'s REATTACH_MS).
            reattach = setTimeout(() => setGeneration((was) => was + 1), REATTACH_MS)
            return
          case "stop":
            halted = true
            setSays(next.says)
            return
          case "idle":
            return
        }
      }

      const fiber = Effect.runFork(
        Stream.runForEach(watch({ terminal, grid: asked }), (frame) => {
          clearTimeout(deadline)
          const stepped = onFrame(state, frame)
          state = stepped.state
          carried = state
          act(stepped.next)
          return Effect.void
        }).pipe(
          Effect.andThen(
            // A CLEAN END IS NOT AN EXIT. The stream finishing means padi stopped
            // sending on this attach, which happens for reasons that have nothing
            // to do with the terminal — so it is a re-attach, and the budget in
            // `./attaching.ts` is what keeps a genuinely dead terminal converging.
            Effect.sync(() => {
              clearTimeout(deadline)
              act(onEnd(state))
            }),
          ),
          // ...AND A STREAM THAT FAILED IS NOT SILENCE EITHER. `andThen` runs on
          // success only, so without this arm a subscription that died — a
          // transport that dropped, a member that refused, anything the server
          // did not turn into a `refused` FRAME — left the pane open, empty and
          // waiting for a frame that was never coming. That is rule 4's failure
          // mode arriving by a different road, and the e2e found it on the one
          // scenario that asserts a refusal rather than bytes.
          //
          // `catchCause` and not `catch`: the interesting failures here are
          // defects (an input a schema refuses fails at ENCODE, which no error
          // channel knows about), and a `catch` would let exactly those through.
          Effect.catchCause(() =>
            Effect.sync(() => {
              clearTimeout(deadline)
              act(onEnd(state))
            })
          ),
        ),
      )

      return () => {
        clearTimeout(deadline)
        clearTimeout(reattach)
        void Effect.runPromise(Fiber.interrupt(fiber))
      }
    },
  )

  /** The attach state ACROSS generations, so the budget is a pane's and not one
   *  subscription's — six attaches that each thought they were the first would
   *  be no budget at all. */
  let carried: Attaching | undefined
  /** Has this pane stopped for good? A refusal is padi's answer to the
   *  question, and asking it again gets the same one — so nothing re-opens a
   *  stream after one, and the sentence a reader is looking at stays the
   *  sentence padi gave. */
  let halted = false

  return (
    <div
      class="olai-live mt-1 mb-1 w-full p-2"
      data-testid={TESTID.terminalPane}
      data-terminal={props.value}
    >
      <div class="mb-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-caption text-muted">
        {/* WHAT THIS IS, first and always — the border says it and so does
            this. A live pane does not need an age line: the age of what you are
            looking at is zero, which is the whole difference from the pane this
            replaced. */}
        <span data-testid={TESTID.terminalLive}>● Live</span>
        <span class="ml-auto flex gap-2">
          {/* WHAT CLOSING DOES — the watch ends with the pane. "Close" alone
              is the gesture; the words after it are the consequence, hidden
              from the drawing and said to a reader, because the tip beside
              them exposes nothing to one. */}
          <Tip text="Stop watching">
            <button
              type="button"
              class="cursor-pointer hover:text-accent"
              onClick={(event) => {
                event.stopPropagation()
                props.onClose()
              }}
            >
              Close<span class="sr-only"> — stop watching this terminal</span>
            </button>
          </Tip>
        </span>
      </div>
      {/* THE SENTENCE, in the reading face, IN PLACE OF the terminal — a pane
          that said why it stopped underneath a frozen screen would be a pane
          claiming to be live while it is not. */}
      <div ref={host} class="olai-live-screen" style={{
        display: says() ? "none" : undefined,
        "background-color": theme().background ?? "transparent",
      }} data-testid={says() ? undefined : TESTID.terminalScreen} data-state="attached" />
      <Show when={says()}>
        {(said) => (
          <p
            class="text-body text-muted"
            data-testid={TESTID.terminalScreen}
            data-state="refused"
          >
            {said()}
          </p>
        )}
      </Show>
    </div>
  )
}

/**
 * A THEME COLOR AT AN OPACITY, as `#rrggbbaa`.
 *
 * The eight-digit hex is xterm's own accepted spelling and the one that
 * survives its color parser unambiguously; anything this cannot read (a named
 * color, an `rgb()`, a theme that ships something exotic) comes back untouched,
 * because a fully opaque slider in the terminal's ink is still a far better
 * answer than the white default this exists to replace.
 */
const withAlpha = (color: string, opacity: number): string => {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1]
  if (hex === undefined) return color
  return `#${hex}${Math.round(opacity * 255).toString(16).padStart(2, "0")}`
}

