/**
 * The Trash's one destructive verb, and the question in front of it.
 *
 * **WHY IT IS A COMPONENT OF ITS OWN.** It is three states of one control —
 * offered, asking, working — plus a line for what the write said, and it hangs
 * off the PAGE rather than off a row. Folding that into `./TrashPage.tsx` would
 * have put a small state machine in the middle of a file whose whole subject is
 * drawing a pile, and this app's rule is folder hierarchy over monoliths.
 * The three states, and the rule that an armed question does not
 * outlive its subject, are NOT this file's either — they are
 * `../confirming.ts`'s, shared with `../select/SelectionBar.tsx`, which is
 * where that rule was found as a bug. What is left here is the layout and the
 * write, which is the division `../saying.ts` already keeps for the line
 * underneath.
 *
 * **THE COUNT IS THE POINT**, and it is not this file's arithmetic: it arrives
 * on the trash page's own reading, counted over the SET where the records are
 * (`@olai/format`'s `page.ts`, the trash arm's `records`), and the prop's own
 * docstring below carries the argument for why the rows on screen are not an
 * answer. It was `./counting.ts` over the tab's copy of the vault until PR 10
 * of `https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/vault-in-browser.md`; the rule did not move, the set
 * did. What this component owns is only WHEN to ask — which is every frame the
 * reading moves on, so a pile that arrives while somebody is reading the
 * question puts the question away rather than silently re-wording it.
 *
 * **THE VERB IS NOT DRAWN OVER AN EMPTY TRASH**, and it is not taken away by a
 * filter either — those are the same rule read twice. Whether there is anything
 * to delete is a fact about the archives; whether a query matched any of it is
 * a fact about the query, and the page already keeps that division for its
 * "The Trash is empty." sentence (`./TrashPage.tsx`).
 *
 * **WHAT IT SENDS IS ONE EDIT**, and the fields it adds are the two a confirm
 * makes honest: the count it showed (`was`), and — after a refusal — the
 * `force` that answers it. Which file is the trash, and whether it holds
 * anything, is read where the write is judged (`@olai/server`'s `edit.ts`), so
 * this control cannot empty a stale list. The refusal — a record outside still
 * pointing in, a trash that would not parse — comes back in the ops layer's
 * own words and lands in the line below, verbatim, like every other refusal a
 * person meets in this app. The one refusal with an answer of its own draws
 * **Empty anyway** beside the control: it says the links may go with the rows,
 * and the ops layer retires them in the same write.
 */
import { TESTID } from "olai-plugin-trash/testids"
import { createEffect,createSignal,Match,Show,Switch } from "solid-js"

import { createConfirming } from "@olai/web/client/confirming.ts"
import { ALARM_PILL,QUIET_PILL } from "@olai/web/client/pill.ts"
import { SaidLine } from "@olai/web/client/SaidLine.tsx"
import { createSaying } from "@olai/web/client/saying.ts"

import { applying } from "./writes.ts"
import { useTrashUndo as useUndo } from "./history.ts"
import { emptyQuestion } from "./question.ts"

