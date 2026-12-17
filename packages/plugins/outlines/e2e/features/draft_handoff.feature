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
    And the tab has opened no new socket since the connection check came due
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
    And the tab replaces its silent socket
    And this tab's socket answers again
    And I type " entrance"
    And I press "Enter"
    Then the node titled "driveway entrance" comes before the node titled "garage"
    And the node titled "garage" comes before "kitchen"
    And "house.olai" holds exactly 1 node titled "garage"
    And no refusal is drawn under any row
    And there should be no page errors

  Scenario: A save the server never heard is made on the next connection, once
    # The other half of a cut save: the request for "garage" never reaches the
    # server, and the socket it went out on goes silent and is replaced. The
    # page makes the save on the new socket, and the row is written once.
    Given incoming updates to this browser tab can be held
    And this browser tab's clock can be run ahead
    And I open the outline "house.olai"
    When I click the title of "kitchen"
    And I put the caret at the start of the line
    And I press "Enter"
    And I press "Enter"
    And I type "garage"
    And this tab's next save of a row is kept from the server
    And this tab's socket stops answering
    And I click the first new row
    And the tab has sent the request kept from the server
    And I type "driveway"
    And the tab's connection check comes due
    And the tab replaces its silent socket
    And this tab's socket answers again
    And I type " entrance"
    And I press "Enter"
    Then the node titled "driveway entrance" comes before the node titled "garage"
    And the node titled "garage" comes before "kitchen"
    And "house.olai" holds exactly 1 node titled "garage"
    And no refusal is drawn under any row
    And there should be no page errors

  Scenario: A tag list answered after the caret left its tag opens nothing, and Enter opens a row above
    # The order a slowed renderer ran this feature's first steps in: the
    # title's tag list was answered only after Home had taken the caret to the
    # start of the line, and Enter went to the list instead of the row.
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    And the answers to this tab's tag list requests are held
    When I click the title of "kitchen"
    And the tab has asked the question whose answers are held
    And I press "Home"
    And the held tag list answers reach the page
    Then no completions are open
    When I press "Enter"
    Then a new row is being typed
    And the row being typed is drawn immediately above the title of "kitchen"
    And the node "kitchen" has the title "kitchen remodel #home"
    And there should be no page errors
