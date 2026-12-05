@node-agent-sidebar @scratch:chat
Feature: Agent activity is reachable from Chats and the palette
  Scenario: Chats draws no sleeping chat at rest, and the palette reaches the oldest asleep agent
    Given the sidebar has eleven agents with dated vault edits
    And I open the outline "recent.olai"
    # NOT ONE OF THE ELEVEN HOLDS A SEAT, so the list draws no row at all:
    # they are a count on the folded Asleep line, and the heading's count of
    # chats that need you is drawn for nobody.
    Then Chats lists ""
    And the Chats count is not drawn
    And the Asleep fold is folded over 11 chats
    # ...AND THE FOLD DRAWS TEN OF THEM, newest edit first, which is the cap:
    # `recent-0` carries the oldest vault edit of the eleven and falls off the
    # end of it.
    When I press the Asleep fold
    Then the Asleep fold is open over 11 chats
    And Chats lists "recent-10 recent-9 recent-8 recent-7 recent-6 recent-5 recent-4 recent-3 recent-2 recent-1"
    And the agent "recent-10" stands "asleep"
    And the agent "recent-1" stands "unbound"
    When I press the palette shortcut
    And I type "Agents" into the palette
    Then the Agents palette lists 11 agents
    When I pick the Agents palette row "recent-0"
    Then pane 1 is showing "/chat/recent-0"
    And the chat page conversation is ready
    When I ask the agent "palette reached the oldest agent"
    Then the agent has answered "palette reached the oldest agent" exactly once
    And the Chats row "recent-0" is current
    And the agent "recent-0" stands "idle"
    # THE ONE CHAT THAT IS AWAKE LEADS THE LIST, which is what the seats are
    # for: the agent nobody could see under a sort by recency alone — ten
    # sleeping chats above it — is the row at the top the moment it holds a
    # seat, with the dot that says so, and the ten still asleep are the fold
    # under it.
    And Chats lists "recent-0 recent-10 recent-9 recent-8 recent-7 recent-6 recent-5 recent-4 recent-3 recent-2 recent-1"
    And the Asleep fold is open over 10 chats
    And the Chats row "recent-0" wears the "Idle" dot
    And the Chats row "recent-10" wears no dot
    And there should be no page errors

  Scenario: An unbound palette row opens its chat page with the door on it
    Given the sidebar has eleven agents with dated vault edits
    And I open the outline "house.olai"
    When I press the palette shortcut
    And I type "Agents" into the palette
    And I pick the Agents palette row "recent-1"
    Then pane 1 is showing "/chat/recent-1"
    And the chat page offers to chat about "Chats agent 1"
    And there should be no page errors

  Scenario: Chats lists what holds a seat by name, and the count goes to the one that needs you
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "ask two"
    Then the chat shows a question
    When I open the "claude" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent "order" stands "working"
    When the agent is released
    Then the agent is idle
    When I ask the agent "crash"
    And Chats lists "install order"
    # THE COUNT BESIDE THE HEADING is the one thing that moves with a
    # standing: one chat is waiting on an answer, and a stopped one is not
    # waiting for anything a person could give it.
    And the Chats count reads "1 needs you"
    # THE ROW'S OWN COUNT, by its number: two questions are waiting on this
    # chat, and a row that drew one of them would have lost the other.
    And the Chats row "install" has 2 waiting questions
    And the Chats row "order" says "Not running"
    # ...AND EACH ROW'S STANDING IS DATA, while the ORDER is not: the list is
    # by the name each row shows, case-folded, so `install the cabinets`
    # leads `order the new cabinets` whoever spoke last and whoever is
    # waiting. A column that sorted by standing moved a row under the reader's
    # pointer every time an agent answered, which is the complaint this
    # stands against — what a row's standing changes is its dot and its right
    # column, and nothing else.
    And the agent "install" stands "needs-you"
    And the agent "order" stands "gone"
    And the Chats row "install" wears the "Needs you" dot
    And the Chats row "order" wears the "Not running" dot
    # ...AND THE STOPPED ROW IS STILL HOLDING A SEAT, which is what its dot
    # says: the server only reads `gone` for a node the scheduler still has a
    # scope for, and a dead process is never quiet enough to be reaped. So it
    # is offered the verb — the one row where handing the seat back costs
    # nothing at all — and taking it works.
    When I open the Chats menu of "order"
    Then the Chats menu offers "Open beside, Put to sleep, Tidy memory, Close the chat"
    When I choose "Put to sleep" from the Chats menu
    Then the agent "order" stands "asleep"
    # THE COUNT IS A DOOR, and it goes where every press on a chat goes: the
    # conversation's own page, in its own tab beside what it is about, and not
    # the file the row lives in.
    When I press the Chats count
    Then pane 1 is showing "/chat/install"
    And the chat page is about the node "install" named "install the cabinets" in "house.olai"
    And the Chats row "install" is current
    And the conversation "install" is the root of the page
    And there should be no page errors

  Scenario: Disabling chat withdraws the Chats list and its palette rows
    Given the sidebar has eleven agents with dated vault edits
    And I open the outline "recent.olai"
    When I open the plugins panel
    And I switch the plugin "chat" off
    Then the Chats list is absent
    When I press "Escape"
    And I press the palette shortcut
    And I type "Agents" into the palette
    Then the Agents palette lists 0 agents
    When I press "Escape"
    And I open the plugins panel
    And I switch the plugin "chat" on
    And I press "Escape"
    And I press the palette shortcut
    And I type "Agents" into the palette
    Then the Agents palette lists 11 agents
    When I press "Escape"
    Then Chats lists ""
    And there should be no page errors

  # THE REPORT (this scenario is its regression): a conversation whose row
  # lives in another file opened THAT FILE with the chat's row merely selected.
  # The row must lead to the conversation itself — its own page, named by the
  # row that holds it — and not to the file the reader happened to be on.
  Scenario: A chat's row opens its own page, not the file the reader is on
    Given I open the outline "house.olai"
    When I press new chat in Chats
    And I type "gate" into the palette
    And I choose the new chat item "gate"
    And I type new chat draft "about the gate"
    And I send the new chat draft
    Then the item "gate" carries a chat on "claude"
    When I open the outline "house.olai"
    And I press the Chats row "gate"
    Then the chat page is about the node "gate" named "oil the gate hinge" in "yard.olai"
    And the chat page conversation is ready
    And there should be no page errors

  @phone
  Scenario: A wide touch screen draws a Chats row's ••• and a thumb opens it
    # The dots are not drawn below md at all — a 390pt row spends its width on
    # the title — so the screen that lost them was the one wide enough to draw
    # them and with no hover to find them with: a tablet got a transparent
    # square at the end of every row, in the way of the row's own press. The
    # column here is the same column; only the pointer is different.
    Given I open the outline "house.olai"
    When I widen the window to a desk
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    Then the Chats ••• of "install" is drawn without a hover
    When I tap the Chats ••• of "install"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "install" stands "asleep"
    And there should be no page errors

