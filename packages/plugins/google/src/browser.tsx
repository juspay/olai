/**
 * GOOGLE'S BROWSER HALF — a plugin, the same shape as its server half.
 *
 *   - `app.header`: the Google line in the health list;
 *   - `plugins.row` (owned by `olai-plugin-plugin-inspector`): the sentence
 *     and the buttons in the row the panel draws for this plugin;
 *   - `conversation.wake` and `delivery.mark` (owned by `olai-plugin-chat`):
 *     the **Alert on new mail** switch and its mark, while Mail is on;
 *   - `tool.reply`: the story line under each call.
 *
 * This chunk is evaluated only when the roster says `google` is running, and
 * every registration below unwinds with the activation.
 */

import { createEffect, createRoot, runWithOwner, type Accessor } from "solid-js"
import { Bar, definePlugin, Slots, Wired } from "@olai/plugin-api"
import { Effect, Exit, Scope } from "effect"

// THE DECLARATIONS ONLY: the slot names below are checked against the tables
// these merge in. Registering is by name, so no value is imported.
import type {} from "olai-plugin-layout/slots"
import type {} from "olai-plugin-chat/slots"
import type {} from "olai-plugin-plugin-inspector/slots"

import { GoogleQuestions, type QuestionClient, rowNeeds } from "./browser/Questions.tsx"
import { GoogleReadout } from "./browser/Readout.tsx"
import { GoogleWake } from "./browser/Wake.tsx"
import { type GoogleClient, GoogleRow } from "./browser/Row.tsx"
import { googleSaid } from "./browser/said.ts"
import { story } from "./browser/story.tsx"
import { type Account, GOOGLE_UNCONNECTED, name, NO_QUESTIONS, NO_REFUSALS, type Question, type ServerRefusal, surface } from "./wire.ts"

export { name, surface }

interface SiblingClient {
  readonly cells: {
    readonly account: { use: () => { readonly value: Accessor<Account | undefined> } }
    readonly questions: { use: () => { readonly value: Accessor<ReadonlyArray<Question> | undefined> } }
    readonly refusals: { use: () => { readonly value: Accessor<ReadonlyArray<ServerRefusal> | undefined> } }
  }
  readonly procedures: GoogleClient["procedures"] & QuestionClient["procedures"]
}

export default definePlugin({
  name,
  needs: [Slots, Bar, Wired],
  apply: Effect.gen(function*() {
    const bar = yield* Bar
    const slots = yield* Slots
    const wired = yield* Wired
    const client = wired.client() as SiblingClient
    /** ONE ROOT for every face, disposed with this activation's scope. */
    const owned = yield* Effect.acquireRelease(
      Effect.sync(() => runWithOwner(null, () => createRoot((dispose) => {
        const account = client.cells.account.use().value
        const questions = client.cells.questions.use().value
        const refusals = client.cells.refusals.use().value
        return {
          dispose,
          account: (): Account => account() ?? GOOGLE_UNCONNECTED,
          questions: (): ReadonlyArray<Question> => questions() ?? NO_QUESTIONS,
          refusals: (): ReadonlyArray<ServerRefusal> => refusals() ?? NO_REFUSALS,
        }
      }))),
      (held) => Effect.sync(held.dispose),
    )

    yield* slots.register("app.header", {
      place: "cluster",
      body: () => <GoogleReadout app={bar} account={owned.account} questions={owned.questions} refusals={owned.refusals} client={client} />,
      status: () => googleSaid(owned.account(), owned.questions(), owned.refusals()),
    })

    /** A CONVERSATION'S **Alert on new mail** switch — hung only while Mail is
     *  switched on, which is when the server runs the alert. Each time Mail
     *  comes on it is hung in a scope of its own, closed when it goes off
     *  (nobody waits there) and, waited for, inside this activation's own
     *  shutdown. */
    const alertFaces = slots.register("conversation.wake", (context) => <GoogleWake {...context} />)
    const hung = { scope: undefined as Scope.Closeable | undefined }
    const taken = (): Effect.Effect<void> => {
      const scope = hung.scope
      hung.scope = undefined
      return scope === undefined ? Effect.void : Scope.close(scope, Exit.void)
    }
    // After the watch below is disposed (finalizers run in reverse), so nothing hangs them again.
    yield* Effect.addFinalizer(taken)
    yield* Effect.acquireRelease(
      Effect.sync(() => runWithOwner(null, () => createRoot((dispose) => {
        createEffect(() => owned.account().services.includes("mail"), (on) => {
          if (!on) {
            Effect.runFork(taken())
            return
          }
          if (hung.scope !== undefined) return
          const scope = Effect.runSync(Scope.make())
          hung.scope = scope
          Effect.runFork(Scope.provide(scope)(alertFaces))
        })
        return dispose
      }))),
      (dispose) => Effect.sync(dispose),
    )

    /** THE MARK beside every message this plugin delivers into a conversation:
     *  the mail alert's digest, and the word that the person answered Google. */
    yield* slots.register("delivery.mark", () => <span class="font-semibold" aria-label="Google">G</span>)

    /** THE STORY LINE under each call of this plugin's tools in a conversation. */
    yield* slots.register("tool.reply", { fileOf: () => null, story: story(owned.questions, client) })

    /** THE ROW'S OWN FACE: filed under **Needs attention**, in its own few
     *  words, while a press of Connect is what the account needs, Google
     *  refuses a service, or a question of Google's waits for an answer. */
    yield* slots.register("plugins.row", {
      needs: () => rowNeeds(owned.account(), owned.refusals(), owned.questions()),
      body: () => (
        <div class="flex flex-col gap-2">
          <GoogleRow account={owned.account} refusals={owned.refusals} client={client} />
          <GoogleQuestions questions={owned.questions} client={client} />
        </div>
      ),
    })
  }),
})
