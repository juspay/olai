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
