@scratch:standing
Feature: Cancel in a run's chat stops the run
  A run's turn is stopped the way any turn is, with Cancel in its chat, and
  the run's row says it ended without a report.

  Scenario: Cancel ends the run as a failed row
    Given "plants" in "house.olai" runs every day half a day from now
    And the standing agent holds its next run
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When I open the node menu of "plants"
    And I choose "Run now" from the node menu
    Then the standing chip of "plants" says "Running…"
    When I unfold node agent "plants"
    And I cancel the turn
    Then the runs under "plants" in "house.olai" are "failed"
    And the newest run under "plants" in "house.olai" is titled "Failed: ended without a report"
    And there should be no page errors
