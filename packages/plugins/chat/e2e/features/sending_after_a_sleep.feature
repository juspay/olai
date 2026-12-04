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
