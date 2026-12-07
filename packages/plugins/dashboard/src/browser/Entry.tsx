/**
 * THE `Now` DOOR in the sidebar's first entries, and its icon on the rail.
 * No count: what is waiting is the page's to say.
 */
import { RailButton } from "@olai/ui-primitives/RailButton.tsx"
import { Tip } from "@olai/web/client/Tip.tsx"
import { ENTRY_SHAPE } from "olai-plugin-layout/entry"
import { isFrontPage } from "olai-plugin-navigation/contract"
import { HOME_ROUTE } from "olai-plugin-navigation/routes"
import { Link, useRouter } from "olai-plugin-navigation/routing"

import { TESTID } from "../testids.ts"

export function NowEntry() {
  const router = useRouter()
  return (
    <div class="mb-1">
      <div class="flex items-center gap-1">
        <Link route={HOME_ROUTE} class={`${ENTRY_SHAPE} min-w-0 flex-1`} testid={TESTID.nowLink} current={isFrontPage(router.route())}>
          Now
        </Link>
      </div>
    </div>
  )
}

export function NowRail() {
  const router = useRouter()
  return (
    <Tip text="Now">
      <RailButton testid={TESTID.nowRail} label="Open Now" href={router.routes.href(HOME_ROUTE)}>
        <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
          <circle cx="8" cy="8" r="5.75" />
          <path d="M8 4.75V8l2.25 1.5" />
        </svg>
      </RailButton>
    </Tip>
  )
}
