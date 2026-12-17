@scratch:now-plugin
Feature: A row of your own outline can be marked Done on Now
  A Needs-you line that is a row of an outline has one button, Done, which
  marks the row done in its file. The line leaves Needs you at the next
  reading, and Cmd+Z takes the mark back. A line from another list has no
  button; with outlines switched off no line has one; with journal switched
  off Now still draws.

  Background:
    Given the row "alcove" is due today in "house.olai"

  Scenario: A Needs-you line from an outline is marked done, leaves, and Cmd+Z takes it back
    Given the agent answers Now with "one-list"
    And I open the app
    When I pick "Claude Code" to update Now
    Then the Needs-you lines are "order the worktop, measure the alcove"
    And the Needs-you line "measure the alcove" has the Done button named "Mark measure the alcove done"
    When I press Done on the Needs-you line "measure the alcove"
    Then the row "alcove" in "house.olai" is marked done
    And the Needs-you lines are "order the worktop"
    When I press "ControlOrMeta+z"
    Then the row "alcove" in "house.olai" is not marked done
    And the Needs-you lines are "order the worktop, measure the alcove"
    And there should be no page errors

  Scenario: A line from another list has no Done button
    Given the agent answers Now with "bin-day"
    And I open the app
    When I open another browser tab
    And I go to the plugin "bin-day"
    Then the plugin page is "review"
    When I press the plugin page verb
    Then the plugin page is "on"
    When I use the original browser tab
    And I pick "Claude Code" to update Now
    Then the Needs-you lines are "Put the green bin out, Flatten the packing boxes, order the worktop"
    And the Needs-you line "Put the green bin out" has no button
    And the Needs-you line "Flatten the packing boxes" has no button
    And the Needs-you line "order the worktop" has the Done button named "Mark order the worktop done"
    And there should be no page errors

  Scenario: With outlines switched off no line has a Done button
    Given the agent answers Now with "one-list"
    And I open the app
    When I pick "Claude Code" to update Now
    Then the Needs-you lines are "order the worktop, measure the alcove"
    When I open the plugins panel
    And I switch the plugin "outlines" off
    And I close the plugins panel
    Then the Needs-you lines are "order the worktop, measure the alcove"
    And the Needs-you line "measure the alcove" has no button
    And the Needs-you line "order the worktop" has no button
    And there should be no page errors

  Scenario: With journal switched off Now still draws
    Given the agent answers Now with "one-list"
    And I open the app
    When I pick "Claude Code" to update Now
    Then the Needs-you lines are "order the worktop, measure the alcove"
    When I open the plugins panel
    And I switch the plugin "journal" off
    And I close the plugins panel
    Then the Now page is drawn
    And Now shows no widget
    And Needs you is not drawn
    And there should be no page errors
