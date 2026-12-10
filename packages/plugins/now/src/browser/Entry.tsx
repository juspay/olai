/**
 * THE `Now` DOOR in the sidebar's first entries, its icon on the rail, and its
 * button in a phone's bottom bar.
 *
 * The row carries what another plugin hangs on it through `now.entry-mark`
 * (`../index.ts`): the word's ink, a chip, a control beside the row and a body
 * under it. Now draws the row with whatever the seat hands it and knows nothing
 * of what it means. The body is put away while Now is in front, and comes back
 * on leaving. With nobody in the seat it is the plain word.
 */
import { RailButton } from "@olai/ui-primitives/RailButton.tsx"
import { Tip } from "@olai/web/client/Tip.tsx"
import { Dynamic } from "@solidjs/web"
import { ENTRY_INK, ENTRY_SHAPE } from "olai-plugin-layout/entry"
import { Thumb } from "olai-plugin-layout/thumb"
import { isFrontPage } from "olai-plugin-navigation/contract"
import { HOME_ROUTE, type Route } from "olai-plugin-navigation/routes"
import { Link, useRouter } from "olai-plugin-navigation/routing"
import { Show } from "solid-js"

import type { EntryMark } from "../index.ts"
import { nowRoute } from "../route.ts"
import { TESTID } from "../testids.ts"

/** Whether a route is Now: the front page, or Now's own address. */
export const isNow = (route: Route): boolean => isFrontPage(route) || nowRoute.value(route) !== null

export function NowEntry(props: { readonly mark: () => EntryMark | undefined }) {
  const router = useRouter()
  const current = () => isNow(router.route())
  return (
    <div class="mb-1" data-testid={TESTID.nowEntry} {...(props.mark()?.data() ?? {})}>
      <div class="flex items-center gap-1">
        <Link
          route={HOME_ROUTE}
          class={`${ENTRY_SHAPE} ${props.mark()?.ink() || ENTRY_INK} min-w-0 flex-1`}
          testid={TESTID.nowLink}
          current={current()}
          {...(props.mark()?.said() === undefined ? {} : { label: props.mark()!.said()!, tip: props.mark()!.said()! })}
        >
          <span data-testid={TESTID.nowWord}>Now</span>
          <Show when={props.mark()}>{(mark) => <Dynamic component={mark().Chip} />}</Show>
        </Link>
        <Show when={!current() ? props.mark() : undefined}>{(mark) => <Dynamic component={mark().Fold} />}</Show>
      </div>
      <Show when={!current() ? props.mark() : undefined}>{(mark) => <Dynamic component={mark().Body} />}</Show>
    </div>
  )
}

export function NowRail(props: { readonly mark: () => EntryMark | undefined }) {
  const router = useRouter()
  const said = () => props.mark()?.said() ?? "Now"
  return (
    <Tip text={said()}>
      <RailButton testid={TESTID.nowRail} label={props.mark()?.said() ?? "Open Now"} href={router.routes.href(HOME_ROUTE)} data={props.mark()?.data() ?? {}}>
        <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
          <circle cx="8" cy="8" r="5.75" />
          <path d="M8 4.75V8l2.25 1.5" />
        </svg>
        <Show when={(props.mark()?.dot() ?? "") !== ""}>
          <span class={`absolute right-1 top-1 size-2 rounded-full ${props.mark()?.dot()}`} aria-hidden="true" />
        </Show>
      </RailButton>
    </Tip>
  )
}

/** THE PHONE'S `Now` BUTTON, with the seat's count on it. */
export function NowThumb(props: { readonly mark: () => EntryMark | undefined }) {
  const router = useRouter()
  return (
    <Thumb
      label="Now"
      testid={TESTID.nowThumb}
      href={router.routes.href(HOME_ROUTE)}
      current={isNow(router.route())}
      data={props.mark()?.data() ?? {}}
      badge={<Show when={(props.mark()?.count() ?? 0) > 0}>{props.mark()?.count()}</Show>}
    >
      <svg viewBox="0 0 16 16" class="size-5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
        <circle cx="8" cy="8" r="5.75" />
        <path d="M8 4.75V8l2.25 1.5" />
      </svg>
    </Thumb>
  )
}
