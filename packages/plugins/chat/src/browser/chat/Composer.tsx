import { insertAt, type Insertion } from "./insertion.ts"
/**
 * The input row: type, send, cancel.
 *
 * Three behaviours, and each of them is here because the panel is unusable
 * without it:
 *
 *   - **Enter sends, Shift+Enter is a newline.** A prompt is usually one line
 *     and occasionally several, and the common case should not need a button.
 *     ON A THUMB DEVICE Return is the newline and **Send** sends: a phone's
 *     keyboard has no Shift beside its Return.
 *   - **Alt+Enter INTERRUPTS**, and it is the only way to. A plain send goes to
 *     the agent at once and waits its turn there, which is what it does whether
 *     the agent is idle or three minutes into something; the modifier asks for
 *     the words to go INTO the turn in flight instead. Words put into a turn
 *     change what that turn does, so it is the modifier rather than the
 *     default — interruption is always on purpose.
 *     The same gesture is a button beside `send`, because a chord is no gesture
 *     at all on a phone.
 *   - **Cancel appears BESIDE send while a turn is running**, rather than
 *     replacing it. Replacing it was right while a mid-turn send was refused:
 *     there was one action available and one place to look for it. Now that a
 *     mid-turn message is delivered like every other, sending and stopping are
 *     two things a person can genuinely want at the same moment — and they want
 *     opposite things, which is exactly why both have to be on screen. The
 *     button says `send` throughout: it used to say `queue` while a turn ran,
 *     back when the panel really did hold the message.
 *   - **a question the agent asked is said HERE too**, not only where the form
 *     is. Nothing times out a blocked turn, so a form that has scrolled out of
 *     sight looks exactly like an agent that is thinking — and this row is
 *     where a person's attention already is, because it is where they were
 *     about to type.
 *   - **a file can be pasted, dropped, picked, or SHOT.** Five doors, one
 *     path: `attach` sends the bytes to the conversation's tmp directory and
 *     answers with a path, which rides the next `send`. All five ship together
 *     because they are the same function behind different listeners — paste is
 *     the desktop gesture, drop is the one for a file already on screen, and
 *     the last three are the doors a phone has, since a phone has no Ctrl+V: the
 *     library picker, and photo/video doors whose inputs carry `capture` — the
 *     spelling a phone's browser answers by opening the camera itself. Each capture
 *     door is drawn only where a finger is the pointer ({@link ./camera.ts}):
 *     anywhere a mouse is, the attribute is ignored and the same button would
 *     open a file dialog, which is a control lying about what it does — so
 *     there the `+` is alone, exactly as reachable as it always was.
 *     Attaching does NOT send: the file sits in a strip above the box, where
 *     it can be removed or typed at, because "what is wrong here" needs the
 *     file and the question together. What that makes of a camera invocation
 *     is the multi-shot flow: one shot is ONE photo, so shoot → chip → shoot
 *     again is how several photos come to ride one send. Three of the four
 *     listen HERE; the drop is caught by the panel around this row
 *     ({@link ./DropTarget.tsx}), because a file dragged at a conversation is
 *     aimed at the conversation. What all four land in is one owner above both
 *     ({@link ./holding.ts}).
 *
 *     Paste, drop and the roll take the same kinds, and the roll's `accept`
 *     is spelled from the gate's own list to keep that true: a dialog that
 *     greys out a PDF the drop would have taken is the one half-truth a
 *     person meets without any refusal to explain it. The CAMERA's `accept`
 *     is the one deliberate exception — `image/*`, argued where the door is
 *     drawn: a lens makes only pictures, and what its kind misses of the
 *     gate's list, the gate itself answers by name on the refusal line.
 *   - **a message can be ABOUT a node**, and there are two doors onto that.
 *     "Ask agent" on a row arms this box with that node ({@link ./armed.ts}),
 *     and it sits in a chip above the input until it is sent or taken off — the
 *     attachment strip's arrangement, because it is the attachment strip's
 *     claim: this went with the message. Typing `@` and taking a node row is
 *     the other, and it adds the WORD to the sentence as well as the chip
 *     (below). What is armed either way is an ID; what the chip reads is the
 *     title, out of the live set; what rides the send is the id again, and the
 *     SERVER says what the node is. So a row armed, renamed and then sent
 *     reaches the agent under the name it has now, and a row armed and then
 *     DELETED refuses the send rather than sending a question with no subject.
 *   - **`/` opens the agent's own commands**, and so does the button beside
 *     the input, which shows the WHOLE list. Typing filters; the button is for
 *     when you do not know what to type, which is most of the time you want a
 *     command list at all. It is drawn only when there are commands — a button
 *     that opens nothing is a button that lies. The list comes from the agent
 *     (the `commands` frame), so it is whatever that agent actually offers
 *     rather than a list olai maintains. Accepting one only writes `/name ` —
 *     sending is what invokes it, exactly as typing it would.
 *   - **`@` opens what the directory holds under that word** — its files and
 *     its nodes, in one list of eight ({@link ./naming.ts}) — and taking a row
 *     writes `@the/path ` or `@the-id ` into the sentence. It is the same
 *     gesture as the slash list and draws the same box
 *     ({@link ./CompletionMenu.tsx}); what differs is where the rows come from
 *     (the key sets this tab already holds, and — since `search-server-side` —
 *     the server's own search for the nodes) and that the span it replaces is a
 *     WORD inside the message rather than the whole line
 *     ({@link ./completion.ts}).
 *
 *     What it writes is TEXT, and deliberately not an attachment. The `+`
 *     button's files are copies in a temp directory that the agent is handed
 *     the path of (`olai-plugin-chat`'s attachments) — the right arrangement for a
 *     screenshot on the clipboard, which is nowhere until something puts it
 *     somewhere, and the wrong one for a file that is already in the directory
 *     the agent is working in: a copy stops being true the moment anything
 *     writes, and this one would be a copy of a file the agent can read where
 *     it lives. So the path rides the message as the word it is, and the
 *     conversation reads the way it was typed.
 *
 *     A NODE'S WORD IS ITS ID, and taking one arms the node beside writing it.
 *     The two halves carry different facts and neither is a copy of the other:
 *     the word says WHERE in the sentence the node is meant — `compare @a with
 *     @b` is unsayable by two chips — and the arming is what makes the id
 *     resolvable, since the server answers it against the live set and puts the
 *     title, the `file:line` and the ancestors under the message. A title
 *     written into the sentence instead would be a copy that goes stale, and
 *     one with no end inside a sentence: titles are prose and are not unique.
 *
 *     THE WORDS ARE THE LAST WORD. What this message is about is the nodes
 *     taken off the list that the draft STILL NAMES ({@link namedIn}), so
 *     deleting the word takes the chip with it, and nothing has to remember a
 *     disarm. The one thing that is not read back is the `•••` menu's arming:
 *     that gesture put a node there INSTEAD of a sentence, so there are no
 *     words for it to be contradicted by.
 *
 * The draft is local to this tab and is deliberately NOT a surface member: it
 * is an editor, not committed state, and two tabs typing at once should not
 * fight over one box.
 */

import { ATTACHMENT_ACCEPT } from "@olai/surface"
import { agentIn } from "olai-plugin-chat/wire"
import { midTurnOf, promisedIn } from "./mid-turn.ts"
import { createEffect, createMemo, createSignal, flush, For, onCleanup, onSettled, Show } from "solid-js"
import type { JSX } from "@solidjs/web"

import type { Written } from "@olai/markdown-ui/insert.ts"
import { camera } from "./camera.ts"
import { createChipTitles } from "./chips.ts"
import { composing } from "@olai/web/client/composition.ts"
import { SaidLine } from "@olai/web/client/SaidLine.tsx"
import { Tip } from "@olai/web/client/Tip.tsx"
import { sameIds } from "@olai/web/client/ids.ts"
import { createSearch } from "../search.ts"
// `spend` under another name: this row has a `spend` of its own one screen
// down, which is the BOX being spent (a sent line) rather than a ROW.
import { atOnce, spend as spendRow } from "@olai/web/client/settled.ts"
import { useServed } from "../vault.ts"
import { desktop, thumb } from "../shell.ts"
import { TARGET, TARGET_BOX, THUMB_FIELD_TEXT } from "@olai/ui-primitives/touch.ts"
import { TESTID } from "../../testids.ts"
import { useConversationUI } from "./ui.tsx"
import { Attachments } from "./Attachments.tsx"
import { Attaching, WaitsItsTurn } from "./Busy.tsx"
import {
  type Completing,
  completed,
  completingIn,
  namedIn,
  tokenOf,
  unnamed,
} from "./completion.ts"
import { CompletionMenu, type MenuRow } from "./CompletionMenu.tsx"
import { createCompletionSelection } from "./selection.ts"
import { listKey } from "@olai/web/client/keys.ts"
import { topmostWhileOpen } from "@olai/web/client/topmost.ts"
import { useShown } from "olai-plugin-navigation/routing"
import { createInlinePicker } from "@olai/web/client/inlinePicker.ts"
import { focusMenuAfterMount, type MenuOpening, openingOfPress } from "@olai/web/client/menu-focus.ts"
import { WITHIN } from "@olai/web/client/layer.ts"
import { sameList } from "@olai/web/client/same.ts"
import { type Chip, ContextChips } from "./ContextChips.tsx"
import type { Holding } from "./holding.ts"
import { offers } from "./naming.ts"
import { createMessageDraft, draftKeyOf } from "./message-draft.ts"
import type { Chat } from "./state.ts"
import { faces } from "../faces.ts"

