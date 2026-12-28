Feature: An agent reads the calendar

  Every scenario connects the fake Google's account and opens a conversation
  on the `kitchen` row. The agent is the scripted one: `call tool <name> with
  <json>` is one tool call, exactly as written. The fake Google holds an
  invented calendar; on 2026-08-12 it has three events, one of them organized
  by somebody outside, which Google asks about and olai answers for.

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
    Then the failed tool call, opened, says "No Google account is connected"
    And the fake Google received no calls at all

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
    Then the failed tool call, opened, says "Calendar MCP API has not been used in project olai-example"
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
  Scenario: The agent finds times when two people are free
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_calendar_suggest with {\"guests\":[\"alice@olai.example.com\",\"bob@olai.example.com\"],\"start\":\"2026-08-12T09:00:00\",\"end\":\"2026-08-12T18:00:00\",\"fromHour\":\"09:00\",\"toHour\":\"17:00\",\"minutes\":30,\"max\":3}"
    Then the Google calendar_suggest story says "3 free times · 2026-08-12"
    And the fake Google received 1 suggest_time call
    And there should be no page errors
