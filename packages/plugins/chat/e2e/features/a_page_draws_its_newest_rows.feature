@scratch:chat
Feature: A chat page draws its newest rows, and the rest wait behind Earlier messages
  A chat whose agent is awake keeps every row it has been sent since it was
  opened. Its page draws the newest sixty when it opens, as a page opened on a
  fresh conversation always did, and the rows above them are behind the
  **Earlier messages** door, with the ones the server still has.

  Scenario: The rows a page did not draw come back through Earlier messages, in order, each once
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "benchmark-transcript"
    And the agent is idle
    When I press the Chats row "kitchen"
    Then the chat page conversation is ready
    And the chat page draws 60 rows, and Earlier messages offers the rest
    When I open every earlier message on the chat page
    Then the chat page holds every benchmark section once, in order
    And there should be no page errors
