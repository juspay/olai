/**
 * Where a node sits, and the way back up.
 *
 * The CANONICAL parent chain, always — the same crumbs whether you scrolled to
 * this node, followed a permalink, or zoomed a mirror of it three files away.
 * A trail that recorded how you arrived would give one node several pages that
 * disagreed about where it lives, and a reader no way to tell which was true.
 *
 * The trail roots at the node's own outline, because a file is where a node's
 * ancestry actually stops: `parent` never crosses one. The sidebar is still
 * the way out of the file.
 *
 * The file crumb is optional, and the day view is why: a day lists nodes from
 * every outline at once and heads each group with the file they came from, so
 * repeating it above every node would be the same fact twice on one screen.
 * What is left is the ancestry alone, which is what the crumbs are for.
 */
import { TESTID } from "olai-plugin-outlines/testids"
import type { LocatedRegular } from "@olai/format"
import { For, Show } from "solid-js"

import { NodeTitle } from "./NodeTitle.tsx"
import { CrumbAside } from "./CrumbAside.tsx"
import { Link } from "olai-plugin-navigation/routing"

import { TARGET } from "@olai/ui-primitives/touch.ts"
import { atFile, atNode } from "olai-plugin-navigation/routes"

/** A crumb is a link a finger taps, so it is a target below 48rem like every
 *  other one (./touch.ts) — inline-flex rather than a block, because the trail
 *  wraps and a crumb has to keep sitting on the line with the separators
 *  between them.
 *
 *  EXPORTED, because a day page heads each group with the same kind of link to
 *  the same kind of place (./day/DayPage.tsx). Two identical strings would be
 *  two chances for one of them to stop being a target. */
import { CRUMB } from "../contracts/chrome.ts"
export { CRUMB } from "../contracts/chrome.ts"

export function Breadcrumbs(props: {
  /** The outline the trail roots at. Left out where the screen has already
   *  said which file this is. */
  readonly file?: string
  readonly trail: ReadonlyArray<LocatedRegular>
}) {
  return (
    <nav
      class="flex flex-wrap items-baseline gap-1 text-body text-muted"
      aria-label="Breadcrumbs"
      data-testid={TESTID.breadcrumbs}
    >
      <Show when={props.file}>
        {(file) => (
          <Link
            route={atFile(file())}
            class={`${CRUMB} ${CUT}`}
            testid={TESTID.crumb}
          >
            <span class="min-w-0 truncate">{file()}</span>
          </Link>
        )}
      </Show>
      {/* A KEYED `<For>`, not the default one, for the reason the tree uses it
          (./Tree.tsx): the trail comes off the wire, so drawn by reference the
          whole thing was rebuilt on every frame of the page. Keyed by the
          node's id, which is what a crumb IS — a canonical ancestry names each
          ancestor once, so the key is honest. */}
      <For each={props.trail} keyed={(crumb) => crumb.node.id}>
        {(crumb, index) => (
          // ONE UNIT: the separator travels with the crumb it leads, so the
          // trail wraps BETWEEN crumbs and a line never starts or ends with a
          // lone `›`. A crumb is the NAME of another row, and a name of another
          // row is one line cut with an ellipsis — the link is its door
          // (`long-outline-row-titles`, human ruling).
          <span class="inline-flex min-w-0 max-w-full items-center gap-1">
            {/* Between crumbs only: with no file crumb above it, the first
                ancestor has nothing to be separated from. */}
            <Show when={props.file !== undefined || index() > 0}>
              <Separator />
            </Show>
            <Link
              route={atNode(crumb().node.id)}
              class={`${CRUMB} ${CUT}`}
              testid={TESTID.crumb}
            >
              {/* links=false: already inside Link — a markdown [a](url) in the
                  title must not nest a second <a>. */}
              <span class="min-w-0 truncate">
                <NodeTitle title={crumb().node.title} from={crumb().file} links={false} />
              </span>
            </Link>
            {/* Beside the link rather than inside it: a crumb and its mark are
                two doors (the node, and the agent it belongs to), and a
                control inside an anchor is a control whose activation is also
                a navigation. */}
            <CrumbAside node={crumb().node.id} />
          </span>
        )}
      </For>
    </nav>
  )
}

/** What lets a crumb shrink below its words, so its title is cut on one line
 *  rather than wrapping inside the crumb or pushing the page sideways. */
const CUT = "min-w-0 max-w-full"

/** Punctuation, not content: a screen reader announcing "chevron" between
 *  every crumb is reading the styling out loud. */
function Separator() {
  return <span class="shrink-0" aria-hidden="true">›</span>
}
