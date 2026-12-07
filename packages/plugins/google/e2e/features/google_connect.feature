Feature: The Google line signs in, and the header says whose account it is

  The row is off by default: it needs an OAuth client this machine may not
  have. Every scenario owns its server (`@scratch:google`) and turns the row on
  (`@rows-on:google`). `@google:<fixture>` points the server at the row's fake
  Google; without it the server is pointed at an address nothing answers.
  `@google-doors` hands it the two credentials; without it both are unset.

  @scratch:google
  Scenario: A serve nobody pointed at Google draws no Google line
    Given I open the app
    Then the Google line is not drawn
    And there should be no page errors

  @scratch:google @rows-on:google
  Scenario: With no OAuth credentials the line names the two variables and offers nothing
    Given I open the app
    When I open the plugins panel
    Then the Google row's sentence names "OLAI_GOOGLE_OAUTH_CLIENT"
    And the Google row's sentence names "OLAI_GOOGLE_OAUTH_SECRET"
    And the Google row offers no Connect action
    And the plugins panel groups "google" under "Connections"
    And the Google line reads absent
    And the health dot is "healthy"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A connect opens Google in a new tab and the header names the account
    Given I open the app
    When I open the plugins panel
    Then the plugins panel groups "google" under "Needs attention"
    And the Google row offers the connect action
    And the Google row draws the redirect address
    When I press Connect in the Google row
    Then the Google consent tab says it connected as "alice@olai.example.com"
    And the Google line reads connected
    And the Google line names the address "alice@olai.example.com"
    When I open the plugins panel
    Then the Google row's sentence names "calendar.events"
    And the Google row offers the disconnect action
    # Connecting asks Google for a token and nothing else: no tool server is called.
    And Google's tool servers were called 0 times
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A callback this serve did not mint is refused and changes nothing
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And a Google callback with a state this serve did not mint is refused
    And the Google line reads connected
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Disconnect revokes at Google and offers Connect again
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I open the plugins panel
    And I press Disconnect in the Google row
    Then the Google line reads absent
    And the Google row offers the connect action
    And the fake Google revoked the sign-in
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Off and on again keeps the connection without asking the person
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I open the plugins panel
    And I switch the plugin "google" off
    Then the Google line is not drawn
    And the Google callback route answers 200
    When I open the plugins panel
    And I switch the plugin "google" on
    Then the Google line reads connected
    And the Google line names the address "alice@olai.example.com"
    And Google's consent screen was shown 1 time
    And Google's tool servers were called 0 times

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A grant Google stops accepting is a fault, and Reconnect repairs it
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    # Switching the row back on refreshes the stored grant, which Google now refuses.
    When the Google fixture is refused
    And I open the plugins panel
    And I switch the plugin "google" off
    And I switch the plugin "google" on
    Then the Google line reads fault
    And the health dot is "alarm"
    And the health dot names "Google error"
    When I open the plugins panel
    Then the Google row's sentence names "invalid_grant"
    And the Google row offers the connect action
    When the Google fixture is granted
    And I press Connect in the Google row
    Then the Google consent tab says it connected as "alice@olai.example.com"
    And the Google line reads connected
    And the health dot is "healthy"

  @scratch:google @rows-on:google @google:narrowed @google-doors
  Scenario: A permission left unticked at Google is said on the line, with Reconnect
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I open the plugins panel
    Then the Google row says Google did not grant "https://www.googleapis.com/auth/calendar.events"
    And the Google row offers the connect action
    And the plugins panel groups "google" under "Needs attention"

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Switching the plugin off takes its tools, its waiting question and its alert switch with it
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And the plugins panel has no "mail" line
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    Then the Google mail alert is off for this conversation
    When I ask the agent "call tool google_calendar_event with {\"event\":\"joiner-visit\"}"
    Then the Google refused story says "Google asked the person to confirm this call"
    When I open the plugins panel
    Then the plugins panel groups "google" under "Needs attention"
    When I switch the plugin "google" off
    Then olai offers 0 Google calendar tools
    And the Google mail alert switch is not drawn
    When I open the plugins panel
    And I switch the plugin "google" on
    Then the Google line reads connected
    And olai offers 8 Google calendar tools
    And the Google mail alert is off for this conversation
    When I open the plugins panel
    Then the Google line asks nothing
    And Google's consent screen was shown 1 time
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Disconnect takes the waiting question and the saved files with it, and a second account starts afresh
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_mail_thread with {\"thread\":\"t-quote\"}"
    And I ask the agent "call tool google_mail_attachment with {\"message\":\"m-quote\",\"attachment\":\"att-quote\"}"
    Then the Google mail_attachment story says "quote.pdf"
    And the Google plugin holds 1 saved file
    When I ask the agent "call tool google_mail_trash with {\"thread\":\"t-delivery\"}"
    Then the Google refused story says "Google asked the person to confirm this call"
    When I open the plugins panel
    Then the Google line holds 1 question
    When I press Disconnect in the Google row
    Then the Google line asks nothing
    And the Google plugin holds 0 saved files
    When the Google fixture is second
    And I press Connect in the Google row
    Then the Google line names the address "carol@olai.example.com"
    When I close the plugins panel
    And I ask the agent "call tool google_mail_attachment with {\"message\":\"m-quote\",\"attachment\":\"att-quote\"}"
    Then the Google refused story says "Read the thread with google_mail_thread first"
    And the fake Google received 1 attachments.get call
    And there should be no page errors
