@corpus:good
Feature: Panes keep their pages
  Splitting and closing panes leaves the surviving page mounted with its
  state intact.

  Scenario: Splitting and closing a neighbour preserves the original page
    Given I open the outline "house.olai"
    When I filter the page by "cabinets"
    And I remember pane 0 as "house"
    And I alt-click the zoom of "install"
    Then there are 2 panes
    And pane 0 is still "house"
    And pane 0 keeps the filter "cabinets"
    When I close the focused pane
    Then there are 1 panes
    And pane 0 is still "house"
    And pane 0 keeps the filter "cabinets"
    And there should be no page errors

  @scratch:good
  Scenario: Closing the left neighbour reindexes the surviving page without losing state
    Given I open the address "/s/garden.olai/house.olai"
    When I focus pane 1
    And I filter pane 1 by "cabinets"
    And I remember pane 1 as "survivor"
    And I focus pane 0
    And I close the focused pane
    Then there are 1 panes
    And pane 0 is still "survivor"
    And pane 0 keeps the filter "cabinets"
