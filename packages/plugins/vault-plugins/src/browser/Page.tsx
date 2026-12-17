/**
 * ONE PLUGIN'S PAGE — `/plugins/<word>`, and the whole of what a person sees
 * about a plugin their vault defines.
 *
 * ## The order of the page is an argument
 *
 * *What it does* first, in the author's own prose, because that is the
 * question. *What it uses* second, read off the code's own imports, because
 * that is the second question and the one nobody would otherwise be able to
 * answer without reading TypeScript. *The code* third, because the people who
 * want it will scroll and the people who do not should not have to. *Settings*
 * and *Ask for a change* after that: they are about a plugin that already
 * runs, and a page whose first screen is a knob is a page that has assumed the
 * decision.
 *
 * ## One primary verb, and the sentence under it
 *
 * Each state offers exactly one thing to press (`./page/Verbs.tsx` argues
 * which and why), and wherever that verb is drawn the standing sentence is
 * drawn with it: a plugin runs on this computer with everything olai can
 * reach. There is no sandbox, this phase does not pretend to build one, and
 * the page says so in one plain line rather than in a dialog somebody dismisses.
 *
 * ## On a phone the verb is at the foot
 *
 * Not because the page is different — it is the same page, the same sections,
 * the same words — but because the one thing a thumb must reach cannot be at
 * the top of a scroll. The head's copy is hidden below `md` and a sticky foot
 * is shown, with `CLEARANCE` under it so the home indicator and the thumb bar
 * never sit on the button (`olai-plugin-layout/clearance`). Both copies are
 * MOUNTED at both sizes and one is hidden by CSS: a breakpoint must not
 * rebuild the page's subtree, and a `<Show>` over a media query would do
 * exactly that on every rotation.
 *
 * ## What it does not hold
 *
 * No state of the inspector's, and no second settings store: the knobs are the
 * inspector's own `Control` over the leaves the roster carries, written once
 * and drawn in two places. No claims reader either — the README is rendered
 * through the app's markdown pipeline with no directory membership behind it,
 * so a link in a README is drawn plainly rather than decorated as live or
 * dead. That is a limit and not an oversight: the alternative is this page
 * declaring the vault and refusing to draw at all when it is absent.
 */

import { Markdown } from "@olai/markdown-ui/Markdown.tsx"
import { codeFilesOf, PLUGIN_BROWSER_FILE, PLUGIN_README_FILE, PLUGIN_SERVER_FILE } from "@olai/surface"
import type { BrowserManagement } from "@olai/surface/management"
import { LAYER } from "@olai/web/client/layer.ts"
import { DOT } from "@olai/web/client/readout.ts"
import { run } from "@olai/web/client/run.ts"
import { CLEARANCE, PAGE_INSET_TOP } from "olai-plugin-layout/clearance"
import { itemKey, type AgentItem } from "@olai/format"
import { proseIn } from "@olai/prose/frontmatter.ts"
import type { BesideDoor } from "olai-plugin-chat/beside"
import { Control } from "olai-plugin-plugin-inspector/control"
import { useHere } from "olai-plugin-navigation/routing"
import { createMemo, createSignal, For, onSettled, Show } from "solid-js"

import { TESTID } from "../testids.ts"
import { client } from "../client.ts"
import { autoOpened, beside, engines, router } from "./doors.ts"
import { readmeItem } from "../index.ts"
import { changedCount, diffLines } from "./diff.ts"
import { Code } from "./page/Code.tsx"
import { Verbs, type Acts } from "./page/Verbs.tsx"
import { faultSaid, LOOK, metaOf, pluginNamed, stageOf, TRUST_SAID, wakes, type Defined } from "./state.ts"

