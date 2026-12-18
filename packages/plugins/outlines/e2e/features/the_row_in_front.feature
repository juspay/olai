@scratch:good
Feature: The row in front follows the press that began there
  The row in front is the one a press selects and a reference points at. A
  press that starts in one row and releases over its sibling still began in
  the first row; its click landing on their shared parent must not make the
  parent the row in front.

  Scenario: A press on a child row's title released over its sibling does not point at the parent
    Given I open the outline "house.olai"
    When I press the title of "order" and release over the title of "install"
    Then the row "kitchen" is not pointed at
    And there should be no page errors

  Scenario: Focus that arrived in a row during a press is applied to it when the press ends
    Given I open the outline "house.olai"
    When I press the note mark of "order" and release over the title of "install"
    Then the node "order" is focused
    And the row "kitchen" is not pointed at
    And there should be no page errors