export function EmptyTrash(props: {
  /**
   * How many RECORDS emptying would delete, across every archive the directory
   * holds — the trash page's own reading (`@olai/format`'s `page.ts`).
   *
   * COUNTED IN THE SET and not over the rows, which is the whole reason it is a
   * number rather than something this component works out: the filter box
   * narrows this page like any other, and a mirror inside an archive draws the
   * children of a live outline's node that emptying does not touch. Either one
   * alone would make a count read off the page an understatement. It was the
   * browser's own walk of its copy of the directory until PR 10 of
   * `https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/vault-in-browser.md`; the rule did not move, the set
   * did.
   *
   * Zero is what takes the control off the page entirely.
   */
  readonly going: number
}) {
  const undo = useUndo()
  const { said, say } = createSaying()

  const going = () => props.going

  /** The question, and the rule that it does not outlive what it is about
   *  (`../confirming.ts`, which is where that trap is written down). The
   *  SUBJECT here is the count: a confirm armed against five rows and left
   *  standing while another tab — or the agent — archives a sixth is a person
   *  agreeing to a sentence that has stopped being true. */
  const confirm = createConfirming(going)

  /** THE COUNT THE LAST ATTEMPT CARRIED, when it was refused — the sentence
   *  somebody read, kept so the force that answers it can carry the very same
   *  number. It is not the line's lifetime: the sentence says WHY in the ops
   *  layer's words, and this says the page heard it and has something to add. */
  const [refused, setRefused] = createSignal<number | undefined>(undefined)

  // The offer is about a sentence somebody read. A trash that moved under it
  // is a different answer, so the offer goes with the question — the same rule
  // `../confirming.ts` keeps, asked of the thing this one is about.
  createEffect(
    () => going(),
    () => {
      setRefused(undefined)
    },
    { defer: true, name: "trash.force.disarm" },
  )

  const empty = async (was: number, force: boolean) => {
    confirm.begin()
    setRefused(undefined)
    // THE COUNT TRAVELS WITH THE WRITE, forced or not — `force` answers the
    // pointer guard and nothing else, and a trash that moved under the
    // question is still a trash nobody agreed to this number of. The FORCED
    // press sends the count the refused sentence named ({@link refused}),
    // never a newer reading: the guard it bypasses must not also swallow the
    // one about the number.
    //
    // The answer is handed straight through: a refusal is the ops layer's own
    // sentence and a landed write may have a nudge, and `say` reads
    // `undefined` as "nothing to report" rather than as a sentence.
    const answer = await applying(
      { verb: "emptyTrash", was, ...(force ? { force: true } : {}) },
      undo().record,
    )
    confirm.done()
    setRefused(
      !force && answer?.tone === "alarm" && going() === was ? was : undefined,
    )
    say(answer)
  }

  return (
    <>
      <Show when={going() > 0}>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <Switch>
            <Match when={confirm.where() === "asking"}>
              <p
                class="m-0 flex-1 text-body text-ink"
                data-testid={TESTID.trashEmptyConfirm}
              >
                {emptyQuestion(going())}
              </p>
              {/* The ALARM half — the one that does the thing — and the quiet
                  one beside it is the way out, which is the pairing every
                  confirm in this app wears (`../pill.ts`). */}
              <button
                type="button"
                class={`${ALARM_PILL} cursor-pointer`}
                data-testid={TESTID.trashEmptyVerb}
                onClick={() => void empty(going(), false)}
              >
                Empty trash
              </button>
              <button
                type="button"
                class={`${QUIET_PILL} cursor-pointer`}
                data-testid={TESTID.trashEmptyCancel}
                onClick={() => confirm.drop()}
              >
                Cancel
              </button>
            </Match>
            {/* Offered, and — while the write is in flight — the same pill,
                inert. Drawn rather than taken away, because a control that
                vanished under the hand that pressed it reads as a page that
                lost the gesture. */}
            <Match when={true}>
              <button
                type="button"
                class={`${QUIET_PILL} cursor-pointer`}
                data-testid={TESTID.trashEmptyVerb}
                disabled={confirm.where() === "working"}
                onClick={() => {
                  setRefused(undefined)
                  confirm.ask()
                }}
              >
                Empty trash
              </button>
            </Match>
          </Switch>
          {/* AFTER A REFUSAL, the page offers the one answer a person can give
              to the guard the ops layer just named: the alarm names every
              record still pointing in, and this says the links may go. It
              carries the count the REFUSED attempt carried, never a newer
              reading, so a forced press cannot widen the delete; and a refusal
              force cannot answer — a file that will not parse, a count that
              moved — simply comes back, in the same words. What the force does
              is narrow: the deleted rows' pointers go, and every other field
              of every outside row stays. */}
          <Show when={refused() !== undefined}>
            <button
              type="button"
              class={`${ALARM_PILL} cursor-pointer`}
              data-testid={TESTID.trashEmptyForce}
              onClick={() => {
                const was = refused()
                if (was !== undefined) void empty(was, true)
              }}
            >
              Empty anyway
            </button>
          </Show>
        </div>
      </Show>
      {/* OUTSIDE the `Show` above, and that is the bug this placement fixes
          rather than a stray brace: the write that SUCCEEDS takes the count to
          zero, so a line nested under the control would be unmounted by the
          very write it is reporting on. A refusal leaves the count where it was
          and would have survived — which is exactly the asymmetry that hides a
          missing message until the day something has one to say. */}
      <Show when={said()}>
        {(line) => (
          <SaidLine
            said={line()}
            class="m-0 mt-2 text-body"
            testid={TESTID.trashPageSaid}
          />
        )}
      </Show>
    </>
  )
}
