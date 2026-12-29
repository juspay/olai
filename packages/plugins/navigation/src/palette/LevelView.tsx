import { actionHref } from "./items.ts"
import { useRouter } from "../routing.tsx"
/**
 * AN OPEN LEVEL, DRAWN — what `./Palette.tsx` puts in the list's place while a
 * level owns the box. It holds no state of its own: the level, its step and
 * its rows are `./level-owner.ts`'s, and every press is handed back.
 */
import { type Accessor, createMemo, createProjection, For, Show } from "solid-js"
import type { needlesFrom } from "@olai/format"
import { TESTID } from "olai-plugin-navigation/testids"
import { Result } from "olai-plugin-search/ui/Result.tsx"
import { fileTable } from "../pages.ts"
import { paletteCrumbs } from "../faces.ts"
import type { PaletteItem } from "./items.ts"
import type { Crumb, Live } from "./level-owner.ts"
import { type PaletteOption, underRows, type UnderRows } from "./levels.ts"
import { PALETTE_ROW } from "./row-testids.ts"
import { LIST_ROOM } from "./box.ts"
import { secondChord } from "@olai/web/client/keys.ts"

/**
 * WHICH ROWS START A SECTION — a heading per row id, kept per key.
 *
 * A row's heading depends on the row before it, so asking it of the whole
 * list from inside every row woke every row whenever the list moved. A
 * projection builds the next table instead and leaves alone every id whose
 * heading has not changed, so a filter that leaves a row's heading alone
 * leaves that row asleep.
 */
const createHeadings = (rows: Accessor<ReadonlyArray<{ readonly id: string; readonly section?: string }>>) => {
  const headings = createProjection<Record<string, string | undefined>>((all) => {
    const next = new Map<string, string | undefined>()
    let before: string | undefined
    for (const row of rows()) {
      next.set(row.id, row.section !== undefined && row.section !== before ? row.section : undefined)
      before = row.section
    }
    for (const id of Object.keys(all)) if (!next.has(id)) delete all[id]
    for (const [id, heading] of next) {
      if (heading === undefined) { if (all[id] !== undefined) delete all[id] }
      else if (all[id] !== heading) all[id] = heading
    }
  }, {})
  return (id: string) => headings[id]
}

/**
 * AN OPEN LEVEL, drawn in the list's place: a group's rows under their
 * section headings, or a value level's options as one radio group — then the
 * level's hint (a group's, or what its empty list says: `./levels.ts`'s
 * `underRows`), and a footer naming the keys (and, for a value level, the
 * submit a pointer or a finger can reach).
 */