export function PluginPage(props: {
  readonly word: string
  /** Which of the folder's files the ADDRESS named, where it named one — a
   *  half's own path is this page's address (`./route.ts`), and landing on it
   *  should land on that file rather than on whichever the page opens by
   *  default. */
  readonly file?: string
  readonly management: BrowserManagement
}) {
  // The roster subscription is this page's, taken once under the owner the
  // pane mounted it in and released when the pane leaves it.
  const roster = props.management.roster()
  const plugin = createMemo(() => pluginNamed(roster(), props.word))
  return (
    <main class={`mx-auto w-full max-w-3xl px-4 ${PAGE_INSET_TOP} pb-6 ${CLEARANCE}`}>
      {/* KEYED BY THE WORD, because walking from one plugin to another is a
          different page and not a prop moving. One mounted component carried
          the last plugin's state onto the next one — which version this reader
          had been shown, which half's tab was open — and both of those had to
          be unwound by hand inside the children. A key is the one place that
          belongs: a different word is a different page, so it is a different
          component. */}
      <Show when={plugin()} fallback={<Missing word={props.word} />}>
        {(found) => (
          <For each={[props.word]} keyed={(word) => word}>
            {() => <Known plugin={found()} file={props.file} management={props.management} />}
          </For>
        )}
      </Show>
    </main>
  )
}

/**
 * A WORD WITH NO FOLDER BEHIND IT — a plugin somebody deleted, a link from
 * another vault, or a typed address.
 *
 * It says what it looked for and where plugins live, because the one thing a
 * person can do about it is make one or go and look in the folder. A blank
 * page, or a redirect to somewhere else, would both be the app deciding that
 * the address was a mistake.
 */
function Missing(props: { readonly word: string }) {
  return (
    <section data-testid={TESTID.pageMissing} data-plugin={props.word}>
      <h1 class="m-0 text-title">No plugin called {props.word}</h1>
      <p class="mt-2 text-body text-muted">
        This vault has no <code class="font-mono">plugins/{props.word}/</code> folder. It may have been deleted, or
        the link may come from another vault. Ask for a new one with <b>New plugin</b> in the command palette.
      </p>
    </section>
  )
}

