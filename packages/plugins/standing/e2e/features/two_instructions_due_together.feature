@scratch:standing
Feature: Two instructions due together run one after the other
  One run goes at a time on a computer. The second says whose run it waits
  for, and runs when that one ends.

  Scenario: The second instruction waits for the first, then runs
    Given "plants" in "house.olai" runs every day half a day from now
    And "pantry-list" in "house.olai" runs every day half a day from now
    And the standing agent holds its next run
    And the harness keeps distinct sessions on disk
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When I open the node menu of "pantry-list"
    And I choose "Turn on" from the node menu
    Then the standing chip of "pantry-list" says it runs next half a day from now
    When I write in "house.olai" that "plants" last ran 1 day before its latest time
    Then the standing chip of "plants" says "Running…"
    When I write in "house.olai" that "pantry-list" last ran 1 day before its latest time
    Then the standing chip of "pantry-list" says it waits for "say which plants need water today"
    When the agent is released
    Then the runs under "plants" in "house.olai" are "done"
    And the runs under "pantry-list" in "house.olai" are "done"
    And the standing agent was asked 2 times
    And there should be no page errors
