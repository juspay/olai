Feature: The chat box grows with the message being typed
  A message is sometimes one line and sometimes a paragraph. A box only two
  lines tall hides most of the second kind, so the box grows as the words do,
  stops at a share of the window and scrolls inside, and goes back to its
  resting height once the message is sent.

  @scratch:chat
  Scenario: A long message grows the box, scrolls inside it, and shrinks on send
    Given I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I type a message long enough to fill the chat input
    Then the chat input has grown taller than its two empty lines
    And the chat input scrolls inside rather than growing past its share of the window
    When I send the chat message
    Then the chat input is back at its resting height
    And there should be no page errors
