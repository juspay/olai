@scratch:now
Feature: With chat off the page has no card, and back on it is the same conversation
  The card is chat's, so with the chat plugin switched off the page draws no
  card and says no agent is set up. On again, the conversation is the same one.

  Background:
    Given the harness keeps distinct sessions on disk
    And the row "alcove" is due today in "house.olai"
    And the agent answers Now with "one-list"

  Scenario: Chat off draws no card; on again, the same conversation
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the Now chat is on the page
    When I ask the Now chat "name worktop"
    Then the Now chat's answer mentions "look at worktop"
    When I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    Then the Now agent line reads "no-agent"
    And Now's line says "No agent is set up"
    And the Now chat is not on the page
    And Now's widgets are "list full"
    When I open the plugins panel
    And I switch the plugin "chat" on
    And I close the plugins panel
    Then the Now chat is on the page
    And the Now chat shows my message "name worktop"
    And the note "_olai/Now.md" carries a chat as "now"
    And there should be no page errors

  Scenario: Close on the card returns the page to its pick line
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the Now chat is on the page
    When I press "Close" in the Now chat
    Then the Now agent line reads "pick"
    And Now's line says "Pick an agent for this page"
    And the Now chat is not on the page
    And there should be no page errors
