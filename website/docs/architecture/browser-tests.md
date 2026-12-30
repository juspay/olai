# The browser tests

olai's browser suite starts a real server and a real Chromium and drives them through Cucumber features, covering 3,140 entries in 389 feature files.

## Run the suite

```bash
just e2e                # every feature, against the development build
just e2e-shipped        # the @shipped-build features, against the shipped build
just e2e-fast-remote    # the same job on the remote Linux machines
```

`just e2e` builds `.#olai-solid-dev`, the same binary with Solid's development build in its browser code, and runs every feature against it. A scenario in which Solid reports a problem fails, unless the allowance list names it.[^e2e][^judge] `just e2e-shipped` builds `.#olai`, the binary a user runs, and runs the features tagged `@shipped-build` against it.[^shipped] `just e2e-fast-remote` runs the job on the remote Linux machines, through the copy of Odu this tree pins, on `x86_64-linux`.[^remote] To run one feature or one scenario yourself:[^vars]

```bash
export OLAI_BIN="$(nix build .#olai-solid-dev --no-link --print-out-paths)/bin/olai"
export OLAI_E2E_SOLID=development
nix develop .#e2e -c bash
cd packages/tests

bun run test                                     # everything
bun run test ../plugins/outlines/e2e/features/see_the_outline.feature     # one feature
bun run test ../plugins/outlines/e2e/features/see_the_outline.feature:45  # one scenario
```

## What a failure leaves behind

A scenario that fails leaves a note, the server's log and a screenshot of the whole page, in one directory per attempt.[^evidence] The note says which scenario and which step failed, what address the page was on, and every error the page's console recorded.[^note]

## Which files a scenario is served

Each scenario is served one of the directories of test files under `packages/tests/fixtures/`, chosen by a `@corpus:<name>` tag on the scenario.[^corpora] Those directories are read-only, so a scenario that writes asks for `@scratch:<name>` instead.[^scratch] No scenario talks to a real coding agent: each coding agent has a scripted stand-in instead.[^fakes]

## What the suite covers

Cucumber runs those 3,140 entries as about 3,300 cases.[^count] What each group of features proves, which unit tests the browser tests repeat, what a run costs, and what nothing tests at all are in the closed blocks at the foot of this page.

[^e2e]: `just e2e` and `just e2e-shipped` are jobs `just check` runs. The suite picks how many workers to run from the machine: the number of cores minus one, up to four, and from twenty cores up, one worker per four cores, up to eight.

[^judge]: Solid's problem reports are judged per scenario: one the allowance list in `packages/web/src/solid-diagnostics.ts` does not name fails the scenario, with each report's place, owner and stack. The list names a few reports from inside Kobalte's own components, each with its upstream issue. Each scenario first checks that the page's code is the Solid build `OLAI_E2E_SOLID` names, and fails if it is not.

[^shipped]: The `@shipped-build` features cover one path each through the outline, a document, editing, the row menu, a plugin the directory defines and a conversation. They run with no retry, so the minified production build is shown working end to end. `tabs/switch_benchmark.feature` prints switch times. `chat/switching_is_instant.feature` fails on this build only when, at the 19th of 20 presses, a switch between chats with tabs is over 100 ms or a press that draws a chat's page is over 175 ms.[^alone]

[^alone]: Both timing features are tagged `@alone`: such a scenario is started only when no other scenario is running, and none is started beside it, so the time it measures is the app's own (`packages/tests/support/alone.ts`). A run that does not set `OLAI_E2E_SOLID` fails these timings rather than judging nothing.

[^remote]: On the remote machines, Odu takes up to nine free run slots and tells Cucumber how many it got, and Cucumber splits the list of scenarios into that many pieces. The watching stops after ten minutes, which ends the watching and not the remote work. `nix run .#odu -- ci cancel --run <id>` stops the run itself.

[^vars]: The environment variables a run reads are in the closed block at the foot of this page: `OLAI_BIN`, `OLAI_URL`, `HEADLESS`, `CUCUMBER_PARALLEL`, `CUCUMBER_TAGS`, `CUCUMBER_RETRY`, `OLAI_TEST_SLOW`, `OLAI_TEST_VERBOSE`, `OLAI_E2E_SOLID` and `OLAI_E2E_SOLID_FINDINGS`.

[^evidence]: Evidence lands in `$XDG_STATE_HOME/olai/e2e-evidence/<attempt>`, which `OLAI_E2E_EVIDENCE` overrides. Each file is named for the worker, a counter, the feature, the scenario and the case, with the suffix `.txt`, `.server.log` or `.png`. The directory sits outside the run's own tree, so a second attempt on one commit keeps the first attempt's evidence.

