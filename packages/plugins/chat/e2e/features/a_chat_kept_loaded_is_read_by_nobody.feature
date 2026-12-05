@scratch:chat
Feature: A chat kept loaded for the Chats list is read by nobody
  Every awake chat stays loaded in the browser, so a press on its row draws it
  at once. Keeping a chat loaded is not reading it: the server puts it to
  sleep at its idle deadline, lets it go when a ninth agent needs the room, and
  never wakes it for being in the list. Only a page that shows the chat is
  somebody reading it.

  Scenario: Eight awake chats on no page, the list drawn: a ninth starts and the one used longest ago sleeps
    Given the harness keeps distinct sessions on disk
    And I rewrite "capacity.olai" as:
      """
      {"id":"task-1","ord":"a0","title":"capacity task 1"}
      {"id":"task-2","ord":"a1","title":"capacity task 2"}
      {"id":"task-3","ord":"a2","title":"capacity task 3"}
      {"id":"task-4","ord":"a3","title":"capacity task 4"}
      {"id":"task-5","ord":"a4","title":"capacity task 5"}
      {"id":"task-6","ord":"a5","title":"capacity task 6"}
      {"id":"task-7","ord":"a6","title":"capacity task 7"}
      {"id":"task-8","ord":"a7","title":"capacity task 8"}
      {"id":"task-9","ord":"a8","title":"capacity task 9"}
      """
    And I open the outline "capacity.olai"
    And I open the node menu of "task-1"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 1"
    And the node agent's fold is ready
    And I ask the agent "message for task 1"
    Then the agent has answered "message for task 1" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    And I open the outline "capacity.olai"
    And I open the node menu of "task-2"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 2"
    And the node agent's fold is ready
    And I ask the agent "message for task 2"
    Then the agent has answered "message for task 2" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    And I open the outline "capacity.olai"
    And I open the node menu of "task-3"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 3"
    And the node agent's fold is ready
    And I ask the agent "message for task 3"
    Then the agent has answered "message for task 3" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    And I open the outline "capacity.olai"
    And I open the node menu of "task-4"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 4"
    And the node agent's fold is ready
    And I ask the agent "message for task 4"
    Then the agent has answered "message for task 4" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    And I open the outline "capacity.olai"
    And I open the node menu of "task-5"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 5"
    And the node agent's fold is ready
    And I ask the agent "message for task 5"
    Then the agent has answered "message for task 5" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    And I open the outline "capacity.olai"
    And I open the node menu of "task-6"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 6"
    And the node agent's fold is ready
    And I ask the agent "message for task 6"
    Then the agent has answered "message for task 6" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    And I open the outline "capacity.olai"
    And I open the node menu of "task-7"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 7"
    And the node agent's fold is ready
    And I ask the agent "message for task 7"
    Then the agent has answered "message for task 7" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    And I open the outline "capacity.olai"
    And I open the node menu of "task-8"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 8"
    And the node agent's fold is ready
    And I ask the agent "message for task 8"
    Then the agent has answered "message for task 8" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    # ALL EIGHT ARE LOADED FOR THE LIST and none is on a page: the outline in
    # front shows no fold, and the list is drawn.
    Then the agent "task-1" stands "idle"
    And the agent "task-8" stands "idle"
    And the Chats list draws no Asleep fold
    When I open the outline "capacity.olai"
    And I open the node menu of "task-9"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 9"
    And the node agent's fold is ready
    And I ask the agent "message for task 9"
    Then the agent has answered "message for task 9" exactly once
    And the agent "task-1" stands "asleep"
    And the agent "task-2" stands "idle"
    And the agent "task-9" stands "idle"
    And there should be no page errors

  # THE LIST IS DRAWN THE WHOLE TIME and nothing reloads: the row leaves the
  # awake ones on its own.
  @node-idle-fast
  Scenario: An idle chat in the list but on no page sleeps at its idle deadline, and its row moves under Asleep
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I open the node menu of "install"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "install the cabinets"
    And the node agent's fold is ready
    And I ask the agent "before the deadline"
    Then the agent has answered "before the deadline" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    Then the Asleep fold is folded over 1 chat
    And the agent "install" stands "asleep"
    And there should be no page errors

  # BOTH CHATS FALL ASLEEP AT THEIR DEADLINE before the server stops, so the
  # server reopens neither, and the page that opens after it, with the list
  # drawn, wakes neither.
  @node-idle-fast
  Scenario: After a restart, opening the app with the list drawn wakes nothing
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I open the node menu of "install"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "install the cabinets"
    And the node agent's fold is ready
    And I ask the agent "asleep through the restart"
    Then the agent has answered "asleep through the restart" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    And I open the outline "house.olai"
    And I open the node menu of "order"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "order the new cabinets"
    And the node agent's fold is ready
    And I ask the agent "asleep through the restart too"
    Then the agent has answered "asleep through the restart too" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    Then the Asleep fold is folded over 2 chats
    When the server stops
    And the server starts again on the same port
    And I open the app
    Then the Asleep fold is folded over 2 chats
    And the agent "install" stands "asleep"
    And the agent "install" remains "asleep" across two idle deadlines
    And the agent "order" remains "asleep" across two idle deadlines
    And there should be no page errors

  # ── a chat whose own tab is behind ───────────────────────────────────
  #
  # A Chats press makes a tab for the chat it goes to. A tab that is not in
  # front keeps its conversation loaded and holds no seat: only a chat on
  # screen, work that is running or a question waiting keeps an agent awake.
  # A fold folded shut is not on screen either. The outline a chat was started
  # in is left, as a person leaves it: a press in the sidebar goes to another
  # page in a tab of its own, and a Chats press puts the outline's tab behind.

  @node-idle-fast
  Scenario: A chat whose own tab is behind sleeps at its deadline, and its tab answers a send
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "before the deadline"
    Then the agent has answered "before the deadline" exactly once
    When I close the agent fold
    And I press the Chats row "install"
    Then the chat page conversation is ready
    And there are 2 tabs
    When I press tab 0
    And I click the outline "yard.olai"
    Then there are 3 tabs
    And tab 1 is in front
    Then the Asleep fold is folded over 1 chat
    And the agent "install" stands "asleep"
    # ITS TAB STILL SHOWS THE CONVERSATION, and a send from it wakes the chat.
    # The yard opened right after the outline's tab, so the chat's is third.
    When I press tab 2
    Then the agent has answered "before the deadline" exactly once
    When I ask the agent "after the deadline"
    Then the agent has answered "after the deadline" exactly once
    And the agent has answered "before the deadline" exactly once
    And there should be no page errors

  Scenario: Eight chats each in a tab of their own: a ninth starts and the one used longest ago sleeps
    Given the harness keeps distinct sessions on disk
    And I rewrite "capacity.olai" as:
      """
      {"id":"task-1","ord":"a0","title":"capacity task 1"}
      {"id":"task-2","ord":"a1","title":"capacity task 2"}
      {"id":"task-3","ord":"a2","title":"capacity task 3"}
      {"id":"task-4","ord":"a3","title":"capacity task 4"}
      {"id":"task-5","ord":"a4","title":"capacity task 5"}
      {"id":"task-6","ord":"a5","title":"capacity task 6"}
      {"id":"task-7","ord":"a6","title":"capacity task 7"}
      {"id":"task-8","ord":"a7","title":"capacity task 8"}
      {"id":"task-9","ord":"a8","title":"capacity task 9"}
      """
    And I open the outline "capacity.olai"
    When I open the node menu of "task-1"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 1"
    And the node agent's fold is ready
    And I ask the agent "message for task 1"
    Then the agent has answered "message for task 1" exactly once
    When I close the agent fold
    And I press the Chats row "task-1"
    Then the chat page conversation is ready
    When I press tab 0
    When I open the node menu of "task-2"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 2"
    And the node agent's fold is ready
    And I ask the agent "message for task 2"
    Then the agent has answered "message for task 2" exactly once
    When I close the agent fold
    And I press the Chats row "task-2"
    Then the chat page conversation is ready
    When I press tab 0
    When I open the node menu of "task-3"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 3"
    And the node agent's fold is ready
    And I ask the agent "message for task 3"
    Then the agent has answered "message for task 3" exactly once
    When I close the agent fold
    And I press the Chats row "task-3"
    Then the chat page conversation is ready
    When I press tab 0
    When I open the node menu of "task-4"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 4"
    And the node agent's fold is ready
    And I ask the agent "message for task 4"
    Then the agent has answered "message for task 4" exactly once
    When I close the agent fold
    And I press the Chats row "task-4"
    Then the chat page conversation is ready
    When I press tab 0
    When I open the node menu of "task-5"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 5"
    And the node agent's fold is ready
    And I ask the agent "message for task 5"
    Then the agent has answered "message for task 5" exactly once
    When I close the agent fold
    And I press the Chats row "task-5"
    Then the chat page conversation is ready
    When I press tab 0
    When I open the node menu of "task-6"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 6"
    And the node agent's fold is ready
    And I ask the agent "message for task 6"
    Then the agent has answered "message for task 6" exactly once
    When I close the agent fold
    And I press the Chats row "task-6"
    Then the chat page conversation is ready
    When I press tab 0
    When I open the node menu of "task-7"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 7"
    And the node agent's fold is ready
    And I ask the agent "message for task 7"
    Then the agent has answered "message for task 7" exactly once
    When I close the agent fold
    And I press the Chats row "task-7"
    Then the chat page conversation is ready
    When I press tab 0
    When I open the node menu of "task-8"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 8"
    And the node agent's fold is ready
    And I ask the agent "message for task 8"
    Then the agent has answered "message for task 8" exactly once
    When I close the agent fold
    And I press the Chats row "task-8"
    Then the chat page conversation is ready
    # BACK TO THE OUTLINE BY ITS TAB, its eight folds shut: none of them holds
    # a seat, so nothing on the page in front keeps a chat awake.
    When I press tab 0
    Then there are 9 tabs
    And the agent "task-1" stands "idle"
    And the agent "task-8" stands "idle"
    When I open the node menu of "task-9"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 9"
    And the node agent's fold is ready
    And I ask the agent "message for task 9"
    Then the agent has answered "message for task 9" exactly once
    And the agent "task-1" stands "asleep"
    And the agent "task-2" stands "idle"
    And the agent "task-9" stands "idle"
    And there should be no page errors

  @node-idle-fast
  Scenario: A chat working in a tab behind is not put to sleep
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent is working
    When I close the agent fold
    And I press the Chats row "install"
    Then the chat page conversation is ready
    When I press tab 0
    And I click the outline "yard.olai"
    Then the agent "install" stands "working"
    And the agent "install" remains "working" across two idle deadlines
    And there should be no page errors

  # ── a fold folded shut ───────────────────────────────────────────────
  #
  # A fold folded shut is not on screen, so it holds no seat: its chat stays
  # loaded, sleeps at its deadline like any chat nobody is reading, and wakes
  # when the fold is opened or when something is sent to it.

  Scenario: Eight chats from one outline, their folds shut, allow a ninth, with the outline's tab left open
    Given the harness keeps distinct sessions on disk
    And I rewrite "capacity.olai" as:
      """
      {"id":"task-1","ord":"a0","title":"capacity task 1"}
      {"id":"task-2","ord":"a1","title":"capacity task 2"}
      {"id":"task-3","ord":"a2","title":"capacity task 3"}
      {"id":"task-4","ord":"a3","title":"capacity task 4"}
      {"id":"task-5","ord":"a4","title":"capacity task 5"}
      {"id":"task-6","ord":"a5","title":"capacity task 6"}
      {"id":"task-7","ord":"a6","title":"capacity task 7"}
      {"id":"task-8","ord":"a7","title":"capacity task 8"}
      {"id":"task-9","ord":"a8","title":"capacity task 9"}
      """
    And I open the outline "capacity.olai"
    When I open the node menu of "task-1"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 1"
    And the node agent's fold is ready
    And I ask the agent "message for task 1"
    Then the agent has answered "message for task 1" exactly once
    When I close the agent fold
    When I open the node menu of "task-2"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 2"
    And the node agent's fold is ready
    And I ask the agent "message for task 2"
    Then the agent has answered "message for task 2" exactly once
    When I close the agent fold
    When I open the node menu of "task-3"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 3"
    And the node agent's fold is ready
    And I ask the agent "message for task 3"
    Then the agent has answered "message for task 3" exactly once
    When I close the agent fold
    When I open the node menu of "task-4"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 4"
    And the node agent's fold is ready
    And I ask the agent "message for task 4"
    Then the agent has answered "message for task 4" exactly once
    When I close the agent fold
    When I open the node menu of "task-5"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 5"
    And the node agent's fold is ready
    And I ask the agent "message for task 5"
    Then the agent has answered "message for task 5" exactly once
    When I close the agent fold
    When I open the node menu of "task-6"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 6"
    And the node agent's fold is ready
    And I ask the agent "message for task 6"
    Then the agent has answered "message for task 6" exactly once
    When I close the agent fold
    When I open the node menu of "task-7"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 7"
    And the node agent's fold is ready
    And I ask the agent "message for task 7"
    Then the agent has answered "message for task 7" exactly once
    When I close the agent fold
    When I open the node menu of "task-8"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 8"
    And the node agent's fold is ready
    And I ask the agent "message for task 8"
    Then the agent has answered "message for task 8" exactly once
    When I close the agent fold
    # NEVER LEFT: the outline stays in front, its eight folds shut.
    Then there is 1 tab
    When I open the node menu of "task-9"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 9"
    And the node agent's fold is ready
    And I ask the agent "message for task 9"
    Then the agent has answered "message for task 9" exactly once
    And the agent "task-1" stands "asleep"
    And the agent "task-2" stands "idle"
    And the agent "task-9" stands "idle"
    And there is 1 tab
    And there should be no page errors

  Scenario: Eight chats from one outline, their folds shut, away by the sidebar and back by the outline's tab, allow a ninth
    Given the harness keeps distinct sessions on disk
    And I rewrite "capacity.olai" as:
      """
      {"id":"task-1","ord":"a0","title":"capacity task 1"}
      {"id":"task-2","ord":"a1","title":"capacity task 2"}
      {"id":"task-3","ord":"a2","title":"capacity task 3"}
      {"id":"task-4","ord":"a3","title":"capacity task 4"}
      {"id":"task-5","ord":"a4","title":"capacity task 5"}
      {"id":"task-6","ord":"a5","title":"capacity task 6"}
      {"id":"task-7","ord":"a6","title":"capacity task 7"}
      {"id":"task-8","ord":"a7","title":"capacity task 8"}
      {"id":"task-9","ord":"a8","title":"capacity task 9"}
      """
    And I open the outline "capacity.olai"
    When I open the node menu of "task-1"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 1"
    And the node agent's fold is ready
    And I ask the agent "message for task 1"
    Then the agent has answered "message for task 1" exactly once
    When I close the agent fold
    When I open the node menu of "task-2"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 2"
    And the node agent's fold is ready
    And I ask the agent "message for task 2"
    Then the agent has answered "message for task 2" exactly once
    When I close the agent fold
    When I open the node menu of "task-3"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 3"
    And the node agent's fold is ready
    And I ask the agent "message for task 3"
    Then the agent has answered "message for task 3" exactly once
    When I close the agent fold
    When I open the node menu of "task-4"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 4"
    And the node agent's fold is ready
    And I ask the agent "message for task 4"
    Then the agent has answered "message for task 4" exactly once
    When I close the agent fold
    When I open the node menu of "task-5"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 5"
    And the node agent's fold is ready
    And I ask the agent "message for task 5"
    Then the agent has answered "message for task 5" exactly once
    When I close the agent fold
    When I open the node menu of "task-6"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 6"
    And the node agent's fold is ready
    And I ask the agent "message for task 6"
    Then the agent has answered "message for task 6" exactly once
    When I close the agent fold
    When I open the node menu of "task-7"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 7"
    And the node agent's fold is ready
    And I ask the agent "message for task 7"
    Then the agent has answered "message for task 7" exactly once
    When I close the agent fold
    When I open the node menu of "task-8"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 8"
    And the node agent's fold is ready
    And I ask the agent "message for task 8"
    Then the agent has answered "message for task 8" exactly once
    When I close the agent fold
    When I click the outline "yard.olai"
    Then there are 2 tabs
    When I press tab 0
    And I open the node menu of "task-9"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 9"
    And the node agent's fold is ready
    And I ask the agent "message for task 9"
    Then the agent has answered "message for task 9" exactly once
    And the agent "task-1" stands "asleep"
    And the agent "task-2" stands "idle"
    And the agent "task-9" stands "idle"
    And there should be no page errors

  @node-idle-fast
  Scenario: A fold folded shut sleeps at its deadline with its outline in front
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "before the deadline"
    Then the agent has answered "before the deadline" exactly once
    When I close the agent fold
    Then the agent "install" stands "asleep"
    And there is 1 tab
    And there should be no page errors

  # SOMETHING SAID FIRST, so the conversation is one the agent can load again
  # when it is woken.
  @node-idle-fast
  Scenario: Opening a fold whose chat slept wakes it, with the same conversation and its words
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I remember this conversation as "cabinet"
    And I ask the agent "before the deadline"
    Then the agent has answered "before the deadline" exactly once
    When I close the agent fold
    Then the agent "install" stands "asleep"
    When I open the agent fold again
    Then the agent "install" stands "idle"
    And the panel is in the remembered conversation "cabinet"
    And the agent has answered "before the deadline" exactly once
    When I ask the agent "after the deadline"
    Then the agent has answered "after the deadline" exactly once
    And the agent has answered "before the deadline" exactly once
    And there should be no page errors

  # ── a hover reads what is held, and wakes nothing ───────────────────────
  #
  # A hover on a chat's row draws its card, and the card reads the
  # conversation chat's activation already holds for an awake chat: it is not
  # somebody reading, and it asks the server nothing. A sleeping chat holds
  # nothing, so its card says where it lives, its name and that it is asleep.

  @node-idle-fast
  Scenario: Hovering the row of a sleeping chat wakes nothing, and offers no Say
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "before the deadline"
    Then the agent has answered "before the deadline" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    Then the agent "install" stands "asleep"
    When I hover the Chats row "install"
    Then the link preview contains "Asleep"
    And the link preview does not contain "before the deadline"
    And the agent "install" remains "asleep" across two idle deadlines
    And the Chats row "install" offers no Say
    And there should be no page errors

  # HELD, NOT KEPT AWAKE: the card over an awake chat reads the conversation
  # the activation holds, which is no reader, so the chat still sleeps at its
  # deadline under the card. The card goes up while the chat works, which
  # holds it awake on its own; the deadline starts when the work ends.
  @node-idle-fast
  Scenario: A card hovered over an awake chat does not keep it awake past its deadline
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "before the deadline"
    Then the agent has answered "before the deadline" exactly once
    When I ask the agent "hold"
    Then the agent is working
    When I close the agent fold
    And I open the outline "yard.olai"
    And I hover the Chats row "install"
    Then the link preview contains "before the deadline"
    When the agent is released
    Then the link preview contains "before the deadline"
    And the agent "install" stands "asleep"
    And there should be no page errors

  @wire
  Scenario: A hover on an awake chat's row shows its last two turns and asks the server about no conversation
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "the first of three"
    Then the agent is idle
    When I ask the agent "the second of three"
    Then the agent is idle
    When I ask the agent "the third of three"
    Then the agent is idle
    When I hover the Chats row "install", marking the wire first
    Then the link preview contains "the third of three"
    And the link preview contains "the second of three"
    And the link preview does not contain "the first of three"
    And nothing was asked of the server about a conversation since the mark
    And there should be no page errors
