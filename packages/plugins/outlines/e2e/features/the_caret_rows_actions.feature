@scratch:good
Feature: The caret row's actions
  A row the caret is in carries its own actions under the line — the mark,
  **Date…**, **Move…** and `⋯` — so a keyboard reader does not have to reach
  the hover-only gutter. They belong to that row alone, and the line being
  typed keeps its place above them.

  Background:
    Given I open the outline "house.olai"
    And I show the done nodes

  Scenario: The row the caret is in shows its actions under its line
    When I click the title of "order"
    Then the row "order" carries its actions
    And the row "order" offers the actions "Doing|Date…|Move…|⋯"
    And the actions of "order" sit under its line
    And no other row carries actions

  Scenario: The mark action opens the mark choices, and choosing one marks the row
    When I click the title of "handles"
    And I press the action "Mark" on "handles"
    Then the node menu's "Mark" is open
    And the node menu's "Mark" offers:
      | To do     |
      | Doing     |
      | Done      |
      | Cancelled |
    When I choose "Mark › Done" from the node menu
    Then the node "handles" has status "done"

  Scenario: Date… opens the date panel under the row
    When I click the title of "handles"
    And I press the action "Date…" on "handles"
    Then the date picker is open
    And the date picker is under "handles"

  Scenario: Move… opens the move picker
    When I click the title of "handles"
    And I press the action "Move…" on "handles"
    Then the move picker is open on "handles"

  Scenario: ⋯ opens the row's full menu
    When I click the title of "kitchen"
    And I press the action "⋯" on "kitchen"
    Then the node menu is open
    And the node menu offers "Zoom in"
    And the node menu offers "Mark › Done"
    And the node menu offers "More › Copy link"
    And the node menu offers "Move to Trash"

  Scenario: Moving the caret moves the actions, and Escape removes them
    When I click the title of "handles"
    Then the row "handles" carries its actions
    When I press "ArrowDown"
    Then the row "hinges" carries its actions
    And the row "handles" does not carry actions
    When I press "Escape"
    Then no row carries actions

  Scenario: Typing in the row is not interrupted and the row's text does not jump sideways
    When I write down where the facts of "handles" sit
    And I click the title of "handles"
    Then the title of "handles" is being typed
    And the row "handles" carries its actions
    And the facts of "handles" sit where they sat
    When I type " now"
    Then the row being typed holds "choose the handles now"
    And the title of "handles" is being typed

  Scenario: A plugin's offer is shown on the caret row without hovering
    When I click the title of "handles"
    And the pointer is off every row
    Then the row "handles" carries its actions
    And the agent offer on "handles" is shown
    And the agent offer on "order" is not shown

  @phone
  Scenario: Below md the actions are drawn for the tapped row, 44px tall
    When I tap the title of "handles"
    Then the row "handles" carries its actions
    And no other row carries actions
    And the row actions of "handles" are 44px tall