[^note]: The note's lines also go to the run's output, each prefixed `olai-e2e-evidence:`, and `just e2e` prints the notes and lists the kept files when the run ends.

[^corpora]: The directories of test files are `good`, `broken`, `tangled`, `empty`, `typed`, `chat`, `journal`, `agenda`, `morning-agenda`, `lanes`, `google`, `odu-run`, `plugins`, `plugin-services`, `browser-services`, `browser-services-failed` and `wikilinks`.

[^scratch]: A scenario tagged `@scratch:<name>` is served a temporary copy of that directory. `@share-scratch` shares one copy per worker and puts the files back as they were between scenarios.

[^fakes]: Each scripted stand-in sits under `packages/plugins/<name>/e2e/fake/`, is found through the generated list of them, and is built on the shared ACP code at `packages/tests/agent/`. Under `@browsing-live` the browsing plugin runs the real Playwright Chromium and the real Playwright MCP instead of the stand-in. `bin/broken-git/git` is a `git` that is found on the path and fails.

    The step `the harness keeps distinct sessions on disk` turns on the stand-in agent's own store, so session ids are unique, only sessions that were prompted can be listed, and a replay survives a restart.

[^count]: The count is of Gherkin entries, where a scenario outline counts once.

<details>
<summary>The environment variables a run reads</summary>

| Variable | What it does |
| --- | --- |
| `OLAI_BIN` | The executable the harness starts, one server per directory of test files. Set this or `OLAI_URL`, never both. |
| `OLAI_URL` | A server you are already running, reused as it is, with `OLAI_CORPUS` naming what it serves. |
| `HEADLESS` | `false` opens a visible browser. Add `PWDEBUG=1` to step through. |
| `CUCUMBER_PARALLEL` | Worker count, `1` for a serial run. |
| `CUCUMBER_TAGS` | Replaces the default filter, `not @skip`. |
| `CUCUMBER_RETRY` | Retry budget, 0 by default. |
| `OLAI_TEST_SLOW` | How much Chromium slows the drawing down, to reproduce a race a busy machine loses. |
| `OLAI_TEST_VERBOSE` | Sends the server's own output into the test output. |
| `OLAI_E2E_SOLID` | `development` or `production`: which Solid build the page must carry, checked before each scenario. Unset, that check is skipped. Solid's reports are judged either way. |
| `OLAI_E2E_SOLID_FINDINGS` | A file every Solid report of the run is appended to, one JSON line each, with its scenario. |

</details>

<details>
<summary>Each agent's scripted stand-in</summary>

| Fake | Stands in for |
| --- | --- |
| `claude` | the Claude Code ACP adapter, with its sign-in and its stored sessions |
| `codex` | `codex-acp`, the activity messages it sends and its refusal to be steered mid-turn |
| `opencode` | opencode's version 2 messages, run as the copy `OLAI_OPENCODE` names |
| `omp` | Oh My Pi, named the same way by `OLAI_OMP` |
| `antigravity` | Antigravity CLI's `agy acp`, named by `OLAI_AGY`, refusing any other command line |
| `pi` | both parts of pi: the `pi` that `OLAI_PI` names, which is what offers to link your account, and `pi-acp` |
| `kolu` | kolu's padi socket, placed on the server's `PATH` |
| `browsing` | the Playwright MCP that a conversation's browser attaches to |

</details>

<details>
<summary>What each workflow proves</summary>

One row per group of feature files.

