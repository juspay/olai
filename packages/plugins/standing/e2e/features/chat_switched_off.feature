@scratch:standing
Feature: With chat off nothing runs, and the missed time runs once chat is back
  The chip says chat is off and Turn on is refused in words. A time that passes
  while chat is off does not move the instruction's cursor, so it runs once,
  late, when chat is switched on again.

  Scenario: Chat off refuses Turn on and holds the time until chat returns
    Given "plants" in "house.olai" runs every day half a day from now
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    Then the standing chip of "plants" says "Chat is off"
    When I write in "house.olai" that "plants" last ran 2 days before its latest time
    And I retitle "shed" in "house.olai" to "oil the shed hinges and the gate" on disk
    Then the node "shed" has the title "oil the shed hinges and the gate"
    And the standing agent was asked 0 times
    Given "pantry-list" in "house.olai" is a standing instruction "every day at 00:00"
    Then the standing chip of "pantry-list" says "Chat is off"
    When I open the node menu of "pantry-list"
    And I choose "Turn on" from the node menu
    Then the node menu of "pantry-list" says "Chat is off, so nothing can run; switch it on in Plugins."
    When I click away from the node menu
    And I open the plugins panel
    And I switch the plugin "chat" on
    And I close the plugins panel
    Then the standing agent was asked 1 time
    And the runs under "plants" in "house.olai" are "done"
    And the newest run under "plants" in "house.olai" has a note saying "Late by "
    And there should be no page errors