function Known(props: { readonly plugin: Defined; readonly file?: string; readonly management: BrowserManagement }) {
  const source = () => props.plugin.source
  /** WHICH PANE THIS PAGE IS IN, for every door that opens the builder chat
   *  in the pane beside it. */
  const here = useHere()
  const [read, setRead] = createSignal(false)
  const stage = () => stageOf(props.plugin, read())
  const [busy, setBusy] = createSignal(false)
  const [refused, setRefused] = createSignal<string>()
  const [said, setSaid] = createSignal<string>()
  const [removing, setRemoving] = createSignal(false)
  /**
   * WHICH VERSION THIS READER HAS BEEN SHOWN — the one this drawing OPENED
   * with, and whatever they have re-read since.
   *
   * IT IS WHAT EVERY DECISION BELOW SENDS, and not the roster's current
   * version, because that is the sentence the door is enforcing: *approve what
   * you read*. The primary verb is disarmed while the two differ, so for that
   * one they are equal by the time it can be pressed; the menu's *Always trust
   * changes* has no such guard, and sending the roster's version there would
   * approve this version and every later one off a screen that was drawn
   * against code the agent has since replaced.
   *
   * LATCHED RATHER THAN FOLLOWED, which is why the first version is a plain
   * value beside the signal and not the signal's seed: a derived seed would
   * re-seed when an agent rewrote the folder under the reader, which is the
   * silent swap this exists to refuse. The version is read where it is read
   * from — in a tracking scope — and the latch only decides which reading is
   * the one this mount is about.
   */
  const [reread, setReread] = createSignal<string>()
  let opened: string | undefined
  const shown = createMemo(() => {
    const now = props.plugin.source.version
    opened ??= now
    return reread() ?? opened
  })
  /** THE PLUGIN'S BUILDER CHAT, as an item: the chat of the plugin's own
   *  README note (`../index.ts`'s `readmeItem`), which `mint` writes before
   *  the conversation is opened. The *ask* verbs and the one-time open below
   *  both name this one note. */
  const readme = (): AgentItem => readmeItem(props.plugin.name)
  /** THE PANE BESIDE THIS ONE, where there is a chat to put in it and a door
   *  held to put it there (`olai-plugin-chat/beside`). Read for the *ask*
   *  verbs, which are offered whenever both are there. */
  const open = () => (source().chat === true ? beside() : undefined)
  /** ...and whether this visit is one where a conversation should be OPENED
   *  for the reader. Arriving at a plugin that has been on for months must not
   *  take over the column beside it; arriving at one that is being built, or
   *  waiting to be read, or paused, or broken is arriving at a decision, and
   *  the conversation is half of what makes it. */
  const watching = () => stage() === "building" || wakes(stage())
  const call = <T,>(effect: Parameters<typeof run<T>>[0], after?: (answer: T) => void) => {
    setBusy(true)
    setRefused(undefined)
    run<T>(effect, (failure) => { setBusy(false); setRefused(failure.message) }, (answer) => { setBusy(false); after?.(answer) })
  }
  const acts: Acts = {
    busy,
    approve: () => call(client().procedures.plugins.approve({ name: props.plugin.name, version: shown(), forever: false })),
    // THE SAME VERSION FOR THE SAME REASON: this verb writes `approved` too,
    // so the serve refuses it over source this reader has not seen.
    trust: (trusting) => call(client().procedures.plugins.trust({ name: props.plugin.name, version: shown(), trusting })),
    setOn: (on) => call(props.management.set(props.plugin.name, on)),
    remove: () => call(client().procedures.plugins.remove({ name: props.plugin.name }), () => setRemoving(false)),
    confirmRemove: () => setRemoving(true),
    // THE FAULT GOES OVER VERBATIM and this page composes none of it: an empty
    // `said` is the serve writing the sentence it already has, which is the
    // whole reason one press is worth more here than a person retyping
    // "it broke" into the conversation.
    //
    // ...AND WHAT CAME OF IT IS DRAWN, which is the half the press was missing
    // where there is no conversation on screen: the words went into the chat
    // and nothing here moved, so the only way to find out whether anything
    // had happened was to go and look.
    askFix: () => call(client().procedures.plugins.ask({ name: props.plugin.name, said: "" }), (answer) => {
      if (!answer.sent) { setSaid("There was no agent to take it. The conversation that built it is in Chats."); return }
      setSaid("Sent to the conversation that built it.")
      open()?.open({ item: readme(), from: here() })
    }),
    askChange: () => open()?.open({ item: readme(), from: here() }),
    canAsk: () => source().chat === true && source().asking === true,
    canOpen: () => open() !== undefined,
    trusting: () => source().trusting === true,
    moved: () => shown() !== source().version,
    reread: () => setReread(source().version),
  }
  return (
    <section data-testid={TESTID.page} data-plugin={props.plugin.name} data-stage={stage()}>
      <Show when={watching() && open()}>{(door) => <Beside door={door()} item={readme()} from={here} />}</Show>
      <header class="flex items-start gap-3">
        <div class="mt-1 flex size-9 shrink-0 items-center justify-center rounded-control bg-pill text-muted" aria-hidden="true">
          <svg viewBox="0 0 16 16" class="size-4" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
            <path d="M8 2.5v11" />
          </svg>
        </div>
        <div class="min-w-0 flex-1">
          <h1 class="m-0 text-title">{source().title}</h1>
          <Show when={source().description !== ""}>
            <p class="mt-1 text-body text-muted">{source().description}</p>
          </Show>
          <p class="mt-2 flex flex-wrap items-center gap-2 text-label" data-testid={TESTID.pageState} data-stage={stage()}>
            <span class={`${DOT} ${LOOK[stage()].dot}`} aria-hidden="true" />
            <b class={LOOK[stage()].tone ?? ""}>{LOOK[stage()].word}</b>
            <Show when={metaOf(props.plugin, stage()) !== ""}>
              <span class="text-muted">· {metaOf(props.plugin, stage())}</span>
            </Show>
          </p>
        </div>
        {/* The head's copy of the verb. Hidden below `md`, where the foot has
            it — mounted either way, so a rotation moves nothing. */}
        <div class="hidden md:block">
          <Verbs plugin={props.plugin} stage={stage()} acts={acts} />
        </div>
      </header>

      <Show when={refused()}>
        {(why) => <p class="mt-3 rounded-control bg-alarm/10 px-3 py-2 text-label text-alarm" data-testid={TESTID.pageRefused}>{why()}</p>}
      </Show>
      <Show when={said()}>
        {(line) => <p class="mt-3 rounded-control bg-pill px-3 py-2 text-label text-muted" data-testid={TESTID.pageAskSaid}>{line()}</p>}
      </Show>

      {/* DELETING IS A SECOND PRESS, in the page rather than in a dialog: the
          thing being ended is on screen behind it, which is the whole reason
          to confirm at all. The sentence names what goes — the folder and the
          decision about it — and what does not. */}
      <Show when={removing()}>
        <Banner tone="red" testid={TESTID.pageDelete + "-asking"}>
          <b>Delete {source().title}?</b> Its folder <code class="font-mono">{source().folder}</code> and the
          decision you made about it both go. The conversation that built it stays in Chats.
          <span class="ml-2 inline-flex gap-2">
            <button type="button" class="cursor-pointer rounded-control border-0 bg-alarm px-2 py-1 text-paper"
              data-testid={TESTID.pageDeleteConfirm} disabled={busy()} onClick={() => acts.remove()}>Delete</button>
            <button type="button" class="cursor-pointer rounded-control border border-line bg-transparent px-2 py-1"
              data-testid={TESTID.pageDeleteKeep} disabled={busy()} onClick={() => setRemoving(false)}>Keep it</button>
          </span>
        </Banner>
      </Show>

      <Show when={stage() === "paused"}>
        <Banner tone="amber" testid={TESTID.pageBanner}>
          <b>{changedSaid(props.plugin)}</b> Nothing new runs until you say so. It is off meanwhile.
        </Banner>
      </Show>
      <Show when={stage() === "broken"}>
        <Banner tone="red" testid={TESTID.pageBanner}>
          {faultSaid(props.plugin) ?? "It could not start, and gave no message."}
        </Banner>
      </Show>

      <Show when={source().readme !== undefined && stage() !== "paused"}>
        <Block heading="What it does">
          {/* THE README, RENDERED — the author's own prose through the app's
              own pipeline, never a second renderer and never raw text. THE
              PROSE ONLY: this file is also where a plugin's own chat is tied
              (`chat-agent-session:` in its front matter), and a block handed
              to a renderer as body is drawn as text above the title — so it
              is cut here exactly as the note page cuts it (`@olai/format`'s
              `proseIn`). */}
          <div data-testid={TESTID.pageReadme}>
            <Markdown from={`${source().folder}${PLUGIN_README_FILE}`} source={proseIn(source().readme ?? "")} class="olai-md" />
          </div>
        </Block>
      </Show>

      <Show when={stage() === "building"}>
        <Block heading="The code" note={source().folder}>
          <Landing source={source()} />
          {/* THE READER'S WAY PAST IT. *Being built* ends when the agent says
              so, and an agent that stopped saying anything — a serve restarted
              mid-build, a conversation somebody closed — would otherwise leave
              this screen up for ever. The files are listed above it, so what
              this offers is reading what is actually there. */}
          <button
            type="button"
            class="mt-3 cursor-pointer rounded-control border border-line bg-transparent px-2 py-1 text-label text-muted hover:text-ink"
            data-testid={TESTID.pageReadAnyway}
            onClick={() => setRead(true)}
          >I'll read it now</button>
        </Block>
      </Show>

      <Show when={stage() === "on"}>
        <Show when={(props.plugin.configurationValues ?? []).length > 0}>
          <Block heading="Settings" note="Saved in Settings.olai, for everyone using this directory">
            <div class="flex flex-wrap gap-4">
              {/* KEYED BY THE LEAF'S OWN KEY, which is what keeps a knob a
                  person is typing in from being rebuilt under the caret: the
                  roster hands over a fresh array of fresh objects on every
                  snapshot, and a plain `<For>` over those replaces every row
                  whenever anything anywhere in the vault moves. The plugins
                  panel keys the same controls for the same reason. */}
              <For each={props.plugin.configurationValues ?? []} keyed={(value) => value.key}>
                {(value) => (
                  <div data-testid={TESTID.pageKnob} data-key={value().key}>
                    {/* The plugins panel's own control, over the leaves this
                        plugin declared. Not a copy of it: one knob, one
                        validation, one write door. */}
                    <Control name={props.plugin.name} value={value()} configure={props.management.configure} />
                  </div>
                )}
              </For>
            </div>
          </Block>
        </Show>
      </Show>

      <Ask item={readme()} name={source().title} chat={source().chat === true} />

      <Show when={(source().uses ?? []).length > 0}>
        <Block heading="What it uses" note={stage() === "paused" ? "unchanged" : undefined}>
          <ul class="m-0 flex list-none flex-col gap-1 p-0 text-label" data-testid={TESTID.pageUses}>
            <For each={source().uses ?? []}>
              {(use) => (
                <li class="flex flex-wrap items-baseline gap-2">
                  <span class="text-ink">{use.said}</span>
                  <code class="rounded-control bg-pill px-1 font-mono text-caption text-muted">{use.named}</code>
                </li>
              )}
            </For>
          </ul>
          <p class="mt-2 text-label text-muted" data-testid={TESTID.pageTrustSaid}>
            Read from the code's own imports. {TRUST_SAID}
          </p>
        </Block>
      </Show>

      <Show when={stage() !== "building"}>
        <Block
          heading={stage() === "paused" ? "What changed" : "The code"}
          note={stage() === "paused" ? "since the version you turned on" : "Read it, or don't. It is all here."}
        >
          <Code source={source()} at={props.file} diffing={stage() === "paused"} />
        </Block>
      </Show>

      {/* THE PHONE'S FOOT: one decision, where a thumb is, with the standing
          sentence under it. */}
      <div
        class={`sticky bottom-0 ${LAYER.row} -mx-4 mt-8 flex flex-col gap-1 border-t border-line/60 bg-panel px-4 pt-3 ${CLEARANCE} md:hidden`}
        data-testid={TESTID.pageFoot}
      >
        {/* THE `•••` IS HERE TOO, and leaving it out was not a simplification:
            *Always trust changes* and *Delete…* live in it, and on a handset
            there is no other copy of this page — so a plugin made on a phone
            could not be deleted on one. It sits beside the decision rather
            than inside it, which is why the primary still fills the row. */}
        <Verbs plugin={props.plugin} stage={stage()} acts={acts} foot />
        <p class="m-0 text-caption text-muted" data-testid={TESTID.pageTrustSaid}>{TRUST_SAID}</p>
      </div>
    </section>
  )
}

