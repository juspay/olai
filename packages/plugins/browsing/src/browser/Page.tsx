/**
 * THE BROWSER PANE — the person's own browser, live, under their hand.
 *
 * A tab strip, an address bar, the page as a picture, and the gestures that
 * go back to it. The picture is the row's CDP screencast of that tab; a press,
 * a wheel, a key or a paste on it becomes CDP input on the same tab, in page
 * CSS px read off the frame it landed on (`./gestures.ts`). Keys go to the
 * page only while the viewer holds focus, which it says on its face; Escape
 * hands them back to the app.
 *
 * Every call is queued in order per pane, because a release that overtook its
 * press would be a different gesture. A refusal is shown in the pane's own
 * words line and is never thrown.
 */
import { Effect, Fiber, Stream } from "effect"
import { Tip } from "@olai/web/client/Tip.tsx"
import { useGo, useShown } from "olai-plugin-navigation/routing"
import type { Route } from "olai-plugin-navigation/routes"
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js"
import { TESTID } from "../testids.ts"
import { clampViewport, type FrameMeta, type InputEvent, type Standing } from "../wire.ts"
import type { Browsing } from "./client.ts"
import { addressOf, keptByPane, keyOf, mouseOf, pagePoint } from "./gestures.ts"

export interface Shown {
  readonly targetId: string | null
}

/** WHAT A PANE ASKED THE PAGE TO BE: the tab, the browser it is running in,
 *  and the box. One value, because a resize is about all three — the same
 *  size asked of another tab, or of another browser, is a different ask. */
interface Ask {
  readonly targetId: string
  readonly pid: number
  readonly width: number
  readonly height: number
}

/** A quality that keeps a busy 1280-wide page near 300 KB a frame. The
 *  frame's size is the viewport's, which follows this pane's box. */
const ASK = { quality: 60 } as const

/** How long a box must hold still before the viewport follows it: a drag of
 *  a split asks once, at the end, rather than once a frame. */
const SETTLE_MS = 150

const BUTTON = "rounded border border-rule px-2 py-0.5 text-caption hover:bg-ink/5 disabled:opacity-50"

/** One frame's JPEG as an object URL the page's image policy admits. */
const pictureOf = (base64: string): string => {
  const text = atob(base64)
  const bytes = new Uint8Array(text.length)
  for (let at = 0; at < text.length; at++) bytes[at] = text.charCodeAt(at)
  return URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }))
}

const sayOf = (failure: unknown): string => {
  const says = (failure as { readonly says?: unknown } | null)?.says
  if (typeof says === "string") return says
  return failure instanceof Error ? failure.message : String(failure)
}

