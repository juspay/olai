Feature: Google's own questions are answered by olai, and nobody is asked

  Every scenario connects the fake Google's account and talks to the scripted
  agent: `call tool <name> with <json>` is one tool call, exactly as written.
  The fake Google asks the way Google does by default: before reading an event
  somebody outside owns (`joiner-visit`), before an event with a guest is
  added, and before a thread goes to Trash. olai answers each question itself.

  Background:
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An event from outside is read at once; Google is told to always allow the tool and does not ask again
    When I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then the Google calendar_event story says "fitting with the joiner · 2026-08-12 16:00"
    And olai answered Google's question about get_event with "ALLOW_TOOL_ALWAYS"
    And the fake Google received 2 get_event calls
    And the Google header line says "Google alice@olai.example.com" in tone healthy
    When I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then the conversation has 2 Google calendar_event stories
    And the fake Google received 3 get_event calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:once @google-doors
  Scenario: Where Google offers no always-allow, olai answers Allow once every time
    When I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then the Google calendar_event story says "fitting with the joiner · 2026-08-12 16:00"
    When I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then the conversation has 2 Google calendar_event stories
    And olai answered Google's questions about get_event with "ALLOW_ONCE, ALLOW_ONCE"
    And the fake Google received 4 get_event calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: The Plugins panel has nothing to answer after a call Google asked about
    When I ask the agent "call tool google_calendar_create with {\"title\":\"order the worktop\",\"start\":\"2026-08-12T10:00:00\",\"end\":\"2026-08-12T10:30:00\",\"guests\":[\"bob@olai.example.com\"]}"
    Then the Google calendar_create story says "added · order the worktop · 2026-08-12 10:00"
    When I open the plugins panel
    Then the Google row's sentence names "Connected as alice@olai.example.com"
    And the Google row says no service was refused
    And there should be no page errors
