@scratch:standing
Feature: While a run is going, Run now is refused and its next time is skipped
  One run at a time. Run now during a run says it is already running, a time
  that arrives while the agent works writes a skipped row and moves on, and
  Pause stops later runs.

  Scenario: A held run refuses Run now, skips the time that arrives, and Pause stops what follows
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
    When I open the node menu of "plants"
    And I choose "Run now" from the node menu
    Then the node menu of "plants" says "This instruction is already running."
    When I click away from the node menu
    And I write in "house.olai" that "plants" last ran 1 day before its latest time
    Then the runs under "plants" in "house.olai" are "skipped, running"
    And the newest run under "plants" in "house.olai" is titled beginning "Skipped "
    When the agent is released
    Then the runs under "plants" in "house.olai" are "skipped, done"
    When I open the node menu of "plants"
    And I choose "Pause" from the node menu
    Then the row "plants" in "house.olai" carries no "standing-on"
    And the standing chip of "plants" says "Off"
    When I write in "house.olai" that "plants" last ran 2 days before its latest time
    And I retitle "shed" in "house.olai" to "oil the shed hinges and the gate" on disk
    Then the node "shed" has the title "oil the shed hinges and the gate"
    And the standing agent was asked 1 time
    And there should be no page errors