| Workflow | Entries | What it proves |
| --- | --- | --- |
| Serving a directory | 35 | A directory of outlines, one with none, one whose first outline is broken, and a page read over plain HTTP from another machine. |
| Making files, and capture | 64 | New outlines and documents from each entry point, name collisions, deletion, quick capture, and the names olai gives its own files. |
| Typing an outline | 207 | Keys, parked rows, the caret and the selection, fast typing, paste, IME composition, and a save held back mid-edit. |
| Moving rows about | 111 | Split and merge, indent, duplicate, move to another file, multi-selection, and drag between panes. |
| Undo and redo | 32 | Text, structure and notes undone in turn, history across a plugin rebuild, and history cleared on navigation. |
| Marks and the Trash | 34 | Marking work, refusing to complete a parent, trashing and restoring, and a confirmation that arrives late. |
| Properties, references and backlinks | 67 | Adding and correcting properties, typed values, two writers at once, prerequisites, mirrors, and backlinks after a rename. |
| Zoom, breadcrumbs and folds | 37 | Zooming into a node, folds remembered across a visit, and a permalink whose node is deleted or moved. |
| The row menu | 45 | The `•••` groups and submenus by mouse, keyboard and touch, and the order in which overlays dismiss. |
| Search and filtering | 68 | Queries through the real boxes, results that change while the query is open, and narrowing a page in place. |
| The palette | 73 | Levels and crumbs, value levels, validation, a refused second submit, a step with no second way, modality, a refusal over a full list, and a write whose answer is late. |
| Tabs | 82 | Opening, closing, reordering, sticky headers, per-tab history and scroll, phones, and panes retained across a switch. |
| Panes and the sidebar | 133 | A second pane with its own navigation, resizing, and where a press in the sidebar, the palette, a plugin's key or a notification lands. |
| Addresses and links | 74 | What a click, a modifier click and the link menu do with every kind of link, missing targets, and plugin routes in history. |
| Documents | 197 | Editing markdown, headings and fragments, wikilinks, drafts across a plugin rebuild, dead links, and a document that will not read. |
| Saved pages | 50 | A `.html` file drawn in a locked-down frame: what it may load, what its own scripts do, how it is sized, and what an unreadable file says. |
| Pictures, PDF, CSV and the plugins that claim them | 20 | Each kind's page, when a picture is fetched, a table wider than the column it is drawn in, and a kind switched off. |
| Days, the agenda and reminders | 137 | Setting and clearing dates, repeating work, the agenda on Now and its menu, the count beside **Now**, the Today row, daily notes, and a reminder that rings once. |
| The ledger | 39 | A `.journal` page whose arithmetic adds up by hand, odd lines, a broken or empty file, and one rewritten under an open page. |
| Google | 49 | Connecting an account, Google's questions on the Google line, the calendar, mail, Drive and Docs tools an agent calls, labels, drafts, free times, comments and suggested edits in a document, the service switches, and the alert on new mail. |
| Git | 40 | The Commit readout, choosing files, committing automatically and pausing that, push policy, and the git plugin going away and coming back. |
| Choosing an agent, and signing in | 197 | Where an agent is offered with none, one or several installed, the sign-in card, how each agent talks, downloading an agent, and a shutdown in the middle of a turn. |
| A conversation | 232 | Sending, streaming, tool rows and diffs, a missing markdown renderer, refused writes, the newest rows drawn, the chat in the pane beside the page, and a restart with chats still live. |
| Drafts, completions and context | 83 | Completion in the composer, node chips, rows, files and transcript lines dropped in, and context across a remount. |
| Attachments | 24 | The picker and the drop, the 50 MiB cap, two files of one name, and an upload across a dropped connection. |
| Questions and attention | 30 | A question with choices or free text, drafts kept per node, unread conversations and the **Asleep** line's count of them, and what rings and what does not. |
| Node agents | 317 | A conversation bound to a node: folds, the node's page, its earlier chats beside it, the sidebar's **Chats** list, saying something to a chat from the palette, fresh sessions, capacity, sleep and sending after one, reconnection and filing. |
| Tool servers | 15 | Which servers a conversation names, one that fails to start, a chat that may read only the directory and the lists' read tools, and an agent outside olai reaching it over `/mcp`. |
| The agent's browser | 16 | The agent attaching to the Chromium olai launched, the address bar, and what a tool call does to the page. |
| Terminals and CI runs | 35 | A property that opens a live terminal, its target changing, kolu switched off with a screen open, and a lane's run. |
| Plugins, settings and transports | 66 | Plugins switched off and on, settings files and their policy, transports, and failures. |
| A plugin the directory defines | 83 | Asking for one and watching it built, its page in every state, turning it on, trusting and deleting it, its environment variables, the sidebar section and what rings. |
| Preferences, theme and identity | 74 | The three headings, theme and font, promoted plugin settings, forced colours, and who the proxy says you are. |
| The shell, on a desk and on a phone | 68 | The header, the health dot, the bar at the bottom of a phone screen, keyboard chords, reduced motion, and an entry point that fails to load. |
| Staying live | 24 | Going offline and reconnecting, writes from outside, a half-open socket, drafts that survive an outage, and what the server's log says about each way a connection drops. |
| Link previews | 45 | The hover card for a node, a document and a conversation link, a hover that wakes no sleeping chat, and the kinds that offer none. |
| Dictation | 38 | The microphone in the chat box and an outline, phrases typed at the caret and into the next row, where the audio goes, every refusal, the key and palette row, and nothing listening out of sight. |
| The Now page | 78 | The front page before an agent is picked, what its agent is handed, recorded widgets, the timer, a failed update, its chat that changes in your own turn, and a plugin with two lists. |