/** Every control on the toolbar, the same height and the same corners. Written
 *  once because "these line up" is the property, and a class list copied per
 *  button lines up only until somebody edits one of the copies. A finger's
 *  height below `md` (`TARGET`), the compact row from it. */
const CONTROL =
  `flex h-8 shrink-0 items-center justify-center rounded-control border text-label ${TARGET} md:min-h-0`

/** ...and the ones that are an icon or one character wide, which a finger
 *  would miss sideways: a finger's box below `md`, the row's square above. */
const ICON = `${CONTROL} w-8 ${TARGET_BOX} md:min-w-0`

/** OLAI'S OWN SLASH WORD — the one command this panel answers itself, for an
 *  agent that offered a way to sign in. Spelled once because two places need
 *  it: the row in the completion list, and the guard in the send. */
const LOGIN = "login"

/**
 * A textarea as tall as what is in it — the same measurement
 * `packages/plugins/outlines/src/browser/edit/RowEditor.tsx` uses for a note,
 * and for the same reason: the honest alternative, `field-sizing: content`, is
 * not yet everywhere olai runs.
 *
 * AN EMPTY BOX IS NEVER MEASURED. `rows` owns that height, and a measurement
 * taken for it is the bug this function was rewritten for: an engine that
 * reports an empty textarea's `scrollHeight` short of its rows — or a layout
 * that has not happened yet — pins a height nothing later revisits, so the
 * placeholder is clipped and a scrollbar sits beside it until the next
 * keystroke. Leaving no inline height also lets the box follow a change of
 * type size, which a pixel height cannot.
 *
 * Once there are words, the BOX'S NATURAL HEIGHT is the floor. `scrollHeight`
 * is the source of growth, but some engines under-report the box around a
 * nearly-empty value, so the measured height is never allowed below the height
 * the box asks for with no inline size.
 *
 * The MAXIMUM and the scrolling are the class list's (`max-h-[40vh]
 * overflow-y-auto`). Past that height the inline size is clamped and the rest
 * scrolls, so a pasted essay cannot push the conversation above it off the
 * page.
 *
 * The border is added here and not in the note's copy because this box has
 * one: `scrollHeight` counts content and padding, while an inline `height` is
 * the border box, so without it the last line sits a border-width inside its
 * own scroll area.
 */
const fit = (field: HTMLTextAreaElement): void => {
  if (field.value === "") {
    field.style.height = ""
    return
  }
  field.style.height = "auto"
  // A field in a closed tab or a detached panel measures every dimension as
  // zero. There is nothing honest to pin; leave `rows` in charge until it is
  // on screen and has something to measure.
  if (field.offsetHeight === 0) {
    field.style.height = ""
    return
  }
  // With no inline height the box asks for its own: `rows` while the words are
  // short, the content once they are not. That natural height is the floor;
  // the border is the difference between it and what `scrollHeight` counts.
  const natural = field.offsetHeight
  const border = natural - field.clientHeight
  field.style.height = `${Math.max(natural, field.scrollHeight + border)}px`
}