/**
 * THE CONVERSATION THAT BUILT IT, IN THE PANE BESIDE — once, while this page
 * is one a decision is waiting on.
 *
 * Its own child under a `<Show>`, so the effect exists exactly while there is
 * a chat to open and a door held to open it: with chat off, or no router,
 * there is no component here at all rather than an effect asking every frame
 * whether it may run. Opening is a one-shot per note — this tracks which chat
 * it opened, not whether a pane is still showing it, so a reader who closed
 * that pane is not fought with. Chat decides where it lands and what happens
 * when a pane already has it (`olai-plugin-chat/beside`), so this cannot open
 * a second copy of the conversation.
 *
 * THE READER STAYS ON THE PAGE THEY ASKED FOR. A pressed *Open beside* takes
 * the reader to the conversation, which is what a person who pressed it meant;
 * this one nobody pressed, so the focus goes back to the pane this page is in.
 * Left in the new pane, every navigation after it — the mint's own landing, a
 * notification pressed, a verb on this page — would replace the conversation
 * instead of the page.
 */
function Beside(props: { readonly door: BesideDoor; readonly item: AgentItem; readonly from: () => number }) {
  /**
   * THE MOUNT IS THE DECISION, and this is what it does once.
   *
   * `<Show when={watching() && open()}>` is the derivation — a page a decision
   * is waiting on, with a chat to open and a door held to open it — and this
   * component exists exactly while that sentence is true, under a page that is
   * KEYED BY THE PLUGIN'S WORD ({@link PluginPage}), so one mount is one
   * plugin's one docking. So the opening is this component's SETUP and not a
   * watch: there is nothing here to follow, and a second answer to the same
   * question would be a second pane for a conversation that is already beside
   * the page.
   *
   * IT WAS AN EFFECT and the apply is where it was wrong, which is a rule
   * about the whole of this tree rather than about a pane: an effect's apply
   * is an untracked window, and navigating is a VERB — it reads the standing
   * workspace, this row's claim table and the route grammar to compose the
   * address it pushes (`olai-plugin-navigation`'s `workspace.ts`,
   * `pages.ts`). Read there, every one of those is a read nothing tracks, and
   * dev said so about ninety times per arrival on this page (Solid's
   * STRICT_READ_UNTRACKED, "an effect callback"). A navigation belongs to the
   * gesture that caused it — a press, a landing, or, as here, a page coming
   * into existence that says where its conversation goes.
   */
  onSettled(() => {
    const seen = autoOpened()
    const key = itemKey(props.item)
    if (seen?.has(key) === true) return
    seen?.add(key)
    props.door.open({ item: props.item, from: props.from() })
    // THE READER STAYS ON THE PAGE THEY ASKED FOR (see the header).
    router()?.focus(props.from())
  })
  return null
}

