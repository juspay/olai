Feature: The chat box grows with the message being typed
  A message is sometimes one line and sometimes a paragraph. A box only two
  lines tall hides most of the second kind, so the box grows as the words do,
  stops at a share of the window and scrolls inside, and goes back to its
  resting height once the message is sent.

  The empty box is never given a measured height: its two rows own it. This
  scenario changes the page's type size while the box is empty, which is what
  a pixel height pinned from one measurement cannot follow.

  @scratch:chat
  Scenario: An empty box rests at two lines through a type-size change, then grows and shrinks
    Given I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    Then the chat input rests at two full lines without scrolling
    When I set Size to "larger"
    And I press Escape on the preferences
    Then the preferences are shut
    And the page is set at "20px"
    Then the chat input rests at two full lines without scrolling
    When I type "one short line" into the chat
    Then the chat input still rests at two full lines without scrolling
    When I type a message long enough to fill the chat input
    Then the chat input has grown taller than its resting height
    And the chat input scrolls inside rather than growing past its share of the window
    When I send the chat message
    Then the chat input is back at its resting height
    And there should be no page errors
