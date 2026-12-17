import { For, Show } from "solid-js"
import { CountChip } from "@olai/ui-primitives/CountChip.tsx"
import type { RendererSlots } from "olai-plugin-ui-renderer/contract"
import { PRESSES_OPEN_THE_WINDOW } from "olai-plugin-navigation/places"
import { useMaybeRouter } from "olai-plugin-navigation/routing"
import { Thumb } from "./contracts/Thumb.tsx"
import { rooms } from "./index.ts"
import { roomMemory } from "./layout/live.ts"
import { frontOf, hrefOf, inOrder } from "./rooms.ts"
import { TESTID } from "./testids.ts"

const WORD = "flex h-[var(--height-header)] items-center gap-1 px-2 text-body font-sans text-muted hover:text-ink aria-[current=page]:text-ink aria-[current=page]:font-medium aria-[current=page]:shadow-[inset_0_-2px_0_var(--color-ink)]"

export function RoomWords(props: { readonly slots: RendererSlots }) {
  const router = useMaybeRouter()
  if (router === undefined) return null
  const all = () => props.slots.read(rooms).map((one) => one.value)
  const ordered = () => inOrder(all())
  const front = () => frontOf(all(), router.panes().map((pane) => router.routes.href(pane.route())))
  const live = (href: string) => router.routes.routeIn(href) !== null
  return (
    <nav aria-label="Main" data-testid={TESTID.rooms} {...PRESSES_OPEN_THE_WINDOW} class="flex items-stretch">
      <For each={ordered()}>{room => {
        const current = () => front()?.id === room.id
        return (
          <a
            href={hrefOf(room, front(), roomMemory(), live)}
            class={WORD}
            data-testid={TESTID.room}
            data-room={room.id}
            aria-current={current() ? "page" : undefined}
            aria-label={room.said?.() ?? room.label}
            {...(room.data?.() ?? {})}
          >
            {room.label}
            <Show when={(room.count?.() ?? 0) > 0}>
              <CountChip count={room.count!()} paint="rounded-full bg-pill px-1.5 text-caption text-muted" testid={TESTID.roomCount} />
            </Show>
          </a>
        )
      }}</For>
    </nav>
  )
}

export function RoomThumbs(props: { readonly slots: RendererSlots }) {
  const router = useMaybeRouter()
  if (router === undefined) return null
  const all = () => props.slots.read(rooms).map((one) => one.value)
  const ordered = () => inOrder(all())
  const front = () => frontOf(all(), router.panes().map((pane) => router.routes.href(pane.route())))
  const live = (href: string) => router.routes.routeIn(href) !== null
  return (
    <For each={ordered()}>{room => {
      const current = () => front()?.id === room.id
      const count = () => room.count?.() ?? 0
      const Glyph = room.Glyph
      return (
        <Thumb
          label={room.label}
          testid={TESTID.room}
          href={hrefOf(room, front(), roomMemory(), live)}
          current={current()}
          data={{ "data-room": room.id, ...(room.data?.() ?? {}) }}
          badge={<Show when={count() > 0}><span data-testid={TESTID.roomCount}>{count()}</span></Show>}
        >
          <Glyph />
        </Thumb>
      )
    }}</For>
  )
}