/**
 * *ASK FOR A CHANGE…* — the way into the conversation that builds this
 * plugin, in the pane beside the page.
 *
 * THE CHAT IS THE README NOTE'S (`../index.ts`'s `readmeItem`), so this is
 * the same conversation that note's own page offers, reached from the page a
 * person is actually on. Where the plugin has no chat yet the words say so —
 * *Ask about <Title>…* — and the press still goes to that chat's page, which
 * is where a chat about it is started.
 *
 * THE DOOR IS CHAT'S (`olai-plugin-chat/beside`): which pane a conversation
 * goes in, and what happens when one already has it, are chat's to decide.
 * With chat off — or no router — nothing is held and this row draws nothing,
 * which is the honest absence rather than a verb that cannot work.
 */
function Ask(props: { readonly item: AgentItem; readonly name: string; readonly chat: boolean }) {
  const here = useHere()
  /** A DOOR THAT CAN WORK, and no other: with a chat there is one to open,
   *  and with none there has to be an engine this machine can start — a serve
   *  with no agent at all says what is missing in words elsewhere on this
   *  page rather than drawing a row that would open a dead end. */
  const offered = () => beside() === undefined ? undefined
    : props.chat || (engines()?.installed() ?? []).length > 0 ? beside() : undefined
  return (
    <Show when={offered()}>{(door) =>
      <section class="mt-6" data-testid={TESTID.pageAsk}>
        <button
          type="button"
          class="flex w-full cursor-pointer items-baseline gap-2 rounded-control border border-line/60 bg-transparent px-3 py-2 text-left text-body hover:bg-ink/5"
          data-testid={TESTID.pageAskChange}
          onClick={() => door().open({ item: props.item, from: here() })}
        >
          <span>{props.chat ? "Ask for a change…" : `Ask about ${props.name}…`}</span>
          <span class="text-label text-muted">
            {props.chat ? "opens the conversation that built it beside this page" : "opens a chat about this plugin beside this page"}
          </span>
        </button>
      </section>
    }</Show>
  )
}

