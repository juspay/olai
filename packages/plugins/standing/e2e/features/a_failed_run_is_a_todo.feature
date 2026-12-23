@scratch:standing
Feature: A run that fails is a to-do on the agenda, and three in a row switch it off
  A run that ends without a report leaves a row marked to do and dated today,
  which the count beside Now includes. The third failure in a row removes
  `standing-on` from the file and says so on its row.

  Scenario: Three runs with no report are three to-dos, and the third switches it off
    Given the standing agent ends its runs without a report
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next at midnight
    When I open the node menu of "plants"
    And I choose "Run now" from the node menu
    Then the runs under "plants" in "house.olai" are "failed"
    And the newest run under "plants" in "house.olai" is titled "Failed: ended without a report"
    And the newest run under "plants" in "house.olai" is a to-do dated today
    And the agenda entry says "Now — 1 due today"
    And the standing chip of "plants" says it runs next at midnight and its last run failed
    When I open the node menu of "plants"
    And I choose "Run now" from the node menu
    Then the runs under "plants" in "house.olai" are "failed, failed"
    When I open the node menu of "plants"
    And I choose "Run now" from the node menu
    Then the runs under "plants" in "house.olai" are "failed, failed, failed"
    And the row "plants" in "house.olai" carries no "standing-on"
    And the newest run under "plants" in "house.olai" has a note saying "Paused after 3 failed runs. Turn it on again when it is fixed."
    And the standing chip of "plants" says "Off · last run failed"
    And the agenda entry says "Now — 3 due today"
    And there should be no page errors
