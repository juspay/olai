Feature: A conversation switches on the alert on new mail, and a digest arrives

  The alert looks at the fake Google's inbox every second here. Its first
  look only sets the mark, the newest mail it has seen; mail newer than that
  rings the conversation with one digest.

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: New mail rings only the conversation that switched the alert on
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    # A changed setting restarts the plugin, which reconnects from the stored
    # sign-in: nothing below presses anything on the Google line.
    And the Google mail alert looks every "1s"
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I switch the Google mail alert on for this conversation
    Then the Google mail alert's mark is "2026-08-12T08:15:00Z"
    And this conversation has 0 Google mail alerts
    When the fake mailbox receives thread "t-oak" titled "oak samples" at "2026-08-12T10:00:00Z"
    Then the Google mail alert's mark is "2026-08-12T10:00:00Z"
    And this conversation has 1 Google mail alert
    And the latest Google mail alert names "oak samples"
    And the latest Google mail alert names "t-oak (unread)"
    When I switch the Google mail alert off for this conversation
    Then the Google mail alert's mark is "<none>"
    And there should be no page errors
