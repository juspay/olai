@scratch:good
Feature: A parked draft owns its input while becoming active
  Pointer activation may overlap the previous draft's save. Focus belongs to
  the clicked slot during that wait, and subsequent input stays with that slot.

  Scenario: Activating a parked blank preserves its actual input element
    Given I open the outline "house.olai"
    When I click the title of "kitchen"
    And I put the caret at the start of the line
    And I press "Enter"
    And I press "Enter"
    And I remember the first parked input
    And I click the first new row
    Then the remembered parked input still holds the caret
    When I type "driveway"
    And I press "Enter"
    Then "house.olai" holds a node titled "driveway"
    And there should be no page errors

  Scenario: The clicked draft keeps text typed across the preceding save's reply
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    When I click the title of "kitchen"
    And I put the caret at the start of the line
    And I press "Enter"
    And I press "Enter"
    And I type "garage"
    And I hold incoming updates to the original browser tab
    And I click the first new row
    And I type "driveway"
    Then "house.olai" holds a node titled "garage"
    When I release incoming updates to the original browser tab
    And I type " entrance"
    And I press "Enter"
    Then the node titled "driveway entrance" comes before the node titled "garage"
    And the node titled "garage" comes before "kitchen"
    And there should be no page errors

  Scenario: The clicked draft keeps its text while the connection check comes due during a late reply
    # A slow machine's hold outlasts the tab's connection check. Late updates
    # are not a dead link: the check is answered, the socket stays, and the
    # save that was waiting is answered on it.
    Given incoming updates to this browser tab can be held
    And this browser tab's clock can be run ahead
    And I open the outline "house.olai"
    When I click the title of "kitchen"
    And I put the caret at the start of the line
    And I press "Enter"
    And I press "Enter"
    And I type "garage"
    And I hold incoming updates to the original browser tab
    And I click the first new row
    And I type "driveway"
    Then "house.olai" holds a node titled "garage"
    When the tab's connection check comes due
    And I release incoming updates to the original browser tab
    And I type " entrance"
    And I press "Enter"
    Then the node titled "driveway entrance" comes before the node titled "garage"
    And the node titled "garage" comes before "kitchen"
    And there should be no page errors

  Scenario: A save cut by a reconnect is made once, and the clicked draft keeps its text
    # The socket goes silent while the save of "garage" waits for its answer;
    # the tab gives up on it and dials again. The server had written the row,
    # so the save is answered on the new socket, not refused and not repeated.
    Given incoming updates to this browser tab can be held
    And this browser tab's clock can be run ahead
    And I open the outline "house.olai"
    When I click the title of "kitchen"
    And I put the caret at the start of the line
    And I press "Enter"
    And I press "Enter"
    And I type "garage"
    And this tab's socket stops answering
    And I click the first new row
    And I type "driveway"
    Then "house.olai" holds a node titled "garage"
    When the tab's connection check comes due
    And the tab opens a new socket
    And this tab's socket answers again
    And I type " entrance"
    And I press "Enter"
    Then the node titled "driveway entrance" comes before the node titled "garage"
    And the node titled "garage" comes before "kitchen"
    And "house.olai" holds exactly 1 node titled "garage"
    And no refusal is drawn under any row
    And there should be no page errors
