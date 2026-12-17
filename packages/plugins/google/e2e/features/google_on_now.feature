Feature: Mail and Calendar from Google on the Now page

  With the Google setting `now` on and an agent picked to update Now, the
  agent is handed the unread inbox threads under **Mail** and the events of
  today and the six days after under **Calendar**: each mail's sender,
  subject and Google's short preview, and each event's text. Now asks Google
  afresh before every update, and only while an agent is picked. The fake
  Google's inbox has two unread threads from inside (`worktop quote`,
  `kitchen plans`); today's two events are put in its calendar, one of them
  an invitation from outside alice has not answered.

  Background:
    Given the fake calendar holds today's events
    And I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: With the switch off, the agent is handed no Mail and no Calendar, and olai asks Google nothing
    When I open the address "/"
    And I pick "Claude Code" to update Now
    Then the agent was asked to update Now 1 time
    And the agent's newest update lists nothing under "Mail"
    And the agent's newest update lists nothing under "Calendar"
    And Now counts nothing under "Mail"
    And the fake Google received no calls at all
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: With no agent picked, olai asks Google nothing for Now
    Given the Google setting "now" is "yes"
    When I open the address "/"
    Then the Now agent line reads "pick"
    And the Now page does not say "worktop quote"
    And the Now page does not say "measure the kitchen"
    When I read Now from a terminal
    Then the terminal was given no line and no count
    And the fake Google received no calls at all
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A mail read in Gmail before an agent is picked is not in its first update
    Given the Google setting "now" is "yes"
    When I open the address "/"
    And the fake mailbox thread "t-plans" is read in Gmail
    And I pick "Claude Code" to update Now
    Then Now's standing says "Updated"
    And the agent's newest update lists "worktop quote" under "Mail"
    And the agent's newest update does not hold "kitchen plans"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Switched on, the agent is handed the unread mail and today's events in one look, and the invitation is marked
    When I flip the Google preference "plugin-google-now"
    Then file "_olai/Settings.olai" has namespace "google" setting "now" as "yes"
    When I press Escape on the preferences
    And I pick "Claude Code" to update Now
    Then Now's standing says "Updated"
    And the agent's newest update lists "worktop quote, kitchen plans" under "Mail"
    And the agent's newest update lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And the line "worktop quote" on Now says "bob@olai.example.com"
    And the line "kitchen plans" on Now says "carol@olai.example.com"
    And the line "worktop quote" on Now links to "https://mail.google.com/mail/u/alice%40olai.example.com/#inbox/t-quote"
    And the line "measure the kitchen" on Now says "house"
    And the line "fitting with the joiner" on Now is marked "notice"
    And the line "fitting with the joiner" on Now says "invitation from joiner@example.org"
    # One look: the inbox once, the week once, and no mail opened.
    And the fake Google received 1 search_threads call
    And the fake Google received 0 get_thread calls
    And the fake Google received 1 list_events call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Updated, the Now chat's message holds the mail's preview, the event's text and the lists' read tools, and the page draws neither text
    Given the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And widget 1 on Now holds "worktop quote, fitting with the joiner"
    And the agent's newest update holds "google_mail_search"
    And the agent's newest update holds "google_calendar_events"
    And the Now page does not say "The quote for the worktop is attached."
    And the Now page does not say "Bring the worktop template."
    When I read Now from a terminal
    Then the terminal was given the line "worktop quote" and not the words "The quote for the worktop is attached."
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    Then the Now chat's newest update holds "label: worktop quote | detail: bob@olai.example.com"
    And the Now chat's newest update holds "body: The quote for the worktop is attached."
    And the Now chat's newest update holds "Place: house. Bring the worktop template."
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Five meetings half an hour apart stand at five heights, and no pin covers another
    Given the fake calendar holds five meetings half an hour apart
    And the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now-crowded"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "day full"
    And the agent's newest update lists "measure the kitchen, stand-up, plans with carol, call bob about the quote, site visit, lunch with the joiner, fitting with the joiner" under "Calendar"
    And Now's day has 5 pins
    And no pin on Now's day covers another
    And nothing on Now runs past its box
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: The day pins today's two events at their hours, in time order
    Given the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now-day"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "day full"
    And widget 1 on Now holds "measure the kitchen, fitting with the joiner"
    And Now's day has 2 pins
    When I read Now from a terminal
    Then the terminal's day is the page's day
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Mail from outside is handed over as Google's preview, with no mail opened and no question
    Given the fake mailbox receives thread "t-fitting" titled "fitting date" from "joiner@example.org" at "2026-08-12T10:00:00Z" saying "Can we fit the worktop on the twelfth? The van is booked for the morning, so the kitchen must be clear by eight."
    And the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the agent's newest update lists "fitting date, worktop quote, kitchen plans" under "Mail"
    And the agent's newest update holds "detail: joiner@example.org"
    And the agent's newest update holds "body: Can we fit the worktop on the twelfth? The van is booked for the morning, so the"
    And the agent's newest update does not hold "clear by eight"
    And the fake Google received 0 get_thread calls
    And the Google header line says "Google alice@olai.example.com" in tone healthy
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Google asks about the inbox search, and the agent is handed the mail all the same
    Given the fake Google asks before every search of the mailbox
    And the Google setting "now" is "yes"
    When I pick "Claude Code" to update Now
    Then Now's standing says "Updated"
    And the agent's newest update lists "worktop quote, kitchen plans" under "Mail"
    And olai answered Google's question about search_threads with "ALLOW_TOOL_ALWAYS"
    And the fake Google received 2 search_threads calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:once @google-doors
  Scenario: With Google offering no always-allow choice, Now answers Allow once for the inbox search and still hands over the mail
    Given the fake Google asks before every search of the mailbox
    And the Google setting "now" is "yes"
    When I pick "Claude Code" to update Now
    Then Now's standing says "Updated"
    And the agent's newest update lists "worktop quote, kitchen plans" under "Mail"
    And olai answered Google's question about search_threads with "ALLOW_ONCE"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Mail switched off takes its list from the update, Disconnect takes both, and a second account hands over only its own
    Given the Google setting "now" is "yes"
    When I pick "Claude Code" to update Now
    Then the agent's newest update lists "worktop quote, kitchen plans" under "Mail"
    And the agent's newest update lists "measure the kitchen, fitting with the joiner" under "Calendar"
    When I flip the Google preference "plugin-google-mail"
    Then file "_olai/Settings.olai" has namespace "google" setting "mail" as "no"
    When I press Escape on the preferences
    And I refresh Now
    Then the agent was asked to update Now 2 times
    And the agent's newest update lists nothing under "Mail"
    And the agent's newest update lists "measure the kitchen, fitting with the joiner" under "Calendar"
    When I flip the Google preference "plugin-google-mail"
    And I press Escape on the preferences
    And I refresh Now
    Then the agent was asked to update Now 3 times
    And the agent's newest update lists "worktop quote, kitchen plans" under "Mail"
    When I open the plugins panel
    And I press Disconnect in the Google row
    Then the Google line reads absent
    When I close the plugins panel
    And I refresh Now
    Then the agent was asked to update Now 4 times
    And the agent's newest update lists nothing under "Mail"
    And the agent's newest update lists nothing under "Calendar"
    When the fake mailbox thread "t-quote" is read in Gmail
    And the Google fixture is second
    And I open the plugins panel
    And I press Connect in the Google row
    Then the Google line names the address "carol@olai.example.com"
    When I close the plugins panel
    And I refresh Now
    Then the agent was asked to update Now 5 times
    And the agent's newest update lists "kitchen plans" under "Mail"
    And the agent's newest update lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And the line "kitchen plans" on Now links to "https://mail.google.com/mail/u/carol%40olai.example.com/#inbox/t-plans"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Switched off again, olai asks Google nothing more
    Given the Google setting "now" is "yes"
    When I pick "Claude Code" to update Now
    Then the agent's newest update lists "worktop quote, kitchen plans" under "Mail"
    # The switch is pressed once it reads what the file says: pressed while
    # it still read the default, it would turn the setting on again.
    And the preference "plugin-google-now" shows "yes"
    When I flip the Google preference "plugin-google-now"
    Then file "_olai/Settings.olai" has namespace "google" setting "now" as "no"
    When I press Escape on the preferences
    And I note the fake Google's calls
    And I refresh Now
    Then the agent was asked to update Now 2 times
    And the agent's newest update lists nothing under "Mail"
    And the agent's newest update lists nothing under "Calendar"
    When I open the address "/"
    Then the Now agent line reads "failed"
    And the fake Google received no call since
    And there should be no page errors

  @scratch:google @rows-on:google @google:mailless @google-doors
  Scenario: With Gmail's permission not granted, Mail is one line saying to reconnect, and Calendar is handed over
    Given the Google setting "now" is "yes"
    When I pick "Claude Code" to update Now
    Then the agent's newest update lists "olai could not read your mail: press Reconnect on the Google line in the Plugins panel." under "Mail"
    And the line "olai could not read your mail: press Reconnect on the Google line in the Plugins panel." on Now is marked "notice"
    And the agent's newest update lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And the fake Google received 0 search_threads calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Now switched off in the Plugins panel, with Google's switch on, and olai asks Google nothing more
    Given the Google setting "now" is "yes"
    When I pick "Claude Code" to update Now
    Then the agent's newest update lists "worktop quote, kitchen plans" under "Mail"
    When I open the plugins panel
    And I switch the plugin "now" off
    Then the Now page is not drawn
    When I note the fake Google's calls
    And the fake mailbox receives thread "t-oak" titled "oak samples" from "bob@olai.example.com" at "2026-08-12T11:00:00Z" saying "The oak samples came this morning."
    And I close the plugins panel
    And I open the address "/"
    Then the header names the rooms "Files Chats"
    And the fake Google received no call since
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Unread mail the update leaves out is counted under Also waiting, and that line opens Gmail's unread mail in a new tab
    Given the fake mailbox receives 5 more unread threads from "dave@olai.example.com"
    And the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the agent's newest update lists "worktop quote, kitchen plans, more mail 1, more mail 2, more mail 3, more mail 4, more mail 5" under "Mail"
    And Now's frame counts "Mail: 6 waiting; Calendar: 1 waiting" under "Also waiting"
    And the Also waiting line "Mail" on Now links to "https://mail.google.com/mail/#search/in%3Ainbox+is%3Aunread"
    And pressing the Also waiting line "Mail" on Now opens "https://mail.google.com/mail/#search/in%3Ainbox+is%3Aunread" in a new tab
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: The note deleted after an update leaves no agent, no line and no count, and mail that arrives is not asked for
    Given the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When the note "_olai/Now.md" is deleted outside olai
    Then the Now agent line reads "pick"
    And Now shows no widget
    And Now's frame has no "Also waiting"
    And the Now page does not say "worktop quote"
    When I note the fake Google's calls
    And the fake mailbox receives 5 more unread threads from "dave@olai.example.com"
    And I open the address "/"
    Then the Now agent line reads "pick"
    And the Now page does not say "more mail 1"
    And the fake Google received no call since
    And the agent was asked to update Now 1 time
    And there should be no page errors

  # Now's `soon` at 1s: while an agent is picked Now looks every second, and
  # new lines may start an update a second after the last one began. The second
  # update is held once asked, so the page can be read while it runs.
  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Mail arriving on an updated page is counted as new, never a line, and the agent is asked again with no press
    Given the Google setting "now" is "yes"
    And Now updates for new lines "1s" after an update began
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And Now's frame counts "Mail: 1 waiting; Calendar: 1 waiting" under "Also waiting"
    When the agent holds its next update of Now
    And the fake mailbox receives 5 more unread threads from "dave@olai.example.com"
    Then the agent was asked to update Now 2 times
    And Now's frame counts "Mail: 1 waiting, 5 new; Calendar: 1 waiting" under "Also waiting"
    And the Now page does not say "more mail 1"
    When the agent is released
    Then Now's frame counts "Mail: 6 waiting; Calendar: 1 waiting" under "Also waiting"
    And widget 1 on Now holds "worktop quote, fitting with the joiner"
    And the Now page does not say "more mail 1"
    # The second update was said into the Now chat that was there: it carries the
    # standing lines and marks the arrivals new.
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    Then the Now chat's newest update holds the line "When nothing needs the person, send one headline saying so and nothing else."
    And the Now chat's newest update holds the line "Say nothing about what you leave out: no widget, title, tile or sentence about it, and no tile counting a whole list. olai shows the person how many lines are not on the page."
    And the Now chat's newest update marks "more mail 1, more mail 2, more mail 3, more mail 4, more mail 5" new, and no other line
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A mail read in Gmail on an updated page starts an update with no press, and that update does not hold it
    Given the Google setting "now" is "yes"
    And Now updates for new lines "1s" after an update began
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the agent's newest update holds "label: kitchen plans"
    When the fake mailbox thread "t-plans" is read in Gmail
    Then the agent was asked to update Now 2 times
    And the agent's newest update lists "worktop quote" under "Mail"
    And the agent's newest update does not hold "kitchen plans"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: With every off, arriving mail is counted as new when the page is opened, no update starts, and Refresh updates it
    Given the Google setting "now" is "yes"
    And Now updates every "off"
    And Now updates for new lines "1s" after an update began
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When the fake mailbox receives 5 more unread threads from "dave@olai.example.com"
    # With every off the timer reads nothing by itself: opening the page reads
    # the lists, and so looks at Google.
    And I open the address "/"
    Then Now's frame counts "Mail: 1 waiting, 5 new; Calendar: 1 waiting" under "Also waiting"
    And the agent was asked to update Now 1 time
    When I refresh Now
    Then the agent was asked to update Now 2 times
    And Now's frame counts "Mail: 6 waiting; Calendar: 1 waiting" under "Also waiting"
    And there should be no page errors

  # A first update that sends no widget leaves no dashboard, and the page still
  # draws no list of its own: only counts.
  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An agent picked whose first update fails: Mail and Calendar are counts, and no mail or event is a line
    Given the Google setting "now" is "yes"
    And the agent answers Now with "nothing"
    When I pick "Claude Code" to update Now
    Then the Now agent line reads "failed"
    And Now's frame counts "Mail: 2 new; Calendar: 2 new" under "Also waiting"
    And the Now page does not say "worktop quote"
    And the Now page does not say "measure the kitchen"
    And there should be no page errors

  # With `soon` as it ships: Refresh must look at Google before it updates, so a
  # mail read in Gmail a moment ago is not handed to the agent.
  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A mail read in Gmail after an update is not in what Refresh sends the agent
    Given the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the agent's newest update lists "worktop quote, kitchen plans" under "Mail"
    When the fake mailbox thread "t-plans" is read in Gmail
    And I refresh Now
    Then the agent was asked to update Now 2 times
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    Then the Now chat's newest update holds "label: worktop quote"
    And the Now chat's newest update does not hold "kitchen plans"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An event taken off the calendar is not in what Refresh sends the agent
    Given the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the agent's newest update lists "measure the kitchen, fitting with the joiner" under "Calendar"
    When the fake calendar's event "today-measure" is deleted on another device
    And I refresh Now
    Then the agent was asked to update Now 2 times
    And the agent's newest update lists "fitting with the joiner" under "Calendar"
    And the agent's newest update does not hold "measure the kitchen"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: While Google is slow, Now's line reads that it is reading the lists, its presses are off, and the update waits for the answer
    Given the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    And the fake Google holds its next inbox search
    When I pick "Claude Code" to update Now
    Then the fake Google is holding an inbox search
    And the Now agent line reads "reading"
    And Now's line says "Reading your lists…"
    And Now's press "Update this page" is off
    And the agent was asked to update Now 0 times
    When the fake Google lets the held inbox search go
    Then Now's widgets are "list full"
    And the agent was asked to update Now 1 time
    Given the fake Google holds its next inbox search
    When I refresh Now
    Then the fake Google is holding an inbox search
    And the Now agent line reads "reading"
    And Now's line says "Reading your lists…"
    And Now's press "Refresh" is off
    And the agent was asked to update Now 1 time
    When the fake Google lets the held inbox search go
    Then the agent was asked to update Now 2 times
    And there should be no page errors

  # The archive is called from a node's chat, away from the Now page, and the
  # counts are read from a terminal: opening the Now page would read every
  # list itself.
  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An agent archives a mail through olai, olai looks at Mail once, and Also waiting counts one fewer
    Given the harness keeps distinct sessions on disk
    And the fake mailbox receives 2 more unread threads from "dave@olai.example.com"
    And the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And Now's frame counts "Mail: 3 waiting; Calendar: 1 waiting" under "Also waiting"
    When I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I note the fake Google's calls
    And I ask the agent "call tool google_mail_archive with {\"thread\":\"t-more-1\"}"
    Then the chat's last tool call "completed"
    And the fake Google received 1 search_threads call since
    And a terminal reads 2 waiting under "Mail"
    And the fake Google received 0 list_events calls since
    And the agent was asked to update Now 1 time
    When I open the address "/"
    Then Now's frame counts "Mail: 2 waiting; Calendar: 1 waiting" under "Also waiting"
    When I read Now from a terminal
    Then the terminal was given the page's Also waiting
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Google's search still lists the archived mail: one look, no second try, and the next look drops it
    Given the harness keeps distinct sessions on disk
    And the fake mailbox receives 2 more unread threads from "dave@olai.example.com"
    And the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And Now's frame counts "Mail: 3 waiting; Calendar: 1 waiting" under "Also waiting"
    When I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I note the fake Google's calls
    And the fake Google answers the next inbox search with the inbox as it is now
    And I ask the agent "call tool google_mail_archive with {\"thread\":\"t-more-1\"}"
    Then the chat's last tool call "completed"
    And the fake Google received 1 search_threads call since
    And a terminal reads 3 waiting under "Mail"
    # Opening the page is the next look: it drops the mail, and it is the
    # second search since, so the write's look was not tried again.
    When I open the address "/"
    Then Now's frame counts "Mail: 2 waiting; Calendar: 1 waiting" under "Also waiting"
    And the fake Google received 2 search_threads calls since
    When I refresh Now
    Then the agent was asked to update Now 2 times
    And the agent's newest update does not hold "more mail 1"
    And the agent's newest update holds "label: more mail 2"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An agent deletes an event through olai, and Calendar's count drops with no press
    Given the harness keeps distinct sessions on disk
    And the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And Now's frame counts "Mail: 1 waiting; Calendar: 1 waiting" under "Also waiting"
    When I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I note the fake Google's calls
    And I ask the agent "call tool google_calendar_delete with {\"event\":\"today-measure\"}"
    Then the chat's last tool call "completed"
    And a terminal reads 0 waiting under "Calendar"
    And a terminal reads 1 waiting under "Mail"
    And the fake Google received 0 search_threads calls since
    And the agent was asked to update Now 1 time
    When I open the address "/"
    Then Now's frame counts "Mail: 1 waiting" under "Also waiting"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Google out of reach after a first look: Mail's notice says when its lines are from, beside them
    Given the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When the Google fixture is mailDown
    And I refresh Now
    Then the agent was asked to update Now 2 times
    And the agent's newest update holds "label: olai could not read your mail just now, and tries again by itself. What is listed is from "
    And the agent's newest update holds "| (notice)"
    And the agent's newest update holds "label: worktop quote"
    And the agent's newest update holds "label: kitchen plans"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: The agent opens a mail beyond the inbox from the Now chat
    Given the Google setting "now" is "yes"
    When I pick "Claude Code" to update Now
    Then Now's standing says "Updated"
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    And I ask the agent "call tool google_mail_search with {\"query\":\"cabinets\"}"
    Then the chat's last tool call "completed"
    And the agent's answer mentions "cabinets delivery"
    When I ask the agent "call tool google_mail_thread with {\"thread\":\"t-delivery\"}"
    Then the chat's last tool call "completed"
    And the agent's answer mentions "The cabinets arrive at two."
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Google's answer to the inbox search holds threads with no message: Mail is a notice line, not nothing
    Given the fake Google answers the next inbox search with 2 threads that hold no message
    And the Google setting "now" is "yes"
    When I pick "Claude Code" to update Now
    Then the agent's newest update lists "2 unread mails olai cannot read are in Gmail." under "Mail"
    And the agent's newest update holds "label: 2 unread mails olai cannot read are in Gmail. | (notice)"
    And the line "2 unread mails olai cannot read are in Gmail." on Now is marked "notice"
    And the agent's newest update lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And the fake Google received 1 search_threads call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Each look leaves one line in the server's log, in counts, and no mail
    Given the Google setting "now" is "yes"
    When I pick "Claude Code" to update Now
    Then the agent's newest update lists "worktop quote, kitchen plans" under "Mail"
    And the agent's newest update lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And the server's log holds a line opening "google: Now's Mail look read in" and holding "; threads 2; lines 2; "
    And the server's log holds a line opening "google: Now's Calendar look read in" and holding "; calls list_events 1 ("
    And the server's log holds none of the fake mailbox's subjects, senders, thread ids or texts
    And there should be no page errors
