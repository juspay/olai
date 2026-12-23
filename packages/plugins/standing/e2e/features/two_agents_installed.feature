@scratch:standing @codex
Feature: With two agents installed, Turn on asks which one
  The row menu's Turn on opens a choice of the agents this computer can start,
  and the instruction's chat is opened on the one picked.

  Scenario: Turn on asks which agent, and the chat is that agent's
    Given "plants" in "house.olai" runs every day half a day from now
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I open "Turn on" in the node menu
    Then the node menu's "Turn on" offers:
      | Claude Code |
      | Codex       |
    When I choose "Turn on › Codex" from the node menu
    Then the row "plants" in "house.olai" has its chat on "codex"
    And the standing chip of "plants" says it runs next half a day from now
    And there should be no page errors
