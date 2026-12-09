@scratch:now
Feature: The Now chat is drawn once — beside the page, or on it
  *Open beside ›* puts the conversation in a pane of its own, and the page then
  draws one **Shown beside** line where the card was. Closing the pane brings
  the conversation back to the page.

  Background:
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "one-list"

  Scenario: Open beside moves the chat to a pane, and closing the pane brings it back
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the Now chat is on the page
    When I open the Now chat beside
    Then there are 2 panes
    And the Now page says the Now chat is shown beside
    And the Now chat's conversation is not drawn on the page
    When I close the focused pane
    Then the Now chat is on the page
    And there should be no page errors
