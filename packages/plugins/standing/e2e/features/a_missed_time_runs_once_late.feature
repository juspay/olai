@scratch:standing
Feature: A time that passed while olai was not running runs once, late
  When the instruction's last run is further back than its last time, the
  latest time runs once. Its row under the instruction is dated today, holds
  the agent's report and says it was late and how many times it missed, and a
  later change to the directory does not run it again.

  Scenario: The latest missed time runs once, and the row says what the agent found
    Given the standing agent reports "Water the tomatoes tonight" because "The tomatoes row is still open.", saying "Only the tomatoes need water today."
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next at midnight
    When I write in "house.olai" that "plants" last ran 2 days ago
    Then the standing agent was asked 1 time
    And the runs under "plants" in "house.olai" are "done"
    And the newest run under "plants" in "house.olai" is titled "Water the tomatoes tonight"
    And the newest run under "plants" in "house.olai" is dated today
    And the newest run under "plants" in "house.olai" has a note saying "Only the tomatoes need water today."
    And the newest run under "plants" in "house.olai" has a note saying "Why: The tomatoes row is still open."
    And the newest run under "plants" in "house.olai" has a note saying "Late: olai was not running at the due time. 1 earlier time was missed."
    And the newest run under "plants" in "house.olai" has a note saying "Changed nothing: this chat only reads."
    When I retitle "shed" in "house.olai" to "oil the shed hinges and the gate" on disk
    Then the node "shed" has the title "oil the shed hinges and the gate"
    And the standing chip of "plants" says it runs next at midnight
    And the standing agent was asked 1 time
    And the runs under "plants" in "house.olai" are "done"
    And there should be no page errors