/** WHICH FILES HAVE LANDED, while an agent is still writing the folder. It is
 *  what the page can honestly say about a build in flight: a roster sees files,
 *  not keystrokes. */
function Landing(props: { readonly source: Defined["source"] }) {
  const rows = () => [
    { file: PLUGIN_README_FILE, there: props.source.readme !== undefined, said: "what it does, for people" },
    { file: PLUGIN_SERVER_FILE, there: props.source.server.trim() !== "", said: "what runs on the server" },
    { file: PLUGIN_BROWSER_FILE, there: props.source.browser !== undefined, said: "what draws in the page — optional" },
    ...codeFilesOf(props.source)
      .filter((one) => one.text !== undefined && one.path !== PLUGIN_SERVER_FILE && one.path !== PLUGIN_BROWSER_FILE)
      .map((one) => ({ file: one.path, there: true, said: "code the plugin may import" })),
  ]
  return (
    <ul class="m-0 flex list-none flex-col gap-1 p-0 font-mono text-label">
      {/* KEYED BY THE PATH. The list is minted afresh on every frame of the
          folder, and the rows a build has not changed are the same row — by
          identity they were a new one each time, and every line was thrown
          away and drawn again while the agent wrote. */}
      <For each={rows()} keyed={(row) => row.file}>
        {(row) => (
          <li class="flex items-baseline gap-2" data-file={row().file} data-written={row().there ? "yes" : "no"}>
            <span class={{ "text-done": row().there, "text-muted": !row().there }} aria-hidden="true">{row().there ? "✓" : "·"}</span>
            <span class={{ "text-ink": row().there, "text-muted": !row().there }}>{row().file}</span>
            <span class="font-sans text-caption text-muted">{row().there ? "written" : "waiting…"} · {row().said}</span>
          </li>
        )}
      </For>
    </ul>
  )
}

