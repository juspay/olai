/** Sidebar owns its container and child regions. Feature entries acquire and
 * withdraw independently; no notebook tree or reading belongs to this plugin. */
import { TESTID } from "olai-plugin-sidebar/testids"
import { TARGET_BOX } from "@olai/ui-primitives/touch.ts"
import { LAYER,WITHIN } from "@olai/web/client/layer.ts"
import { Tip } from "@olai/web/client/Tip.tsx"
import { COLUMN } from "olai-plugin-layout/entry"
import { PRESSES_GO_TO_PLACES } from "olai-plugin-navigation/places"
import { PluginEntries,PluginSections } from "./Seats.tsx"

import { setSidebarOpen } from "./shell.ts"
import { children, For, Show } from "solid-js"
import { regions,type SidebarRegionProps } from "./contract.ts"

function Regions(props: { at: string; props: SidebarRegionProps }) {
  return <For each={props.props.slots.read(regions).filter(({ value }) => value.at === props.at)}>{({ value }) => <value.Body {...props.props} />}</For>
}
export function Sidebar(props: SidebarRegionProps) {
  const foot = children(() => props.foot)
  return (
    <>
      {/* Mobile scrim: under the header so app chrome stays tappable (#101). */}
      <Show when={props.open}>
        <button
          type="button"
          class={`fixed inset-x-0 bottom-0 top-[var(--height-header)] ${LAYER.page} bg-ink/40 md:hidden`}
          data-testid={TESTID.sidebarScrim}
          aria-label="Close sidebar"
          onClick={() => props.onClose()}
        />
      </Show>

      <nav
        class={[
          // Mobile closed: `hidden` (off-screen translate still counts as
          // visible to Playwright). Mobile open: FIXED under the header —
          // never also `relative` (that utility wins the cascade and demotes
          // the drawer into flow offsets). Desktop: a STICKY column, pinned
          // under the header (see the note above).
          { "flex": props.open, "hidden": !props.open },
          `${LAYER.chrome} ${COLUMN} olai-frame flex-col border-r border-rule`,
          // Wide enough that the month's 7 day cells still hit 44×44.
          "fixed bottom-0 left-0 top-[var(--height-header)] w-[min(22rem,92vw)]",
          // `top-` above is BOTH positions' offset — the drawer's inset and
          // this column's sticky threshold are the same seam, so they read the
          // same token. `bottom`/`left` are the drawer's alone and must not
          // survive here: an inset on a sticky box is a constraint against the
          // scrollport, not a place to sit.
          "md:sticky md:bottom-auto md:left-auto md:flex",
          "md:h-[calc(100dvh-var(--height-header))] md:w-full md:translate-x-0",
        ]}
        data-testid={TESTID.sidebar}
        // EVERY PRESS IN THE SIDEBAR GOES TO A PLACE: the column says so once,
        // on its own container, with navigation's mark
        // (`olai-plugin-navigation/places`), and navigation reads it off the
        // pressed link. A region another plugin puts here — today's or a later
        // one — is covered without that plugin doing anything, and nothing in
        // here names the plugin that keeps the tabs. The folded strip says the
        // same (`./Rail.tsx`).
        {...PRESSES_GO_TO_PLACES}
        data-open={props.open ? "true" : "false"}
      >
        {/* Desktop: collapse sits at the bottom of the column so it cannot
            cover the calendar's month-step chevrons (top-right of the body). */}
        <Tip text="Collapse sidebar">
          <button
            type="button"
            class={`absolute bottom-2 right-2 ${WITHIN.raised} hidden ${TARGET_BOX} items-center justify-center rounded-control text-muted hover:bg-ink/5 hover:text-ink md:inline-flex md:min-h-7 md:min-w-7`}
            data-testid={TESTID.sidebarCollapse}
            aria-label="Collapse sidebar"
            onClick={() => setSidebarOpen(false)}
          >
            <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true" fill="currentColor">
              <path d="M9.78 3.22a.75.75 0 0 1 0 1.06L6.56 8l3.22 3.72a.75.75 0 1 1-1.06 1.06l-4-4a.75.75 0 0 1 0-1.06l4-4a.75.75 0 0 1 1.06 0z" />
            </svg>
          </button>
        </Tip>
        <div class="hidden md:contents">
          <props.Resize />
        </div>

        <div
          class="olai-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3 pt-2"
          data-testid={TESTID.sidebarBody}
          // Any navigation (day, outline, document) bubbles here and puts the
          // mobile drawer away. Folder folds stop propagation so a reader can
          // open several without reopening the drawer each time.
          onClick={() => props.onClose()}
        >
          <PluginEntries place="top" />
          <Regions at="primary" props={props} />
          {/* WHAT THE PLUGINS HANG ABOVE THE FILES, in the bundle's order. A
              row reading *needs you* is the same kind of fact as the agenda's
              alarm and the inbox's count, and the shelf's own 2026-08-19 ruling
              is exactly about what may NOT come ahead of those, which is why
              the seat is HERE rather than at the foot. A section draws nothing
              at all where its plugin has nothing to say, so the column's budget
              is untouched where a feature is unused (`./Seats.tsx`). */}
          <PluginSections place="top" />
          <PluginEntries place="bottom" />

          <Regions at="shelf" props={props} />
          <Regions at="files" props={props} />
          {/* ...AND BELOW THEM, what a reader goes to on purpose rather than
              what needs them now: the directory's own plugins. The column
              reads where to go, what needs you (the chats among them), your
              things, then plugins. */}
          <PluginSections place="bottom" />
        </div>
        {/* THE FOOT: entries placed `foot` (Trash), pinned under the scrolling
            list so they stay in view however long it runs — above the drawer's
            own foot on a phone, and beside the collapse button on a desktop,
            which is what the right padding leaves room for. Drawn by the
            placement word the entry declared, never by who contributed it; an
            empty foot (the trash row off) takes no room. */}
        <div
          class="shrink-0 px-2 pb-2 pt-1 empty:hidden md:pr-11"
          data-testid={TESTID.sidebarFoot}
          onClick={() => props.onClose()}
        >
          <PluginEntries place="foot" />
        </div>
        <Show when={foot()}>
          {(foot) => (
            <div class="shrink-0 border-t border-rule p-2">
              {foot()}
            </div>
          )}
        </Show>
      </nav>
    </>
  )
}
