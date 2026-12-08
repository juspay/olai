Feature: An agent changes the calendar, and nobody is asked first

  olai asks nothing of its own before a write, and answers Google's own
  questions itself: an event with guests is added at once and a delete runs at
  once. What each scenario holds is what the fake's calendar holds afterwards.

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A private event is added with no question
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_calendar_create with {\"title\":\"order the worktop\",\"start\":\"2026-08-12T10:00:00\",\"end\":\"2026-08-12T10:30:00\"}"
    Then the Google calendar_create story says "added · order the worktop · 2026-08-12 10:00"
    And the fake calendar holds 1 event titled "order the worktop"
    And the fake Google received 1 create_event call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An event with a guest is added at once
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_calendar_create with {\"title\":\"order the worktop\",\"start\":\"2026-08-12T10:00:00\",\"end\":\"2026-08-12T10:30:00\",\"guests\":[\"bob@olai.example.com\"]}"
    Then the Google calendar_create story says "added · order the worktop · 2026-08-12 10:00"
    And the fake calendar holds 1 event titled "order the worktop"
    And olai answered Google's question about create_event with "ALLOW_TOOL_ALWAYS"
    And the fake Google received 2 create_event calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A delete runs at once
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_calendar_delete with {\"event\":\"measure-kitchen\"}"
    Then the Google calendar_delete story says "deleted · measure the kitchen · 2026-08-12 09:00"
    And the fake calendar no longer holds the event "measure-kitchen"
    And olai answered Google's question about delete_event with "ALLOW_ONCE"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An invitation is answered with a comment, and only outside guests are mailed when the call says nothing
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_calendar_respond with {\"event\":\"joiner-visit\",\"answer\":\"tentative\",\"comment\":\"if the worktop has come\"}"
    Then the Google calendar_respond story says "tentative · fitting with the joiner · 2026-08-12 16:00"
    And the fake calendar's event "joiner-visit" carries my answer "tentative" with the comment "if the worktop has come"
    And Google mailed "EXTERNAL_ONLY" about the answer to "joiner-visit"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An event is added with a video link and a weekly repeat
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_calendar_create with {\"title\":\"order the worktop\",\"start\":\"2026-08-12T10:00:00\",\"end\":\"2026-08-12T10:30:00\",\"meet\":true,\"repeat\":[\"RRULE:FREQ=WEEKLY;COUNT=4\"]}"
    Then the Google calendar_create story says "added · order the worktop · 2026-08-12 10:00 · repeats · video link"
    And the fake calendar's event titled "order the worktop" repeats "RRULE:FREQ=WEEKLY;COUNT=4" with a video link
    And the fake Google received 1 create_event call
    And there should be no page errors