</details>

<details>
<summary>Where the browser repeats a unit test</summary>

A scenario has to be worth a browser: grammar, meaning and pure logic belong in the unit tests. These overlaps are kept on purpose, because the path through the browser is where the behaviour has broken before.

| What the unit tests cover | What the browser adds |
| --- | --- |
| Shared readings and page lease lifetimes | Two tabs and several folds, a plugin rebuild, a server restart, and one reader leaving while another stays. |
| Idle and capacity eviction | The refusal shown in the row menu, where the conversation shows in the sidebar's **Chats** list, clicking to resume, and prompts after it recovers. |
| Session succession and agent boundaries | Real distinct sessions, choosing a fresh, historical or current one, and the identity on the agent line. |
| Attachment chunking and the cumulative cap | The real picker and drop, asynchronous reads, previews and drafts surviving, and the bytes the agent reads back. |
| Unique question ids, and late answers refused | Draft answers staying apart across node selection, a drawer remount and an agent restart. |
| Pending undo entries and failed replay | The real order of blur-save and key events, retained text, and Undo and Redo pressed in the browser. |
| Title and property preconditions on a write | The browser sending the baseline it read, the refusal staying visible, and the draft staying correctable. |
| Navigation lanes: apply, seek and bounce | An asynchronous `history.go`, a popstate landing on another tab's entry, and Back after a reload. |
| The tab store, its list operations and saving it | The tab strip's gestures in the real app frame, real `localStorage` across a reload, and the address winning over the tab that was saved as frontmost. |
| Deriving the selected files for a commit | The prepared state surviving a plugin rebuild, and the commit holding exactly the reviewed files. |

Similar wording is not a reason to delete a scenario. Removing a drag's source against removing its destination, phone against desktop entry points, and a reload against a server restart each drive different data, handlers or lifetimes.

</details>

<details>
<summary>What a run costs</summary>

The timings come from reports of past runs, so they give a loose bound on the cost rather than a benchmark.

- A remote run takes as long as its slowest piece, and each piece runs its own `install` step at the same time as the others, reported under a name such as `e2e[2-of-3]::install`.
- The attachment scenario that uploads and hashes 50 MiB takes 4.11 seconds.
- Navigating nine rows with every scope taken takes 16.71 seconds.
- The three idle-timer cases take 9.20 to 10.01 seconds each.
- A reconnection scenario spends about ten seconds waiting for the real connection state to read `reconnecting`, and that wait is doing real work.

</details>

<details>
<summary>What no scenario tests</summary>

The suite passing is necessary, and it does not show that something nothing tests works. These are the gaps that remain.

- A second browser window: live sync between two of them, and an unread conversation acknowledged in one.
- `Shift` with the secondary button on a tab, falling through to the browser's own menu.
- `ArrowLeft` and `ArrowRight` inside a focused tab strip.
- A stored tab set naming a route whose plugin has left.
- The drop bar drawn while a tab is dragged.
- A question another plugin raises while a palette level is open.
- The **Page not found** view of a departed self-drawn route, and a self-drawn page's own loading state.
- The operating system's own IME candidate picker.
- An unreadable `.html` page becoming readable again.
- `Escape` inside an open submenu of the row menu, and typeahead in it.
- Two machines sharing one directory invalidating each other's session references.
- A conversation whose node agent is evicted between a line being heard and the tab acknowledging it.
- Live model output: every scenario drives a scripted agent.
- A real microphone and the browser's own speech recognition: its permission prompt, how well it hears, Chrome's speech-pack download, and Safari and Firefox. A scenario that dictates drives a scripted recogniser, and every other scenario runs in a browser with none.
- A live `claude auth login` or Codex device-code sign-in, and the sign-in card's colours and phone layout.
- A real `omp` or `agy` process: everything the tests know about how either talks comes from its stand-in.
- The memory-tidying pass, run against a real agent.
- A host that refuses Chromium's sandbox, and a Chromium that crashes while the browsing plugin runs.
- The browsing plugin switched off while a conversation's own browser is attached, and IME composition, drag-and-drop or file upload inside a browsed page.
- macOS beyond the build check: the aarch64-darwin Chromium path runs only there.

</details>