export function Composer(props: {
  readonly chat: Chat
  /** The files attached and not yet sent. Made by the panel, because the
   *  panel is where a drop is caught and this row is where the chips go. */
  readonly onInsert?: (insert: (text: Insertion) => void) => () => void
  readonly holding: Holding
  /** The status line under the transcript says what the note row would —
   *  attaching, the queue's promise, a question waiting — so this row is not
   *  drawn (`./Busy.tsx`'s `FootLine`, a page's pinned foot below `md`). */
  readonly notesInFoot?: boolean
}) {
  const { armedNodes, disarmNode, releaseArmed, restoreArmed } = useConversationUI().armed
  // Keep words, caret, chosen @ handles and the dismissed token together across remounts.
  // `taken` grants node context only while its word remains in the draft.
  const { draft, setDraft, taken, setTaken, caret, setCaret, dismissed, setDismissed, recover, retry, setRetry, into } = createMessageDraft(() => {
    const state = props.chat.state()
    const agent = agentIn(state)
    return agent === null || state.session === null
      ? null
      : draftKeyOf({ agent: agent.id, session: state.session.id })
  }, props.chat.ui.messages)
  /** Opened by the BUTTON rather than by typing a slash — the difference is
   *  only which prefix the list is filtered by. */
  const [asked, setAsked] = createSignal(false)
  let input: HTMLTextAreaElement | undefined
  let picker: HTMLInputElement | undefined
  let shutter: HTMLInputElement | undefined
  let camcorder: HTMLInputElement | undefined

  /** THE BOX IS AS TALL AS WHAT IS IN IT, on every change to the draft and not
   *  only the ones that arrive as keystrokes: taking a completion rewrites the
   *  value, a refused send puts the words back, and `spend` empties it after a
   *  send. Those last two are why this reads the draft rather than hanging off
   *  `onInput` alone.
   *
   *  The microtask is load-bearing. Solid runs effects in creation order, and
   *  this one is created before the JSX that binds `value`, so measuring here
   *  would read the previous message on every keystroke. One turn later the
   *  binding has run and the field holds what the draft says. */
  createEffect(() => draft(), () => {
    queueMicrotask(() => {
      const field = input
      if (field !== undefined) fit(field)
    })
  })

  /**
   * What either file DOOR does with what it was handed.
   *
   * One function, because picked and shot are the same thing below the
   * listener, which is `./holding.ts`'s whole arrangement. The empty guard is
   * the dismissal: backing out of a camera — or cancelling a picker, on the
   * browsers that fire `change` for it — answers with NO files, and a gesture
   * that ended in nothing must leave the box exactly as it was: no attachment,
   * and not even the refusal line stirred.
   */
  const picked = (files: FileList | null): void => {
    const chosen = [...(files ?? [])]
    if (chosen.length === 0) return
    void props.holding.take(chosen)
  }

  const readCaret = (): void => {
    setCaret(input?.selectionStart ?? 0)
  }

  const working = () => props.chat.state().status === "thinking"

  /**
   * Whether there is an INTERRUPTION to offer right now.
   *
   * Two conditions and both are about honesty rather than taste. The agent has
   * to have SAID it takes one — a button for an extension nobody claimed is a
   * button that refuses — and a turn has to be in flight, because interrupting
   * an idle agent is sending it a message, which is what the other control does.
   *
   * The DEFAULT needs no condition of its own: enter always sends, and what a
   * send does is the same on every agent, busy or idle. That is the whole
   * change — the panel used to have to explain which of two different things
   * pressing enter was about to do.
   */
  const interruptible = () => working() && midTurnOf(agentIn(props.chat.state())).taken

  /** ... and whether there is a PROMISE to make: this agent holds what it is
   *  sent while it is busy, and it is busy. The other half of the pair, and the
   *  half that is true of an agent with no interruption at all — which is what
   *  makes them two questions rather than one. */
  const promised = () => promisedIn(props.chat.state())

  /** WHETHER THIS AGENT HAS A WAY IN — the handshake's own advertisement, read
   *  by the two places `/login` exists: the completion row and the send. */
  const signInOffered = () => (agentIn(props.chat.state())?.methods.length ?? 0) > 0

  /**
   * ... AND THE WORDS COME BACK TO THE BOX when the reason they did not go is
   * that nobody is signed in.
   *
   * ONCE PER ROW ({@link Chat.takeBack}, which is where the once lives), and
   * the compute READS THE REFUSAL ALONE. It used to read the draft too — "only
   * while the box is empty" — which made this an effect that wrote a value its
   * own inputs are a function of: the hand-back landed, `draft` moved, the
   * effect ran again, and the panel painted the empty box before the words
   * arrived in it. The rule the draft read was there for is kept where it
   * belongs, INSIDE the write, which is handed what the box holds: an empty
   * box takes the words, and a box somebody has typed in since keeps theirs
   * with the refused ones put above them — the same way a page hands an
   * opening gesture to the conversation it opened (`../agents/Page.tsx`'s
   * `keepMessage`). Nothing is dropped either way, which is the whole promise.
   */
  createEffect(
    // WHICH BIN THE WORDS GO BACK INTO is read HERE, in the compute, and
    // handed to the setter below: an effect's apply is not a tracking scope,
    // so a read taken there is one nothing can follow
    // (`./message-draft.ts`'s `into`).
    () => ({ words: props.chat.takeBack(), bin: into() }),
    ({ words, bin }) => {
      if (words === null) return
      setDraft(before => before === "" ? words : `${words}\n${before}`, bin)
    },
  )


  /**
   * WHICH NODES THIS MESSAGE IS ABOUT, from the two doors onto one strip.
   *
   * The `•••` menu's, which are the app's and are held until they are taken off
   * or sent — that gesture put the node there instead of a sentence, so there
   * are no words for it to be contradicted by. Then the ones taken off this
   * box's own `@` list, in the order the DRAFT names them, which is where the
   * words are the last word ({@link namedIn}).
   *
   * Deduped with the armed door winning its place: a node armed from a row and
   * then also named in the sentence is one node, and one chip.
   */
  const subjects = createMemo<ReadonlyArray<string>>(
    // A `Set` keeps insertion order and the FIRST occurrence wins, which is the
    // dedupe rule stated above without a filter to spell it (`../edges/named.ts`
    // leans on the same guarantee).
    () => [...new Set([...armedNodes(), ...namedIn(draft(), taken())])],
    // BY VALUE, because this list is a QUESTION and not a rendering: what reads
    // it asks the server what these ids are called ({@link ./chips.ts}), and
    // what feeds it is the DRAFT — so every keystroke of a sentence with one
    // chip armed mints an array that is a new object and the same set, and a
    // typed word costs a wire call per letter. The chip's own rule says the
    // question goes when the ARMING moves; this is what makes that true.
    { equals: sameIds },
  )

  /** ...as chips: the id is what was armed and what will be sent, and the TITLE
   *  is asked of the server — through the format's own rule for what an id
   *  names, the one `see` links resolve with, run where the set is
   *  ({@link ./chips.ts}). Nothing about the chip is a copy of anything the
   *  page holds. An id the set does not declare reads as the id, which is what
   *  a dangling `see` does and for the same reason: the strip says what is
   *  armed rather than going blank about it. */
  const titles = createChipTitles(subjects)
  const armed = createMemo<ReadonlyArray<Chip>>(
    () => subjects().map((id) => ({ id, title: titles().get(id) ?? id })),
    // BY VALUE, for `subjects`' own reason one line up: the ids are gated, but
    // the titles arrive a round trip later and this list mints a fresh object
    // per chip on every answer — so the strip, and every chip in it, was
    // rebuilt whenever anything the set knows about moved.
    { equals: (was, now) => was.length === now.length && was.every((one, at) => one.id === now[at]?.id && one.title === now[at]?.title) },
  )

  /**
   * WHAT THE BOX HAS ARMED — a command, a file, or nothing ({@link
   * ./completion.ts}, which is where every rule about the two lives and where
   * the tests for them are).
   *
   * NOTHING HERE IS STATE: what is armed is a function of the draft and the
   * caret, so backspacing over the `@` shuts the list and typing it again
   * opens the same one. That is what makes the whole thing restartable from
   * any keystroke, including the ones that arrive while a turn is running.
   */
  const trigger = createMemo<Completing | null>(() => completingIn(draft(), caret()))

  /**
   * WHICH STRETCH OF ARMING THE BOX IS IN — a number that moves every time it
   * stops naming anything (a newline or tab, the query cap exceeded, the `@`
   * removed, the caret moved outside the span).
   *
   * A DISMISSAL LASTS AS LONG AS THE THING IT WAS ABOUT, and this is what says
   * which thing that was. Escape shuts the list over the word being typed and
   * keeps it shut while that word goes on being typed; a second `@` typed
   * where the first one was is a new stretch, so it comes up offered — the
   * token alone is only the KIND and the OFFSET and could not tell them apart.
   *
   * IT USED TO BE AN EFFECT clearing the dismissal when nothing was armed, and
   * the dismissal is what the list below reads: an effect writing a value its
   * own inputs are a function of, so the list ran once against the stale
   * dismissal and again after the clear landed. Stamped, the answer is a
   * derivation and there is nothing to clear.
   *
   * IT RESUMES FROM THE DISMISSAL ITSELF, because the dismissal outlives this
   * composer and a counter that started again at zero did not: the unsent
   * words belong to the CONVERSATION (`./message-draft.ts`), so the same
   * sentence — and the Escape somebody pressed over it — comes back in a
   * fold, on the chat's own page, and in the next composer opened on it.
   * Starting from nothing stamped the same word a different number and the
   * list came back up over a sentence the reader had already put it away on
   * (`chat_completion_dismissal_lifecycle.feature`'s third scenario). The
   * dismissal carries the number it was made with, so reading it back is the
   * whole of the resumption — a MAXIMUM rather than an assignment, since two
   * composers on one conversation must not walk each other backwards.
   */
  const stretch = createMemo<number>((was) => {
    const kept = Number(dismissed()?.split("\u0000")[0] ?? 0)
    const base = Math.max(was ?? 0, Number.isFinite(kept) ? kept : 0)
    return trigger() === null ? base + 1 : base
  })
  /** A dismissal, written down with the stretch it was made in. */
  const stamped = (completing: Completing): string => `${stretch()}\u0000${tokenOf(completing)}`

  /** ...and what is OFFERED, which is the trigger minus a dismissal and plus
   *  the button: the button asks for the whole command list whatever the line
   *  says, which is the point of it. */
  const found = createMemo<Completing | null>(() => {
    const now = trigger()
    if (asked()) {
      return now?.kind === "command" ? now : { kind: "command", from: 0, query: "" }
    }
    return now === null || stamped(now) === dismissed() ? null : now
  })

  /** The served directory's paths — the two key sets this tab already holds
   *  (`../served.tsx`), so there is no walk and no request behind the FILE half
   *  of an `@`. They are folded for matching by `../file/matching.ts`, which
   *  keeps its answer against the list it was given: asked only while a name is
   *  being typed, and done once per version of the directory rather than once
   *  per keystroke. */
  const files = useServed()

  /** ...and the word an `@` is looking for, or `null` when the box is not
   *  naming anything — a `/` command, a dismissed list, nothing typed. */
  const naming = createMemo(() => {
    const completing = found()
    return completing !== null && completing.kind === "name" ? completing.query : null
  })

  /**
   * THE NODE HALF, asked of the server — the same procedure the ⌘K palette,
   * the `((` widget and the edge panel call, with the same debounce
   * and the same rule about a stale answer (`../search/nodes.ts`). It used to
   * be a walk over the set this tab held, which is the copy
   * https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/vault-in-browser.md is taking away.
   *
   * `"node"` because this list writes an id into a sentence and arms it: a
   * document has no id to write, so the narrowing rides the REQUEST rather than
   * being filtered out of the answer — a door that filtered afterwards runs
   * short exactly when a query matches enough documents to fill the cap.
   *
   * OUTSIDE the rows memo, deliberately: a resource created inside a memo would
   * be a new resource per keystroke, which is the debounce undone.
   */
  const nodesNamed = createSearch(naming, "node")

  /** A SWITCH rather than a chain of `if`s whose last arm is a fall-through:
   *  the two kinds and the two lists are one table the compiler checks, so a
   *  third trigger could not quietly render commands. */
  const rows = createMemo<ReadonlyArray<MenuRow>>(() => {
    const completing = found()
    if (completing === null) return []
    switch (completing.kind) {
      case "command": {
        const commands = props.chat
          .state()
          .commands.filter((command) => command.name.startsWith(completing.query))
          .map((command) => ({
            value: command.name,
            label: `/${command.name}`,
            // The agent's own second line, and `undefined` for a command that
            // carries none: the menu draws a row with no hint rather than an
            // empty one.
            hint: command.description ?? undefined,
            // The AGENT'S own list, off the chat cell this tab already holds —
            // no answer behind it to be inside the settle of
            // (`../settled.ts`).
            taking: atOnce,
            take: () => accept(command.name),
          }))
        // `/login` IS OLAI'S OWN WORD and it is listed where the agent's are,
        // because that is where a person looks for it. It is a row and not an
        // entry in `state.commands`, and the difference matters: that array is
        // THE AGENT'S list, published from its own `available_commands_update`,
        // and a name this end added to it would be olai telling a browser that
        // the agent offers something it does not.
        //
        // ONLY FOR AN AGENT WITH SOMETHING TO OFFER (`talking.methods`, the
        // handshake's own advertisement): with none, `/login` is a message like
        // any other and must not be listed as a command.
        if (signInOffered() && "login".startsWith(completing.query)) {
          commands.unshift({
            value: LOGIN,
            label: `/${LOGIN}`,
            hint: `Sign in to ${agentIn(props.chat.state())?.name ?? "this agent"}`,
            taking: atOnce,
            take: () => accept(LOGIN),
          })
        }
        return commands
      }
      case "name":
        // WHAT THE DIRECTORY HOLDS UNDER THAT WORD — the files and the nodes,
        // in one list of eight, which is `./naming.ts`'s rule and its argument.
        // The paths are the key sets this tab holds, matched here; the nodes are
        // the server's answer to the same word, which arrives a beat later and
        // takes the slack the file half was not using.
        return offers(files(), nodesNamed.hits(), completing.query).map((offer) => ({
          value: offer.value,
          label: offer.label,
          from: offer.from,
          hint: offer.hint,
          place: offer.place,
          section: offer.section,
          // WHICH ANSWER THE ROW CAME FROM, carried on the row so a KEY cannot
          // spend one of a word the reader has typed past
          // ({@link ./CompletionMenu.tsx}'s `MenuRow.taking`). A NODE row is
          // the server's and holds still through the settle and the flight; a
          // FILE row is matched in this tab, per keystroke, off a list it
          // already holds, so nothing is ever behind it.
          taking: offer.kind === "node" ? nodesNamed.taking : atOnce,
          // The draft and the caret are read when the row is TAKEN, not when
          // it was drawn — and what replaces the span is `./completion.ts`'s,
          // including the rule about not writing a second space into somebody
          // else's sentence.
          take: () => {
            // A NODE IS ARMED AS WELL AS WRITTEN, and the two halves say
            // different things: the word says WHERE in the sentence this node
            // is meant, and the arming is what makes the id resolvable — the
            // server answers it against the set the write would be judged
            // against, and the agent gets the title, the `file:line` and the
            // ancestors under the message (`olai-plugin-chat`'s `lineFor`). Neither
            // half is a copy of the other's fact.
            if (offer.kind === "node") {
              setTaken((already) => new Set(already).add(offer.value))
            }
            setDismissed(stamped(completing))
            rewrite(completed(draft(), completing, offer.value, caret()))
          },
        }))
    }
  },
  // BY WHAT A ROW SAYS, because the two lists under this are minted: a frame
  // of the agent's commands or an answer that named the same nodes hands back
  // the same rows in fresh objects, and an identity gate that never closes
  // rebuilt the whole menu — its cursor, its bindings and the row under the
  // keyboard — on every one of them (Solid's UNSTABLE_MEMO_OUTPUT). The takes
  // are closures over the draft and the caret READ WHEN THE ROW IS TAKEN, so
  // two rows that say the same thing do the same thing.
  { equals: (was, now) => was.length === now.length && was.every((one, at) => {
    const other = now[at]
    return other !== undefined && one.value === other.value && one.label === other.label
      && one.hint === other.hint && one.from === other.from && one.place === other.place
      && one.section === other.section && one.taking === other.taking
  }) })

  const open = () => rows().length > 0

  // SOMETHING LANDED IN THE STRIP, so the caret comes here — a file let go of
  // anywhere on the panel, or a node armed from a row somewhere in the tree.
  // Both are the same gesture from this row's point of view: it never hears
  // about the drop or the menu, only about what they left behind, and the next
  // thing to do with either is ask about it. One effect over the whole strip,
  // because "the caret goes to the box" is one rule and two of them would be
  // two chances to focus twice on a drop that also armed something.
  createEffect(() => props.holding.pending().length + armedNodes().length, (now, before) => {
    if (before !== undefined && now > before) input?.focus()
  })

  /**
   * THE BOX IS SPENT — one gesture has consumed the line, so the words go, the
   * caret goes with them (an empty box's caret is at its start, and a stale
   * offset would arm the next `@` against the sentence just sent), the
   * completion list is dismissed, and the caret stays where it already is
   * unless something took it: a person who does two things in a row should not
   * have to aim at the box for the second.
   *
   * ONE FUNCTION because there are two gestures that spend a line — sending it,
   * and `/login` — and they differing in anything above this would be one of
   * them quiet about the caret.
   */
  const spend = () => {
    setDraft("")
    setCaret(0)
    setAsked(false)
    setDismissed(null)
    input?.focus()
  }

  /**
   * Send, and PUT IT BACK if the server would not take it.
   *
   * The box is cleared immediately, because it has to be: a send that waited
   * for a round trip before emptying the box would send twice for two quick
   * presses of Enter. But the clear was also the end of the story, and a
   * refusal — a file whose conversation was left while it uploaded, most of
   * all — left the message and the chips gone and only a red line to say why.
   * Chips are worse than words that way: they stand for round trips somebody
   * already waited through.
   *
   * Only put back into a box that is still empty. If the answer comes back
   * while a person is already typing the next thing, what they are typing wins.
   *
   * `interrupt` is the gesture, not a mode: the same message, the same row, the
   * same everything back if it is refused — what differs is whether the agent
   * is asked to take it into the turn it is running. It is passed on rather
   * than checked here, because whether there is anything to interrupt is a
   * question about a turn and the answer arrives on the wire
   * ({@link ./state.ts}).
   */
  const send = async (interrupt = false) => {
    const uploadScope = props.chat.state().uploadScope
    const text = draft()
    // `/login` ASKED FOR, WHICH IS A GESTURE AND NOT A MESSAGE. The line is
    // exactly the word — a command is the whole line (`./completion.ts`) — and
    // it only counts for an agent that advertised a way in; for every other one
    // it is sent as the message it looks like, which is what `pi` and `omp`
    // expect of it.
    //
    // HANDLED BESIDE THE SEND rather than in the completer, because both doors
    // onto this box reach here: a row taken off the list and the word typed out
    // by hand are the same line.
    if (text.trim() === `/${LOGIN}` && signInOffered()) {
      spend()
      props.chat.signIn(null)
      return
    }
    if (
      text.trim() === "" &&
      props.holding.pending().length === 0 &&
      // What the message is ABOUT, which is what rides the send — not the app
      // strip alone, now that half of it is read off the words. Equivalent
      // today, since an empty draft names nothing; the point is that it says
      // the thing the guard means.
      subjects().length === 0
    ) return
    const attachments = props.holding.release()
    // WHAT THE MESSAGE IS ABOUT, read once — before the box is cleared, since
    // half of it is read off the words that are about to go.
    const context = subjects()
    // Released with the attachments and put back with them: an armed node is
    // part of the message in exactly the way a picture is, and a refusal that
    // restored one and not the other would leave a message that is not the one
    // that was refused.
    const held = releaseArmed()
    const recoverDraft = recover()
    setRetry(false)
    setTaken(new Set<string>())
    spend()

    const sent = await props.chat.send(
      text,
      attachments.map((attachment) => attachment.path),
      context,
      interrupt,
    )
    if (sent) return
    recoverDraft()
    props.holding.restore(uploadScope, attachments)
    // Explicitly armed rows belong to the workspace and already survive
    // conversation switches; a refused send must not consume those either.
    restoreArmed(held)
  }

  /** A command taken: `/name ` and nothing else — sending is what invokes it,
   *  exactly as typing it would. The whole LINE is replaced because a command
   *  is the whole line (`./completion.ts`). */
  const accept = (name: string) => {
    rewrite({ text: `/${name} `, caret: name.length + 2 })
    setAsked(false)
  }

  /**
   * Put `next` in the box, caret and all — the DOM half of taking a row.
   *
   * The ELEMENT first and the signal last, which is `../edit/RowEditor.tsx`'s
   * order and load-bearing for the same reason: setting a field's `value`
   * moves the caret to the end of it, so the selection has to be set after the
   * value is there rather than before.
   *
   * WHAT THAT LEAVES is one thing this file cannot prove on its own: Solid's
   * `value` binding runs after these lines, and it holds its own copy of what
   * it last wrote — so it skips the assignment when the string has not changed
   * from ITS point of view, which after `setDraft` it has not. That is a
   * framework behaviour, not a platform guarantee: the HTML spec says setting
   * `value` to the same string leaves the selection alone, and engines have
   * not always agreed. Neither claim is one to rest a caret on by reading, so
   * the caret is asserted where it can be — in a browser, after a completion
   * taken mid-sentence (`packages/plugins/chat/e2e/features/chat_at_completion.feature`, which reads
   * `selectionStart` back rather than believing this paragraph).
   *
   * IT TAKES THE CARET BACK, which matters for the row that was CLICKED: the
   * press moved focus to the button, and the button is gone a moment later
   * because taking a row is what ends the trigger. Without this, completing
   * with the mouse would leave the sentence half-typed and nothing focused —
   * the one gesture where a completion costs a click instead of saving one.
   *
   * AND IT COSTS THE UNDO, which is worth knowing here because two comments and
   * a paragraph of website/docs/chat.md used to claim otherwise (found by review,
   * d17ec4f6, and then checked in a browser rather than argued): assigning
   * `value` is a write the box did not receive as input, so the engine's own
   * undo history for it is dropped and ⌘Z has nothing to take back. The
   * alternative is `execCommand("insertText")` — deprecated, and it would put
   * the composer's one text edit on a path nothing else in this client uses to
   * buy back a keystroke that has another answer: delete the word, which is
   * what the chip is read from anyway.
   */
  const rewrite = (next: Written) => {
    // Focus reads the caret into the shared draft too, and what it reads is the
    // OLD text — so the draft is written AFTER the focus and never before it.
    // Solid applies both writes at the flush, in the order they were made.
    if (input !== undefined) {
      input.value = next.text
      input.setSelectionRange(next.caret, next.caret)
      input.focus()
    }
    setDraft(next.text)
    setCaret(next.caret)
  }

  const insertCarried = (text: Insertion) => rewrite(insertAt(draft(), caret(), text))
  const releaseInsert = props.onInsert?.(insertCarried)
  onCleanup(() => releaseInsert?.())

  const typing = () => faces().hung("conversation.typing")

  /**
   * The `×` on a chip: this message is not about that node.
   *
   * ONE PRESS, BOTH DOORS, because a reader pressing it is saying one thing and
   * does not know which door the chip came through: the app's strip gives the
   * node up (`./armed.ts`, a no-op for a node that was never on it), and the
   * WORD comes out of the sentence — every `@id` that names it, since a message
   * that says it twice means it once.
   *
   * Taking the word out is the whole reason this is not just a `disarmNode`:
   * the words are what the strip is read from, so a chip removed while its word
   * stayed would come straight back, and a message that went with the word in
   * it would name a node it had just been told it was not about. The `×` is the
   * only thing in the panel that edits somebody's draft, and it edits it to
   * agree with what they pressed.
   *
   * ...and it is the ONLY edit: what was taken stays taken. A second lever here
   * — dropping the id out of {@link taken} as well — would make this press mean
   * something a keyboard delete does not, and the difference would show up at
   * word: an `×` that also revoked the take would mean something a keyboard
   * delete does not, and the take is what makes retyping the word bring the
   * node back. One rule, one lever, and the word decides.
   */
  const unname = (id: string) => {
    disarmNode(id)
    const next = unnamed(draft(), id, caret())
    if (next.text !== draft()) rewrite(next)
  }

  /** Escape: the LIST goes and the sentence stays. What is remembered is the
   *  token it was over, so typing on in the same word does not bring it back
   *  and the next Enter is the send it was meant to be. */
  const dismiss = () => {
    const completing = found()
    if (completing !== null) setDismissed(stamped(completing))
    setAsked(false)
  }

  /** The button: the whole list, or put it away if it is already up. */
  const askForAll = () => {
    if (open()) {
      dismiss()
      return
    }
    setDismissed(null)
    setAsked(true)
    input?.focus()
  }

  /**
   * EVERY DOOR TO WHAT IS ATTACHED OR INSERTED, written once: what it says,
   * what it looks like as a button, where it is offered, and what pressing it
   * does. From `md` up each is a button of its own beside the box — the file
   * picker's is "+" itself — and below it they are the rows of the "+" menu
   * (`PlusMenu`). Each is offered where it can do what it says: the camera's
   * two where `camera()` says a finger is the pointer, the commands where the
   * agent offers some (a button that opens nothing lies). Made once, so a door
   * is one object for as long as this box stands and neither drawing is
   * rebuilt when the list moves. A press clicks its input in the same
   * gesture: a file dialog opens only for a press a person made.
   */
  const FILE: Door = { label: "Attach a file", glyph: () => "+", testid: TESTID.chatAttachFile, offered: () => true, open: () => picker?.click() }
  const ALL_DOORS: ReadonlyArray<Door> = [
    FILE,
    { label: "Take a photo", glyph: CameraGlyph, testid: TESTID.chatCameraButton, offered: camera, open: () => shutter?.click() },
    { label: "Record a video", glyph: VideoGlyph, testid: TESTID.chatVideoButton, offered: camera, open: () => camcorder?.click() },
    { label: "Commands", glyph: () => "/", testid: TESTID.chatCommands, offered: () => props.chat.state().commands.length > 0, open: () => askForAll() },
  ]
  const doors = createMemo(() => ALL_DOORS.filter((door) => door.offered()), { equals: sameList })

  /**
   * WHICH ROW THE KEYBOARD IS ON — this row's, and not the list's.
   *
   * It lived in {@link ./CompletionMenu.tsx} while that component was also
   * where the keys were answered, and the two had to move together: a menu is
   * mounted only while there are rows, so taking a row — which empties the
   * list — took the ANSWERER off the page with it. A retype and an `Enter` in
   * one task then found no handler at all and the box sent the sentence the
   * reader was only completing (`a_stale_enter_spends_nothing.feature`'s last
   * two steps). "Enter belongs to the list when the box names something with
   * rows" is a fact about the BOX, which outlives every list it opens, so it
   * is decided here and the menu draws what this decided.
   */
  const selection = createCompletionSelection(found, rows)

  /** Is the caret in THIS box, and is the page it is on the one in front —
   *  one of several retained folds can offer a completion at once, and only
   *  the one somebody is typing in takes keys. */
  const shown = useShown()
  /**
   * WHERE THE CARET IS, as this box sees it — one reading, kept by one pair of
   * listeners (below), and read two ways.
   *
   *   - `here`: the box has the focus. The completion's keys are answered only
   *     then (`focused`).
   *   - `kept`: the box let go of the focus and nothing on the page has taken
   *     it since. The window went to the background, empty space was clicked,
   *     or a modal dialog over the page took the keyboard (the palette, which
   *     gives it back when it closes). The caret is still the box's.
   *   - `away`: another element on the page took the focus, or a page drawn
   *     inside this one did (an embedded frame).
   *
   * WHETHER THE BOX HOLDS THE CARET (`held`), for a plugin typing into it from
   * beside the attach button (`conversation.typing`), is `here` or `kept` on a
   * page that is shown: a box behind another tab holds nothing, so nothing is
   * typed into it unseen.
   */
  const [caretAt, setCaretAt] = createSignal<"here" | "kept" | "away">("away")
  const focused = () => caretAt() === "here"
  const held = () => caretAt() !== "away" && shown()
  const topmost = topmostWhileOpen(() => shown() && focused() && open())

  /** The key is the list's, and nothing else on the page gets to see it: the
   *  box's own `onKey` below sends on `Enter`, and a key that reached it after
   *  a row had been taken would send the message the reader was completing. */
  const claim = (event: KeyboardEvent): void => {
    event.preventDefault()
    event.stopPropagation()
  }

  /** Take the row at `at`, if the list has one there — the keyboard's half of
   *  a click on it. */
  const takeRow = (event: KeyboardEvent, at: number | null): void => {
    const chosen = at === null ? undefined : rows()[at]
    if (chosen === undefined) return
    // CLAIMED FIRST, and whether it spends anything is the next question: a
    // list is on screen under the caret, and an `Enter` falling through to the
    // send would spend the sentence rather than the row.
    claim(event)
    // ...and a row of a word the reader has typed past spends nothing, in
    // silence ({@link ./CompletionMenu.tsx}'s `MenuRow.taking`). The rows catch
    // up a moment later and the same press means what it says.
    spendRow(chosen, (row) => row.take())
  }

  /**
   * THE LIST'S KEYS, bound on the DOCUMENT in the capture phase and for as
   * long as this composer stands.
   *
   * CAPTURE, because the box owns `Enter` for sending and the list has to be
   * asked first; the ROW's own handler would be too late, and a key answered
   * after the list had been read as closed is the send this whole arrangement
   * exists against.
   *
   * FOR THE COMPOSER'S LIFETIME rather than the list's, which is the half that
   * was wrong: see {@link selection}.
   */
  const onListKey = (event: KeyboardEvent): void => {
    // THE KEY DECIDES AGAINST THE BOX AS IT STANDS. A keystroke and the key
    // that answers it can land in ONE task — the browser dispatches `input`
    // and `keydown` back to back for a paste-and-Enter, and
    // `../../../../../tests/support/atonce.ts` opens that window on purpose —
    // and a write is only READ after the microtask that drains it. Without
    // this, `Tab` and `Enter` would be answered against the word the reader
    // has already typed past: the list, the row under the cursor and the
    // freshness gate ({@link ./CompletionMenu.tsx}'s `MenuRow.taking`) would
    // all be the previous keystroke's. Drained here rather than inside the
    // gate, because WHETHER THERE IS A LIST is read here too.
    flush()
    if (!open() || !shown()) return
    // Aimed at the box this list completes, or it is not this list's: a key
    // somewhere else on the page is not the completion's however topmost it
    // is. With a list up, `Enter` on the preferences trigger used to be
    // answered here.
    if (event.target !== input) return
    // Not while something is over it: a key belongs to the panel that was
    // opened last, and this handler is the one place on the page that could
    // take it before that panel is even asked.
    if (!topmost()) return
    if (event.key === "Tab") {
      takeRow(event, selection.suggested())
      return
    }
    const action = listKey(event)
    if (action === null) return
    if (action === "next") {
      claim(event)
      selection.step(1)
    }
    if (action === "prev") {
      claim(event)
      selection.step(-1)
    }
    if (action === "take") takeRow(event, selection.selected())
    if (action === "dismiss") {
      claim(event)
      dismiss()
    }
  }

  onSettled(() => {
    const box = input
    if (box === undefined) return
    // FOCUS ARRIVING: at the box, inside a modal dialog over the page (which
    // leaves the caret where it was), or anywhere else on the page.
    const took = (event: FocusEvent) => {
      if (event.target === box) setCaretAt("here")
      else if (!(event.target instanceof Element && event.target.closest("dialog")?.matches(":modal") === true)) setCaretAt("away")
    }
    // ...and LEAVING the box, which says nothing yet about where it went.
    const left = (event: FocusEvent) => {
      if (event.target === box) setCaretAt("kept")
    }
    // ...and THIS DOCUMENT LETTING GO OF THE KEYBOARD: to another window, which
    // leaves the caret where it was, or into a page drawn inside this one (an
    // HTML file's frame beside the chat), which no `focusin` here reports — the
    // frame's own document has the focus now, and the frame element is this
    // document's active element. That is another element taking the caret.
    const gone = () => {
      const at = document.activeElement
      if (at instanceof HTMLIFrameElement || at instanceof HTMLObjectElement || at instanceof HTMLEmbedElement) setCaretAt("away")
    }
    setCaretAt(document.activeElement === box ? "here" : "away")
    document.addEventListener("focusin", took, true)
    document.addEventListener("focusout", left, true)
    window.addEventListener("blur", gone)
    document.addEventListener("keydown", onListKey, true)
    return () => {
      document.removeEventListener("focusin", took, true)
      document.removeEventListener("focusout", left, true)
      window.removeEventListener("blur", gone)
      document.removeEventListener("keydown", onListKey, true)
    }
  })

  /** A press on a control while the box has the caret leaves it there: the
   *  focus is not moved on the way down (the row's own note says why). */
  const keepCaret = (event: MouseEvent): void => {
    if (input !== undefined && document.activeElement === input) event.preventDefault()
  }

  const onKey = (event: KeyboardEvent) => {
    // THE KEY DECIDES AGAINST THE BOX AS IT STANDS, which is the list's rule
    // one layer down ({@link ./CompletionMenu.tsx}'s `onKey`) and is this
    // handler's for the same reason: a keystroke and the key that answers it
    // can land in ONE task — the browser dispatches `input` and `keydown` back
    // to back for a paste-and-Enter — and a write is only READ after the
    // microtask that drains it. The list drains it when there is a list; when
    // the box is naming nothing there is no list on screen and no capture
    // handler, and Enter sent the words the reader had already typed over.
    flush()
    if (event.key === "Escape") {
      // NOTHING ON SCREEN TAKES NOTHING (`../complete/completing.tsx`'s rule,
      // kept). A visible list answers Escape itself, in the capture phase, so
      // reaching HERE means there was no list to put away — and remembering a
      // dismissal for one nobody saw would shut the next one silently. What is
      // left to do is drop the BUTTON's ask, which is a state this row owns and
      // can be true with an empty list under it.
      setAsked(false)
      return
    }
    // Enter sends. It does NOT need a "unless the menu is open" guard: the menu
    // takes the key in the capture phase and stops it propagating, so this
    // handler does not run when a row is selected (see ./CompletionMenu.tsx).
    // A spaced name query starts unselected so Enter can send literal prose. One
    // mechanism for one rule — a second one here would be a guard nobody could
    // test.
    //
    // ALT+ENTER INTERRUPTS, and it is the same send with one thing asked of it:
    // put these words into the turn the agent is running rather than behind it.
    // A MODIFIER rather than a second key, because it is a variant of the
    // gesture somebody is already making — and it is deliberately the awkward
    // one of the pair, since breaking into a turn is the thing that should take
    // a decision. Shift+Enter is a newline and stays one; the modifier is read
    // only where there is an interruption to make, so Alt+Enter at an idle
    // agent is an ordinary send rather than a key that does nothing.
    //
    // ON A THUMB DEVICE RETURN IS A NEW LINE, which the browser makes: nothing
    // is prevented and nothing is sent, and **Send** is how the message goes.
    // A phone's keyboard has one Return and no Shift beside it, so a key that
    // sent left a thumb no way to write a second line. The completion list
    // still takes Return while it is open, on every device — it is answered
    // in the capture phase, before this handler is asked (`onListKey`).
    if (event.key === "Enter" && !event.shiftKey && !thumb()) {
      event.preventDefault()
      // AND IT IS NOT THE IME'S ENTER. Confirming a candidate in Japanese,
      // Chinese or Korean is a `keydown` whose `key` reads `Enter`, so without
      // this the message leaves mid-conversion — fragments of a sentence the
      // writer had not finished choosing. Navigation starts a window-capture
      // guard (`@olai/web/client/composition.ts`) that stops such a key
      // reaching any handler, and while the palette's row is on, this line
      // never runs. But the composer is drawn from a chat's own page
      // (`app.route`, navigation's slot) and from a row's fold
      // (`outline.row.fold`, the outline's), neither of which carries
      // navigation's lifetime — so with
      // that row switched off the guard is simply absent and this is the only
      // thing standing between an IME and a half-sent turn.
      if (composing(event)) return
      void send(event.altKey && interruptible())
    }
    // AFTER the send, so a key that moved the caret has moved it:
    // `queueMicrotask` is one turn later, which is when the field's selection
    // reflects the press (`../edit/RowEditor.tsx` does the same, for the same
    // widgets' sake).
    queueMicrotask(readCaret)
  }

  return (
    // THE PADDING AROUND IT GOES BACK ON A SHORT SCREEN (`short`,
    // `../all.css`): this box is PINNED to the bottom of a chat page, so what
    // it spends is spent out of the conversation — and on a handset turned
    // sideways there are 390 pixels for both.
    <div class="relative shrink-0 p-2 short:p-1">
      <Show when={open()}>
        <CompletionMenu
          completing={found()}
          rows={rows()}
          asked={nodesNamed.answering() ?? undefined}
          selected={selection.selected()}
        />
      </Show>

      {/* THE `@` LIST'S OWN BAD NEWS, and only ever its own: the node half is a
          call now, and a call that did not arrive must not read as a word that
          named nothing (an error reaches somebody). It is drawn
          while the box is naming something, beside the list it is about, and it
          it is not the send's refusal slot — two unrelated failures sharing one
          sentence is how a reader is told the wrong thing about the wrong
          thing (`../search/nodes.ts` argues it at the source). The FILE half
          is unaffected and still answers.

          The BOX IS NEVER DISABLED for it: this one is a sentence somebody is
          writing, and taking it away because the directory cannot be searched
          would cost them the message (the "NEVER disabled" argument below,
          kept). It used to be said as a contrast with the filter bar, whose box
          DID go inert on a dead wire; that face is gone, because a wire which
          cannot carry a question now freezes the whole app under an overlay
          (`../connection/Offline.tsx`) and there is no box left to disable. So
          what is left here is the narrower case it was always really about — a
          search that FAILED on a live wire.

          BOTH conditions are load-bearing: `createSearch` clears its failure
          when the query goes away, but a call already in flight can fail after
          that — and a reason for a list nobody can see is a line about
          nothing. */}
      <Show when={naming() !== null && nodesNamed.failure()}>
        {(said) => (
          <SaidLine
            said={{ tone: "alarm", text: `Couldn't search your notes. ${said()}` }}
            class="m-0 mb-1 text-label"
            testid={TESTID.chatNamingFailure}
          />
        )}
      </Show>

      {/* Above the box, where what is being typed is: what this message is
          ABOUT is part of it until it is sent, and removable until then. Over
          the attachments rather than under them because it is the subject of
          the sentence and they are what came with it. */}
      <ContextChips nodes={armed()} onRemove={unname} />

      {/* Above the box, where what is being typed is: an attachment is part of
          the message until it is sent. */}
      <Attachments
        names={props.holding.pending().map((attachment) => attachment.name)}
        onRemove={props.holding.remove}
      />

      {/* The box takes the whole width and the controls sit UNDER it, rather
          than three things of three different shapes sharing a row. A textarea
          that starts two lines tall beside a pair of one-line buttons has no
          alignment that is right: bottom-aligned they hang off its corner,
          centred they float in the middle of it. A row of its own gives them
          one edge to line up on, and gives the box the width it is actually
          for. */}
      {/* NEVER disabled. It was, on the reasoning that the server refuses a
          send mid-turn — but the refusal was the thing to fix, not the box.
          Turning it off cost the caret, so coming back meant reaching for the
          mouse, and it cost the thought: a person watching an agent work has
          the next message ready long before it is finished, and holding it in
          their head until a box comes back is work the panel invented. */}
      <textarea
        ref={input}
        // The border lights on focus and that is all this box draws: the
        // `focus:ring-2 focus:ring-accent/20` glow that used to sit beside it
        // was a `box-shadow` under the app's own outline (the `outline-none`
        // never removed that one — `@olai/appearance/chrome.css` is
        // unlayered), and forced colours deletes box-shadows outright.
        // ...AND IT GROWS WITH WHAT IS TYPED, up to a share of what can be
        // SEEN and no further: `fit` measures the content, the `max-h` clamps
        // the measurement, and `overflow-y-auto` scrolls the rest. The share
        // is there so a pasted paragraph cannot take the conversation above
        // it away, which is the one thing a chat box may not do — and it is
        // a share of the visible strip (`--visible-h`, which the layout
        // publishes) rather than of the tallest viewport, because a keyboard
        // over the page leaves the strip above it and nothing else.
        // ...AND ITS LINES SIT TIGHTER ON A SHORT SCREEN, where the room
        // around them is room the conversation above does not get.
        // ...AND ITS TEXT IS NEVER UNDER 16px ON A FINGER'S SCREEN, where
        // Safari zooms into a field set any smaller (`THUMB_FIELD_TEXT`).
        class={`max-h-[calc(var(--visible-h,100dvh)*0.4)] w-full resize-none overflow-y-auto rounded-control border border-rule bg-paper px-3 py-2 text-body placeholder:text-muted focus:border-accent short:py-1 ${THUMB_FIELD_TEXT} ${TARGET} md:min-h-0`}
        data-testid={TESTID.chatInput}
        // WHAT THE RETURN KEY DOES, said to the on-screen keyboard, and the
        // two must not be allowed to disagree (`onKey`): on a thumb device
        // Return is a new line and the key says so, since a phone's keyboard
        // has no Shift+Return and a message of two lines needs one; everywhere
        // else Enter sends, and a keyboard drawn there says Send.
        //
        // Nothing is turned off beside it. A message is PROSE, so autocorrect,
        // autocapitalize and the spell checker are all wanted — the identifier
        // rule that strips them off the address bar and the path boxes is
        // about fields that hold names, not sentences.
        enterkeyhint={thumb() ? "enter" : "send"}
        // THE NODE HALF'S ANSWER, on the box rather than only on the list:
        // a query that named nothing draws no list (`open` is `rows().length
        // > 0`), and the wait still has to see that the search settled.
        data-asked={nodesNamed.answering() ?? undefined}
        // ONE LINE WHEN EMPTY BELOW `md`, TWO FROM IT. A phone's foot is
        // spent out of the only band a person reads, and an empty second line
        // there is a line of conversation gone for a box with nothing in it;
        // a desktop has the room and the bigger target. Either way the box
        // grows with what is typed (`fit`).
        rows={desktop() ? 2 : 1}
        placeholder={working() ? "…or say the next thing" : "Ask the agent…"}
        value={draft()}
        // ONE KEYSTROKE IS ONE QUESTION, and the writes below are what it costs:
        // the list is a memo of the draft AND the caret, both of which every
        // character moves, and Solid lands the writes of one handler together —
        // so `offers()` is recomputed once per key rather than once per write.
        //
        // What is claimed here is the COUNT — one recompute per keystroke —
        // because that is what this can be held to; what a recompute costs is
        // the matcher's, and `@olai/format`'s `filter.bench.ts` is where that
        // number lives (about 10ms per keystroke over 20k nodes).
        onInput={(event) => {
          setDraft(event.currentTarget.value)
          readCaret()
          // Typing takes the popover back off the button: what is on screen
          // should be what the line says, not what a click said a moment ago.
          setAsked(false)
          // ...AND THE BOX IS WHAT IT SAYS BEFORE THE NEXT KEY IS DISPATCHED.
          // A keystroke and the key that answers it can land in ONE task (a
          // paste-and-Enter, `../../../../../tests/support/atonce.ts`), and
          // the dismissal stack takes its reading of who is on top at the
          // START of that key's gesture (`@olai/web/client/topmost.ts`'s
          // `gestureBegins`, a window-capture listener that nothing on the
          // document can get in front of). Drained in the handler that
          // answers the key, the list exists but its TICKET does not — the
          // gesture found this composer holding none — so the key fell
          // through and sent the sentence the reader was completing. Drained
          // here, what the box says and what it holds are both true by the
          // time the next event is dispatched.
          flush()
        }}
        // The caret is the element's own answer, so everything that could have
        // moved it re-reads it — a click into the middle of a sentence arms the
        // `@` that is there as surely as typing one does.
        onClick={readCaret}
        onSelect={readCaret}
        onFocus={readCaret}
        onKeyDown={onKey}
        // The clipboard's FILES, not its items: a screenshot pastes as one,
        // and text pasted alongside goes on being pasted — nothing is
        // prevented unless there is a file to take.
        onPaste={(event) => {
          const files = [...(event.clipboardData?.files ?? [])]
          if (files.length === 0) return
          event.preventDefault()
          void props.holding.take(files)
        }}
      />

      {/* WHAT IS GOING ON, on a line of its own above the controls.

          It shared the control row until there were three controls on it: an
          attach, a slash list, cancel, interrupt and send leave a sentence
          nowhere to go, and flexbox answers that by squeezing the words into a
          column two characters wide rather than by dropping any of them. These
          are three short lines that are true at different moments and never
          compete for a person's eye with a button — so they get the row, and
          the controls get theirs.

          The row is drawn only when there is something in it (`Show` per line
          leaves an empty flex box with a margin otherwise), and the whole strip
          is 11px mono like every other aside this panel draws. */}
      <Show when={!props.notesInFoot && (props.holding.sending() > 0 || props.chat.state().asking > 0 || promised())}>
        <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          {/* What is in flight (`./Busy.tsx`'s `Attaching`). */}
          <Attaching holding={props.holding} />
          {/* The turn is stopped on a PERSON, and this is where they find out.
              A blocked question has no clock behind it: nothing times out, the
              agent will wait as long as it takes, and a form scrolled off the
              top of a long transcript is otherwise indistinguishable from an
              agent that is thinking. So the composer — which is where
              somebody's attention is, because it is where they were about to
              type — says it, under the box. */}
          <Show when={props.chat.state().asking > 0}>
            <span
              class="text-caption text-doing"
              data-testid={TESTID.chatWaiting}
              aria-live="polite"
            >
              Waiting on your answer
            </span>
          </Show>
          {/* WHAT PRESSING SEND NOW DOES, while the agent is working.

              The box never locks and nothing is held here, which has not
              changed. What has is that the words go out as an ordinary message
              on every agent — this line is the promise that the agent GETS to
              them when the turn it is working on is over, so it is drawn only
              where that queue is a fact somebody established (`queues`, per
              agent: the Claude adapter advertises it at the handshake and pi's
              was verified on the wire), because a promise about an agent
              nobody has checked is not olai's to make — and two engines do
              something else entirely with a busy send, which is why neither of
              them draws it.

              ... AND WHILE THE TURN IN FLIGHT IS OLAI'S OWN IT IS DRAWN FOR
              EVERY AGENT, because the queue is then olai's rather than the
              agent's: a person's message waits in the conversation until that
              update, wake or sleep has ended, and goes as a turn of its own
              (`chat.ts`'s `bound`). **Interrupt** is withdrawn at the same
              time, for the same reason — there is no turn of the person's to
              steer, and pre-empting an update is not something they asked for.

              Only while a turn RUNS, because that is the only time it says
              anything: an idle agent starts on what you type at once, and that
              is also the moment somebody is deciding whether to say it now or
              wait. */}
          <WaitsItsTurn chat={props.chat} />
        </div>
      </Show>

      {/* THE ROW WRAPS. On a phone a running turn adds Cancel and Interrupt
          beside Send, and four buttons and a spacer are wider than the screen:
          unwrapped, Send was pushed past its right edge, so the page grew
          wider than the phone, the browser zoomed out to fit it, and the
          window's height (and with it the scroll's floor) changed under the
          conversation following its newest line. */}
      {/* A PRESS ON THE ROW LEAVES THE CARET IN THE BOX, so the phone's
          keyboard, and the page laid out above it, stay still through a send:
          a button that took the focus on its way down would drop the keyboard
          and move everything under the finger mid-press. The box is where a
          person goes on typing after a send anyway (`spend`). The keyboard
          still reaches every button.

          WHAT THE SUITE SHOWED, with a mouse-style press (a `mousedown`, then
          a `mouseup` at the same point) on a phone-sized node page: the box
          lost the caret on the way down, the bar of buttons came back while
          nobody typed, the page moved up, and the press ended on the bar, not
          on Send. A real finger may not do that — a tap's focus moves only as
          it lifts, and one hit test serves the whole tap — but the reason
          above holds either way. */}
      <div class="mt-2 flex flex-wrap items-center gap-2" onMouseDown={keepCaret}>
        {/* One tap to the library, on every device — and on a phone one of
            THREE doors, beside photo and video capture. There is deliberately
            no `capture` on THIS input: a file is often already in the library,
            and making the camera its front door would demote that ordinary
            case. Separate inputs give each gesture its own single tap.

            `accept` is SPELLED FROM THE GATE: a dialog that greys out a PDF
            the gate would take is half a promise, with no refusal explaining
            why. Extensions keep documents reachable; the MIME wildcards ride
            beside them because phone libraries use media kinds to decide
            whether to offer photos, videos, or both. */}
        <input
          ref={picker}
          type="file"
          accept={ATTACHMENT_ACCEPT}
          multiple
          class="hidden"
          onChange={(event) => {
            picked(event.currentTarget.files)
            // Cleared so picking the SAME file twice fires `change` twice.
            event.currentTarget.value = ""
          }}
        />
        {/* THE CAPTURE DOORS. `capture="environment"` asks a phone to open
            its back camera directly. Each input names one media kind, so one
            button means photo and the other means video. Neither carries
            `multiple`: the platform returns one capture per invocation, and
            capture → chip → capture makes several attachments for one send.

            Clearing the value makes two IDENTICAL captures two attachments:
            without it the second selection of the same name fires no
            `change`. The server can suffix a collision only if it gets that
            second upload at all.

            Here `accept` is a media WILDCARD instead of the gate's extension
            list because the capture prompt reads its mode from the MIME kind.
            It asks for a picture or a recording; the gate still judges what
            comes back by name, giving the same refusal a drop would get.

            Drawn ONLY where `camera()` says a finger is the pointer. Desktop
            browsers ignore capture and would open an ordinary file dialog,
            making a camera button lie. Each input and its door stand or go
            together: an input without its door is markup nobody can reach.
            The DOOR is a button beside `+` from `md` up, and a row of the
            `+` menu below it ({@link doors}). */}
        <Show when={camera()}>
          <input
            ref={shutter}
            type="file"
            accept="image/*"
            capture="environment"
            class="hidden"
            onChange={(event) => {
              picked(event.currentTarget.files)
              event.currentTarget.value = ""
            }}
          />
          <input
            ref={camcorder}
            type="file"
            accept="video/*"
            capture="environment"
            class="hidden"
            onChange={(event) => {
              picked(event.currentTarget.files)
              event.currentTarget.value = ""
            }}
          />
        </Show>
        {/* BELOW `md`, "+" IS THE ONE DOOR to what is attached or inserted —
            a file, a photo, a video, the agent's commands — so the row stays
            one row through a turn (`PlusMenu`). A menu of one is not drawn:
            with only a file to attach, "+" opens the picker itself. From `md`
            up each door is a button of its own, as it always was. */}
        <Show when={!desktop() && doors().length > 1} fallback={
          <For each={doors()}>{(door) =>
            <button
              type="button"
              class={`${ICON} border-rule text-muted hover:text-ink`}
              // "+" IS THE COMPOSER'S OWN BUTTON, whichever way it is drawn:
              // the file picker's door here, the menu's trigger below `md`.
              data-testid={door === FILE ? TESTID.chatAttachButton : door.testid}
              aria-label={door.label}
              onClick={() => door.open()}
            >
              <door.glyph />
            </button>
          }</For>
        }>
          <PlusMenu doors={doors()} />
        </Show>
        {/* A PLUGIN'S WAY OF TYPING AT THE CARET, beside the doors that put
            something into the message (`conversation.typing`: dictation's
            microphone). Handed the box as a field and nothing else — what it
            types reaches the box the way taking a completion does. */}
        <For each={typing()}>{(one) => {
          const Tool = one.face
          return (
            <span class="contents" data-plugin={one.plugin}>
              <Tool insert={insertCarried} held={held} hold={() => input?.focus()} />
            </span>
          )
        }}</For>
        <span class="flex-1" />
        <Show when={working()}>
          <button
            type="button"
            class={`${CONTROL} border-alarm px-2 text-alarm md:px-3`}
            data-testid={TESTID.chatCancel}
            onClick={() => props.chat.cancel()}
          >
            Cancel
          </button>
        </Show>
        {/* THE INTERRUPTION, as a control and not only as a chord.

            Alt+Enter is the gesture on a keyboard, and a gesture with no
            visible door is a feature only its author knows about — worse on a
            phone, which has no Alt at all and where a turn somebody wants to
            redirect is exactly as common. So the same send is here as a button
            of its own, beside the one that waits: two controls that differ in
            one word, which is the difference they actually have.

            Drawn only while there is something to interrupt AND the agent said
            it takes one ({@link interruptible}) — three buttons under an idle
            box would be two of them lying. It sits between `cancel` and `send`
            deliberately: those are the two ends of what somebody watching a
            turn wants (stop it, or line something up behind it) and this is the
            middle one. */}
        <Show when={interruptible()}>
          <Tip text="Send now, into the running turn (Alt+Enter)">
            <button
              type="button"
              class={`${CONTROL} border-doing px-2 text-doing md:px-3`}
              data-testid={TESTID.chatInterrupt}
              onClick={() => void send(true)}
            >
              Interrupt
              {/* WHAT IT INTERRUPTS, and the chord that does the same thing —
                  the one word on the face says neither, and both were the
                  `title`'s alone. After the visible word, so the name still
                  starts with it. */}
              <span class="sr-only"> — send now, into the running turn (Alt+Enter)</span>
            </button>
          </Tip>
        </Show>
        <button
          type="button"
          class={`${CONTROL} border-transparent bg-accent px-2 font-semibold text-paper hover:opacity-90 md:px-3`}
          data-testid={TESTID.chatSend}
          onClick={() => void send()}
        >
          {retry() && draft().trim() ? "Send again" : "Send"}
        </button>
      </div>
    </div>
  )
}

