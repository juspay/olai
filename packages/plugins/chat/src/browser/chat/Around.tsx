/**
 * WHAT A CONVERSATION'S ROWS READ FROM AROUND THEM, opened in one place for a
 * held conversation: its own memory (`./ui.tsx`: drafts, folds, previews), the
 * register of the forms still waiting on an answer (`./waiting-forms.ts`), and
 * an elapsed clock that ticks while a turn runs (`./elapsing.tsx`'s
 * `turnRunning`). Every host of the rows draws them inside this — the chat's
 * fold and page (`../agents/Fold.tsx`, `../agents/Page.tsx`) and the quick
 * send box's two turns (`../agents/say.tsx`) — so none of them assembles the
 * three by hand, and none answers "is a turn running" its own way.
 *
 * ...AND WHAT THE CONVERSATION BELONGS TO, a node or a note, off its roster
 * row: the host knows it, and the one row that names it (`./Notice.tsx`)
 * reads it here rather than being handed it through every list between.
 */
import type { AgentItem } from "@olai/format"
import type { JSX } from "@solidjs/web"
import { type Accessor, createContext, useContext } from "solid-js"

import { ElapsedProvider, turnRunning } from "./elapsing.tsx"
import type { Chat } from "./state.ts"
import { ConversationUIProvider } from "./ui.tsx"
import { createWaitingForms, WaitingFormsProvider } from "./waiting-forms.ts"

const AboutContext = createContext<Accessor<AgentItem["kind"] | undefined>>()

/** What the conversation the rows are drawn for belongs to, as its host
 *  said: `undefined` while its roster row has not arrived. */
export const useAbout = (): Accessor<AgentItem["kind"] | undefined> => useContext(AboutContext)

export function AroundRows(props: { readonly chat: Chat; readonly about: AgentItem["kind"] | undefined; readonly children: JSX.Element }) {
  return <ConversationUIProvider value={props.chat.ui}>
    <WaitingFormsProvider value={createWaitingForms()}>
      <ElapsedProvider live={turnRunning(props.chat.state())}>
        <AboutContext value={() => props.about}>
          {props.children}
        </AboutContext>
      </ElapsedProvider>
    </WaitingFormsProvider>
  </ConversationUIProvider>
}
