@scratch:standing
Feature: A run olai stopped in the middle of is a failed row, and does not run again
  A row still `running` when olai starts again failed when olai stopped. Its
  time is not run a second time.

  Scenario: Restarting during a held run leaves a failed row and no second run
    Given the standing agent holds its next run
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next at midnight
    When I write in "house.olai" that "plants" last ran 1 day ago
    Then the standing chip of "plants" says "Running…"
    And the runs under "plants" in "house.olai" are "running"
    When the server stops
    And the server starts again on the same port
    And I open the app
    And I open the outline "house.olai"
    Then the runs under "plants" in "house.olai" are "failed"
    And the newest run under "plants" in "house.olai" is titled "Failed: olai stopped while it ran"
    And the newest run under "plants" in "house.olai" is a to-do dated today
    And the standing chip of "plants" says it runs next at midnight and its last run failed
    And the standing agent was asked 1 time
    And there should be no page errors