/** One door to what is attached or inserted: what it says (a row's words, a
 *  button's name), what it looks like as a button, where it is offered, and
 *  what pressing it does. */
interface Door {
  readonly label: string
  readonly glyph: () => JSX.Element
  readonly testid: string
  readonly offered: () => boolean
  readonly open: () => void
}

/** A camera, drawn with the `+`'s ink and at the `+`'s weight: the body, the
 *  viewfinder hump and the lens as one filled shape, the lens cut out of it. */
const CameraGlyph = (): JSX.Element => (
  <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true" fill="currentColor">
    <path
      fill-rule="evenodd"
      d="M5.5 2h5l1 2h1A1.5 1.5 0 0 1 14 5.5v6a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5v-6A1.5 1.5 0 0 1 3.5 4h1l1-2zM8 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"
      clip-rule="evenodd"
    />
  </svg>
)

/** A video camera, at the same weight. */
const VideoGlyph = (): JSX.Element => (
  <svg viewBox="0 0 16 16" class="size-4" aria-hidden="true" fill="currentColor">
    <path d="M2.5 3.5h7A1.5 1.5 0 0 1 11 5v6a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 1 11V5a1.5 1.5 0 0 1 1.5-1.5zM12 6l3-2v8l-3-2z" />
  </svg>
)

