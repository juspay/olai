Feature: An agent changes the calendar, and Google's questions are the only stop

  olai asks nothing of its own before a write. The fake Google asks the way
  Google does by default: an event with guests and every delete wait for the
  person's answer on the Google line, and a private event is added at once.
  What each scenario holds is what the fake's calendar holds afterwards.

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
    When I open the plugins panel
    Then the Google line asks nothing
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An event with a guest is added only after the person's yes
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
    Then Google's question about "google_calendar_create" stands under the call
    And the fake calendar holds 0 events titled "order the worktop"
    When I open the plugins panel
    Then the plugins panel groups "google" under "Needs attention"
    And the Google line asks about "google_calendar_create" with the choices "Allow once | Always allow for these recipients | Always allow this tool | Don't allow"
    And the Google question about "google_calendar_create" shows Google's words "bob@olai.example.com"
    When I choose "Allow once" on the Google question about "google_calendar_create"
    Then the Google question about "google_calendar_create" shows "ALLOW_ONCE" chosen
    And the fake calendar holds 0 events titled "order the worktop"
    When I close the plugins panel
    And I ask the agent "call tool google_calendar_create with {\"title\":\"order the worktop\",\"start\":\"2026-08-12T10:00:00\",\"end\":\"2026-08-12T10:30:00\",\"guests\":[\"bob@olai.example.com\"]}"
    Then the Google calendar_create story says "added · order the worktop · 2026-08-12 10:00"
    And the fake calendar holds 1 event titled "order the worktop"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Don't allow comes back to the agent as Google's own sentence, and nothing is added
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
    Then Google's question about "google_calendar_create" stands under the call
    When I open the plugins panel
    And I choose "Don't allow" on the Google question about "google_calendar_create"
    Then the Google question about "google_calendar_create" shows "DENY_ONCE" chosen
    When I close the plugins panel
    And I ask the agent "call tool google_calendar_create with {\"title\":\"order the worktop\",\"start\":\"2026-08-12T10:00:00\",\"end\":\"2026-08-12T10:30:00\",\"guests\":[\"bob@olai.example.com\"]}"
    Then the Google refused story says "Action canceled. The user declined the confirmation request."
    And the fake calendar holds 0 events titled "order the worktop"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A delete always waits for the person, and the event is gone once the yes is used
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
    Then Google's question about "google_calendar_delete" stands under the call
    And the fake calendar still holds the event "measure-kitchen"
    When I open the plugins panel
    Then the Google line asks about "google_calendar_delete" with the choices "Allow once | Don't allow"
    When I choose "Allow once" on the Google question about "google_calendar_delete"
    Then the Google question about "google_calendar_delete" shows "ALLOW_ONCE" chosen
    And the fake calendar still holds the event "measure-kitchen"
    When I close the plugins panel
    And I ask the agent "call tool google_calendar_delete with {\"event\":\"measure-kitchen\"}"
    Then the Google calendar_delete story says "deleted · measure the kitchen · 2026-08-12 09:00"
    And the fake calendar no longer holds the event "measure-kitchen"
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
  Scenario: Two questions stand under their calls and in the header line, answered in either place
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then Google's question about "google_calendar_event" stands under the call
    And the Google header line says "Google asks · 1" in tone notice
    When I ask the agent "call tool google_calendar_create with {\"title\":\"order the worktop\",\"start\":\"2026-08-12T10:00:00\",\"end\":\"2026-08-12T10:30:00\",\"guests\":[\"bob@olai.example.com\"]}"
    Then Google's question about "google_calendar_create" stands under the call
    And the Google header line says "Google asks · 2" in tone notice
    When I open the plugins panel
    Then the plugins panel groups "google" under "Needs attention"
    And the plugins panel's "google" row says "2 questions"
    When I close the plugins panel
    And I choose "Allow once" under the call on Google's question about "google_calendar_event"
    Then the Google header line says "Google asks · 1" in tone notice
    When I choose "Allow once" in the Google header line's panel on the question about "google_calendar_create"
    Then the Google header line says "Google alice@olai.example.com" in tone healthy
    And the fake calendar holds 0 events titled "order the worktop"
    When I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then the Google calendar_event story says "fitting with the joiner · 2026-08-12 16:00"
    When I ask the agent "call tool google_calendar_create with {\"title\":\"order the worktop\",\"start\":\"2026-08-12T10:00:00\",\"end\":\"2026-08-12T10:30:00\",\"guests\":[\"bob@olai.example.com\"]}"
    Then the Google calendar_create story says "added · order the worktop · 2026-08-12 10:00"
    And every call Google asked about says Google asked before it ran
    And the fake calendar holds 1 event titled "order the worktop"
    And there should be no page errors

