/**
 * The day page's way to a note that does not exist yet.
 *
 * Clicking a calendar cell never writes — every day is a link to `/d/<date>`,
 * and an empty day is the page that says so. THIS is the creation affordance
 * that used to live on a bare cell. It now crosses journal's own `note.mint`
 * procedure and hands the returned file to the shell's editor hand-off.
 *
 * The button sends the DATE and nothing else — where the vault keeps its daily
 * notes is the server's to read off the set, so the path comes back on the
 * answer and is the one thing this page cannot know in advance. A refusal
 * (two mints racing, a note arriving from another writer between frames, a
 * `/d/<anything>` that is not a day) is drawn beside the button, verbatim.
 */

import { createSignal, Show } from "solid-js"

import { useDocumentActions } from "../editing.ts"
import { Result } from "effect"
import { Refused } from "@olai/web/client/Refused.tsx"
import { Tip } from "@olai/web/client/Tip.tsx"
import { useRouter, useHere } from "olai-plugin-navigation/routing"
import { TESTID } from "../../testids.ts"
import { runAsync } from "@olai/web/client/run.ts"
import { journalWire } from "../wire.ts"

export function DayMint(props: { readonly date: string }) {
  const router = useRouter()
  const here = useHere()
  const [said, setSaid] = createSignal<string | null>(null)
  const [sending, setSending] = createSignal(false)

  const mint = async (): Promise<void> => {
    const actions = useDocumentActions()
    if (sending() || actions === undefined) return
    const date = props.date
    setSending(true)
    setSaid(null)
    try {
      const pane = router.panes()[here()]
      const started = pane?.route()
      const answer = await runAsync(journalWire().procedures.note.mint({ date }))
      if (Result.isFailure(answer)) { if (props.date === date) setSaid(answer.failure.message) }
      else if (pane !== undefined && router.panes().includes(pane) && pane.route() === started && useDocumentActions() === actions) actions.openCreated(answer.success.file, { ...router, go: route => router.goIn(pane.index(), route) })

    } finally {
      setSending(false)
    }
  }

  return (
    <Show when={useDocumentActions()}><div class="flex flex-col items-end gap-2">
      {/* The tip repeats the button's own name — what the press makes, and
          for which day — so the sentence a pointer gets is the one a reader
          who never hovers already has. */}
      <Tip text={`Create a note for ${props.date}`}>
        <button
          type="button"
          class="cursor-pointer rounded-control border border-rule bg-transparent px-2 py-0.5 text-body text-muted hover:bg-rule/60 hover:text-ink"
          data-testid={TESTID.dayMint}
          disabled={sending()}
          aria-busy={sending() ? "true" : "false"}
          aria-label={`Create a note for ${props.date}`}
          onClick={() => void mint()}
        >
          {sending() ? "Creating…" : "+ Day note"}
        </button>
      </Tip>
      <Refused said={said()} testid={TESTID.dayMintSaid} />
    </div></Show>
  )
}
