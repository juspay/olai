@scratch:standing
Feature: Switched off, the plugin draws nothing and runs nothing
  With the standing plugin off, the chip and the menu entries go and no time
  runs. Switched on again, they return, and the time that passed runs once.

  Scenario: The chip and the menu go with the plugin, and come back with it
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next at midnight
    When I open the plugins panel
    And I switch the plugin "standing" off
    And I close the plugins panel
    Then the row "plants" has no standing chip
    When I open the node menu of "plants"
    Then the node menu does not offer "Run now"
    And the node menu does not offer "Pause"
    When I click away from the node menu
    And I write in "house.olai" that "plants" last ran 2 days ago
    And I retitle "shed" in "house.olai" to "oil the shed hinges and the gate" on disk
    Then the node "shed" has the title "oil the shed hinges and the gate"
    And the standing agent was asked 0 times
    When I open the plugins panel
    And I switch the plugin "standing" on
    And I close the plugins panel
    Then the standing agent was asked 1 time
    And the runs under "plants" in "house.olai" are "done"
    And the standing chip of "plants" says it runs next at midnight
    When I open the node menu of "plants"
    Then the node menu offers "Run now"
    And there should be no page errors