export function BrowserPage(props: {
  readonly value: Shown
  readonly browsing: Browsing
  readonly href: (targetId: string | null) => string
  readonly route: (targetId: string | null) => Route
}) {
  const go = useGo()
  const standing = props.browsing.standing
  const calls = props.browsing.calls
  const [said, say] = createSignal<string | null>(null)
  const run = (effect: Effect.Effect<unknown, unknown>, done?: () => void) =>
    Effect.runPromise(effect).then(() => { say(null); done?.() }, (failure) => say(sayOf(failure)))

  const up = createMemo(() => { const now = standing(); return now.kind === "up" ? now.pid : null })
  const shown = createMemo(() => props.browsing.shown(props.value.targetId))
  const tab = () => { const id = shown(); return id === null ? undefined : props.browsing.tab(id) }
  // A memo, so a retitled tab is not a reason to reopen its screencast.
  const present = createMemo(() => tab() !== undefined)
  // Whether this pane is on screen at all: a retained tab or a pane hidden by
  // the layout keeps its last picture but watches nothing and asks for no size.
  const visible = useShown()

  // ONE SCREENCAST SUBSCRIPTION per pane, reopened when the shown tab, its
  // being open or the running browser changes, closed while the pane is hidden
  // (keeping its last picture, so a return does not flash empty), and closed
  // with the pane.
  //
  // Each picture is an OBJECT URL: the shell's image policy admits `blob:`
  // and, on purpose, not `data:`. A frame's URL is revoked as soon as the
  // next one replaces it, and the last one with the pane.
  const [frame, setFrame] = createSignal<{ readonly src: string; readonly meta: FrameMeta } | null>(null)
  // THE URL ON SCREEN, as a plain value beside the signal that publishes it.
  // Revoking is bookkeeping about the picture that is LEAVING, and `show` is
  // called from a stream callback, from an effect's apply and from a cleanup —
  // none of them a tracking scope, so a read of the signal there is a value
  // nothing can follow. The guard keeps its own record, the way
  // `@olai/ui-primitives`' `held.ts` keeps which hold is in.
  let showing: string | null = null
  const show = (next: { readonly src: string; readonly meta: FrameMeta } | null) => {
    const before = showing
    showing = next === null ? null : next.src
    setFrame(next)
    if (before !== null) URL.revokeObjectURL(before)
  }
  onCleanup(() => show(null))
  createEffect(() => [shown(), up(), present(), visible()] as const, ([targetId, pid, open, seen], before) => {
    if (before === undefined || before[0] !== targetId || before[1] !== pid || before[2] !== open) show(null)
    if (!seen || targetId === null || pid === null || !open) return
    const fiber = Effect.runFork(Stream.runForEach(props.browsing.watch({ targetId, ...ASK }), (got) => Effect.sync(() => {
      if (got._tag === "frame") {
        show({ src: pictureOf(got.jpeg), meta: got.meta })
        // The first frame AT THE SIZE ASKED, once the row has answered, is the
        // new layout. Not merely the first one after the answer: frames the
        // pane had not yet taken can still be on their way at the old size.
        const want = awaiting
        if (want !== null && got.meta.deviceWidth === want.width && got.meta.deviceHeight === want.height) {
          awaiting = null
          setSettled(want)
        }
      }
      else say(got.says)
    })).pipe(Effect.catchCause(() => Effect.void)))
    return () => { void Effect.runPromise(Fiber.interrupt(fiber)) }
  })

  // THE INPUT QUEUE: one chain per pane, in the order the gestures happened.
  let chain: Promise<unknown> = Promise.resolve()
  const send = (event: InputEvent) => {
    const targetId = shown()
    if (targetId === null) return
    chain = chain.then(() => run(calls.tab.input({ targetId, event })))
  }

  let picture: HTMLImageElement | undefined
  let viewer: HTMLDivElement | undefined
  const at = (event: { readonly clientX: number; readonly clientY: number }, settled = true) => {
    const held = frame()
    if (held === null || picture === undefined || (settled && (settling() || reshaping()))) return null
    return pagePoint(picture.getBoundingClientRect(), held.meta, event.clientX, event.clientY)
  }
  let moving = 0
  const onMove = (event: PointerEvent) => {
    const point = at(event)
    if (point === null || moving !== 0) return
    // At most one move per animation frame: the page needs where the pointer
    // is, not every pixel it crossed.
    moving = requestAnimationFrame(() => { moving = 0; send(mouseOf("mouseMoved", point, event)) })
  }
  onCleanup(() => cancelAnimationFrame(moving))
  const onWheel = (event: WheelEvent) => {
    const point = at(event)
    if (point === null) return
    event.preventDefault()
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 800 : 1
    send(mouseOf("mouseWheel", point, event, { deltaX: event.deltaX * scale, deltaY: event.deltaY * scale }))
  }

  // THE VIEWPORT FOLLOWS THIS PANE'S BOX, so a tall pane gets a tall page
  // rather than a 16:10 picture with nothing under it. Per tab: two panes on
  // one tab, the box asked last wins.
  const [box, setBox] = createSignal<{ readonly width: number; readonly height: number } | null>(null)
  // WHILE THE BOX IS STILL MOVING — from the first change the observer sees
  // until it has held still and been asked for — the page is about to change
  // size under a press mapped through the current picture, so presses are
  // dropped then too, and the picture does not say it is sized.
  const [reshaping, reshape] = createSignal(false)
  // WHILE A RESIZE IS IN FLIGHT the picture is the old layout and the page is
  // the new one, so a press mapped through the picture would land somewhere
  // the person never pointed. From asking until the first frame of the asked
  // size after the row answers, pointer presses are dropped (keys do not
  // depend on geometry and still go). `asked` is what this pane last asked
  // for, so it can say when its picture is the size it wanted (`data-sized`).
  // Two panes on one tab: the one asked last wins, and the other's frames
  // never fit it, so it settles on the clock instead.
  //
  // THE ASK IS DERIVED FROM THE BOX, never written beside it. It was a signal
  // the effect below filled in, so one change of the box ran everything
  // reading both twice — once against the new box with the ask from before,
  // and again when the write landed, which put the pane's own `data-sized`
  // through a frame that disagreed with itself (Solid's EFFECT_RELAY_TEAR).
  // It HOLDS its last answer while there is nothing to ask about: a tab
  // closing is not a reason to forget the size the picture was taken at.
  const sameAsk = (a: Ask | null, b: Ask | null) =>
    a === b || (a !== null && b !== null && a.targetId === b.targetId && a.pid === b.pid
      && a.width === b.width && a.height === b.height)
  const asked = createMemo<Ask | null>((previous) => {
    const targetId = shown(), pid = up(), size = box()
    if (targetId === null || pid === null || size === null) return previous ?? null
    return { targetId, pid, width: size.width, height: size.height }
  }, { equals: sameAsk })
  // ...and SETTLED is written where the answer lands: the row's reply, the
  // first frame at the asked size, or the clock. Each of those is outside the
  // graph, which is what makes this a measurement rather than a copy.
  const [settled, setSettled] = createSignal<Ask | null>(null)
  const settling = () => { const ask = asked(); return ask !== null && settled() !== ask }
  /** The ask whose first fitting frame is still owed — a plain value, because
   *  the frames arrive outside the graph and must not read one. */
  let awaiting: Ask | null = null
  createEffect(() => asked(), (ask) => {
    if (ask === null) return
    awaiting = null
    const done = window.setTimeout(() => setSettled(ask), 2_000)
    void Effect.runPromise(calls.tab.resize({ targetId: ask.targetId, width: ask.width, height: ask.height })).then(
      () => { awaiting = ask },
      (failure) => { setSettled(ask); say(sayOf(failure)) },
    )
    return () => { clearTimeout(done); awaiting = null }
  })
  const sized = () => asked() !== null && !settling() && !reshaping()
  // A hidden pane's box is no size anyone sees (a `display: none` one reads
  // 0×0, which would clamp to the smallest viewport and, asked last, win the
  // tab from a pane on screen), so only a shown pane's box counts, and it is
  // read again as the pane comes back.
  //
  // A ref hands over an element and nothing else: it runs with no owner, so
  // the observer, the effect and the wheel listener are set up HERE, in the
  // owner that draws the viewer, and go when that branch does.
  const watchViewer = () => {
    let element: HTMLDivElement | undefined
    let quiet = 0
    let latest: { readonly width: number; readonly height: number } | undefined
    // WHAT IT IS ABOUT IS HANDED IN: whether the pane is on screen and the box
    // the tab is at. Both are readings, and the two callers below are the two
    // kinds of caller there can be — an observer, which is outside the graph,
    // and an effect, whose compute is where a reading is read.
    const consider = (seen: boolean, held: { readonly width: number; readonly height: number } | null) => {
      clearTimeout(quiet)
      if (latest === undefined || !seen) return reshape(false)
      const next = clampViewport(latest)
      const changed = held === null || held.width !== next.width || held.height !== next.height
      reshape(changed)
      if (!changed) return
      // One frame's worth of writes, so the resize's own settling begins as
      // the move ends.
      quiet = window.setTimeout(() => { reshape(false); setBox(next) }, SETTLE_MS)
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry === undefined) return
      latest = entry.contentRect
      consider(visible(), box())
    })
    createEffect(() => [visible(), box()] as const, ([seen, held]) => {
      // The content box, as the observer reports it: inside the border.
      if (seen && element !== undefined) latest = { width: element.clientWidth, height: element.clientHeight }
      consider(seen, held)
    }, { defer: true })
    onCleanup(() => {
      clearTimeout(quiet)
      observer.disconnect()
      element?.removeEventListener("wheel", onWheel)
    })
    return (next: HTMLDivElement) => {
      element = next
      viewer = next
      observer.observe(next)
      next.addEventListener("wheel", onWheel, { passive: false })
    }
  }

  const [holding, hold] = createSignal(false)
  const onKey = (type: "keyDown" | "keyUp") => (event: KeyboardEvent) => {
    const kept = keptByPane(event)
    if (kept === "release") {
      event.preventDefault()
      if (type === "keyDown") viewer?.blur()
      return
    }
    if (kept === "paste") return
    event.preventDefault()
    send(keyOf(type, event))
  }
  const onPaste = (event: ClipboardEvent) => {
    event.preventDefault()
    const text = event.clipboardData?.getData("text/plain") ?? ""
    if (text !== "") send({ kind: "text", text })
  }

  // THE ADDRESS BAR shows the live URL until somebody types in it — and a new
  // tab is a new box, so what was typed is derived from which tab is shown:
  // moving to another one puts the live URL back.
  const [typing, type] = createSignal<string | null>(() => {
    shown()
    return null
  })
  const navigate = () => {
    const targetId = shown()
    const url = typing()
    if (targetId === null || url === null || url.trim() === "") return
    type(null)
    void run(calls.tab.navigate({ targetId, url: addressOf(url) }))
  }

  const [confirming, confirm] = createSignal(false)

  return (
    <section class="flex h-full min-h-0 flex-col gap-2 p-3" aria-label="Browser" data-testid={TESTID.browserPage}
      data-standing={standing().kind} data-target={shown() ?? undefined} data-pid={up() ?? undefined}>
      {/* A failed start is the banner's to say: it is the standing. */}
      <Banner standing={standing()} start={() => void Effect.runPromise(Effect.ignore(calls.browser.start({}))).then(() => say(null))} />
      <Show when={up() !== null}>
        <nav class="flex flex-wrap items-center gap-1" aria-label="Browser tabs">
          <For each={props.browsing.tabs()}>{(one) => {
            const face = one.title || one.url || "New tab"
            return (
            <span class="flex max-w-[14rem] items-center gap-1 rounded border border-rule px-1.5 py-0.5 text-caption data-[active=true]:bg-ink/10"
              data-testid={TESTID.browserTab} data-target={one.id} data-active={one.id === shown() ? "true" : "false"}
              data-title={one.title}>
              {/* WHERE THE TAB GOES, which its own words only say when it has
                  none of its own. It was the anchor's `title`, read by a
                  pointer and nobody else; the tip is the pointer's copy and
                  the link's NAME is everybody else's. The name opens with the
                  words the link draws, so the two cannot come apart. */}
              <Tip text={one.url}>
                <a href={props.href(one.id)} class="min-w-0 truncate"
                  aria-label={face === one.url ? undefined : `${face}, ${one.url}`}>
                  {face}
                </a>
              </Tip>
              <button type="button" class="text-muted hover:text-ink" aria-label={`Close ${one.title || "tab"}`}
                data-testid={TESTID.browserTabClose} onClick={() => void run(calls.tab.close({ targetId: one.id }))}>×</button>
            </span>
            )
          }}</For>
          <button type="button" class={BUTTON} data-testid={TESTID.browserNewTab} aria-label="New tab"
            onClick={() => void run(Effect.map(calls.tab.open({}), ({ targetId }) => go(props.route(targetId))))}>+</button>
        </nav>
        <Show when={tab()} fallback={<p class="text-caption text-muted">
          {props.value.targetId === null ? "No tabs are open." : "This tab is no longer open."}
        </p>}>
          {(open) => (
            <>
              {/* THE KEYBOARD THIS BOX ASKS FOR. `inputmode="url"` puts the
                  slash and the `.com` key under a thumb and takes the space
                  bar's width back, and `enterkeyhint="go"` labels the return
                  key with what it does here (`onKeyDown` below: Enter
                  navigates the tab and gives the caret back). Both are
                  labels — nothing about the navigation is on them.

                  `type` stays TEXT on purpose. `type="url"` would make the
                  browser judge what is typed against its own idea of an
                  absolute URL, and `example.com` — which `addressOf` is
                  written to accept and complete — is not one; a box that
                  refuses the shortest thing somebody types would be a
                  regression bought with a validation nobody asked for.

                  An address is an IDENTIFIER, not prose, so the three
                  corrections go off: a capitalised host, an autocorrected
                  path segment or a red underline under a domain are all
                  wrong here. `spellcheck` already said so; the other two
                  were missing, which on a phone is the one that bites —
                  iOS capitalises the first letter of an empty box. */}
              <input class="w-full rounded border border-rule bg-paper px-2 py-1 font-mono text-caption" aria-label="Address"
                data-testid={TESTID.browserAddress} spellcheck="false" autocorrect="off" autocapitalize="none"
                inputmode="url" enterkeyhint="go"
                value={typing() ?? open().url}
                onFocus={(event) => { type(open().url); event.currentTarget.select() }}
                onInput={(event) => type(event.currentTarget.value)}
                onBlur={() => type(null)}
                onKeyDown={(event) => {
                  // NO `isComposing` GUARD HERE, and that is a claim about
                  // WHO DRAWS THIS BOX rather than about the key. An IME's
                  // confirming key reads `Enter`, so a handler that acts on
                  // one must either check `isComposing`/`keyCode === 229` or
                  // be certain it never sees one. This page is certain: it is
                  // registered at `app.route`, navigation's OWN slot
                  // contract, so nothing draws it unless navigation is
                  // activated — and navigation's activation is what starts
                  // `protectComposition`, the window-capture listener that
                  // stops a composing key before it reaches any handler on
                  // the page. Navigation withdrawn, this box is not on screen
                  // to be typed in. The composer, the new-file box and the
                  // property box each carry the check locally, because each
                  // of them IS drawn under owners that name navigation
                  // nowhere.
                  if (event.key === "Enter") { event.preventDefault(); navigate(); event.currentTarget.blur() }
                  if (event.key === "Escape") { type(null); event.currentTarget.blur() }
                }} />
              <div ref={watchViewer()}
                class="relative min-h-0 flex-1 overflow-hidden rounded border border-rule outline-none focus:border-ink"
                tabindex={0} aria-label="Page" data-testid={TESTID.browserViewer} data-keys={holding() ? "page" : "app"} data-sized={sized() ? "true" : "false"}
                onFocus={() => hold(true)} onBlur={() => hold(false)}
                onKeyDown={onKey("keyDown")} onKeyUp={onKey("keyUp")} onPaste={onPaste}
                onContextMenu={(event) => event.preventDefault()}>
                <Show when={frame()} fallback={<p class="p-3 text-caption text-muted">Waiting for the page…</p>}>
                  {(held) => (
                    <img ref={picture} src={held().src} alt={open().title || "The page"} draggable="false"
                      class="mx-auto block h-auto max-h-full max-w-full select-none"
                      /* The frame IS the page, and it is a NEW one several
                         times a second: an object URL over the JPEG the
                         screencast just handed us, revoked as soon as the next
                         one lands. `lazy` on this would be the pane deferring
                         the only thing it draws — and deferring a picture whose
                         URL is about to be revoked is how you get a blank where
                         a live page was. There is no `fetchpriority` to argue
                         about: a blob URL is bytes this tab already holds, so
                         there is no request to put in front of anything. The
                         decode is the real cost here and it is handed off, so a
                         frame arriving does not stall the one being drawn. */
                      loading="eager"
                      decoding="async"
                      data-testid={TESTID.browserFrame}
                      onPointerDown={(event) => {
                        const point = at(event)
                        if (point === null) return
                        event.preventDefault()
                        viewer?.focus()
                        event.currentTarget.setPointerCapture(event.pointerId)
                        send(mouseOf("mouseMoved", point, event))
                        send(mouseOf("mousePressed", point, event))
                      }}
                      onPointerUp={(event) => { const point = at(event, false); if (point !== null) send(mouseOf("mouseReleased", point, event)) }}
                      onPointerMove={onMove} />
                  )}
                </Show>
              </div>
              <p class="text-caption text-muted" aria-live="polite">
                {holding() ? "Keys go to the page. Press Esc to give them back." : "Click the page to type into it."}
              </p>
            </>
          )}
        </Show>
      </Show>
      <Show when={said()}>{(words) => <p class="text-caption text-alarm" role="status" data-testid={TESTID.browserSaid}>{words()}</p>}</Show>
      <Show when={standing().kind !== "absent"}>
        <footer class="mt-auto flex flex-wrap items-center gap-2 text-caption">
          <Show when={confirming()} fallback={
            <button type="button" class={BUTTON} data-testid={TESTID.browserForget} onClick={() => confirm(true)}>Forget sign-ins</button>
          }>
            <span>Forget every sign-in this browser holds? It stops the browser and deletes its profile.</span>
            <button type="button" class={BUTTON} data-testid={TESTID.browserForgetConfirm}
              onClick={() => { confirm(false); void run(calls.browser.forgetSignIns({}), () => say("Sign-ins forgotten.")) }}>Forget them</button>
            <button type="button" class={BUTTON} onClick={() => confirm(false)}>Keep them</button>
          </Show>
        </footer>
      </Show>
    </section>
  )
}

function Banner(props: { readonly standing: Standing; readonly start: () => void }) {
  const line = (words: string, start: boolean) => (
    <p class="flex flex-wrap items-center gap-2 rounded border border-rule bg-panel px-3 py-2 text-caption" data-testid={TESTID.browserStanding}
      data-standing={props.standing.kind}>
      <span>{words}</span>
      <Show when={start}>
        <button type="button" class={BUTTON} data-testid={TESTID.browserStart} onClick={() => props.start()}>Start</button>
      </Show>
    </p>
  )
  return (
    <>
      {(() => {
        const standing = props.standing
        switch (standing.kind) {
          case "absent": return line(standing.why, false)
          case "down": return line("The browser is not running.", true)
          case "starting": return line("Starting the browser…", false)
          case "failed": return line(`The browser stopped: ${standing.why}`, true)
          case "up": return null
        }
      })()}
    </>
  )
}
