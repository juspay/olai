Feature: A node with an `agent-session` property IS an agent
  Creating a node agent is creating an olai node. Put an `agent-session`
  property on any node and an agent is associated with it: the node's title is
  its name, its note is its charter, and its SUBTREE is its memory. A chat
  session bound to it is cattle — thrown away and made again at any time —
  because what the agent knows is written in the outline rather than in a
  transcript.

  Which is why the AGENTS roster in the column is not a list anybody maintains.
  It is literally the query `prop:agent-session`, answered where the set is: put
  the property on and the row is there, take it off and the row is gone. These
  scenarios are that sentence held to, on a board that carries the property on
  nine of its rows and on none of the others.

  ONE KEY CARRIES BOTH HALVES. The property says which ENGINE the node's agent
  runs on and WHICH CONVERSATION it is talking through — `claude`, or
  `claude:<session>` — so the binding is a fact about the VAULT since the
  human's ruling of 2026-09-02, and a directory arrives at olai already bound or
  not at all, with no second file anywhere to keep in step. The board below has
  one of each: eight node agents nobody has started a session for, and one whose
  property names the conversation its serve opens.

  @corpus:lanes
  Scenario: The roster is the query, and nothing else
    # Nine rows carry `agent-session` on this board and six do not. The roster
    # is the nine — including the ones on lanes that are FINISHED, because the
    # query says nothing about `done` and a roster that quietly dropped them
    # would be deciding something nobody asked for. Taking the property off is
    # how a row leaves, and putting it on is how one arrives — which is what
    # the `•••` verb below does in one press.
    Given I open the outline "lanes.olai"
    Then the agents roster holds 9 agents
    And the agents roster lists "door-implement"
    And the agents roster lists "door-review"
    And the agents roster lists "quiet-implement"
    # The node's TITLE is the agent's name, live off the set — there is no copy
    # of it anywhere for a rename to make stale.
    And the agent "door-review" is named "review: grok"

  @corpus:lanes
  Scenario: An unbound agent wears a standing in the aside
    Given I open the outline "lanes.olai"
    Then the aside on "door-implement" stands "unbound"
    And the aside on "door-implement" reads "No agent"
    And the standing on "door-implement" cannot be pressed

  @scratch:lanes
  Scenario: Hovering a plain row offers a single press to start its agent
    Given I open the outline "lanes.olai"
    When I hover the agent start pill on "lane-fresh"
    Then the agent start pill on "lane-fresh" is visible
    When I press the agent start pill on "lane-fresh"
    Then the vault node "lane-fresh" has property "agent-session" holding "claude:fake-session-1"
    And node agent "lane-fresh" is unfolded
    And the agent start pill on "lane-fresh" is absent

  @codex @scratch:lanes
  Scenario: Several installed engines offer a choice at the row
    Given I open the outline "lanes.olai"
    When I hover the agent start pill on "lane-fresh"
    And I press the agent start pill on "lane-fresh"
    Then the agent engine menu offers "Claude Code"
    And the agent engine menu offers "Codex"

  @corpus:lanes
  Scenario: A bound row has a standing and no start pill
    Given I open the outline "lanes.olai"
    Then the agent start pill on "door-live" is absent

  @scratch:lanes
  Scenario: A waiting agent agrees on the aside and sidebar faces
    Given I open the outline "lanes.olai"
    When I press the agent "door-live"
    And I ask the agent "ask"
    Then the chat shows a question
    And the agent "door-live" stands "needs-you"
    # THE ROW'S OWN FACE says the same thing, and the row is in its outline:
    # the press above opened the chat's own page, so the way back to the row
    # is the way a person takes.
    When I return to the conversation's outline
    Then the aside on "door-live" stands "needs-you"
    And the aside on "door-live" reads "Needs you"

  @scratch:good
  Scenario: A directory with no node agent has no chats to list
    Given I open the outline "garden.olai"
    Then the Chats count is not drawn
    And the agents roster holds 0 agents

  # ── the gesture that binds one ────────────────────────────────────────

  @scratch:lanes
  Scenario: Starting an agent session on a BARE node is what creates the node agent
    # The verb WRITES the property; it does not require one (the human, testing
    # the deployed head, 2026-09-02). `lane-fresh` carries nothing at all —
    # which is nearly every row of every outline — so before the press it is
    # not a node agent and wears no door.
    #
    # The engine is the machine's, and this serve has exactly one installed, so
    # there is nothing to ask: the entry is one plain line.
    Given I open the outline "lanes.olai"
    Then there is no door on "lane-fresh"
    When I open the node menu of "lane-fresh"
    And I choose "Start an agent" from the node menu
    # One press, and the node IS one: the property carries both halves, and the
    # roster — which is that query — has a row it did not have, wearing a door
    # that says which engine.
    Then the vault node "lane-fresh" has property "agent-session" holding "claude:fake-session-1"
    And the agents roster holds 10 agents
    And the agents roster lists "lane-fresh"
    And the header names the agent "claude"
    #
    # WHAT IS NOT ASSERTED HERE is the standing, and the reason is the scripted
    # agent rather than the panel: it answers every `session/new` with one id,
    # so a node bound in this serve names the conversation the fixture's
    # pre-bound row already names, and which of the two the panel reports as
    # `bound` is the first-node-wins rule doing its job. That the panel follows
    # a binding is asserted where nothing collides — the keystone below.

  @scratch:lanes
  Scenario: ... and on a node that already names an engine, it uses that one
    # The other half of *which engine*: `door-implement` carries
    # `agent-session: claude` with no session, so it said which agent it is and
    # nothing gets to second-guess that. Two acts, one press, and the ORDER is
    # the guarantee — the vault never names a session that was not opened.
    Given I open the outline "lanes.olai"
    Then the agent "door-implement" stands "unbound"
    When I open the node menu of "door-implement"
    And I choose "Start an agent" from the node menu
    # The property now carries both halves, which is the durable half of the
    # answer: this survives the restart, because it is in the file — and its
    # engine is the one the node already named rather than one picked for it.
    Then the vault node "door-implement" has property "agent-session" holding "claude:fake-session-1"
    # ... and the door says so without being told twice: it read `no session
    # bound` a moment ago, and the row is the query.
    And the header names the agent "claude"
    And the node agent's fold is ready

  @scratch:lanes
  Scenario: ... and the conversation is opened in the node's own scope, not moved into it
    # THE BUG A SCRIPTED AGENT ALMOST CANNOT SHOW, and what it cost: against the
    # adapter olai SHIPS this gesture did not work at all.
    #
    # A bare node is on no roster — the roster is the query over the binding
    # property, and this gesture is what WRITES one — so the scheduler read
    # "not a node agent" as "not a node", opened the conversation in the
    # unscoped panel, wrote the property, and then MOVED the conversation into
    # the node's scope. Moving one is `session/load`, and no engine has written
    # a session it has only just minted and nobody has spoken into: the load
    # came back `Resource not found`, and the node was left naming a
    # conversation nothing could open.
    #
    # This agent loads any id it is handed, so the shape is unreachable head-on.
    # Told to REFUSE a load it becomes reachable exactly: a gesture that opens
    # its conversation where it belongs never asks for a load at all, and one
    # that has to move it asks for the one thing this agent will not do. The
    # refusal is armed BEFORE the press, so it is the relocation's own load that
    # meets it and not some later verb's.
    Given I open the outline "lanes.olai"
    And I press the agent "door-live"
    And the node agent's fold is ready
    When the agent refuses to load a conversation
    # The row menu and the property below are the FILE's, not the page's.
    And I return to the conversation's outline
    And I open the node menu of "lane-fresh"
    And I choose "Start an agent" from the node menu
    # The two acts in their order, unchanged: the conversation, then the
    # property that names it.
    Then the vault node "lane-fresh" has property "agent-session" holding "claude:fake-session-1"
    And the agent "lane-fresh" stands "idle"
    # THE CLAIM. Nothing was re-opened, so nothing was refused — and the panel
    # is in a conversation rather than on the third body explaining why it is
    # not.
    And the panel shows no such refusal
    And there is somewhere to type into

  @corpus:lanes
  Scenario: A node agent that already has a session is not offered a new one
    # The fence read from the other side. `door-live`'s property names a
    # conversation, so the verb that would replace it is simply not in the menu
    # — a *fresh session* is a different verb, with a different warning about
    # what happens to the transcript, and it is not this phase's.
    Given I open the outline "lanes.olai"
    When I open the node menu of "door-live"
    Then the node menu does not offer "Start an agent"

  # ── the keystone: what an agent-associated session is told ────────────

  @scratch:lanes
  Scenario: An agent-associated session is taught its contract, once
    # The rule the whole record exists for. The binding is a FIXTURE FACT
    # rather than a step — `door-live` carries `agent-session:
    # claude:fake-session-1`, and that session is the one the scripted agent
    # answers `session/new` with every time, so this directory arrives at olai
    # already bound, which is the shape a person's is in when they open it.
    Given I open the outline "lanes.olai"
    And I press the agent "door-live"
    And the node agent's fold is ready
    # The binding took: the roster says this agent is the conversation the
    # panel is in, which is the half `bound` answers.
    Then the agent "door-live" stands "idle"
    And this conversation's "kolu" wake is on nothing
    And this conversation's "odu" wake is on nothing
    When I ask the agent "what is blocking the connector?"
    Then the agent was told its contract 1 time
    And the contract names "watch the connector" and its subtree
    And the contract notice stands under my message and above the agent's answer
    # ... and the second message says nothing. This is what the `taught` record
    # is kept for: nothing in the transcript carries the rule, so a session
    # that was not written down would hear it again here.
    When I ask the agent "and now?"
    Then the agent was told its contract 1 time
    # ... and the door has the line, on the frame the write published rather
    # than whenever something else next moves the panel. The scripted agent
    # says back what it was given, so the last thing olai heard is the question.
    And the agent's answer mentions "you said: and now?"

  @scratch:lanes
  Scenario: A refused message draws no contract notice
    Given I open the outline "lanes.olai"
    And I press the agent "door-live"
    And the node agent's fold is ready
    Then the agent "door-live" stands "idle"
    When I ask the agent "error"
    Then the chat shows my message "error" as "refused"
    And the chat draws no contract notice

  # ── olai's note under a message folds to one line ───────────────────────
  #
  # WHAT OLAI TOLD THE AGENT rides the message it went with: four paragraphs
  # of contract under a one-line question, most of the first row of every
  # node's chat. So it is one grey line, folded, and a press opens it in place.
  # The words are not on the page while it is folded, and what the agent is
  # told is the same whether anybody opens it. Each scenario has its own
  # server, so its first message is the one taught.

  @scratch:chat
  Scenario: Olai's note under a first message is one folded line
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "name kitchen"
    Then the agent is idle
    And olai's line stands under my message and above the agent's answer
    And olai's line under my message says "olai told the agent how to use this node" and is closed
    And the contract's words are drawn nowhere but in the agent's answer

  # IN PLACE, AND STILL FOLLOWING WHERE NOTHING WENT OFF SCREEN. A press on the
  # line holds the view still for the change it makes; after it the view
  # follows the newest words again if their end is still on screen, so a
  # conversation that fits before and after never offers the way back.
  @scratch:chat
  Scenario: Olai's line opens and shuts in place in a fold that fits it, and never offers the way back
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "name kitchen"
    Then the agent is idle
    And the conversation fits in its window
    When I press olai's line under my message
    Then olai's line stayed where it was pressed
    And olai's note stands open under its line, in 4 lines from olai
    And the conversation fits in its window
    And the way back to the newest words is not offered
    When I press olai's line under my message
    Then olai's line stayed where it was pressed
    And olai's note under my message is folded again
    And the way back to the newest words is not offered

  @scratch:chat
  Scenario: On a chat's page with room to spare, olai's line opens in place and the next answer is still followed
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "name kitchen"
    Then the agent is idle
    When I open the address "/chat/kitchen"
    Then the chat page conversation is ready
    And the conversation fits in its window
    When I press olai's line under my message
    Then olai's line stayed where it was pressed
    And olai's note stands open under its line, in 4 lines from olai
    And the conversation fits in its window
    And the way back to the newest words is not offered
    When I ask the agent "name order"
    Then the agent is idle
    And the agent's newest answer ends on screen
    And the way back to the newest words is not offered

  # IN PLACE WHILE FOLLOWING, WHEN THE NOTE PUSHES THE END OFF SCREEN. The
  # view stays where it was pressed, so the newest words are now below it and
  # the way back to them shows. Shut again, the end is back on screen: the way
  # back goes and the next answer is followed. A tall message with a short
  # answer puts the line on screen at the end.
  @scratch:chat
  Scenario: Olai's line opens in place while the conversation follows its newest words
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I send these words to the agent:
      """
      name kitchen
      line 2
      line 3
      line 4
      line 5
      line 6
      line 7
      line 8
      line 9
      line 10
      line 11
      line 12
      line 13
      line 14
      line 15
      line 16
      line 17
      line 18
      line 19
      line 20
      """
    Then the agent is idle
    And the fold's conversation is at its end
    And the way back to the newest words is not offered
    When I press olai's line under my message
    Then olai's line stayed where it was pressed
    And olai's note stands open under its line, in 4 lines from olai
    And the way back to the newest words is offered
    When I press olai's line under my message
    Then olai's line stayed where it was pressed
    And olai's note under my message is folded again
    And the way back to the newest words is not offered
    And the fold's conversation is at its end
    When I ask the agent "name order"
    Then the agent is idle
    And the fold's conversation is at its end
    And the agent's newest answer ends on screen

  @scratch:chat
  Scenario: Olai's line opens with Enter and shuts with Space, and keeps the keyboard
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "name kitchen"
    Then the agent is idle
    When I tab from my message's grip
    Then olai's line has the keyboard
    When I press "Enter"
    Then olai's note stands open under its line, in 4 lines from olai
    And olai's line has the keyboard
    When I press "Space"
    Then olai's note under my message is folded again
    And olai's line has the keyboard

  @scratch:chat
  Scenario: A screen reader finds olai's line as a button by its words, and which way it is
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "name kitchen"
    Then the agent is idle
    And olai's line is a button named "olai told the agent how to use this node" that is shut
    When I press olai's line under my message
    Then olai's line is a button named "olai told the agent how to use this node" that is open

  @scratch:lanes
  Scenario: What the agent is told does not wait on anybody opening olai's line
    Given I open the outline "lanes.olai"
    And I press the agent "door-live"
    And the node agent's fold is ready
    When I ask the agent "what is blocking the connector?"
    Then the agent was told its contract 1 time
    And the contract names "watch the connector" and its subtree
    And olai's line under my message says "olai told the agent how to use this node" and is closed
    When I ask the agent "and now?"
    Then the agent was told its contract 1 time
    And the agent's answer mentions "you said: and now?"
    And my last message has no line from olai

  # OPEN IS THIS TAB'S, PER CONVERSATION: the conversation's fold memory, the
  # one its tool rows and diffs are kept open in. It is shared by every
  # drawing of the conversation in the tab and never sent or saved, so a
  # reload folds it again.
  @scratch:chat
  Scenario: Olai's line stays open for the conversation in this tab, and folds again after a reload
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "name kitchen"
    Then the agent is idle
    When I press olai's line under my message
    Then olai's note stands open under its line, in 4 lines from olai
    When I close the agent fold
    And I open the agent fold again
    Then olai's note stands open under its line, in 4 lines from olai
    When I click sidebar file "yard.olai"
    And I open the agent fold again
    Then olai's note stands open under its line, in 4 lines from olai
    When I open the chat beside the fold on "kitchen"
    And the chat page conversation is ready
    Then olai's note stands open under its line, in 4 lines from olai
    When I reload the page
    And the chat page conversation is ready
    Then olai's line under my message says "olai told the agent how to use this node" and is closed

  # A REFUSED MESSAGE DRAWS NO LINE, and sending it again brings it back. The
  # third message carries the writing rule reminder (`@remind-every:3`); the
  # agent refuses a message while it is working (`refuse busy`), so that one
  # is refused until the turn ends and it is sent again.
  @scratch:lanes @remind-every:3
  Scenario: A refused message draws no line from olai, and sending it again draws it
    Given I open the outline "lanes.olai"
    And I press the agent "door-live"
    And the node agent's fold is ready
    When I ask the agent "refuse busy"
    Then the agent's answer mentions "a second message while working will be refused from here on."
    And the agent is idle
    When I ask the agent "hold"
    Then the agent's answer mentions "working on it"
    And the agent is working
    When I ask the agent "after the hold"
    Then the chat shows my message "after the hold" as "refused"
    And my last message has no line from olai
    When the agent is released
    Then the agent is idle
    When I send the undelivered message again
    Then no message is marked undelivered
    And olai's line under my message says "olai told the agent how to use this node" and is closed
    When I press olai's line under my message
    Then olai's note under my message is the writing rule reminder

  @scratch:chat
  Scenario: A message carries its own words whether olai's line is folded or open
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "A carried question"
    Then the agent is idle
    And olai's line under my message says "olai told the agent how to use this node" and is closed
    When I drop the last message above outline row "order"
    Then "house.olai" holds 1 row titled "A carried question", none with a note
    When I quote the last "user" row into the conversation
    Then the composer contains exactly:
      """
      > A carried question
      """
    When I type "" into the chat
    And I press olai's line under my message
    Then olai's note stands open under its line, in 4 lines from olai
    When I drop the last message above outline row "order"
    Then "house.olai" holds 2 rows titled "A carried question", none with a note
    When I quote the last "user" row into the conversation
    Then the composer contains exactly:
      """
      > A carried question
      """

  @scratch:lanes @remind-every:3
  Scenario: The writing rule reminder folds to the same line
    Given I open the outline "lanes.olai"
    And I press the agent "door-live"
    And the node agent's fold is ready
    When I ask the agent "question one"
    Then the agent was told its contract 1 time
    When I ask the agent "question two"
    And the agent has answered "question two" exactly once
    And I ask the agent "question three"
    And the agent has answered "question three" exactly once
    Then the agent was reminded of its writing rule 1 time
    And olai's line under my message says "olai told the agent how to use this node" and is closed
    When I press olai's line under my message
    Then olai's note under my message is the writing rule reminder

  @phone @scratch:chat
  Scenario: On a phone a tap opens olai's line, and a hold on it lifts nothing
    Given I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "name kitchen"
    Then the agent is idle
    And olai's line is a finger's height
    When I tap olai's line under my message
    Then olai's note stands open under its line, in 4 lines from olai
    When I tap olai's line under my message
    Then olai's note under my message is folded again
    When I hold olai's line under my message
    Then no conversation is lit for a carry
    When I let the finger go
    Then the composer contains exactly:
      """
      """

  # ── wake choices belong to the conversation; writes reach the vault ────────────────

  @scratch:lanes
  Scenario: A node agent can write a sibling outside its subtree
    # The subtree is the session's home, not its territory. `door-review` is a
    # sibling of the seat, and the write lands the same way a loopback MCP
    # write would.
    Given I open the outline "lanes.olai"
    And I show the done nodes
    And I press the agent "door-live"
    And the node agent's fold is ready
    Then the agent "door-live" stands "idle"
    When I ask the agent "ready"
    And the agent is idle
    When I ask the agent "done door-review"
    Then the agent is idle
    # door-review is a SIBLING of the conversation's node: its row is in the
    # file, not on the page.
    When I return to the conversation's outline
    And I show the done nodes
    Then the node "door-review" has status "done"
    And the chat shows no refusal

  @scratch:lanes
  Scenario: A node agent may write its own subtree
    # At the root counts as inside. This is the same MCP tool and the same
    # writer as the sibling call above; only the planned footprint
    # differs.
    Given I open the outline "lanes.olai"
    And I show the done nodes
    And I press the agent "door-live"
    And the node agent's fold is ready
    Then the agent "door-live" stands "idle"
    When I ask the agent "ready"
    And the agent is idle
    When I ask the agent "done door-live"
    Then the agent is idle
    And the chat shows no refusal
    # WHAT IT WROTE is read on the row, which is in the outline the press came
    # from — the chat itself is a page of its own now.
    When I return to the conversation's outline
    And I show the done nodes
    Then the node "door-live" has status "done"

  @agent-stored @scratch:lanes
  Scenario: Two node agents converse at once, with both roster rows live
    # A conversation the engine already had becomes `lane-fresh`'s. Its slow
    # turn then stays alive while the panel moves to `door-live`, whose own
    # process loads its own conversation and answers independently.
    Given I open the outline "lanes.olai"
    And node "lane-fresh" in "lanes.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "lane-fresh"
    And the node agent's fold is ready
    And I ask the agent "slow"
    Then the agent "lane-fresh" stands "working"
    When I press the agent "door-live"
    Then the agent "lane-fresh" stands "working"
    And the agent "door-live" stands "idle"
    When I ask the agent "the second conversation"
    Then the agent has answered "the second conversation" exactly once
    And the agent "lane-fresh" stands "working"
    When the agent is released

  @scratch:lanes
  Scenario: ... and a restart does not say it again
    # The other half of "written down": the record outlives the process, so a
    # serve that came back would otherwise re-teach on every boot — forever,
    # about something the agent was told days ago. THAT record is this
    # machine's, and it stays this machine's: what olai overheard a conversation
    # do is bookkeeping, and a board written to on every turn is a board
    # committed on every turn.
    Given I open the outline "lanes.olai"
    And I press the agent "door-live"
    And the node agent's fold is ready
    And I ask the agent "what is blocking the connector?"
    Then the agent was told its contract 1 time
    When the server stops
    And the server starts again on the same port
    And I open the app
    And the node agent's fold is ready
    And I ask the agent "still there?"
    # The anchor first: the count means nothing until the round trip has
    # answered — 0 is where every count starts.
    And the agent has answered "still there?" exactly once
    Then the agent was told its contract 0 times

  @scratch:lanes @remind-every:3
  Scenario: A node agent is reminded of its writing rule on its Nth message, across a restart
    # The contract alone did not hold: in a long conversation the first
    # message's preamble is what compaction drops, and the agent drifted back
    # to filing a node per message. So every Nth message it takes carries one
    # line — when to write, and in what shape — under it, as a notice a person
    # can read. Three here (`@remind-every:3` writes the chat row's setting
    # before boot); the product's default is twenty.
    Given I open the outline "lanes.olai"
    And I press the agent "door-live"
    And the node agent's fold is ready
    When I ask the agent "question one"
    Then the agent was told its contract 1 time
    When I ask the agent "question two"
    # The anchor first: a count of 0 means nothing until the round trip has
    # answered — 0 is where every count starts.
    And the agent has answered "question two" exactly once
    Then the agent was reminded of its writing rule 0 times
    # THE COUNT IS THE SESSION'S, AND ON DISK: a serve that came back counting
    # from zero would push the reminder out to the sixth message, and one that
    # counted the replay would bring it early.
    When the server stops
    And the server starts again on the same port
    And I open the app
    And the node agent's fold is ready
    And I ask the agent "question three"
    And the agent has answered "question three" exactly once
    Then the agent was reminded of its writing rule 1 time
    And the agent was told its contract 0 times
    # ... and the message after the Nth says nothing again.
    When I ask the agent "question four"
    And the agent has answered "question four" exactly once
    Then the agent was reminded of its writing rule 1 time

  @scratch:lanes @remind-every:0
  Scenario: A reminder period of 0 never reminds
    # The setting's off switch: the contract still goes out once, and nothing
    # rides any message after it.
    Given I open the outline "lanes.olai"
    And I press the agent "door-live"
    And the node agent's fold is ready
    When I ask the agent "question one"
    Then the agent was told its contract 1 time
    When I ask the agent "question two"
    And the agent has answered "question two" exactly once
    And I ask the agent "question three"
    And the agent has answered "question three" exactly once
    Then the agent was reminded of its writing rule 0 times
    And the agent was told its contract 1 time

  # ── a conversation the engine already had ────────────────────────────
  #
  # NOTHING FILES AN ENGINE'S STORED CONVERSATIONS. A conversation is somebody's
  # because an ITEM names it, so giving one a home is one property on a row —
  # `chat-agent-session: <engine>:<session>`, written by a person, by a `git
  # pull`, or by the fixture step below. Nothing moves on disk and no transcript
  # is copied anywhere: from that frame the conversation is that node agent's
  # current session with its context intact.
  #
  # These scenarios run on a serve whose agent has TWO stored conversations, one
  # of them a `/clear` behind the other (the scripted agent, `@olai/tests/agent/scripted-acp.ts`) — which is
  # what makes the chain assertable.

  @agent-stored @scratch:lanes
  Scenario: A node tied to a stored conversation joins the roster asleep
    Given I open the outline "lanes.olai"
    And node "lane-fresh" in "lanes.olai" is tied to the stored "claude" conversation "the last conversation"
    # TEN, and the tenth is the tie: the roster is the query, so a row that
    # names a conversation is in it the moment the property lands.
    Then the agents roster holds 10 agents
    # ... and NOTHING WAS OPENED by the tie. Every bound agent is asleep until
    # somebody presses one — a property is not a wake.
    And all bound node agents are asleep
    When I press the agent "lane-fresh"
    And the node agent's fold is ready
    Then the panel header names the node agent "a lane nobody has put an agent on"
    # THE CHAIN CAME WITH IT: the conversation this one replaced is this
    # agent's history from the first frame, rather than starting empty and
    # filling as somebody clears.
    When I open the fold history
    Then the past sessions hold "an older conversation"

  @agent-stored @scratch:lanes
  Scenario: Moving a tied node keeps its conversation and history
    Given I open the outline "lanes.olai"
    And node "lane-fresh" in "lanes.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "lane-fresh" in its outline
    # The move picker is the ROW's menu, so this is the file view the press
    # opened from.
    And I open the node menu of "lane-fresh"
    And I choose "Move to…" from the node menu
    And I search the move picker for "someday"
    And I choose "someday: where the quiet lane went" from the move picker
    # THE TIE RIDES THE ROW into the other file, because the row is where it
    # lives: there is no second record anywhere to tell.
    Then the node "lane-fresh" keeps the session "claude:fake-stored-new" in file "backlog.olai"
    When I open the outline "lanes.olai"
    And I press the agent "lane-fresh"
    # ...AND THE CHAT KNOWS WHERE THE ROW WENT: its page says the node is in
    # the other file now, because the row is the only record of either.
    Then the chat page is about the node "lane-fresh" named "a lane nobody has put an agent on" in "backlog.olai"
    When I open the fold history
    Then the past sessions hold "an older conversation"

  @agent-stored @scratch:lanes
  Scenario: Trashing a tied node takes its agent off the roster, across a restart
    Given I open the outline "lanes.olai"
    And node "lane-fresh" in "lanes.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "lane-fresh" in its outline
    And I open the node menu of "lane-fresh"
    And I choose "Move to Trash" from the node menu
    And I choose "Move to Trash" from the node menu
    Then the node "lane-fresh" keeps the session "claude:fake-stored-new" in file "_olai/Trash.olai"
    When the server stops
    And the server starts again on the same port
    And I open the outline "lanes.olai"
    # AND NOTHING BRINGS IT BACK. A conversation is an agent because an item
    # names it, and the item that named this one is in the trash — the engine
    # still has the conversation, and no boot turns it into a row again.
    Then the agents roster holds 9 agents

  @corpus:lanes
  Scenario: A node agent's panel offers a fresh session, labelled with what it means
    # The affordance the panel owed a person and did not have. Its label says
    # what a fresh session keeps — the memory is the subtree, and a fresh
    # session reads it — and the question it asks before starting says what
    # happens to the transcript, because that sentence is the whole reason it
    # is safe to press.
    Given I open the outline "lanes.olai"
    And I press the agent "door-live"
    And the node agent's fold is ready
    Then the agent "door-live" stands "idle"
    When I open the fold history
    # A LEAF ROW HAS NOTHING UNDER IT YET, and the control says that rather
    # than counting it: "keeping memory in 0 rows" is arithmetic where a
    # person wants a plain fact.
    Then the panel offers a fresh session, saying "nothing under it yet"
    When I request a fresh session without confirming
    Then the fresh-session confirmation says "The current chat moves to earlier chats."
    When I cancel the fresh session
    Then the fresh-session confirmation is absent

  @agent-stored @scratch:lanes
  Scenario: A node agent whose conversation the engine has lost can still be got out of
    # THE TRAP, and it is a trap rather than a refusal: every part of it is
    # working as designed and the person cannot move.
    #
    # A node's property names a conversation. The engine no longer has that
    # conversation — a `claude --resume` store cleared, a machine changed, an id
    # that was never theirs — so `session/load` answers `no such conversation`
    # and the panel draws the refusal, which is right. What it offers is *try
    # again*, which asks for the SAME thing and will be refused for ever.
    #
    # The one gesture that CAN move — a fresh session, which re-points the
    # property — was reachable from two places and neither of them is open:
    #
    #   - the panel's session picker, which is drawn only where the conversation
    #     belongs to a node, and a refused load means there is no conversation;
    #   - the row's `•••`, which withholds *Start an agent* precisely
    #     because the node HAS a session (`one agent, one current session`).
    #
    # So the two rules that are each correct alone close on a person together.
    # This scenario is the trap and its way out.
    #
    # `@agent-stored` is what puts the panel somewhere ELSE first: boot adopts a
    # stored conversation, so pressing the agent is a real `session/load` of the
    # one its property names rather than a press on the conversation already
    # open. That is also how a person arrives — a tab that was reading something
    # else, and an agent whose conversation is gone.
    Given I open the outline "lanes.olai"
    When the agent refuses to load a conversation
    And I press the agent "door-live"
    Then the panel says the conversation could not be opened
    And the refusal is in the agent's own words, "no such conversation"
    # ...AND THE BODY IS NOT A DEAD END EITHER, any more. This refusal is NOT a
    # missing chat — the agent is simply one that will not resume — so the
    # words above are unchanged and so is their alarm line. What is new is that
    # the gesture which re-points the node is on the body itself, beside the
    # retry, instead of only behind a picker that a refused open had closed.
    And the refusal still offers a retry
    And the refusal offers a fresh chat
    # THE FIRST CLAIM, and the whole of the trap: the panel knows WHOSE
    # conversation it could not open. The header goes on naming the node agent,
    # which is what draws that agent's own session control — a refused open used
    # to drop the binding along with the conversation, and the control with it.
    And the panel header names the node agent "watch the connector"
    # THE WAY OUT, under the words that make it safe to press. It is the picker's
    # own fresh session, unmoved: the memory is the subtree, so nothing a person
    # wrote is being thrown away, and *try again* is still there beside it for an
    # engine that had merely lost its store for a moment.
    When I open the fold history
    Then the panel offers a fresh session, saying "nothing under it yet"
    # ...and pressing it moves. A fresh conversation is `session/new`, which this
    # agent never refused — it said no to the old one — so the node comes back to
    # a conversation and the refusal is off the screen.
    When I start a fresh session
    Then the panel shows no such refusal
    And the agent "door-live" stands "idle"
    When I return to the conversation's outline
    Then the vault node "door-live" has property "agent-session" holding "claude:fake-session-1"

  @scratch:lanes
  Scenario: A chat that is not on this machine says so, and one press lands in a working one
    # THE REPORT THIS CAME FROM: olai moved to a new computer, and every node
    # agent's `agent-session` named a conversation the engine there has never
    # had. What a person met was an alarm-red "The agent couldn't open that
    # chat", the engine's id under it, and a *Try again* that asks for the one
    # thing that can never work — while the gesture that does work sat behind a
    # confirmation whose sentence ("The current chat moves to earlier chats")
    # is false here, because there is no current chat to move.
    #
    # `the harness keeps distinct sessions on disk` is what makes this a REAL
    # not-found rather than a scripted no: the engine keeps a store, consults
    # it, and answers ACP's `-32002` about an id that is not in it. `door-live`
    # arrives bound to `claude:fake-session-1` — a conversation minted by some
    # other machine as far as this store is concerned — which is exactly the
    # shape a carried vault has.
    Given the harness keeps distinct sessions on disk
    And I open the outline "lanes.olai"
    When I press the agent "door-live"
    # Classified at the wire, by the protocol's own code and never by the
    # sentence: what the body says is olai's, in words about this machine.
    Then the panel says this chat is not on this machine
    When the agent starts so far are counted
    # The engine's own sentence is still there — the id in it is how somebody
    # recognises which chat this was — and it is no longer an alarm, because
    # nothing here is broken.
    And the refusal is in the agent's own words, "no such conversation"
    And the engine's own words are not alarmed
    # Both ways out, in their order. *Try again* stays honest: a store on a
    # volume that was not mounted a moment ago is the same refusal from an
    # engine that will find the chat on the next press.
    And the refusal offers a fresh chat
    And the refusal still offers a retry
    # ONE PRESS. No confirmation, because nothing is displaced — and it lands
    # in a conversation rather than on a second apology.
    When I start a fresh chat from the refusal
    Then the panel shows no such refusal
    And there is somewhere to type into
    And the agent "door-live" stands "idle"
    # ...and the node names the new one. The property is the binding, so this
    # is what makes the way out survive the tab.
    When I return to the conversation's outline
    Then the vault node "door-live" has property "agent-session" naming a chat other than "claude:fake-session-1"
    # THE RACE THE FIX IS ABOUT, asserted where a person meets it: a reader
    # minted from the binding as it was reaches the live seat and asks for the
    # lost id again. A reload is that reader, deliberately.
    When I reload the page
    And I unfold node agent "door-live"
    And the node agent's fold is ready
    Then the panel shows no such refusal
    And there is somewhere to type into
    # ...and the press started one agent: the fresh chat's own, because the
    # engine's refusal had already stopped the one before it. None for the
    # chat it left.
    And exactly one further agent process has started

  @scratch:lanes
  Scenario: An EARLIER chat the engine cannot find is said plainly, and offers no fresh start
    # The other side of the gate. A fresh start re-points `agent-session`, so
    # offering one while somebody is reading a chat the node is NOT bound to
    # would move a binding they are not looking at — and the chat they came to
    # read would still be unreadable. The face says what happened; the gesture
    # belongs to the current chat only.
    Given the harness keeps distinct sessions on disk
    And I open the outline "lanes.olai"
    When I press the agent start pill on "lane-fresh"
    And the node agent's fold is ready
    And I ask the agent "the first chat"
    And the agent is idle
    And I remember this conversation as "first"
    When I open the fold history
    And I start a fresh session
    Then the panel has a different conversation from "first"
    # The store loses the transcript while the index keeps naming it, which is
    # what makes the row pressable and the chat unreadable at once.
    When the engine has no record of the chat remembered as "first"
    And I open the fold history
    # `begin` rather than `open`: opening is what is NOT going to happen here,
    # so a step that waits for the panel to land in that conversation would be
    # waiting for the bug.
    And I begin opening the past session "the first chat"
    Then the panel says this chat is not on this machine
    And the refusal offers no fresh chat
    And the refusal still offers a retry

  @scratch:lanes
  Scenario: A fresh start the engine refuses says why, and leaves the same face behind
    # The press is not a promise. If the engine will not open a NEW conversation
    # either, what a person owes is the reason and both ways out still on
    # screen — not a muted body about a chat that is elsewhere sitting over a
    # refusal about something else entirely, which is what two copies of this
    # gesture produced: the body's own copy never returned the reader to the
    # chat the node is still bound to.
    Given the harness keeps distinct sessions on disk
    And I open the outline "lanes.olai"
    When I press the agent "door-live"
    Then the panel says this chat is not on this machine
    When the agent refuses to new a conversation
    And I start a fresh chat from the refusal
    Then the chat says the click was refused, with "will not start a conversation"
    And the panel says this chat is not on this machine
    And the refusal offers a fresh chat
    And the refusal still offers a retry
    # ...and nothing about the node moved, so the face a reload draws is the
    # same face. The binding is untouched: the gesture that re-points it never
    # got as far as a conversation.
    When I reload the page
    And I unfold node agent "door-live"
    Then the panel says this chat is not on this machine
    When I return to the conversation's outline
    Then the vault node "door-live" has property "agent-session" holding "claude:fake-session-1"

  @scratch:lanes
  Scenario: A store that comes back is what Try again is for
    # The second button is not decoration. An engine whose history lives on a
    # volume that was not mounted a second ago answers exactly the same way,
    # and the honest thing for that person is the same chat, not a new one.
    Given the harness keeps distinct sessions on disk
    And I open the outline "lanes.olai"
    When I press the agent start pill on "lane-fresh"
    And the node agent's fold is ready
    And I ask the agent "the only chat"
    And the agent is idle
    And I remember this conversation as "only"
    # The store goes away under the chat the node is bound to, and the serve is
    # restarted so the next open is a real load of it rather than a panel that
    # already has it open.
    When the engine has no record of the chat remembered as "only"
    And the server stops
    And the server starts again on the same port
    And I open the app
    And I unfold node agent "lane-fresh"
    Then the panel says this chat is not on this machine
    # ...and comes back.
    When the engine finds the chat remembered as "only" again
    And I try to open it again
    Then the panel shows no such refusal
    And the panel is in the remembered conversation "only"

  @scratch:lanes
  Scenario: A fresh chat nobody spoke in is lost to a restart, and is one press out again
    # THE SECOND TRAP, and it is olai's own making rather than a second
    # machine's: no engine writes a session until something is said in it. So a
    # person who presses *Start fresh chat* on every agent and restarts the
    # serve before typing meets this face again on every one of them — about
    # chats this machine minted a minute ago.
    #
    # What is asserted is that it is still one press out and not a loop: the
    # face is honest about the case (it says a chat may be one nothing was ever
    # said in), and the press lands in a conversation that can be typed into.
    Given the harness keeps distinct sessions on disk
    And I open the outline "lanes.olai"
    When I press the agent "door-live"
    Then the panel says this chat is not on this machine
    When I start a fresh chat from the refusal
    Then the panel shows no such refusal
    # Nothing is said into it. The engine has no transcript to write, so its
    # store never learns the id olai has just bound the node to.
    When the server stops
    And the server starts again on the same port
    And I open the app
    # THE CONVERSATION IS DRAWN ONCE: the restored tab holds its page beside
    # the outline, so the row's fold is a line saying so — the way back to it
    # is the press that opens its page, not an unfold.
    And I press the agent "door-live"
    Then the panel says this chat is not on this machine
    When I start a fresh chat from the refusal
    Then the panel shows no such refusal
    And there is somewhere to type into

  @agent-stored @scratch:lanes
  Scenario: ... and names the conversations this agent has had before this one
    # A tie claims the `/clear` chain in one gesture, so *past sessions* is
    # populated from day one rather than starting empty and filling as somebody
    # clears. `lane-fresh` takes the newer conversation; the older one — the
    # conversation it superseded — is its history.
    Given I open the outline "lanes.olai"
    And node "lane-fresh" in "lanes.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "lane-fresh"
    And I open the fold history
    Then the panel says this agent has had 1 past session
    And the past sessions hold "an older conversation"

  @agent-stored @scratch:lanes
  Scenario: A node tied to a stored conversation has the session controls immediately
    Given I open the outline "lanes.olai"
    And node "lane-fresh" in "lanes.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "lane-fresh"
    And I open the fold history
    Then the panel offers a fresh session, saying "nothing under it yet"
    And the past sessions hold "an older conversation"

  @codex @scratch:chat
  Scenario: Opening the history lists conversations through the running engine
    # WHAT A TERMINAL DID WHILE THIS TAB WAS OPEN. A conversation stored by a
    # `claude` run in a terminal is one this serve has never heard of, and
    # *earlier chats* is where it is asked after: opening the list asks the
    # engine again rather than redrawing boot's answer. And it is asked of the
    # PROCESS THAT IS ALREADY RUNNING — a second one started to answer a
    # question about conversations would be a process nobody asked for.
    Given the harness keeps distinct sessions on disk
    And the listing counter is armed
    And I open the outline "house.olai"
    When I open the node menu of "install"
    And I pick "Claude Code" in the "Start an agent" submenu of the node menu
    And I ask the agent "cabinet conversation"
    And the agent is idle
    And a terminal stores a conversation titled "terminal conversation"
    And the agent starts so far are counted
    And the list-asks so far are counted
    When I open the fold history
    Then the list-asks have grown
    And no further agent process has started

  @agent-stored @scratch:lanes
  Scenario: Pressing an agent in the sidebar does BOTH halves of what it means
    # The sibling of *A conversation no node claims has no sessions of its
    # own*, from the press's other face. A door press switches the panel and
    # navigates nowhere — the reader is already on the node; a SIDEBAR press
    # owes both at once: the CHAT'S OWN PAGE, carrying the reader to the
    # conversation, AND the panel switched to it (`agents/focus.ts`). The
    # failure this catches is exactly one half of that working: a press that
    # navigates and leaves the panel where it was looks, to a person, exactly
    # like a press that worked — because the page moved — and an assertion of
    # the navigation alone would pass straight over it.
    #
    # It starts on `backlog.olai`, not `lanes.olai`: the navigation half is
    # real only if the press has to CARRY the reader somewhere. The panel half
    # is anchored the door scenario's way: the boot came up in a stored
    # conversation NO NODE claims, so the sessions pill afterwards is the
    # panel having MOVED — not the panel happening to be showing the
    # conversation anyway.
    Given I open the outline "backlog.olai"
    Then no agent fold is open
    When I press the agent "door-live"
    Then the chat page is about the node "door-live" named "watch the connector" in "lanes.olai"
    And the Chats row "door-live" is current
    When I open the fold history
    Then the panel offers a fresh session, saying "nothing under it yet"

  @scratch:lanes
  Scenario: An unbound agent's sidebar press navigates, and says nothing
    Given I open the outline "backlog.olai"
    Then the agent "door-live" stands "asleep"
    When I press the agent "door-implement"
    Then the chat page is about the node "door-implement" named "implement + open PR" in "lanes.olai"
    And the agent "door-live" stands "asleep"
    And the agents roster says nothing
    And no agent fold is open

  # ── what the list must not swallow ────────────────────────────────────

  @agent-stored @scratch:lanes
  Scenario: A tied agent's history can be read while its current turn keeps working
    Given I open the outline "lanes.olai"
    And node "lane-fresh" in "lanes.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "lane-fresh"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent "lane-fresh" stands "working"
    When I open the fold history
    And I open the past session "an older conversation"
    Then the opened conversation carries the title "an older conversation"
    And the agent "lane-fresh" stands "working"
    When I press the agent "lane-fresh"