/** The banner's own sentence about a paused plugin: how much moved, and in
 *  which file. Read off the same walk the block below it draws. */
const changedSaid = (plugin: Defined): string => {
  const halves = codeFilesOf(plugin.source)
    .filter((one) => one.approved !== undefined)
    .map((one) => ({ file: one.path, was: one.approved, now: one.text ?? "" }))
  if (halves.length === 0) return "The code changed since you turned it on."
  const counted = halves.map((half) => ({ file: half.file, lines: changedCount(diffLines(half.was!, half.now)) }))
  const total = counted.reduce((sum, half) => sum + half.lines, 0)
  const where = counted.length === 1 ? ` in ${counted[0]!.file}` : ""
  return `${total} ${total === 1 ? "line" : "lines"} changed${where}.`
}

/**
 * THE SENTENCE OVER A PLUGIN THAT IS NOT RUNNING — amber for *paused*, red for
 * *could not start*.
 *
 * NO `data-tone` ON IT, and that is this app's rule rather than an omission: a
 * mood READ FROM A VALUE is `SaidLine`'s and nobody else's (`@olai/web`'s
 * `claims.test.ts`), because four surfaces deciding for themselves what
 * alarmed looks like and how it is announced is the drift that component
 * ended. This is not one of those lines — it is a box with two skins — so what
 * it carries is its testid, its skin, and the `role` the skin implies.
 */
function Banner(props: { readonly tone: "amber" | "red"; readonly testid: string; readonly children: unknown }) {
  return (
    <p
      class={[
        "mt-4 rounded-control px-3 py-2 text-label",
        { "bg-alarm/10 text-alarm": props.tone === "red", "bg-doing/10 text-ink": props.tone !== "red" },
      ]}
      data-testid={props.testid}
      role={props.tone === "red" ? "alert" : "status"}
    >
      {props.children as never}
    </p>
  )
}

/** One section of the page: a heading, an optional aside in the heading, and
 *  whatever is under it.
 *
 *  THE PROP IS `heading` AND NOT `title`, which is this client's own rule
 *  rather than taste: `title=` in a face is swept repo-wide (`@olai/web`'s
 *  `claims.test.ts`), because the DOM attribute of that name is a tooltip no
 *  screen reader and no touch screen reaches — and a prop spelled the same way
 *  is a file the sweep cannot tell apart from the mistake. */
function Block(props: { readonly heading: string; readonly note?: string; readonly children: unknown }) {
  return (
    <section class="mt-6">
      <h2 class="m-0 flex flex-wrap items-baseline gap-2 text-body font-semibold">
        {props.heading}
        <Show when={props.note}>{(note) => <small class="font-normal text-label text-muted">{note()}</small>}</Show>
      </h2>
      <div class="mt-2">{props.children as never}</div>
    </section>
  )
}