/**
 * "+" AS A MENU — the composer's doors below `md`, opening upward from the box
 * as the completion list does, and laid out where it stands
 * (`@olai/web/client/inlinePicker.ts`): it shuts on a choice, a press outside
 * it and `Escape`, which hands the caret back to "+". Opened from the keyboard
 * the caret lands on the first row; opened by a pointer, on the menu
 * (`@olai/web/client/menu-focus.ts`, every menu's one rule).
 */
function PlusMenu(props: { readonly doors: ReadonlyArray<Door> }) {
  const menu = createInlinePicker<true>({ opening: () => true })
  const shown = useShown()
  const focusAfterMount = focusMenuAfterMount(shown)
  let opening: MenuOpening = "pointer"
  const List = () => {
    const bind = menu.listRef()
    return (
      <div
        role="menu"
        aria-label="Attach or insert"
        tabindex="-1"
        ref={(element) => { bind(element); focusAfterMount(element, opening) }}
        class={`absolute bottom-full left-0 ${WITHIN.pop} mb-1 min-w-48 rounded-surface border border-rule/60 bg-panel p-1 shadow-raised focus:outline-none`}
        data-testid={TESTID.chatPlusMenu}
      >
        <For each={props.doors}>{(door) =>
          <button
            type="button"
            role="menuitem"
            class={`flex w-full items-center rounded-control px-2 py-1.5 text-left text-label text-ink hover:bg-ink/5 focus:bg-ink/5 focus:outline-none ${TARGET} md:min-h-0`}
            data-testid={door.testid}
            onClick={() => { menu.shut(); door.open() }}
          >
            {door.label}
          </button>
        }</For>
      </div>
    )
  }
  return (
    <div class="relative">
      <button
        type="button"
        ref={menu.setTrigger}
        class={`${ICON} border-rule text-muted hover:text-ink`}
        data-testid={TESTID.chatAttachButton}
        aria-label="Attach or insert"
        aria-haspopup="menu"
        aria-expanded={menu.open() ? "true" : "false"}
        onClick={(event) => { opening = openingOfPress(event); menu.toggle() }}
      >
        +
      </button>
      <Show when={menu.open()}><List /></Show>
    </div>
  )
}
