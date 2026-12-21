@scratch:good
Feature: A pane divider taken down mid-drag puts the panes back
  A drag on the divider between two panes that is cut short ends as a
  cancellation, and a cancelled drag puts the panes back at the widths it
  started from. Taking the divider's owner down while the pointer is still
  held is one way to cut it short. Switching navigation off takes the divider
  down, which the scenario checks before going on. Layout is not the one
  switched: the switch waits on the connection card layout draws, so no tab
  could switch layout back on.

  Scenario: Switching navigation off mid-drag leaves the panes at their starting widths
    Given I open the outline "house.olai"
    And I mark the page
    When I alt-click the zoom of "install"
    And I hold the pane divider after dragging it by 60px
    And I open another browser tab
    And I open the plugins panel
    And I switch the plugin "navigation" off
    And I use the original browser tab
    Then no pane divider is drawn
    When I use the other browser tab
    And I switch the plugin "navigation" on
    And I close the plugins panel
    And I use the original browser tab
    And I let go
    Then the panes are at the widths the drag started from
    And the page has not reloaded
    And there should be no page errors
