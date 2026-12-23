@scratch:standing
Feature: Switched off, the plugin draws nothing and runs nothing
  With the standing plugin off, the chip and the menu entries go and no time
  runs. Switched on again, they return, and the time that passed runs once.

  Scenario: The chip and the menu go with the plugin, and come back with it
    Given "plants" in "house.olai" runs every day half a day from now
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When I open the plugins panel
    And I switch the plugin "standing" off
    And I close the plugins panel
    Then the row "plants" has no standing chip
    When I open the node menu of "plants"
    Then the node menu does not offer "Run now"
    And the node menu does not offer "Pause"
    When I click away from the node menu
    And I write in "house.olai" that "plants" last ran 2 days before its latest time
    And I retitle "shed" in "house.olai" to "oil the shed hinges and the gate" on disk
    Then the node "shed" has the title "oil the shed hinges and the gate"
    And the standing agent was asked 0 times
    When I open the plugins panel
    And I switch the plugin "standing" on
    And I close the plugins panel
    Then the standing agent was asked 1 time
    And the runs under "plants" in "house.olai" are "done"
    And the standing chip of "plants" says it runs next half a day from now
    When I open the node menu of "plants"
    Then the node menu offers "Run now"
    And there should be no page errors

  Scenario: Switching the plugin off while a run goes ends that run's row there and then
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
    When I open the plugins panel
    And I switch the plugin "standing" off
    And I close the plugins panel
    Then the runs under "plants" in "house.olai" are "failed"
    And the newest run under "plants" in "house.olai" is titled "Failed: standing instructions stopped while it ran"
    And the newest run under "plants" in "house.olai" is a to-do dated within this scenario
    When the agent is released
    And I open the plugins panel
    And I switch the plugin "standing" on
    And I close the plugins panel
    Then the standing chip of "plants" says it runs next half a day from now and its last run failed
    And the runs under "plants" in "house.olai" are "failed"
    And there should be no page errors
