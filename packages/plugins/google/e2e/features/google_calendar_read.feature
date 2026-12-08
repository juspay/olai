Feature: An agent reads the calendar, and Google's questions wait on the Google line

  Every scenario connects the fake Google's account and opens a conversation
  on the `kitchen` row. The agent is the scripted one: `call tool <name> with
  <json>` is one tool call, exactly as written. The fake Google holds an
  invented calendar; on 2026-08-12 it has three events, one of them organized
  by somebody outside, which Google asks about before it is read.

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An agent lists the events of a day, reads one and searches
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_calendar_events with {\"start\":\"2026-08-12T00:00:00\",\"end\":\"2026-08-13T00:00:00\",\"order\":\"startTime\"}"
    Then the Google calendar_events story says "3 events · 2026-08-12"
    And the agent's answer mentions "cabinets delivery"
    When I ask the agent "call tool google_calendar_event with {\"event\":\"measure-kitchen\"}"
    Then the Google calendar_event story says "measure the kitchen · 2026-08-12 09:00"
    When I ask the agent "call tool google_calendar_search with {\"text\":\"worktop\"}"
    Then the Google calendar_search story says "1 event · 2026-08-13"
    And the fake Google received 1 list_events call
    And the fake Google received 1 get_event call
    And the fake Google received 1 search_events call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: With no account connected the tools refuse in a sentence and call nothing
    Given I open the app
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_calendar_events with {}"
    Then the Google refused story says "No Google account is connected"
    And the fake Google received no calls at all

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An event somebody outside owns waits for the person's yes, which the next identical call carries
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
    When I open the plugins panel
    Then the plugins panel groups "google" under "Needs attention"
    And the Google line asks about "google_calendar_event" with the choices "Allow once | Always allow for this owner | Always allow this tool | Don't allow"
    And the Google question about "google_calendar_event" shows Google's words "fitting with the joiner"
    When I choose "Allow once" on the Google question about "google_calendar_event"
    Then the Google question about "google_calendar_event" shows "ALLOW_ONCE" chosen
    # The choice is stored on the server; nothing went to Google when it was made.
    And the fake Google received 1 get_event call
    When I close the plugins panel
    And I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then the Google calendar_event story says "fitting with the joiner · 2026-08-12 16:00"
    And the fake Google received 2 get_event calls
    When I open the plugins panel
    Then the Google line asks nothing
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A yes withdrawn before the agent calls again is not carried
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
    When I open the plugins panel
    And I choose "Allow once" on the Google question about "google_calendar_event"
    Then the Google question about "google_calendar_event" shows "ALLOW_ONCE" chosen
    When I withdraw the choice on the Google question about "google_calendar_event"
    And I close the plugins panel
    And I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then Google's question about "google_calendar_event" stands under the call
    And the fake Google received 1 get_event call
    And there should be no page errors

  @scratch:google @rows-on:google @google:disabled @google-doors
  Scenario: A service whose MCP API the project has not enabled is refused in Google's own words, on the call and on the Google line
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And the Google row says no service was refused
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_calendar_list with {}"
    Then the Google refused story says "Calendar MCP API has not been used in project olai-example"
    When I open the plugins panel
    Then the Google row says Google refused Calendar with "Calendar MCP API has not been used in project olai-example before or it is disabled"
    When the Google fixture is granted
    And I close the plugins panel
    And I ask the agent "call tool google_calendar_list with {}"
    Then the Google calendar_list story says "2 calendars"
    When I open the plugins panel
    Then the Google row says no service was refused
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: After the plugin restarts, a call Google asked about says so quietly, and asking again brings a new question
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
    When I open the plugins panel
    And I switch the plugin "google" off
    And I open the plugins panel
    And I switch the plugin "google" on
    Then the Google line reads connected
    And every call Google asked about says Google asked before it ran
    When I close the plugins panel
    And I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then Google's question about "google_calendar_event" stands under the call
    And the fake Google received 2 get_event calls
    And there should be no page errors

  @phone @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: On a phone the question stands under the call and is answered there
    Given I open the app
    When I tap the burger
    And I open the plugins panel
    And I press Connect in the Google row
    Then the Google row's sentence names "Connected as alice@olai.example.com"
    When I close the plugins panel
    And I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then Google's question about "google_calendar_event" stands under the call
    When I choose "Allow once" under the call on Google's question about "google_calendar_event"
    And I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then the Google calendar_event story says "fitting with the joiner · 2026-08-12 16:00"
    And every call Google asked about says Google asked before it ran
    And there should be no page errors

