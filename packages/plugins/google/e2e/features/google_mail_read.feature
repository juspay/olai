Feature: An agent reads mail, saves an attachment, and Mail can be switched off

  Every scenario connects the fake Google's account and opens a conversation
  on the `kitchen` row. The agent is the scripted one: `call tool <name> with
  <json>` is one tool call, exactly as written. The fake Google holds an
  invented mailbox: four threads in the inbox, two of them unread; the worktop
  quote carries `quote.pdf`; one thread comes from somebody outside, which
  Google asks about before it is read.

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An agent reads the inbox and a thread, then saves the thread's attachment
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_mail_inbox with {}"
    Then the Google mail_inbox story says "4 threads in INBOX"
    When I ask the agent "call tool google_mail_search with {\"query\":\"is:unread from:carol@olai.example.com\"}"
    Then the Google mail_search story says "1 thread"
    When I ask the agent "call tool google_mail_thread with {\"thread\":\"t-quote\"}"
    Then the Google mail_thread story says "worktop quote · bob@olai.example.com · 1 message"
    When I ask the agent "call tool google_mail_attachment with {\"message\":\"m-quote\",\"attachment\":\"att-quote\"}"
    Then the Google mail_attachment story says "quote.pdf · 54 bytes"
    And the fake Google received 2 search_threads calls
    And the fake Google received 1 get_thread call
    And the fake Google received 1 attachments.get call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A thread from somebody outside waits for the person's yes, which the next identical call carries
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_mail_thread with {\"thread\":\"t-joiner\"}"
    Then the Google refused story says "Google asked the person to confirm this call"
    When I open the plugins panel
    Then the Google line asks about "google_mail_thread" with the choices "Allow once | Always allow for this owner | Always allow this tool | Don't allow"
    And the Google question about "google_mail_thread" shows Google's words "fitting date"
    When I choose "Allow once" on the Google question about "google_mail_thread"
    And I close the plugins panel
    And I ask the agent "call tool google_mail_thread with {\"thread\":\"t-joiner\"}"
    Then the Google mail_thread story says "fitting date · joiner@example.org · 1 message"
    And the fake Google received 2 get_thread calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An attachment no thread read has shown is refused, and nothing is asked of Google
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_mail_attachment with {\"message\":\"m-quote\",\"attachment\":\"att-quote\"}"
    Then the Google refused story says "Read the thread with google_mail_thread first"
    And the fake Google received no calls at all

  @scratch:google @rows-on:google @google:mailless @google-doors
  Scenario: Gmail's box left unticked: the line names Mail, and Mail's tools refuse while Calendar's work
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And the Google row says Google did not grant "https://www.googleapis.com/auth/gmail.modify"
    And the Google row's sentence names "the permission Mail needs"
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_mail_inbox with {}"
    Then the Google refused story says "Google did not grant olai the permission Mail needs"
    When I ask the agent "call tool google_calendar_list with {}"
    Then the Google calendar_list story says "2 calendars"
    And the fake Google received 0 search_threads calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Switching Mail off takes its tools and its alert switch away and keeps the sign-in; switching it on brings them back
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And olai offers 12 Google mail tools
    And olai offers 8 Google calendar tools
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    Then the Google mail alert is off for this conversation
    When I flip the preference "plugin-google-mail"
    Then file "_olai/Settings.olai" has namespace "google" setting "mail" as "no"
    And olai offers 0 Google mail tools
    And olai offers 8 Google calendar tools
    When I press Escape on the preferences
    Then the Google mail alert switch is not drawn
    When I open the plugins panel
    Then the Google line reads connected
    When I close the plugins panel
    And I flip the preference "plugin-google-mail"
    Then file "_olai/Settings.olai" has namespace "google" setting "mail" as "yes"
    And olai offers 12 Google mail tools
    When I press Escape on the preferences
    Then the Google mail alert is off for this conversation
    When I open the plugins panel
    Then the Google line reads connected
    And Google's consent screen was shown 1 time
    And there should be no page errors
