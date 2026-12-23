@scratch:standing
Feature: A time that passed while olai was not running runs once, late
  When the instruction's last run is further back than its last time, the
  latest time runs once. Its row under the instruction holds the agent's
  report and says how late it was and how many times it missed, and a later
  change to the directory does not run it again.

  Scenario: The latest missed time runs once, and the row says what the agent found
    Given "plants" in "house.olai" runs every day half a day from now
    And the standing agent reports "Water the tomatoes tonight" because "The tomatoes row is still open.", saying "Only the tomatoes need water today."
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When I write in "house.olai" that "plants" last ran 2 days before its latest time
    Then the standing agent was asked 1 time
    And the runs under "plants" in "house.olai" are "done"
    And the newest run under "plants" in "house.olai" is titled "Water the tomatoes tonight"
    And the newest run under "plants" in "house.olai" is dated within this scenario
    And the newest run under "plants" in "house.olai" has a note saying "Only the tomatoes need water today."
    And the newest run under "plants" in "house.olai" has a note saying "Why: The tomatoes row is still open."
    And the newest run under "plants" in "house.olai" has a note saying "Late by "
    And the newest run under "plants" in "house.olai" has a note saying "1 earlier time was missed."
    And the newest run under "plants" in "house.olai" has a note saying "Changed nothing: this chat only reads."
    When I retitle "shed" in "house.olai" to "oil the shed hinges and the gate" on disk
    Then the node "shed" has the title "oil the shed hinges and the gate"
    And the standing chip of "plants" says it runs next half a day from now
    And the standing agent was asked 1 time
    And the runs under "plants" in "house.olai" are "done"
    And there should be no page errors

  Scenario: A time missed while olai was stopped runs once olai and its chat have started
    Given "plants" in "house.olai" runs every day half a day from now
    And the standing agent reports "Water the tomatoes tonight" because "The tomatoes row is still open."
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When the server stops
    And I write in "house.olai" that "plants" last ran 1 day before its latest time
    And the server starts again on the same port
    Then the runs under "plants" in "house.olai" are "done"
    And the newest run under "plants" in "house.olai" is titled "Water the tomatoes tonight"
    And the standing agent was asked 1 time
