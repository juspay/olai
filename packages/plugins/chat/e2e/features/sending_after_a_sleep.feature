@scratch:chat
Feature: Sending to a chat put to sleep wakes it
  Putting a chat to sleep hands its seat back and stops its agent. The chat
  stays where it was, and its page keeps every row. Sending to it from that
  page wakes it and the agent answers: the page does not reload, loses
  nothing, and shows no refusal. A chat nobody sends to stays asleep.

  Scenario: With the chat's page in front across the sleep, a send wakes it
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I ask the agent "the hinges are brass"
    Then the agent has answered "the hinges are brass" exactly once
    When I press the Chats row "hinges"
    Then the chat page conversation is ready
    And I mark the page
    When I open the Chats menu of "hinges"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "hinges" stands "asleep"
    And the agent has answered "the hinges are brass" exactly once
    And the chat shows no refusal
    When I ask the agent "after the sleep"
    Then the agent has answered "after the sleep" exactly once
    And the agent has answered "the hinges are brass" exactly once
    And the agent "hinges" stands "idle"
    And the chat shows no refusal
    And the page has not reloaded
    And there should be no page errors

  # THE VIEW IS PUT AWAY FIRST, which is where a person is when they hand a
  # seat back from the column.
  Scenario: With the view put away before the sleep, the chat opened after it answers a send
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I ask the agent "the hinges are brass"
    Then the agent has answered "the hinges are brass" exactly once
    And I mark the page
    When I close the agent fold
    And I open the Chats menu of "hinges"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "hinges" stands "asleep"
    When I press the Chats row "hinges"
    Then the chat page conversation is ready
    When I ask the agent "after the sleep"
    Then the agent has answered "after the sleep" exactly once
    And the agent has answered "the hinges are brass" exactly once
    And the chat shows no refusal
    And the page has not reloaded
    And there should be no page errors

  # A CHAT PUT TO SLEEP STAYS ASLEEP while its page is in front and nobody
  # sends: being told it closed asks for nothing.
  @node-idle-fast
  Scenario: A chat put to sleep with its page in front stays asleep until somebody sends
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I ask the agent "the hinges are brass"
    Then the agent has answered "the hinges are brass" exactly once
    When I press the Chats row "hinges"
    Then the chat page conversation is ready
    When I open the Chats menu of "hinges"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "hinges" stands "asleep"
    And the agent "hinges" remains "asleep" across two idle deadlines
    And the agent has answered "the hinges are brass" exactly once
    And the chat shows no refusal
    And there should be no page errors

  # IDLE EVICTION CLOSES A CHAT THE BROWSER STILL HOLDS LOADED for the list,
  # since keeping it loaded is not reading it — and a send to it opens it the
  # same way. The outline it was opened in is left, as a person leaves it.
  @node-idle-fast
  Scenario: A chat the idle deadline put to sleep while it was held loaded answers a send
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I ask the agent "the hinges are brass"
    Then the agent has answered "the hinges are brass" exactly once
    When I close the agent fold
    And I open the outline "yard.olai"
    And I mark the page
    Then the Asleep fold is folded over 1 chat
    And the agent "hinges" stands "asleep"
    When I press the Chats row "hinges"
    Then the chat page conversation is ready
    When I ask the agent "after the deadline"
    Then the agent has answered "after the deadline" exactly once
    And the agent has answered "the hinges are brass" exactly once
    And the chat shows no refusal
    And the page has not reloaded
    And there should be no page errors

  # THE CHAT FOLDED OPEN UNDER ITS ROW across the sleep: the fold is told it
  # closed, and a send from it wakes the chat.
  Scenario: A send from the fold of a chat put to sleep wakes it
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I ask the agent "the hinges are brass"
    Then the agent has answered "the hinges are brass" exactly once
    And I mark the page
    When I open the Chats menu of "hinges"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "hinges" stands "asleep"
    When I ask the agent "after the sleep"
    Then the agent has answered "after the sleep" exactly once
    And the agent has answered "the hinges are brass" exactly once
    And the chat shows no refusal
    And the page has not reloaded
    And there should be no page errors

  # A FILE ATTACHED to a chat that was put to sleep asks for the chat first,
  # and goes up in the lifetime it gets.
  Scenario: A file attached to a chat put to sleep is uploaded and read
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "the order is placed"
    Then the agent has answered "the order is placed" exactly once
    When I press the Chats row "order"
    Then the chat page conversation is ready
    When I open the Chats menu of "order"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "order" stands "asleep"
    When I drop "notes.txt" on the chat panel
    Then the composer is holding "notes.txt" in that order
    When I ask the agent "read the order attachment"
    Then the agent's answer mentions "read 5 bytes from notes.txt"
    And the chat shows no refusal
    And there should be no page errors

  # A WAKE REFUSED FOR WANT OF A SEAT: eight agents are awake, each holding a
  # question, so none can be put to sleep to make room. A send to the chat put
  # to sleep says why, keeps its words, and wakes nothing.
  Scenario: A send to a chat put to sleep while every seat is busy says why and keeps the words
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
    When I open the node menu of "task-9"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 9"
    And the node agent's fold is ready
    And I ask the agent "message for task 9"
    Then the agent has answered "message for task 9" exactly once
    When I press the Chats row "task-9"
    Then the chat page conversation is ready
    When I open the Chats menu of "task-9"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "task-9" stands "asleep"
    # THE OTHER EIGHT ARE STARTED FROM ANOTHER BROWSER TAB, so this one keeps
    # the sleeping chat's page in front the whole time.
    When I open another browser tab
    And I open the outline "capacity.olai"
    When I open the node menu of "task-1"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 1"
    And the node agent's fold is ready
    And I ask the agent "askstrict"
    Then the chat shows a question
    When I open the node menu of "task-2"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 2"
    And the node agent's fold is ready
    And I ask the agent "askstrict"
    Then the chat shows a question
    When I open the node menu of "task-3"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 3"
    And the node agent's fold is ready
    And I ask the agent "askstrict"
    Then the chat shows a question
    When I open the node menu of "task-4"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 4"
    And the node agent's fold is ready
    And I ask the agent "askstrict"
    Then the chat shows a question
    When I open the node menu of "task-5"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 5"
    And the node agent's fold is ready
    And I ask the agent "askstrict"
    Then the chat shows a question
    When I open the node menu of "task-6"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 6"
    And the node agent's fold is ready
    And I ask the agent "askstrict"
    Then the chat shows a question
    When I open the node menu of "task-7"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 7"
    And the node agent's fold is ready
    And I ask the agent "askstrict"
    Then the chat shows a question
    When I open the node menu of "task-8"
    And I choose "Start an agent" from the node menu
    Then the panel header names the node agent "capacity task 8"
    And the node agent's fold is ready
    And I ask the agent "askstrict"
    Then the chat shows a question
    When I use the original browser tab
    And I type "words for the sleeping chat" into the chat
    And I send the chat message
    Then the panel is waiting for a seat, saying "All 8 agents are awake — put one to sleep in Chats."
    And the agent "task-9" stands "asleep"
    # THE WORDS ARE KEPT, NOT SENT: when a seat frees, the chat opens where it
    # waited, and the box holds them.
    When I open the Chats menu of "task-1"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "task-9" stands "idle"
    And the chat input still holds "words for the sleeping chat"
    And there should be no page errors
