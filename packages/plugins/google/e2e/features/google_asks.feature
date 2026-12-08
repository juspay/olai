Feature: Google asks first, and the conversation goes on by itself

  Every scenario connects the fake Google's account and talks to the scripted
  agent: `call tool <name> with <json>` is one tool call, exactly as written,
  and told by olai to make the same call again it does. Google asks before
  reading an event somebody outside owns (`joiner-visit`), before an event
  with a guest is added, and before a thread goes to Trash.

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Allow once under the call, and the agent makes the call again with nothing more typed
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
    When I choose "Allow once" under the call on Google's question about "google_calendar_event"
    Then this conversation has a Google message saying "Make the same call again now"
    And the Google calendar_event story says "fitting with the joiner · 2026-08-12 16:00"
    And every call Google asked about says Google asked before it ran
    And the Google header line says "Google alice@olai.example.com" in tone healthy
    And the fake Google received 2 get_event calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Two conversations wait; answering one from the dot goes on with that one and leaves the other waiting
    Given the harness keeps distinct sessions on disk
    And I open the app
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
    When I open the outline "house.olai"
    And I open the "claude" agent on node "pantry"
    And the node agent's fold is ready
    And I ask the agent "call tool google_calendar_create with {\"title\":\"order the worktop\",\"start\":\"2026-08-12T10:00:00\",\"end\":\"2026-08-12T10:30:00\",\"guests\":[\"bob@olai.example.com\"]}"
    Then Google's question about "google_calendar_create" stands under the call
    And the Google header line says "Google asks · 2" in tone notice
    When I choose "Allow once" in the Google header line's panel on the question about "google_calendar_create"
    Then the Google calendar_create story says "added · order the worktop · 2026-08-12 10:00"
    And the fake calendar holds 1 event titled "order the worktop"
    And the Google header line says "Google asks · 1" in tone notice
    And the fake Google received 1 get_event call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Don't allow: the agent is told, makes the call again, and gets Google's own sentence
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
    When I choose "Don't allow" under the call on Google's question about "google_calendar_create"
    Then this conversation has a Google message saying "Don't allow"
    And the Google refused story says "Action canceled. The user declined the confirmation request."
    And the fake calendar holds 0 events titled "order the worktop"
    And the fake Google received 2 create_event calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Dismiss: the agent is told the call did not run, and nothing reaches Google
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_mail_trash with {\"thread\":\"t-delivery\"}"
    Then Google's question about "google_mail_trash" stands under the call
    When I dismiss Google's question about "google_mail_trash" under the call
    Then this conversation has a Google message saying "The call did not run"
    And the agent's answer mentions "that call did not run"
    And every call Google asked about says Google asked before it ran
    And the fake Google received 1 trash_thread call
    And the fake mailbox thread "t-delivery" carries the labels "INBOX"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Answered from the dot while the conversation is not open, it goes on all the same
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
    When I open the outline "house.olai"
    And I open the health popover
    And I choose "Allow once" in the Google header line's panel on the question about "google_calendar_event"
    Then the fake Google received 2 get_event calls
    And the Google header line's panel is shut
    And the Google header line says "Google alice@olai.example.com" in tone healthy
    When I press Escape on the health dot
    Then the health popover is shut
    When I open the "claude" agent on node "kitchen"
    Then the Google calendar_event story says "fitting with the joiner · 2026-08-12 16:00"
    And every call Google asked about says Google asked before it ran
    And there should be no page errors
