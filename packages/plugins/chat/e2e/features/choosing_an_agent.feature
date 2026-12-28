Feature: Choosing a node agent's engine
  Each agent here is its stand-in, which speaks as the version olai
  downloads. The stand-in's header names that version and how it was read;
  a scenario's comment says what a person sees.

  Background:
    Given I open the outline "house.olai"
    And I show the done nodes
    And I mark the page

  @opencode @scratch:chat
  Scenario: The node menu offers claude and opencode
    When I open the node menu of "kitchen"
    Then chat's "Start an agent" in the node menu opens a submenu
    When I open the node menu's "Start an agent" agents
    Then the node menu's "Start an agent" offers the agents "Claude Code|OpenCode"

  @opencode @scratch:chat
  Scenario: An agent this machine no longer has is not a conversation to wedge on
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I remember this conversation as "opencode kitchen"
    And I ask the agent "hello"
    Then the chat eventually shows "opencode says: hello"
    When opencode is no longer installed
    And the server stops
    And the server starts again on the same port
    And I open the outline "house.olai"
    Then node agent "kitchen" is folded
    And node "kitchen" still binds remembered conversation "opencode kitchen" in "house.olai"
    When I open the "claude" agent on node "order"
    And the node agent's fold is ready
    Then the header names the agent "claude"
    And the chat input takes typing

  @opencode @scratch:chat
  Scenario: The header says who the conversation is with
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # The other half of the ruling: the header shows the agent's icon and name
    # beside the model. A mark as well as a name because the question is one a
    # person answers by looking rather than by reading.
    Then the header names the agent "opencode"
    And the header draws that agent's own mark
    And the chat input takes typing

  @opencode @scratch:chat
  Scenario: An engine that reports no account draws no chip
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # SILENCE IS NOT LOGGED OUT. opencode's fake never advertises or pushes
    # `_auth/status_update`, so the agent line says nothing about an account —
    # where the engines that do report say who, and a known logged-out state
    # says `Not signed in`.
    Then the agent line names no account
    And the header names the agent "opencode"

  @scratch:chat
  Scenario: One installed agent is not a choice
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    # Every olai before this one. Asking a one-row question is friction with no
    # answer behind it — what a person gets instead is the header saying who
    # they are talking to, which is the part they did not have.
    And the header names the agent "claude"

  @opencode @scratch:chat
  Scenario: A turn with opencode, from the box to the answer
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "shell"
    Then the chat eventually shows "ran it"
    And the page has not reloaded
    And there should be no page errors

  @opencode @scratch:chat
  Scenario: A call is named from the frame, and keeps that name while the title moves
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # Opencode 2 puts the programmatic name in a FIELD on the frame
    # (`name: "shell"`) and mints an opaque `chatcmpl-tool-<hex>` id that says
    # nothing. The `title` is not it either: this agent rewrites it under the
    # call, the way the real one does — `shell` while it starts, the command
    # once it is known — and a panel that read the title would rename the row
    # while somebody was looking at it.
    And I ask the agent "shell"
    Then the chat shows a tool call named "shell"
    And the chat shows a completed tool call

  @opencode @scratch:chat
  Scenario: A write through opencode's Code Mode reaches the outline
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # Opencode 2 hands an MCP tool to the model as JAVASCRIPT: there is no
    # `olai_outlines_done` call on this wire at all, only one `execute` whose
    # script calls `tools.olai.outlines_done`. The panel has to read the call
    # out of that script — so no permission form is drawn, the write goes
    # through the real ops layer, and the checkbox in front of a person moves.
    And I ask the agent "done order"
    Then the chat eventually shows "marked order done"
    And node "order" is done
    And the chat shows no question
    And the page has not reloaded

  @opencode @scratch:chat
  Scenario: A script that batches two of olai's calls names both of them
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # ONE call id, TWO of olai's tools — which the model does whenever it can,
    # so a row that could only name a script that ran exactly one would lose
    # the friendly title and the outline link for the commonest case there is.
    # The row is composed out of both instead, and the engine's own `execute`
    # stays under the fold.
    And I ask the agent "batch order"
    Then the chat eventually shows "batched two calls on order"
    And node "order" is done
    And the chat shows a tool call named "Read a node · Mark done"
    # ... and NO outline link and NO write story, which is the wire and not a
    # gap: both are drawn off the REPLY, a Code Mode script returns one value,
    # and which of the two calls it belongs to is said nowhere. A row that
    # drew them would be filing one answer under two questions.
    And the chat shows no story under the call
    When I unfold the tool call
    Then the tool call is called "execute" underneath
    And the chat shows no question
    # ... and with no single answer to draw, what came back is under the fold,
    # after what the script was asked to run.
    And the tool call's detail mentions "return [read, done];"
    And the tool call shows "toolCalls" once

  @opencode @scratch:chat
  Scenario: One of olai's own is answered without anybody being asked
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # The same rule at the other door: a permission REQUEST whose script calls
    # only tools of servers olai handed over is answered here and now — and by
    # the option's own kind rather than by its place in the list, because
    # opencode's options lead with an allow where the other agent's lead with
    # the refusal.
    And I ask the agent "permit kitchen"
    Then the chat eventually shows "once"
    And the chat shows no question

  @opencode @scratch:chat
  Scenario: A script olai did not hand the tools for is never approved for somebody
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # The fail-safe rule, at the door it is most likely to be widened at. Every
    # MCP tool on this wire arrives inside the same builtin, so the request
    # says `execute` for olai's own tools, a foreign server's and opencode's
    # own alike — and the only thing that tells them apart is the script. This
    # one calls a server olai never handed over.
    And I ask the agent "foreign"
    Then the chat shows a question
    # A request with patterns to save offers to remember the answer.
    And the question offers "always"

  @opencode @scratch:chat
  Scenario: A script olai cannot read in full reaches a person even when every tool in it is ours
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # THE ONE THAT MATTERS MOST, and the reason the rule is written as narrowly
    # as it is: opencode asks once per inner call and sends the same frame each
    # time, so ONE approval covers a WHOLE script. This script reaches the tool
    # table through a computed key — every tool in it is olai's, and olai still
    # cannot prove that about the parts it cannot parse. A reader that skipped
    # what it could not follow would be approving it.
    And I ask the agent "dynamic order"
    Then the chat shows a question
    And node "order" is not done

  @opencode @scratch:chat
  Scenario: A tool nothing named is never approved by failing to recognise it
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # The other REFUSE half. The frame carries no name at all, so nothing can
    # say which tool this is — and a tool olai cannot name is one a PERSON is
    # asked about.
    And I ask the agent "nameless"
    Then the chat shows a question
    # ... and a request about no tool has nothing to save, so opencode offers
    # no "Always allow".
    And the question offers "once" but not "always"

  @opencode @scratch:chat
  Scenario: The composer offers the interruption and promises no queue
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # THE PAIR THAT FLIPPED. opencode 1.17.9 had no steering and held a
    # mid-turn prompt behind the running turn; 2.2.7 advertises
    # `_meta.steering.supported` and REFUSES a second `session/prompt`
    # outright. So the composer offers the gesture and promises nothing about
    # waiting its turn — a promise this agent now does the opposite of.
    And I ask the agent "slow"
    Then the composer offers an interruption
    And the composer says nothing about queueing
    When the agent is released
    Then the agent is idle
    And the composer offers no interruption

  @opencode @scratch:chat
  Scenario: A message sent mid-turn reaches the turn in flight
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # What the gesture is ABOUT, walked end to end: with no queue behind a
    # running turn, an ordinary send while busy IS the interruption, and the
    # words go INTO the turn that is already going rather than waiting for one
    # that is not.
    And I ask the agent "slow"
    Then the chat shows a running tool call
    When I type "done order" into the chat
    And I send the chat message
    Then the chat shows my message "done order"
    # THE CLAIM: the node moves while the first turn is STILL RUNNING. Nothing
    # has been released and nothing has ended — a message that waited its turn
    # could not have done this.
    And node "order" is done
    And the agent is working
    # ... and it is not waiting for anything: it is IN the turn, so there is no
    # queue it could be in and nothing on the row to say there is.
    And my message "done order" is no longer waiting
    # ... and the call the turn is still making is still running. A clock that
    # stopped here would be the panel saying a running call had been walked
    # away from.
    And the chat says how long a running call has been going
    When the agent is released
    Then the chat eventually shows "done dawdling"
    And the agent is idle

  @opencode @scratch:chat
  Scenario: The interrupting gesture is the same door by button and by keyboard
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # One gesture, two doors — the arrangement the other leg already has, and
    # the one a hand already on the keyboard reaches for.
    And I ask the agent "slow"
    Then the agent is working
    When I interrupt the agent with "done order" by keyboard
    Then node "order" is done
    And the agent is working
    When the agent is released
    Then the agent is idle

  @opencode @scratch:chat
  Scenario: Cancel is about the turn in flight, and the panel settles
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # A person pressing cancel means the thing they have going. There is only
    # ever one on this wire now — the agent refuses a second — so the claim is
    # that it ends and the panel says so rather than sitting at "working" over
    # a turn nobody will ever hear from.
    And I ask the agent "slow"
    Then the agent is working
    When I cancel the turn
    Then the agent is idle
    And the chat says the turn was cancelled

  @opencode @agent-stored @scratch:chat
  Scenario: Reopening the conversation talks to the agent that has it
    Given node "kitchen" in "house.olai" is tied to the stored "opencode" conversation "an opencode conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    # The note beside the session id. A session id means nothing to the other
    # agent — asking it to load one gets a refusal — so the boot has to know
    # which agent this conversation is with before it has one to ask. It comes
    # back without asking again, in the same conversation, on the same agent.
    Then the chat eventually shows "opencode remembers this conversation"
    When the server stops
    And the server starts again on the same port
    And I open the app
    And the node agent's fold is ready
    And the header names the agent "opencode"
    And the chat eventually shows "opencode remembers this conversation"

  @no-agent @scratch:chat
  Scenario: With no available engine, the outline remains usable without agent controls
    Then the agent start pill on "kitchen" is absent
    And no agent fold is open
    And the outline list is shown

  @rows:vault,olai,chat,odu,ws,web-app,mcp,ui-renderer,layout,sidebar,preferences,theme,plugin-inspector,navigation,outlines,markdown,files,capture,trash,vault-plugins @scratch:chat
  Scenario: With no enabled engine, the outline remains usable without agent controls
    Then the agent start pill on "kitchen" is absent
    And no agent fold is open
    And the outline list is shown

  @opencode @scratch:chat
  Scenario: A turn that ends having said nothing says so
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # A TURN THAT PRODUCED NOTHING, and the reason it needed a scenario rather
    # than a unit test: nothing about it is an error. The agent takes the
    # prompt, sends one zero-token usage report and answers `end_turn` —
    # successfully. Every layer between the wire and the panel was working
    # exactly as designed, and what a person got for their message was an empty
    # space under it and a panel back at ready.
    #
    # It is olai's arm rather than one agent's shape, and it is driven on this
    # leg because this leg's fake is the one that can produce it on demand.
    # (opencode 1.17.9 sent exactly this for a provider key it could not
    # resolve; 2.2.7 answers a provider failure with a JSON-RPC error instead,
    # which is the scenario below.)
    And I ask the agent "silent"
    # THE CLAIM: the turn is accounted for. The words are the point — a person
    # reading this has to be told where to look, and the environment is the
    # trap (an agent olai spawns inherits olai's, not a login shell's).
    Then the chat eventually shows "ended the turn without saying anything"
    And the chat eventually shows "provider key"
    # ... and the banner is still up, unlike every other way a turn ends. A
    # notice scrolls with the transcript, and the next thing somebody does is
    # send again.
    And the panel says something went wrong
    And the agent is idle

  @opencode @scratch:chat
  Scenario: An ordinary turn is not accused of silence
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # The other half, and the one that would make the arm above useless: it
    # costs a turn that said anything at all nothing, and a panel that
    # complained after every answer would be a panel nobody reads.
    And I ask the agent "hello"
    Then the agent's answer mentions "opencode says: hello"
    And the chat does not yet show "ended the turn without saying anything"
    And the chat says nothing went wrong

  @opencode @scratch:chat
  Scenario: A turn somebody stopped is not accused of it either
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # A cancelled turn has a notice of its own. Blaming the agent for obeying
    # would be the panel arguing with the person who pressed the button.
    #
    # `hush` rather than `slow`, and that is the whole of what this pins: a
    # held turn that has ANNOUNCED something is a turn the silence arm would
    # skip anyway, so cancelling one asserts the outcome without reaching the
    # arm. This turn says nothing at all, so the cancel lands with the count
    # untouched — which is the ordinary case (a person stops a turn before it
    # has produced anything) and the one place the early return is the only
    # thing standing between them and being told the agent went quiet on them.
    And I ask the agent "hush"
    # The only thing there IS to wait for, which is the point.
    Then the panel says it is busy, with "working"
    When I cancel the turn
    And the agent is released
    Then the chat says the turn was cancelled
    And the chat does not yet show "ended the turn without saying anything"
    And the agent is idle

  @opencode @scratch:chat
  Scenario: A turn that failed after a usage frame is a message that did not land
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # A PROVIDER OUT OF QUOTA, as opencode sends it: one usage frame and then
    # a JSON-RPC error `-32003` carrying the provider's own words. A usage
    # report is not something a person can SEE, so the turn produced nothing
    # — the words did not land, and the row has to say so and offer them
    # again.
    And I ask the agent "quota"
    Then the chat shows my message "quota" as "refused"
    And the strip under my message "quota" reads "Not sent"
    # ... and it is the REFUSAL a person is told about, not a silence: the agent
    # answered, in its own words.
    And the chat eventually shows "Weekly limit reached"

  @opencode @scratch:chat
  Scenario: While a turn runs, the panel says so where a person is looking
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # The header has said this in small mono chrome beside the model for a
    # while, and it was not enough: the reader has just pressed enter, so their
    # eye is at the bottom of the panel. This is the line under their own
    # message.
    And I ask the agent "slow"
    Then the panel says it is busy, with "working"
    # THE SAME CUE FOR A READER WHO ASKED FOR LESS MOVEMENT. The dot pulses
    # here and must not pulse there — the app stills every animation in one
    # place (`@olai/appearance/chrome.css`) — but stilling a cue must never
    # delete it: the dot stays drawn, fully opaque and painted, and the strip
    # goes on saying the word. A preference about movement is not a preference
    # to be told less.
    And the live dot is pulsing
    When the reader asks for less motion
    Then the live dot holds still, and stays lit
    And the panel says it is busy, with "working"
    # ... and it goes away, which is the other half of a cue being a cue.
    When the agent is released
    Then the agent is idle
    And the panel does not say it is busy

  @opencode @agent-stored @scratch:chat
  Scenario: A message typed while a stored conversation is opening is delivered once
    Given node "kitchen" in "house.olai" is tied to the stored "opencode" conversation "an opencode conversation"
    When the next conversation load will hang
    And I press the agent "kitchen"
    Then the panel says it is busy, with "Starting"
    When I ask the agent "hello"
    And the agent is released
    Then the agent has answered "opencode says: hello" exactly once
    And the chat shows no refusal

  @opencode @omp @agent-stored @scratch:chat
  Scenario: Every engine's stored conversations are reopened with their own identity
    # THREE ENGINES, THREE TIES, and the count is the claim rather than
    # bookkeeping: a conversation names the engine it belongs to, so a node
    # tied to one talks to THAT engine — not one engine's conversation opening
    # under another's name, and not one row standing in for two. omp is the
    # third, and it is the one olai runs from a copy of its own — the one
    # `OLAI_OMP` names here, a downloaded one on a real machine — rather than
    # from a shipped adapter, so nothing on this side could have guessed it.
    Given node "kitchen" in "house.olai" is tied to the stored "opencode" conversation "an opencode conversation"
    And node "order" in "house.olai" is tied to the stored "omp" conversation "an Oh My Pi conversation"
    And node "install" in "house.olai" is tied to the stored "claude" conversation "the last conversation"
    Then the agents roster holds 3 agents
    When I press the agent "kitchen"
    Then the header names the agent "opencode"
    When I press the agent "order"
    Then the header names the agent "omp"
    When I press the agent "install"
    Then the header names the agent "claude"
    When I open the fold history
    Then the past sessions hold "an older conversation"

  @opencode @agent-stored @scratch:chat
  Scenario: History retains the listing's counts and lineage
    Given node "kitchen" in "house.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    And I open the fold history
    # WHAT THE LISTING SAID, KEPT: claude's adapter stamps a count on every
    # stored conversation and names what replaced the one a `/clear` left
    # behind, and both are drawn on the row a person picks from.
    Then the row for "an older conversation" says it has 47 messages
    And the row for "an older conversation" was superseded by "the last conversation"
    # ... and NOTHING IS INVENTED where an engine says nothing. opencode's
    # listing carries no count, so its row carries none either — read here
    # through the other way a conversation reaches a node's history: a fresh
    # session, which is olai saying what replaced what.
    When node "order" in "house.olai" is tied to the stored "opencode" conversation "an opencode conversation"
    And I press the agent "order"
    And the node agent's fold is ready
    And I start a fresh session with "OpenCode"
    And I open the fold history
    Then the row for "an opencode conversation" shows no message count

  @opencode @agent-stored @scratch:chat
  Scenario: History retains its count when the listed successor disappears
    Given node "kitchen" in "house.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    And the conversation "fake-stored-new" is gone from the agent
    And I open the fold history
    Then the row for "an older conversation" says it has 47 messages
    And the row for "an older conversation" was not superseded

  @opencode @agent-stored @scratch:chat
  Scenario: Picking a conversation of another agent switches the panel to that agent
    Given node "kitchen" in "house.olai" is tied to the stored "opencode" conversation "an opencode conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    Then the header names the agent "opencode"
    # A fresh session may hand the node to ANOTHER engine, so one node's chain
    # spans both: a row in its history then belongs to the agent this panel is
    # NOT talking to, and a session id means nothing to the wrong agent. So
    # opening it is a change of agent as well as of conversation — the same
    # change + new makes, through the same door.
    When I start a fresh session with "Claude Code"
    Then the header names the agent "claude"
    When I open the fold history
    And I open the past session "an opencode conversation"
    Then the header names the agent "opencode"
    And the opened conversation carries the title "an opencode conversation"
    And the chat input takes typing

  @opencode @agent-stored @scratch:chat
  Scenario: An engine's refused listing leaves other engines' conversations usable
    Given node "kitchen" in "house.olai" is tied to the stored "claude" conversation "the last conversation"
    And node "order" in "house.olai" is tied to the stored "opencode" conversation "an opencode conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    And I ask the agent "lose"
    Then the chat eventually shows "the conversation store is unreadable"
    # One engine's store going unreadable is ONE engine's answer: the other
    # engine's conversation opens on its own node and takes typing.
    When I press the agent "order"
    And the node agent's fold is ready
    Then the header names the agent "opencode"
    And the chat input takes typing

  @pi @scratch:chat
  Scenario: The node menu offers claude and pi
    When I open the node menu of "kitchen"
    Then chat's "Start an agent" in the node menu opens a submenu
    When I open the node menu's "Start an agent" agents
    Then the node menu's "Start an agent" offers the agents "Claude Code|Pi"

  @pi @scratch:chat
  Scenario: A turn with pi, from the box to the answer — and the banner left out
    When I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready
    # pi-acp opens a session by DOUBLING its editor-targeted startup banner as
    # an ordinary agent chunk (the `session/new` answer's
    # `_meta.piAcp.startupInfo` carries the exact string). Olai drops the
    # double, matched on the answer's own text: a transcript is a
    # conversation, this is not one, and the banner is also the one chunk
    # that could make a silent first turn look said. The banner names the
    # stand-in pi's invented version, when the stub answers one, and always
    # carries an invented context line, so the drop is held on both.
    Then the header names the agent "pi"
    And the header draws that agent's own mark
    When I ask the agent "hello"
    Then the chat eventually shows "pi says: hello"
    And the chat does not yet show "pi v0.0.0-fake"
    And the chat does not yet show "/served/AGENTS.md"
    And the page has not reloaded

  @pi @scratch:chat
  Scenario: A turn pi failed shows pi's words, and the message is marked not sent
    When I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready
    # pi answers a model error as a JSON-RPC error carrying the provider's own
    # words, which the row shows under a message marked not sent.
    And I ask the agent "fail"
    Then the chat shows my message "fail" as "refused"
    And the strip under my message "fail" reads "Not sent"
    And the chat eventually shows "out of credit"
    And the chat does not yet show "pi v0.0.0-fake"
    And the chat does not yet show "/served/AGENTS.md"

  @pi @scratch:chat
  Scenario: A turn pi ends having said nothing is still named behind the banner
    When I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready
    # A model can still finish with an empty answer, which pi-acp ends
    # `end_turn` with only a usage report. The banner chunk, drawn as speech,
    # would have counted as something said and the silence notice would never
    # fire on a conversation's FIRST turn.
    And I ask the agent "silent"
    Then the chat eventually shows "ended the turn without saying anything"
    And the chat does not yet show "pi v0.0.0-fake"
    And the chat does not yet show "/served/AGENTS.md"
    And the agent is idle

  @pi @scratch:chat
  Scenario: After a turn, the agent line shows how much context pi holds
    When I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready
    # pi reports the context after each turn; the stand-in's numbers are
    # invented.
    When I ask the agent "hello"
    Then the agent is idle
    And the panel header says the context is "12k/200k"

  @pi @scratch:chat
  Scenario: pi works a tool olai handed its conversation
    When I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready
    # THE PIN'S BRIDGE, answered: pi-acp stores the session's handed
    # mcpServers and wires them nowhere — the pin patches its `session/new`
    # spawn into `-e <bridge>` + the servers in the process env
    # (packages/plugins/pi/acp/patches/README.md's pi-mcp-servers section),
    # and the bridge registers them on pi's own extension API under the SAME
    # names this surface already reads. The scenario mirrors the wire pi-acp
    # sends for such a call: an invented opaque id, the tool's name
    # `olai_outlines_read` as the title, and the tool's answer riding its
    # card. The round trip that is protocol-true lives down in
    # packages/plugins/pi/acp/mcp-bridge/roundtrip.test.js, one SDK pair away
    # from the real servers.
    And I ask the agent "mcp read title install"
    Then the chat shows a completed tool call
    And the chat eventually shows "install the cabinets"

  @pi @scratch:chat
  Scenario: A tool of olai's that failed is drawn failed
    When I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready
    # The bridge hands pi an MCP error as a failure (`isError`), and pi-acp
    # ends that call `failed`.
    And I ask the agent "mcp fail"
    Then the chat shows 1 failed tool calls
    And the chat shows a tool call named "Mark done"
    # A FAILED CALL HAS NO REPLY, only an error, and the error is the row's
    # own: its reason, under the arguments. The owning plugin draws no card of
    # its own for it, so the error's words are said once.
    And the chat shows no story under the call
    When I unfold the tool call
    Then the tool call shows no reply
    And the tool call's detail mentions "no-such-node"
    And the tool call shows "is not a node in the loaded set" once

  @pi @scratch:chat
  Scenario: A message sent mid-turn to pi is queued and answered in order, and Interrupt is offered
    When I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready
    # A prompt sent while a turn runs is held in the adapter's own queue and
    # answered in order — the leg's word, since nothing advertises it — and
    # pi-acp advertises steering, so the interruption is drawn too. A plain
    # send queues.
    And I ask the agent "slow"
    Then the chat shows a running tool call
    And the composer says a message would queue
    And the composer offers an interruption
    When I type "hello" into the chat
    And I send the chat message
    Then the chat shows my message "hello"
    # ... and the wire's own answer to the queued message is what the panel
    # shows: the adapter's queue-announce chunk, spoken as speech where a
    # client shows speech. The composer claim above is the leg's word; this
    # line is the frames the word was the reading of.
    And the chat eventually shows "Queued message (position 1)."
    When the agent is released
    Then the chat eventually shows "done dawdling"
    And the chat eventually shows "pi says: hello"
    And the agent is idle

  @pi @agent-stored @scratch:chat
  Scenario: A pi conversation carries no invented message count
    Given node "kitchen" in "house.olai" is tied to the stored "pi" conversation "a pi conversation"
    And node "order" in "house.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    Then the header names the agent "pi"
    # pi's listing says nothing about how long a conversation is, so its row in
    # the history says nothing either — a fresh session is what puts the
    # conversation it replaced into that list.
    When I start a fresh session with "Pi"
    And I open the fold history
    Then the row for "a pi conversation" shows no message count
    # ... and the other engine on this machine is untouched by any of it.
    When I press the agent "order"
    And the node agent's fold is ready
    Then the header names the agent "claude"

  @pi @agent-stored @scratch:chat
  Scenario: Reopening a stored pi conversation talks to pi
    Given node "kitchen" in "house.olai" is tied to the stored "pi" conversation "a pi conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    # `session/load` is the adapter's own session map reattaching a fresh pi
    # to the stored file; the replays are the conversation, and the note is
    # how the boot comes back without asking.
    Then the chat eventually shows "pi remembers this conversation"
    When the server stops
    And the server starts again on the same port
    And I open the app
    And the node agent's fold is ready
    And the header names the agent "pi"
    And the chat eventually shows "pi remembers this conversation"

  @pi @scratch:chat @acp-session-features
  Scenario: Adapter-owned terminal metadata streams into a retained tool output
    When I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "slow"
    Then terminal output contains "pi command started"
    And terminal output contains "Running"
    When the agent is released
    Then the agent is idle
    And terminal output contains "Exit 0"
    And terminal output contains "pi command started"
    And terminal output contains "(no output)"

  @opencode @scratch:chat
  Scenario: OpenCode's olai write has its title, outline, clickable story and one reply
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "done order"
    Then the chat shows a tool call named "Mark done"
    And the tool call says which outline it touched
    And the chat says the write "Done"
    When I press the node "order" in the write
    Then the node "order" is focused
    When I unfold the tool call
    # The engine's own spelling underneath, which on this wire is the builtin
    # the script ran inside rather than a name the tool was announced under:
    # there is no `olai_outlines_done` frame anywhere in the conversation.
    Then the tool call is called "execute" underneath
    And the tool call's reply is shown once

  @opencode @scratch:chat
  Scenario: OpenCode's olai read has a title and outline with no write story
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "context order"
    Then the chat shows a completed tool call
    And the chat shows a tool call named "Read a node"
    And the tool call says which outline it touched
    And the chat shows no story under the call

  @opencode @scratch:chat
  Scenario: A Code Mode script that threw is still the row it was
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # The script gave up before any tool ran, so the completion reports no
    # calls at all. Nothing is olai's, nothing is named one of ours, and the
    # row is the ordinary `execute` it looks like — which is the losing
    # direction this can afford, and the one it takes.
    When I ask the agent "throw"
    Then the chat eventually shows "the script gave up"
    And the chat shows a tool call named "execute"
    And the chat shows no question

  @opencode @scratch:chat
  Scenario: An olai call the ops layer refused is still that call, with no reply to draw
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # The script ran one of olai's tools and olai refused it — a node that is
    # not there. Code Mode does NOT fail the turn for that: the `execute`
    # completes, reports the error in its metadata and returns the refusal as
    # the script's value. So the row is still the olai call it was, named and
    # linked, with nothing to draw a reply from — which is a different thing
    # from a row nobody could name, and the fold has to say so rather than
    # showing a success.
    When I ask the agent "fail"
    Then the chat eventually shows "could not mark it"
    And the chat shows a tool call named "Mark done"
    And the chat shows no question

  @opencode @scratch:chat
  Scenario: OpenCode's subagents get doors of their own, and the conversation keeps none of their calls
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # opencode 2 runs a subagent as a SESSION of its own and narrates it on a
    # channel olai has to ask for at the handshake. Two children, each with a
    # call and a word of its own: a panel reading the ordinary stream alone
    # would draw all of it in one column under the main agent, with nobody's
    # work attributable to anybody — which is what this engine did before, and
    # what it would silently go back to if olai stopped asking for the channel.
    # The children work after the reply that sent them ended, and the main
    # agent's report arrives after them, outside any prompt.
    When I ask the agent "agents"
    Then the chat eventually shows "both subagents reported"
    And the agent is idle
    And the conversation carries none of the subagent's calls
    # The call that SENT an agent out stays the main agent's own row, and says
    # which of opencode's agents it sent — read off the `subagent` call's own
    # `rawInput`, not guessed from a tool's name.
    And the chat still shows a call that sent out an "explore"
    # ... and each child's own row carries a door onto that child's work alone.
    # The door says only the COUNT here, and that is the panel being right
    # rather than a gap: on this wire a child session's row is already named by
    # what the agent was sent to do, so a door repeating it would say the same
    # words twice on two lines (`doorOf`). Which agent is behind it is proved
    # by opening it.
    When I open the agent's work from the transcript
    Then the agent's work is open, and it is "Survey the kitchen"
    And the agent's work shows 1 calls
    # Each child's rows carry their own session's title in front of the tool's,
    # which is how opencode spells them — so this door holding one and not the
    # other is the whole of the claim that two agents' work was told apart.
    And the open agent's work contains "Survey the kitchen: read" but not "Count the orders"

  @opencode @scratch:chat
  Scenario: A subagent's question is asked in the subagent's name
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # The request arrives stamped with the ROOT session — opencode asks the
    # connection, and the connection is the root's — and names the child only
    # on the call it is about. A panel that read the request's own session
    # would draw a subagent's question in the main agent's voice, which is the
    # one misattribution a permission form may never make.
    When I ask the agent "agent-asks"
    Then the chat shows a question
    And the question is drawn in the lane of the agent that asked it
    And the question's lane names itself, as "Open a terminal"
    When I choose "Allow once"
    And I answer the question
    Then the chat eventually shows "the subagent asked and was answered"

  @opencode @scratch:chat
  Scenario: A subagent that ends badly says so, in the word the agent used
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # opencode closes a child with one of three words (`completed`, `failed`,
    # `interrupted`): an `interrupted` child is one somebody stopped, not one
    # that worked. A lane that closed `completed` for all of them would be the
    # panel saying an agent that died came back.
    When I ask the agent "agent-fails"
    Then the chat eventually shows "both subagents ended badly"
    And the agent is idle
    # TWO rows end failed, and the count is the claim: each child's own card
    # closes `failed` (an `interrupted` child is not a completed one). The
    # spawning calls do not: a `subagent` call completes at once, naming the
    # child as running, and stays completed however the child ends.
    And the chat shows 2 failed tool calls

  @opencode @scratch:chat
  Scenario: A child of a child stays inside its own parent's work
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # At depth 2 the root is still the root and `parentSessionId` is the first
    # child's, so a panel that rooted a lane at the session a frame arrived
    # under would file the grandchild's work in the main column.
    When I ask the agent "agent-nests"
    Then the chat eventually shows "the nested subagent reported"
    And the conversation carries none of the subagent's calls
    When I open the agent's work from the transcript
    Then the agent's work is open, and it is "Survey the house"
    # The grandchild's own CARD belongs in its parent's work — that is the
    # nesting — but its CALLS do not: those are behind its own door.
    And the open agent's work contains "Survey the house: read" but not "Count the hinges: shell"
    When I open the nested agent's work
    Then the agent's work is open, and it is "Count the hinges"
    And the agent's work shows 1 calls
    And the open agent's work contains "Count the hinges: shell" but not "Survey the house: read"
    When I return to the parent agent "Survey the house"
    Then the agent's work is open, and it is "Survey the house"

  @opencode @scratch:chat
  Scenario: One of olai's own, called by a SUBAGENT, is answered without asking
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # The child's script is the same Code Mode script the main agent would
    # have written, and its request is stamped with the ROOT session — so the
    # auto-allow rule has to read it exactly as it reads the main agent's, and
    # the row it names has to land behind the CHILD's door rather than in the
    # conversation.
    When I ask the agent "agent-calls-olai"
    Then the chat eventually shows "the subagent marked it"
    And node "order" is done
    And the chat shows no question
    And the conversation carries none of the subagent's calls
    When I open the agent's work from the transcript
    Then the agent's work is open, and it is "Mark the order"
    And the open agent's work contains "Mark done" but not "opencode says"

  @opencode @scratch:chat
  Scenario: Cancel lands with an agent still out
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # A fan-out is the state a person is likeliest to press stop in, and the
    # one where a panel can be left saying an agent is still working after
    # everything has stopped. The main agent keeps working while its subagent
    # is out, and the panel has to settle when the turn is cancelled.
    When I ask the agent "agents-slow"
    Then the agent is working
    # ONE entry for ONE subagent: the `subagent` call completes at once,
    # naming the child, so only the child's own card is still out.
    And the strip lists 1 agents still out
    When I cancel the turn
    Then the chat says the turn was cancelled
    And the chat says it once
    And the agent is idle
    # A cancel interrupts the main session alone, so the subagent works on
    # until it ends, and then the main agent is woken and reports.
    When the agent is released
    Then the chat eventually shows "the watcher reported after the cancel"
    And the strip lists no agent still out

  @opencode @scratch:chat
  Scenario: A steer that lost the race is sent again, and heard once
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # The one race opencode's steering has: the turn goes idle in the instant
    # the steer arrives, so the agent answers `promptRequired` — one of its
    # only two outcomes — and the words have not been taken. The client sends
    # them as an ordinary prompt instead. Heard ONCE is the whole claim: a
    # client reading an unrecognised outcome as taken would lose them, and one
    # that sent without checking would double them.
    When I ask the agent "deaf"
    Then the agent is working
    When I type "hello" into the chat
    And I send the chat message
    Then the agent has answered "opencode says: hello" exactly once
    And the agent is idle
    And the chat shows no refusal

  @opencode @scratch:chat
  Scenario: The main agent's report on a subagent arrives after its reply ended
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # opencode runs every subagent in the background: the reply that sent one
    # out ends while it works, and when it goes idle the main agent speaks
    # again with no message of yours to answer. Those words belong in the
    # conversation.
    When I ask the agent "agents-later"
    Then the chat eventually shows "a subagent is out"
    And the agent is idle
    And the chat does not yet show "the watcher reported"
    When the agent is released
    Then the chat eventually shows "the watcher reported: the kitchen is quiet"

  @opencode @scratch:chat
  Scenario: While a subagent is out after the reply ended, the agent line says the agent is free
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    # No message of yours is being answered, so the agent line says what it
    # says between turns, and the box takes your next message.
    When I ask the agent "agents-later"
    Then the chat eventually shows "a subagent is out"
    And the agent is idle
    And the panel does not say it is busy
    And the chat input takes typing

  @opencode @scratch:chat
  Scenario: A message sent while a subagent is out after the reply ended is answered, and the report still comes
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "agents-later"
    Then the chat eventually shows "a subagent is out"
    And the agent is idle
    # Nothing is running, so this is an ordinary message, not one steered into
    # a turn: it is answered once and refused nowhere.
    When I ask the agent "hello"
    Then the agent has answered "opencode says: hello" exactly once
    And the chat shows no refusal
    When the agent is released
    Then the chat eventually shows "the watcher reported: the kitchen is quiet"

  # kolu: @kolu/acp-harness strands a still-running call when its turn ends, and
  # a subagent's card is one, so it reads ended and leaves the strip (PR #827).
  # The @skip comes off in the change that moves olai's kolu pin past the fix.
  @opencode @scratch:chat @skip
  Scenario: A subagent still out after the reply ended stays out until it ends
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "agents-later"
    Then the chat eventually shows "a subagent is out"
    And the agent is idle
    And the strip lists 1 agents still out
    And the chat does not yet show "never reported back"
    When the agent is released
    Then the chat eventually shows "the watcher reported"
    And the strip lists no agent still out

  # kolu and opencode: no frame on opencode's wire says a background turn began
  # or ended, so the late report has no turn to close it and stays streaming
  # (PR #827). The @skip comes off in the change that moves olai's kolu pin
  # past the fix, whether kolu decides alone or reads a new opencode frame.
  @opencode @scratch:chat @skip
  Scenario: The main agent's late report is a reply of its own, finished once the agent is idle
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "agents-later"
    Then the chat eventually shows "a subagent is out"
    And the agent is idle
    When the agent is released
    Then the agent has answered "the watcher reported: the kitchen is quiet" exactly once
    And the agent's answer "the watcher reported" is drawn apart from "a subagent is out"
    And the agent is idle
    And the chat is not streaming

  # kolu: the same stranding at a cancel; the subagent works on (PR #827).
  # The @skip comes off in the change that moves olai's kolu pin past the fix.
  @opencode @scratch:chat @skip
  Scenario: After a cancel, the strip keeps a subagent that is still working
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "agents-slow"
    Then the strip lists 1 agents still out
    When I cancel the turn
    Then the agent is idle
    And the strip lists 1 agents still out
    When the agent is released
    Then the chat eventually shows "the watcher reported after the cancel"
    And the strip lists no agent still out

  @opencode @agent-stored @scratch:chat
  Scenario: A reopened conversation keeps the spawning row and no lane
    Given node "kitchen" in "house.olai" is tied to the stored "opencode" conversation "an opencode conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    # WHAT A REPLAY CARRIES, captured rather than assumed: `session/load`
    # replays the `subagent` call and NOTHING on the child-session channel, so
    # a conversation that had a fan-out comes back with the record of the
    # delegation and no lane. That is honest — the child's own calls are not
    # in the stored conversation at all — and it is better said here than
    # discovered by somebody pressing a door onto nothing. The call replays as
    # it completed, at once, and the child's report is a message no client is
    # sent, so it is not replayed either.
    Then the chat eventually shows "opencode remembers this conversation"
    And the chat shows a tool call named "subagent"
    And the call that spawned it offers no door yet

  @pi @scratch:chat
  Scenario: Pi's olai write has its title, outline, clickable story and one reply
    When I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "mcp done order"
    Then the chat shows a tool call named "Mark done"
    And the tool call says which outline it touched
    And the chat says the write "Done"
    When I press the node "order" in the write
    Then the node "order" is focused
    When I unfold the tool call
    Then the tool call is called "olai_outlines_done" underneath
    And the tool call's reply is shown once

  @pi @scratch:chat
  Scenario: Pi's olai read has a title and outline with no write story
    When I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "mcp read title order"
    Then the chat shows a completed tool call
    And the chat shows a tool call named "Read a node"
    And the tool call says which outline it touched
    And the chat shows no story under the call

  @omp @scratch:chat
  Scenario: The node menu offers claude and Oh My Pi
    When I open the node menu of "kitchen"
    # The NAME and not the id, which is worth a scenario rather than a
    # formality because this row is a PROBE: a runnable `omp` — the copy
    # `OLAI_OMP` names here, a downloaded one on a real machine — is the
    # machine saying it has one, and the sentence a person reads is the
    # plugin's own `NAME` ("Oh My Pi", `src/install.ts`). The two
    # words a menu is built out of are a trap here — the id is `omp`, and the
    # row next along in `olai.yml` is called `pi` outright, which this name ENDS
    # in. `not-a-plugin.json` exists to say out loud that neither branding is
    # that row's; a menu that matched on the id, or read this name as that one,
    # offers the wrong agent exactly where a person cannot tell.
    Then chat's "Start an agent" in the node menu opens a submenu
    When I open the node menu's "Start an agent" agents
    Then the node menu's "Start an agent" offers the agents "Claude Code|Oh My Pi"

  @omp @scratch:chat
  Scenario: The header says who the conversation is with
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # TWO WORDS FOR ONE ROW, from two different places, and the header is the
    # half that has to agree with the machine rather than with the menu: the row
    # a person pressed said "Oh My Pi", and what the header names is the id the
    # fiber is bound under (`omp`) — which is also the string every other step
    # in this suite compares, and the key the mark is hung under. A mark table
    # that still held a closed union of three engines would draw somebody
    # else's glyph beside this name.
    Then the header names the agent "omp"
    And the header draws that agent's own mark
    And the chat input takes typing

  @omp @scratch:chat
  Scenario: A turn with omp, from the box to the answer — and its thinking left out
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # THE FIRST ENGINE HERE THAT SENDS `agent_thought_chunk`, which is what makes
    # this a claim: omp narrates its deliberation on the same feed as its prose.
    # `@kolu/acp-client`'s `agent.ts` has no case for that update kind, and
    # its default arm drops a whole kind this panel has no view for — on purpose,
    # and it says why there. Two things then follow, and this asserts both ends
    # of them: the scratchpad must not be drawn as speech (a transcript is a
    # conversation, and a model talking to itself is not one), and it must not
    # COUNT as speech either, because the silence arm is fed by the same door —
    # which is how a turn that only thought would come out looking like a turn
    # that had something to say.
    And I ask the agent "hello"
    Then the chat eventually shows "omp says: hello"
    And the chat does not yet show "weighing up hello"
    And the page has not reloaded
    And there should be no page errors

  @omp @scratch:chat
  Scenario: A command row reads the command the first frame minted, and never moves
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # THE OTHER HALF of opencode's scenario: where that agent announces a bare
    # tool name and then rewrites the title under the call (which is why the
    # shape of that row is "picked once"), this mapper's title for a command
    # tool is its `$ <command>` start text from the FIRST frame and it does
    # not move (`acp-event-mapper.ts`'s `buildToolTitle`). The tool's name —
    # `bash` — rides that first frame and no other, so it is remembered there
    # for whatever asks about the call later; the row a person reads is the
    # command, and the terminal block arrives with the call's first update.
    And I ask the agent "bash"
    Then the chat shows a tool call named "$ ls"
    And the chat shows a completed tool call

  @omp @scratch:chat
  Scenario: The write through omp's own shell reaches the outline
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # THE DOOR THIS WIRE HAS AND NO OTHER DOES, and the reason "asks nobody" is
    # true here in a stronger sense than on opencode: with omp's default
    # `tools.commands`, one of olai's tools is never announced as itself. The
    # call is omp's own `bash`, its line is `mcp__olai_outlines_done --id
    # order`, and what it ran is said only in the records on its result. Nothing
    # about those records decides a permission (the leg says so where it reads
    # them: display only), and nothing needs to: `--approval-mode yolo` lets a
    # line made only of tool commands through omp's gate, so no
    # `session/request_permission` is issued for this call at all. What the
    # records DO buy is the row — and the write still goes through the real ops
    # layer, which is the checkbox in front of a person moving.
    And I ask the agent "done order"
    Then the chat eventually shows "marked order done"
    And node "order" is done
    And the chat shows no question
    And the page has not reloaded

  @omp @scratch:chat
  Scenario: omp's olai write has its title, outline, clickable story and one reply
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # WHAT THE RECORDS BUY, walked as one row: because the leg reads the one
    # execute record the `bash` line left — `mcp__olai_outlines_done` — this
    # call is drawn as olai's own tool rather than as a shell command — the
    # friendly title in place of the command line, the outline it touched, a
    # story whose node can be pressed through, and the tool's answer read out of
    # the record's own content (`toolCommands[0].inner.rawContent`). The name
    # arrives with the first update rather than the announcement, so the turn
    # is let finish before the row is read.
    When I ask the agent "done order"
    Then the chat eventually shows "marked order done"
    And the chat shows a tool call named "Mark done"
    And the tool call says which outline it touched
    And the chat says the write "Done"
    When I press the node "order" in the write
    Then the node "order" is focused
    When I unfold the tool call
    # ... and the reply is asserted ONCE, with no progress line under it: the
    # record's text is parsed and drawn as the tool's own answer, and a row that
    # also showed the line's printed output would be saying the same thing
    # twice. Underneath is what the agent called the call: the command line its
    # first frame minted, which is what actually ran.
    And the tool call's reply is shown once
    And the tool call is called "$ mcp__olai_outlines_done --id order" underneath

  @omp @scratch:chat
  Scenario: omp's olai read has a title and outline with no write story
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # The other half of the reading, and the half that would be wrong if the two
    # tools were read the same way: `outlines_read` changes nothing, so there is
    # no story under the call and nothing for a person to press. The title and
    # the outline are still read — the recognition is about which tool this is,
    # not about what that tool did.
    When I ask the agent "context order"
    Then the chat shows a completed tool call
    And the chat shows a tool call named "Read a node"
    And the tool call says which outline it touched
    And the chat shows no story under the call

  @omp @scratch:chat
  Scenario: A shell line that runs two of olai's tools names both of them
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # ONE `bash` call, TWO records — a model joins commands on a line whenever
    # it can, so a row that could only name a line that ran exactly one would
    # lose the friendly title for the commonest case there is. The row is
    # composed out of both, once the line has finished, and the line itself
    # stays underneath. The WRITE runs first, so a row that took the first
    # record's answer off a live frame would show the write's story.
    And I ask the agent "both order"
    Then the chat eventually shows "ran two tools on order"
    And node "order" is done
    And the chat shows a tool call named "Mark done · Read a node"
    # ... and NO outline link and NO write story: both are drawn off the
    # REPLY, two records are two answers, and which one a row should draw is
    # said nowhere.
    And the chat shows no story under the call
    And the tool call shows no outline
    When I unfold the tool call
    Then the tool call is called "$ mcp__olai_outlines_done --id order; mcp__olai_outlines_read --id order" underneath
    And the chat shows no question
    # ... and with no single answer to draw, what came back is under the fold,
    # after the line that was run.
    And the tool call's detail mentions "mcp__olai_outlines_done --id order; mcp__olai_outlines_read --id order"
    And the tool call shows "wallTimeNoticeEmitted" once

  @omp @scratch:chat
  Scenario: A shell line that runs one of olai's tools and then one of omp's own is the command it looks like
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # ALL OF THEM OR NONE: the line's first update records only olai's read,
    # and its finished result records omp's own `todo` after it. Only the
    # finished line is read, so the row is never olai's, even for a moment —
    # a row named after the part of a line olai recognised would hide the rest.
    And I ask the agent "todo order"
    Then the chat eventually shows "read order and the todo list"
    And the tool call's title is exactly "$ mcp__olai_outlines_read --id order; todo --op view"
    And the chat shows no story under the call
    And the tool call shows no outline

  @omp @scratch:chat
  Scenario: A shell line that only asked one of olai's tools for help is not one of its calls
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # `--help` printed a usage and ran nothing, and omp records it as a HELP
    # record, not an execute. So the row is the command it looks like — no
    # friendly title, no outline, no story — rather than an olai tool that
    # never answered.
    And I ask the agent "help"
    Then the chat eventually shows "read the usage"
    And the chat shows a tool call named "$ mcp__olai_outlines_read --help"
    And the chat shows no story under the call
    And the tool call shows no outline

  @omp @scratch:chat
  Scenario: A shell line that runs one of olai's tools is still a person's question here
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # THE TRAP IN THE DOOR, and the one ruling that is this wire's own rather
    # than every wire's. Olai answers a permission request for one of ITS tools
    # without asking anybody — `allowedWithoutAsking` matches the name the wire
    # gives the call against the servers this session was handed. On this wire
    # the name is `bash`, remembered off the call's announcement, and that the
    # line runs `mcp__olai_outlines_add` is in the model's own command text,
    # which the approval rule never reads. So the rule cannot fire, and the
    # request lands on a person — the losing direction and the right one: an
    # approval read off a command line would be approving in the model's name.
    # The `tools.commands: false` shape, whose call IS named `mcp__<server>_…`,
    # is where this leg's auto-allow is reachable. One honesty note about the
    # witness: the REAL omp gates a line made only of tool commands on each
    # tool's own policy rather than on `bash`'s, so it is unlikely to send this
    # request for this line — what is witnessed is olai's rule and the person
    # it puts in front of one, on a frame omp can send.
    And I ask the agent "permit"
    Then the chat shows a question
    And the question offers "allow_once"
    When I choose "Allow once"
    And I answer the question
    Then the chat eventually shows "allow_once"

  @omp @scratch:chat
  Scenario: A tool nothing named is never approved by failing to recognise it
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # The fail-safe rule at the one place it can be walked end to end. The call
    # is announced with no `name`, and its id is the provider's, which names
    # nothing — so nothing can say which tool this is. A tool olai cannot name
    # is one a PERSON is asked about; a rule that widened here would be
    # approving somebody's permissions on their behalf, and the `null` the leg
    # answers is all that stands between them.
    And I ask the agent "nameless"
    Then the chat shows a question

  @omp @scratch:chat
  Scenario: A message sent while omp works goes into the reply in progress
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # omp advertises steering and no queue, and a plain `session/prompt`
    # arriving while a turn streams CANCELS that turn — so a busy send is
    # steered, never sent plain. The composer offers the interruption it
    # advertised and promises no queue; the message goes into the running turn,
    # which says it and goes on working rather than ending cancelled.
    And I ask the agent "slow"
    Then the chat shows a running tool call
    And the composer says nothing about queueing
    And the composer offers an interruption
    When I type "hello" into the chat
    And I send the chat message
    Then the chat shows my message "hello"
    And the agent's answer mentions "steered mid-turn: hello"
    And the agent is working
    And the chat does not yet show "cancelled"
    When the agent is released
    Then the chat eventually shows "done dawdling"
    And the agent is idle

  @omp @scratch:chat
  Scenario: Cancel is about the turn in flight, and says so once
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # The scope of the button on a wire that never has two turns to reach. On
    # opencode a cancel is about everything in flight, because a message sent
    # mid-turn is sitting behind the running one; here a send goes into the
    # running turn, so the press has exactly one thing to stop and exactly one
    # thing to report. `the chat says it once` is the half that would catch a
    # panel reporting the conversation's history rather than the press — a
    # notice for every turn that ever ended would be a transcript of
    # cancellations.
    And I ask the agent "slow"
    Then the chat shows a running tool call
    When I cancel the turn
    Then the agent is idle
    And the chat says the turn was cancelled
    And the chat says it once

  @omp @scratch:chat
  Scenario: A turn that ends having said nothing says so
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # The same arm the other engines are held to, walked on this wire because the
    # silence arm is generic and this is where a naive renderer would have
    # broken it: omp sends a `usage_update` and then a SUCCESSFUL `end_turn`
    # having produced nothing at all. A lone usage frame is a frame, and it used
    # to be enough to convince the panel the agent had worked on the message —
    # so what a person got back was an empty space under their words and a panel
    # back at ready. The words are the point, and the environment is the trap.
    And I ask the agent "silent"
    Then the chat eventually shows "ended the turn without saying anything"
    And the chat eventually shows "provider key"
    And the panel says something went wrong
    And the agent is idle

  @omp @scratch:chat
  Scenario: An ordinary turn is not accused of silence
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # The other half, without which the arm above is worse than useless: a turn
    # that said anything at all costs nothing to recognise, and the thought
    # chunks are the new hazard on THIS wire — a panel that counted them would
    # have no reason to complain here, and a panel that drew them would. What is
    # asserted is the good answer and the absence of the complaint.
    And I ask the agent "hello"
    Then the agent's answer mentions "omp says: hello"
    And the chat does not yet show "ended the turn without saying anything"
    And the chat says nothing went wrong

  @omp @scratch:chat
  Scenario: The picker offers the ids it reports, under the names it gives them
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # No alias arithmetic on this wire, and that is a claim about both halves of
    # the picker. A model's VALUE is the `provider/id` omp reports, and its
    # display name is the option's own `name` — so the row a person presses says
    # "Claude Sonnet 5" while the string that travels is
    # `anthropic/claude-sonnet-5`, and the header has to name the row rather
    # than the string. The session came up on `litellm/kimi-k3`, so the first
    # assertion is that a `provider/id` this panel has never been told the name
    # of is already on screen as the name its picker gave it.
    Then the panel header names the model "Kimi K3"
    # ...and picking by the DISPLAY name is what proves the list is drawn that
    # way: an exact-name press finds no row at all if the row carries the raw id.
    When I choose the chat model "Claude Sonnet 5"
    # ...and a change comes back as a `config_option_update` carrying the whole
    # set, which is what the header reads — so naming the new label beside the
    # old one is a reading of the update rather than of this tab's optimism.
    Then the panel header names the model "Claude Sonnet 5"

  @omp @scratch:chat
  Scenario: Typing in omp's model menu narrows it by provider
    # The picker's NAMES never say a provider — "Claude Sonnet 5" is not
    # `anthropic/claude-sonnet-5` — so "anthropic" can only match the VALUE,
    # which is what olai will actually send. And the row it narrows to is the
    # row Enter sends: the session came up on `litellm/kimi-k3`.
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    When I open the session settings
    And I filter the chat models by "anthropic"
    Then the model picker offers only "Claude Sonnet 5"
    When I pick the model under the cursor
    Then the panel header names the model "Claude Sonnet 5"
    And the caret is back on the model picker
    And the model picker is shut

  @omp @scratch:chat
  Scenario: Arrows scroll a long model list to keep the row under the cursor on screen
    # 32 offered models, and the picker's frame clips at `max-h-80`: the DOWN
    # walks must drag the list so the row they would take stays visible, which
    # is the case the box exists for (omp's real list is 84). The DOWN arm of
    # the wrap is this walk; the UP arm is the second press at the top.
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    When I open the session settings
    And I press "ArrowDown" 20 times in the model filter
    Then the model list has scrolled to the row under the cursor
    When I press "ArrowUp" 20 times in the model filter
    Then the model list is back at the top
    # ...and UP from the top row wraps to the BOTTOM of the list, which is the
    # same rule one row over: the cursor moves, the pane follows.
    When I press "ArrowUp" in the model filter
    Then the model list has scrolled to the row under the cursor

  @omp @scratch:chat
  Scenario: A message the agent is too busy with its own work to take keeps its words
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # The refusal that is NOT a silence, and the words that must survive it: a
    # prompt arriving while omp is busy with a turn of its OWN (one no client
    # prompt owns) is answered `-32000 session_busy` with a hint naming what to
    # do about it, and nothing else at all arrives — no chunk, no usage frame.
    # A refusal is a certainty, so the row keeps the prompt and says so; a panel
    # that dropped the words here would be taking somebody's message away with
    # the one thing they could do about it.
    And I ask the agent "busy"
    Then the chat shows my message "busy" as "refused"
    And the strip under my message "busy" reads "Not sent"
    And the agent is idle
    # ... and the conversation is not wedged: the refusal is about that one
    # message, and the next thing somebody does is type.
    And the chat input takes typing

  @omp @scratch:chat @acp-session-features
  Scenario: Client-owned terminal output streams into a retained row
    When I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready
    # The same REGION the pi corner feeds, fed the other way on this wire: no
    # `terminal_output` `_meta` ever arrives, because the process being watched
    # is olai's own — spawned by the agent through `terminal/create` (olai
    # advertised `terminal: true`) and named on the call's first update in a
    # `{type: "terminal"}` block. "Running" is olai's own rendering and the
    # rest are the command's real bytes — the point being that the first can
    # only be true of a process olai is RUNNING, rather than of a transcript an
    # adapter happened to carry. The region keeps its element while the command
    # runs. omp's completion then REPLACES the call's content with the command
    # line and what it printed, naming no terminal, so the finished row reads
    # the output as text.
    And I ask the agent "slow"
    Then terminal output contains "omp command started"
    And terminal output contains "Running"
    When I mark the terminal output element
    Then terminal output contains "output line 59"
    And the terminal output keeps its element
    When the agent is released
    Then the agent is idle
    And the chat shows a completed tool call
    When I unfold the tool call
    Then the chat eventually shows "omp command done"

  @omp @agent-stored @scratch:chat
  Scenario: Reopening the conversation talks to the agent that has it
    Given node "kitchen" in "house.olai" is tied to the stored "omp" conversation "an Oh My Pi conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    # A session id means nothing to the wrong agent — asking one to load it gets a
    # refusal — so the boot has to know which engine this conversation belongs to
    # before it has one to ask. It comes back without asking again, in the same
    # conversation and on the same agent, and the restart is the half that says
    # the note beside the save is what carried it rather than this tab.
    Then the chat eventually shows "omp remembers this conversation"
    When the server stops
    And the server starts again on the same port
    And I open the app
    And the node agent's fold is ready
    And the header names the agent "omp"
    And the chat eventually shows "omp remembers this conversation"

  @omp @agent-stored @scratch:chat
  Scenario: An omp conversation carries the count its listing reported
    Given node "kitchen" in "house.olai" is tied to the stored "omp" conversation "an Oh My Pi conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    Then the header names the agent "omp"
    # This wire is the one that answers the question the picker's row asks:
    # omp stamps a real `messageCount` on each `session/list` entry, so the
    # history can say how long a stored conversation is without opening it —
    # and because it is a count the agent reported rather than one this side
    # inferred, the row can be asserted to the number.
    When I start a fresh session with "Oh My Pi"
    And I open the fold history
    Then the row for "an Oh My Pi conversation" says it has 21 messages

  @opencode @scratch:chat
  Scenario: The start pill opens the agent menu from the keyboard, and Enter at once starts the first agent
    # `without waiting` is the suite's word for a key whose effects it does not
    # hold: this Enter starts a whole agent, and the ordinary key wait would
    # hold it under a fifteen-second limit nothing else puts a start under
    # (`the node agent's fold is ready` gives it thirty). The header then says
    # WHICH agent ran, which "is unfolded" could not.
    When I press the agent start pill on "kitchen" with the keyboard
    Then the agent menu's first entry has the caret
    When I press "Enter" without waiting
    Then the agent menu is shut
    # Passive: the app opens this fold when the start answers, and the ready
    # step that follows would otherwise press the row's toggle.
    And the fold on node agent "kitchen" appears
    And the node agent's fold is ready
    And the header names the agent "claude"
    And there should be no page errors

  @opencode @scratch:chat
  Scenario: The start pill opened with the mouse leaves the caret on the panel
    When I press the agent start pill on "kitchen"
    Then no entry of the agent menu has the caret
    When I press "Escape"
    Then the agent menu is shut