export function LevelView(props: {
  readonly live: Live
  /** The level's own id and name — one object while it stands. */
  readonly crumb: Crumb
  readonly busy: boolean
  readonly items: ReadonlyArray<PaletteItem>
  /** Whether the box at this level holds anything but spaces. */
  readonly typed: boolean
  readonly lit: (index: number) => boolean
  /** A value level's options, or `undefined` at a group. */
  readonly options: ReadonlyArray<PaletteOption> | undefined
  /** Whether this option is the chosen one — a selector, so moving the
   *  choice wakes the two options it moves between. */
  readonly chosen: (id: string) => boolean
  readonly needles: ReturnType<typeof needlesFrom>
  readonly onHover: (index: number) => void
  readonly onSelect: (item: PaletteItem) => void
  readonly onNavigate: () => void
  readonly onOption: (option: PaletteOption) => void
  readonly onSubmit: (second?: boolean) => void
}) {
  const router = useRouter()
  const rowHeading = createHeadings(() => props.items)
  const optionHeading = createHeadings(() => props.options ?? [])
  const SectionHeading = (heading: { readonly text: string }) => (
    <p
      class="m-0 px-3 pb-0.5 pt-2 text-caption font-semibold uppercase tracking-wider text-muted"
      data-testid={TESTID.paletteSection}
      role="presentation"
    >
      {heading.text}
    </p>
  )
  const busy = () => props.busy
  /** The one line under a group's rows, read here so a level's getters are
   *  followed; held while its words stand, so typing that leaves it alone
   *  touches no text. */
  const under = createMemo<UnderRows>(() => {
    const level = props.live.level
    return level.kind === "group" ? underRows(level, props.items.length, props.typed) : undefined
  }, { name: "palette.under", equals: (a, b) => a?.kind === b?.kind && a?.text === b?.text })
  /** The level's own face, where it has one (`./levels.ts`'s `body`). */
  const body = () => props.live.level.kind === "value" ? props.live.level.body : undefined
  return (
    <div
      class="flex min-h-0 flex-1 flex-col"
      data-testid={TESTID.paletteLevel}
      data-id={props.crumb.id}
      data-kind={props.live.level.kind}
      data-busy={busy() ? "true" : "false"}
      aria-busy={busy() ? "true" : "false"}
    >
      <Show
        when={props.options}
        fallback={
          <ul
            class={`${LIST_ROOM} list-none`}
            data-testid={TESTID.paletteList}
          >
            <For
              each={props.items}
              keyed={(item) => item.id}
            >
              {(item, index) => (
                <li>
                  <Show when={rowHeading(item().id)}>{(text) => <SectionHeading text={text()} />}</Show>
                  <Result
                    table={fileTable()}
                    href={actionHref(router.routes, item().action)}
                    onNavigate={props.onNavigate}
                    label={item().label}
                    mark={item().mark}
                    from={item().from}
                    needles={props.needles}
                    hint={item().hint ?? (item().action.kind === "level" ? "›" : undefined)}
                    place={item().place}
                    props={item().props}
                    faces={paletteCrumbs()}
                    active={props.lit(index())}
                    testids={PALETTE_ROW}
                    id={item().id}
                    onHover={() => props.onHover(index())}
                    onSelect={() => props.onSelect(item())}
                  />
                </li>
              )}
            </For>
            <Show when={under()?.kind === "unmatched" ? under()?.text : undefined}>
              {(text) => <li class="px-3 py-2 text-label text-muted" data-testid={TESTID.paletteUnmatched}>{text()}</li>}
            </Show>
            <LevelHint text={under()?.kind === "hint" ? under()?.text : undefined} />
          </ul>
        }
      >
        {(options) => (
          // A LEVEL WITH A BODY AND NOTHING TO CHOOSE draws no list: an empty
          // one stood between the typed line and the body, taking the room
          // the body is given below.
          <Show when={options().length > 0 || props.live.level.hint !== undefined || body() === undefined}>
          <div
            class={LIST_ROOM}
            role="radiogroup"
            aria-label={props.crumb.label}
            data-testid={TESTID.paletteList}
          >
            <For each={options()}>
              {(option) => (
                <>
                  <Show when={optionHeading(option.id)}>{(text) => <SectionHeading text={text()} />}</Show>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={props.chosen(option.id) ? "true" : "false"}
                    class={["flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-control px-3 py-1.5 text-left text-body text-ink",
                      { "bg-ink/8": props.chosen(option.id), "hover:bg-ink/5": !props.chosen(option.id) }]}
                    data-testid={TESTID.paletteOption}
                    data-id={option.id}
                    data-chosen={props.chosen(option.id) ? "true" : "false"}
                    // Pressed, not focused: the caret stays in the box with
                    // the words it is about to send.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => props.onOption(option)}
                  >
                    <span
                      class={["size-3 shrink-0 rounded-full border-2",
                        { "border-accent bg-accent": props.chosen(option.id), "border-muted": !props.chosen(option.id) }]}
                      aria-hidden="true"
                    />
                    <span class="flex min-w-0 flex-1 flex-col">
                      <span class="truncate">{option.label}</span>
                      <Show when={option.place}>
                        {(place) => <span class="truncate text-caption text-muted">{place()}</span>}
                      </Show>
                    </span>
                    <Show when={option.hint}>
                      {(hint) => <span class="shrink-0 text-caption text-muted">{hint()}</span>}
                    </Show>
                  </button>
                </>
              )}
            </For>
            <LevelHint text={props.live.level.hint} tag="p" />
          </div>
          </Show>
        )}
      </Show>
      {/* THE LEVEL'S OWN FACE, under its options and above the footer, in this
          drawing's owner: it goes when the level does. It is handed the room
          the box has left (`./levels.ts`'s `body`), as a column that shrinks
          to it: what in it must scroll scrolls inside that room. */}
      <Show when={body()} keyed>
        {(drawn) => <div class="flex min-h-0 flex-1 flex-col">{drawn.call(props.live.level, props.live.held)}</div>}
      </Show>
      <div
        class="flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1 border-t border-rule px-4 py-2 text-caption text-muted"
        data-testid={TESTID.paletteFooter}
      >
        <Show
          when={props.options !== undefined && props.live.level.kind === "value" ? props.live.level : undefined}
          fallback={<span><kbd class="text-ink">↵</kbd> choose</span>}
        >
          {(level) => (
            <>
              <button
                type="button"
                class="cursor-pointer rounded-control bg-pill px-2 py-0.5 font-medium text-ink hover:bg-rule disabled:cursor-default disabled:opacity-60"
                data-testid={TESTID.paletteSubmit}
                disabled={busy()}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => props.onSubmit()}
              >
                {/* Both words are drawn and one is hidden: a submit going
                    out is an attribute on the button, not a new subtree. */}
                <span hidden={busy()}><kbd>↵</kbd> {level().submitLabel ?? "Submit"}</span>
                <span hidden={!busy()}>Working…</span>
              </button>
              {/* THE SECOND WAY, where the level offers one: its own button,
                  and the key that takes it, spelled for this machine — and
                  drawn only where there is such a key: a touch screen with no
                  pointer that hovers has no ⌘ or Ctrl to press. */}
              <Show when={level().second}>{(second) =>
                <button
                  type="button"
                  class="cursor-pointer rounded-control bg-pill px-2 py-0.5 font-medium text-ink hover:bg-rule disabled:cursor-default disabled:opacity-60"
                  data-testid={TESTID.paletteSubmitSecond}
                  disabled={busy()}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => props.onSubmit(true)}
                >
                  <span class="[@media(hover:none)_and_(pointer:coarse)]:hidden" data-testid={TESTID.paletteSubmitSecondKey}><kbd>{secondChord()}</kbd>{" "}</span>{second().label}
                </button>}
              </Show>
              <Show when={(props.options ?? []).length > 0}>
                <span><kbd class="text-ink">↑↓</kbd> choose</span>
              </Show>
            </>
          )}
        </Show>
        <span><kbd class="text-ink">⌫</kbd> back</span>
      </div>
    </div>
  )
}

/** A level's non-interactive line ("Type to find any node"). */
function LevelHint(props: { readonly text: string | undefined; readonly tag?: "li" | "p" }) {
  return (
    <Show when={props.text}>
      {(text) => props.tag === "p"
        ? <p class="m-0 px-3 py-2 text-label text-muted" data-testid={TESTID.paletteHint}>{text()}</p>
        : <li class="px-3 py-2 text-label text-muted" data-testid={TESTID.paletteHint}>{text()}</li>}
    </Show>
  )
}

