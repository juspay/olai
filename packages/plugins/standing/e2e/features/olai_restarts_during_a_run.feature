@scratch:standing
Feature: A run cut off by olai being killed is a failed row, and does not run again
  A row still `running` when standing instructions start again could not be
  ended when olai was killed. It is failed then, and its time is not run a
  second time.

  Scenario: Killing olai during a held run leaves a failed row and no second run
    Given "plants" in "house.olai" runs every day half a day from now
    And the standing agent holds its next run
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When I write in "house.olai" that "plants" last ran 1 day before its latest time
    Then the standing chip of "plants" says "Running…"
    And the runs under "plants" in "house.olai" are "running"
    When the server stops
    And the server starts again on the same port
    And I open the app
    And I open the outline "house.olai"
    Then the runs under "plants" in "house.olai" are "failed"
    And the newest run under "plants" in "house.olai" is titled "Failed: it was still running when standing instructions started again"
    And the newest run under "plants" in "house.olai" is a to-do dated within this scenario
    And the standing chip of "plants" says it runs next half a day from now and its last run failed
    And the standing agent was asked 1 time
    And there should be no page errors
