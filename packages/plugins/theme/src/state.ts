/** Fresh preference signals and observers belong to each provider activation.
 * Stored choices outlive the provider; DOM writes and listeners do not. */
import { Effect } from "effect"
import { createSignal } from "solid-js"
import { DEFAULT_TYPEFACE, FONT_ATTRIBUTE, FONT_STORAGE_KEY, typefaceNamed } from "@olai/fonts"
import { readPreference, type Valued, watchPreference, writePreference } from "@olai/web/client/preference.ts"
import { createChrome } from "./chrome.ts"
import { defaultPaletteFor, SCHEME_STORAGE_KEY, THEME_ATTRIBUTE, THEME_STORAGE_KEY, paletteNamed } from "@olai/appearance/palettes.ts"
import { DEFAULT_TYPE_SIZE, SIZE_ATTRIBUTE, SIZE_STORAGE_KEY, sizeNamed } from "@olai/appearance/sizes.ts"
import type { Appearance, Choice, ThemeChoice } from "./index.ts"

/** The media query this provider asks the OS's polarity of. */
const DARK_SCHEME = "(prefers-color-scheme: dark)"

const choice = <T extends { readonly name: string }>(config: {
  readonly attribute: string
  readonly key: string
  /** What the page is in when nothing is picked — an accessor, because for
   *  the theme that answer is the OS's and moves. */
  readonly fallback: () => Valued<T>
  readonly named: (name: string) => T | undefined
  /** Called with the value IN FORCE and, separately, with the pick behind it
   *  — `undefined` when that value is the fallback. Two arguments because one
   *  reader (the browser chrome) has a question the resolved palette cannot
   *  answer: whether to pin the canvas or hand it back to the OS. */
  readonly shown?: (value: T, selected: T | undefined) => void
}) => Effect.gen(function*() {
  const root = document.documentElement
  yield* Effect.acquireRelease(Effect.sync(() => root.getAttribute(config.attribute)), (previous) => Effect.sync(() => {
    if (previous === null) root.removeAttribute(config.attribute)
    else root.setAttribute(config.attribute, previous)
  }))
  const [current, setCurrent] = createSignal<T>(config.fallback())
  const [picked, setPicked] = createSignal<T | undefined>(undefined)
  const show = (selected: T | undefined) => {
    if (selected === undefined) root.removeAttribute(config.attribute)
    else root.setAttribute(config.attribute, selected.name)
    const value = selected ?? config.fallback()
    setPicked(() => selected)
    setCurrent(() => value)
    config.shown?.(value, selected)
  }
  const stored = readPreference(config.key)
  const selected = stored === null ? undefined : config.named(stored)
  if (stored !== null && selected === undefined) writePreference(config.key, null)
  show(selected)
  yield* Effect.acquireRelease(Effect.sync(() => watchPreference(config.key, (value) => {
    if (value === null) show(undefined)
    else {
      const next = config.named(value)
      if (next !== undefined) show(next)
    }
  })), (stop) => Effect.sync(stop))
  let active = true
  yield* Effect.addFinalizer(() => Effect.sync(() => { active = false }))
  const check = () => {
    if (!active) throw new Error("The appearance provider is no longer active")
  }
  return {
    current,
    picked,
    pick: (value: T) => {
      check()
      const selected = config.named(value.name)
      if (selected === undefined) throw new Error(`Unknown appearance choice: ${value.name}`)
      show(selected)
      writePreference(config.key, selected.name)
    },
    /** Forget the pick: the attribute comes off and the fallback answers. */
    clear: () => {
      check()
      show(undefined)
      writePreference(config.key, null)
    },
    /** Re-answer from the same pick — for when the FALLBACK moved under an
     *  unpicked page (the OS flipped its scheme). */
    refresh: () => {
      if (picked() === undefined) show(undefined)
    },
  }
})

/** The OS's polarity, as a MEASUREMENT this activation owns: a plain value
 *  beside the media query, not a signal. It is read from outside the graph
 *  and asked only imperatively — by the fallback, as a theme is shown — and
 *  a signal answers the value it was written with only after a flush, so the
 *  listeners below (which run in the same frame as the write) resolved the
 *  palette the page had just left: an unpicked page flipped to dark went on
 *  naming Chalk, and painted the browser chrome in it. A runtime with no
 *  `matchMedia` (a unit test's doubles) is read as light and never moves. */
const osScheme = Effect.acquireRelease(Effect.sync(() => {
  const query = typeof matchMedia === "function" ? matchMedia(DARK_SCHEME) : undefined
  let dark = query?.matches ?? false
  const listeners = new Set<() => void>()
  const onChange = (event: MediaQueryListEvent) => {
    dark = event.matches
    for (const listener of listeners) listener()
  }
  query?.addEventListener("change", onChange)
  return {
    dark: () => dark,
    onChange: (listener: () => void) => { listeners.add(listener) },
    stop: () => { query?.removeEventListener("change", onChange); listeners.clear() },
  }
}), (owned) => Effect.sync(owned.stop))

export const createAppearance = Effect.gen(function*() {
  const chrome = yield* Effect.acquireRelease(Effect.sync(createChrome), (owned) => Effect.sync(owned.close))
  const os = yield* osScheme
  const themeChoice = yield* choice({
    attribute: THEME_ATTRIBUTE,
    key: THEME_STORAGE_KEY,
    fallback: () => defaultPaletteFor(os.dark() ? "dark" : "light"),
    named: paletteNamed,
    // Every showing of a theme writes BOTH halves of what the next load's
    // shell needs: the paper, into every `theme-color` meta the shell ships;
    // and the polarity, into the canvas meta and beside the pick in storage
    // (@olai/appearance/palettes.ts says why that word is stored rather than
    // looked up). Written here rather than in `pick` so the three ways a
    // theme changes — a chip here, a chip in ANOTHER TAB arriving as a
    // storage event, a pick restored on boot — all leave the same two
    // records, and a browser carrying an older olai's storage is repaired by
    // the next load rather than by a migration.
    shown: (palette, selected) => {
      chrome.paint(palette)
      chrome.scheme(selected?.scheme)
      writePreference(SCHEME_STORAGE_KEY, selected?.scheme ?? null)
    },
  })
  // The OS flipping is a change to the FALLBACK, which only an unpicked page
  // reads: re-answer so the chrome (the status bar, the tab's mark) follows.
  os.onChange(themeChoice.refresh)
  const theme: ThemeChoice = {
    current: themeChoice.current,
    pick: themeChoice.pick,
    following: () => themeChoice.picked() === undefined,
    follow: themeChoice.clear,
  }
  const fontChoice = yield* choice({ attribute: FONT_ATTRIBUTE, key: FONT_STORAGE_KEY, fallback: () => DEFAULT_TYPEFACE, named: typefaceNamed })
  const sizeChoice = yield* choice({ attribute: SIZE_ATTRIBUTE, key: SIZE_STORAGE_KEY, fallback: () => DEFAULT_TYPE_SIZE, named: sizeNamed })
  const font: Choice<typeof DEFAULT_TYPEFACE> = { current: fontChoice.current, pick: fontChoice.pick }
  const size: Choice<typeof DEFAULT_TYPE_SIZE> = { current: sizeChoice.current, pick: sizeChoice.pick }
  return { theme, font, size, chrome } satisfies Appearance
})
