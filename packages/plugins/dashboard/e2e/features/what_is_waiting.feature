@scratch:now
Feature: Now shows what your agenda says is waiting
  The journal draws its Agenda on Now as a part of its own: folded, one line
  saying what is late and due today; unfolded, its rows on a line of time.
  A line whose thing is dealt with leaves at once. Each list belongs to its
  plugin: switch the journal off and its part goes, and with Now off the
  journal keeps running.

  Scenario: Late and due rows are in the Agenda part, late first
    Given the row "alcove" is due today in "house.olai"
    And I open the app
    Then Now has the part "journal"
    And the agenda part says "1 overdue, 1 due today"
    When I unfold the agenda part
    Then the spine's "late" rows are "worktop"
    And the spine's "today" rows are "alcove"
    And there should be no page errors

  Scenario: A row marked Done leaves the Agenda part with no reload
    Given the row "alcove" is due today in "house.olai"
    And I open the app
    And I mark the page
    And I unfold the agenda part
    Then the spine's "late" rows are "worktop"
    When I open another browser tab
    And I show the done nodes
    And I click the title of "worktop"
    And I press "Control+Enter"
    Then the node "worktop" has status "done"
    When I use the original browser tab
    Then the agenda does not list "worktop"
    And the spine's "today" rows are "alcove"
    And the page has not reloaded
    And there should be no page errors

  Scenario: The journal switched off takes its part away
    Given I open the app
    And I mark the page
    Then Now has the part "journal"
    When I open the plugins panel
    And I switch the plugin "journal" off
    And I close the plugins panel
    Then Now has no part "journal"
    And the page has not reloaded
    And there should be no page errors

  Scenario: With Now switched off, the plugins that hand it lines keep running
    Given I open the app
    And the Now page is drawn
    When I open the plugins panel
    And I switch the plugin "dashboard" off
    Then the plugin "journal" is running
    When I switch the plugin "dashboard" on
    And I close the plugins panel
    Then Now has the part "journal"
    And there should be no page errors
