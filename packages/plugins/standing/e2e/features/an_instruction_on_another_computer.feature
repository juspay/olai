@scratch:standing
Feature: An instruction switched on for another computer runs nothing here
  The chip names the computer it is on. Its times do not run on this one, and
  Turn on moves it here.

  Scenario: Another computer's instruction runs nothing here until Turn on moves it
    Given "plants" in "house.olai" runs every day half a day from now
    And "plants" in "house.olai" is switched on for the computer "study-desktop"
    When I open the app
    And I open the outline "house.olai"
    Then the standing chip of "plants" says "On study-desktop"
    When I write in "house.olai" that "plants" last ran 2 days before its latest time
    And I retitle "shed" in "house.olai" to "oil the shed hinges and the gate" on disk
    Then the node "shed" has the title "oil the shed hinges and the gate"
    And the standing chip of "plants" says "On study-desktop"
    And the standing agent was asked 0 times
    When I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the row "plants" in "house.olai" carries "standing-on" as "cucumber"
    And the standing chip of "plants" says it runs next half a day from now
    And the standing agent was asked 0 times
    And there should be no page errors
