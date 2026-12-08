Feature: Mail and Calendar from Google on the Now page

  With the Google setting `now` on, Now lists the unread inbox threads under
  **Mail** and the events of today and the six days after under **Calendar**,
  and the agent that sorts the page is handed each mail's text and each
  event's. The fake Google's inbox has two unread threads from inside
  (`worktop quote`, `kitchen plans`); today's two events are put in its
  calendar, one of them an invitation from outside alice has not answered.
  Reading mail from a sender outside `olai.example.com` asks first, and Now
  asks one such question at a time.

  Background:
    Given the fake calendar holds today's events
    And I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: With the switch off, Now has no Mail and no Calendar, and olai asks Google nothing
    When I open the address "/"
    Then Now says "Nothing needs you right now."
    And Now has no heading "Mail"
    And Now has no heading "Calendar"
    And the fake Google received no calls at all
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Switched on, Now lists the unread mail and today's events, and marks the invitation
    When I flip the preference "plugin-google-now"
    Then file "_olai/Settings.olai" has namespace "google" setting "now" as "yes"
    When I press Escape on the preferences
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    And the line "worktop quote" on Now says "bob@olai.example.com"
    And the line "kitchen plans" on Now says "carol@olai.example.com"
    And the line "worktop quote" on Now links to "https://mail.google.com/mail/u/alice%40olai.example.com/#inbox/t-quote"
    And Now lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And the line "measure the kitchen" on Now says "house"
    And the line "fitting with the joiner" on Now is marked "notice"
    And the line "fitting with the joiner" on Now says "invitation from joiner@example.org"
    # One look: the inbox once, each thread's text once, the week once.
    And the fake Google received 1 search_threads call
    And the fake Google received 2 get_thread calls
    And the fake Google received 1 list_events call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Sorted, the Now chat's message holds the mail's text and the event's, and the page draws neither
    Given the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    And Now lists "measure the kitchen, fitting with the joiner" under "Calendar"
    When I pick "Claude Code" to sort Now
    Then Now's widgets are "list full"
    And widget 1 on Now holds "worktop quote, fitting with the joiner"
    And the Now page does not say "The quote for the worktop is attached."
    And the Now page does not say "Bring the worktop template."
    When I read Now from a terminal
    Then the terminal was given the line "worktop quote" and not the words "The quote for the worktop is attached."
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    Then the chat shows my message "label: worktop quote | detail: bob@olai.example.com"
    And the chat shows my message "body: The quote for the worktop is attached."
    And the chat shows my message "Place: house. Bring the worktop template."
    And there should be no page errors

  # Now looks at Google every time the page reads it here (`poll` 1ms).
  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Mail from outside waits on one question of Now's, offering no Allow once, and Always allow for this owner hands its text to the agent
    Given the fake mailbox receives thread "t-fitting" titled "fitting date" from "joiner@example.org" at "2026-08-12T10:00:00Z" saying "Can we fit the worktop on the twelfth? The van is booked for the morning, so the kitchen must be clear by eight."
    And the Google setting "poll" is "1ms"
    And the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    Then Now lists "fitting date, worktop quote, kitchen plans" under "Mail"
    And the line "fitting date" on Now says "joiner@example.org"
    And the Google header line says "Google asks · 1" in tone notice
    When I open the plugins panel
    Then the Google line asks about "google_now_mail" with the choices "Always allow for this owner | Always allow this tool | Don't allow"
    And the Google question about "google_now_mail" says "Now looks again and again, so Allow once is not offered." under Google's question
    # A second sender from outside, while the first question waits: no second question.
    When the fake mailbox receives thread "t-tiles" titled "tile samples" from "tiler@example.org" at "2026-08-12T10:30:00Z" saying "The tile samples are in, white and green; I can bring both on the day of the fitting if that suits you."
    And I close the plugins panel
    And I open the address "/"
    Then Now lists "tile samples, fitting date, worktop quote, kitchen plans" under "Mail"
    When I open the plugins panel
    Then the Google line holds 1 question
    And the Google question about "google_now_mail" shows Google's words "joiner@example.org"
    When I choose "Always allow for this owner" on the Google question about "google_now_mail"
    And I close the plugins panel
    And I open the address "/"
    # That mail's text is read first, carrying the answer; the next sender
    # from outside is then asked about.
    And I open the plugins panel
    Then the Google question about "google_now_mail" shows Google's words "tiler@example.org"
    And the Google line holds 1 question
    When I close the plugins panel
    And I pick "Claude Code" to sort Now
    Then Now's widgets are "list full"
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    Then the chat shows my message "so the kitchen must be clear by eight."
    And the chat does not show my message "if that suits you."
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Google asks about the inbox search: Now's question offers Always allow this tool and Don't allow, on the Google line and in the header line's panel
    Given the fake Google asks before every search of the mailbox
    And the Google setting "now" is "yes"
    Then Now lists "Google asks before olai reads your mail: answer it on the Google line." under "Mail"
    When I open the plugins panel
    Then the Google line asks about "google_now_mail" with the choices "Always allow this tool | Don't allow"
    And the Google question about "google_now_mail" says "Now looks again and again, so Allow once is not offered." under Google's question
    When I close the plugins panel
    Then the Google header line's panel asks about "google_now_mail" with the choices "Always allow this tool | Don't allow"
    And there should be no page errors

  # The agent's call and Now's look make the same call to Google, so they wait
  # on one question; the agent's call carries the answer.
  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An agent reads the mail Now asks about: the one question offers Allow once too, and the question Now is then asked offers none
    Given the fake mailbox receives thread "t-fitting" titled "fitting date" from "joiner@example.org" at "2026-08-12T10:00:00Z" saying "Can we fit the worktop on the twelfth? The van is booked for the morning, so the kitchen must be clear by eight."
    And the Google setting "poll" is "1ms"
    And the Google setting "now" is "yes"
    Then Now lists "fitting date, worktop quote, kitchen plans" under "Mail"
    When I open the plugins panel
    Then the Google line asks about "google_now_mail" with the choices "Always allow for this owner | Always allow this tool | Don't allow"
    When I close the plugins panel
    And I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "call tool google_mail_thread with {\"thread\":\"t-fitting\"}"
    And I open the plugins panel
    Then the Google line holds 1 question
    And the Google line asks about "google_now_mail" with the choices "Allow once | Always allow for this owner | Always allow this tool | Don't allow"
    And the Google question about "google_now_mail" carries no sentence of olai's
    When I choose "Allow once" on the Google question about "google_now_mail"
    And I close the plugins panel
    Then the Google mail_thread story says "fitting date · joiner@example.org · 1 message"
    When I open the plugins panel
    Then the Google line asks about "google_now_mail" with the choices "Always allow for this owner | Always allow this tool | Don't allow"
    And the Google question about "google_now_mail" says "Now looks again and again, so Allow once is not offered." under Google's question
    And there should be no page errors

  @scratch:google @rows-on:google @google:once @google-doors
  Scenario: With Google offering no always-allow choice, Now's question offers Don't allow alone, and once pressed no question comes back
    Given the fake mailbox receives thread "t-fitting" titled "fitting date" from "joiner@example.org" at "2026-08-12T10:00:00Z" saying "Can we fit the worktop on the twelfth? The van is booked for the morning, so the kitchen must be clear by eight."
    And the Google setting "poll" is "1ms"
    And the Google setting "now" is "yes"
    Then Now lists "fitting date, worktop quote, kitchen plans" under "Mail"
    When I open the plugins panel
    Then the Google line asks about "google_now_mail" with the choices "Don't allow"
    And the Google question about "google_now_mail" says "Now looks again and again, so Allow once is not offered." under Google's question
    When I choose "Don't allow" on the Google question about "google_now_mail"
    And I close the plugins panel
    And I open the address "/"
    And I open the plugins panel
    Then the Google line asks nothing
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Don't allow leaves no question, and none comes back when Now looks again
    Given the fake mailbox receives thread "t-fitting" titled "fitting date" from "joiner@example.org" at "2026-08-12T10:00:00Z" saying "Can we fit the worktop on the twelfth? The van is booked for the morning, so the kitchen must be clear by eight."
    And the Google setting "poll" is "1ms"
    And the Google setting "now" is "yes"
    Then Now lists "fitting date, worktop quote, kitchen plans" under "Mail"
    When I open the plugins panel
    Then the Google line holds 1 question
    When I choose "Don't allow" on the Google question about "google_now_mail"
    And I close the plugins panel
    And I open the address "/"
    And I open the plugins panel
    Then the Google line asks nothing
    When the fake mailbox receives thread "t-tiles" titled "tile samples" from "tiler@example.org" at "2026-08-12T10:30:00Z" saying "The tile samples are in, white and green; I can bring both on the day of the fitting if that suits you."
    And I close the plugins panel
    And I open the address "/"
    Then Now lists "tile samples, fitting date, worktop quote, kitchen plans" under "Mail"
    When I open the plugins panel
    Then the Google line asks nothing
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Mail switched off takes its heading, Disconnect takes both, and a second account shows only its own
    Given the Google setting "now" is "yes"
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    And Now lists "measure the kitchen, fitting with the joiner" under "Calendar"
    When I flip the preference "plugin-google-mail"
    Then file "_olai/Settings.olai" has namespace "google" setting "mail" as "no"
    When I press Escape on the preferences
    Then Now has no heading "Mail"
    And Now lists "measure the kitchen, fitting with the joiner" under "Calendar"
    When I flip the preference "plugin-google-mail"
    And I press Escape on the preferences
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    When I open the plugins panel
    And I press Disconnect in the Google row
    Then the Google line reads absent
    When I close the plugins panel
    Then Now has no heading "Mail"
    And Now has no heading "Calendar"
    When the fake mailbox thread "t-quote" is read in Gmail
    And the Google fixture is second
    And I open the plugins panel
    And I press Connect in the Google row
    Then the Google line names the address "carol@olai.example.com"
    When I close the plugins panel
    Then Now lists "kitchen plans" under "Mail"
    And the line "kitchen plans" on Now links to "https://mail.google.com/mail/u/carol%40olai.example.com/#inbox/t-plans"
    And Now lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Switched off again, olai asks Google nothing more
    Given the Google setting "poll" is "1ms"
    And the Google setting "now" is "yes"
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    # The switch is pressed once it reads what the file says: pressed while
    # it still read the default, it would turn the setting on again.
    And the preference "plugin-google-now" shows "yes"
    When I flip the preference "plugin-google-now"
    Then file "_olai/Settings.olai" has namespace "google" setting "now" as "no"
    When I press Escape on the preferences
    Then Now has no heading "Mail"
    And Now has no heading "Calendar"
    When I note the fake Google's calls
    And I open the address "/"
    Then Now says "Nothing needs you right now."
    And the fake Google received no call since
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A mail read in Gmail while Now's question about it waits takes the question away, and the next mail's text is read
    Given the fake mailbox receives thread "t-fitting" titled "fitting date" from "joiner@example.org" at "2026-08-12T10:00:00Z" saying "Can we fit the worktop on the twelfth? The van is booked for the morning, so the kitchen must be clear by eight."
    And the Google setting "poll" is "1ms"
    And the Google setting "now" is "yes"
    Then Now lists "fitting date, worktop quote, kitchen plans" under "Mail"
    And the Google header line says "Google asks · 1" in tone notice
    When the fake mailbox thread "t-fitting" is read in Gmail
    And the fake mailbox receives thread "t-oak" titled "oak samples" from "bob@olai.example.com" at "2026-08-12T11:00:00Z" saying "The oak samples came this morning."
    And I open the address "/"
    Then Now lists "oak samples, worktop quote, kitchen plans" under "Mail"
    And the Google header line says "Google alice@olai.example.com" in tone healthy
    When I open the plugins panel
    Then the Google line asks nothing
    # The outside mail's read that asked, then the three inside mails' texts.
    And the fake Google received 4 get_thread calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:mailless @google-doors
  Scenario: With Gmail's permission not granted, Mail is one line saying to reconnect, and Calendar lists
    Given the Google setting "now" is "yes"
    Then Now lists "olai could not read your mail: press Reconnect on the Google line in the Plugins panel." under "Mail"
    And the line "olai could not read your mail: press Reconnect on the Google line in the Plugins panel." on Now is marked "notice"
    And Now lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And the fake Google received 0 search_threads calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Now switched off in the Plugins panel, with Google's switch on, and olai asks Google nothing more
    Given the Google setting "poll" is "1ms"
    And the Google setting "now" is "yes"
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    When I open the plugins panel
    And I switch the plugin "dashboard" off
    Then the Now page is not drawn
    When I note the fake Google's calls
    And the fake mailbox receives thread "t-oak" titled "oak samples" from "bob@olai.example.com" at "2026-08-12T11:00:00Z" saying "The oak samples came this morning."
    And I close the plugins panel
    And I open the address "/"
    Then the sidebar has no Now entry
    And the fake Google received no call since
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: More unread mail than Now draws ends in a line that opens Gmail's unread mail in a new tab
    Given the fake mailbox receives 5 more unread threads from "dave@olai.example.com"
    And the Google setting "now" is "yes"
    Then Now lists "worktop quote, kitchen plans, more mail 1, more mail 2, more mail 3" under "Mail"
    And the list headed "Mail" on Now ends with "2 more" linking to "https://mail.google.com/mail/#search/in%3Ainbox+is%3Aunread"
    And pressing the last line of the list headed "Mail" on Now opens "https://mail.google.com/mail/#search/in%3Ainbox+is%3Aunread" in a new tab
    And there should be no page errors

  # `poll` at its default: no look is due again, so only the answer can start one.
  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Google asks about the inbox search; answered on the Google line, Now looks again at once and lists the mail
    Given the fake Google asks before every search of the mailbox
    And the Google setting "now" is "yes"
    Then Now lists "Google asks before olai reads your mail: answer it on the Google line." under "Mail"
    When I open the plugins panel
    And I choose "Always allow this tool" on the Google question about "google_now_mail"
    And I close the plugins panel
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    And the fake Google received 2 search_threads calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Sorted while Google asks about the inbox search; answered, the mail is counted as new and no mail is a line
    Given the fake Google asks before every search of the mailbox
    And the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now-calendar"
    Then Now lists "Google asks before olai reads your mail: answer it on the Google line." under "Mail"
    When I pick "Claude Code" to sort Now
    Then Now's widgets are "list full"
    And Now lists no source
    And Now's frame counts "Mail: 1 waiting; Calendar: 1 waiting" under "Also waiting"
    When I open the plugins panel
    And I choose "Always allow this tool" on the Google question about "google_now_mail"
    And I close the plugins panel
    Then Now's frame counts "Mail: 2 new; Calendar: 1 waiting" under "Also waiting"
    And the Now page does not say "worktop quote"
    And the fake Google received 2 search_threads calls
    # The sort was told Google's question line is Mail's own notice.
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    Then the Now chat's newest sort marks the line "Google asks before olai reads your mail: answer it on the Google line." "(notice)"
    And there should be no page errors

  # With no agent picked the lists are drawn plainly, whatever dashboard is
  # stored; opening the page reads them.
  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: The note deleted after a sort leaves the page listing Mail plainly, and mail that arrives is listed
    Given the Google setting "poll" is "1ms"
    And the Google setting "now" is "yes"
    And the agent answers Now with the Google recording "google-on-now"
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    When I pick "Claude Code" to sort Now
    Then Now's widgets are "list full"
    When the note "_olai/Now.md" is deleted outside olai
    Then the Now agent line reads "pick"
    And Now shows no widget
    And Now lists "worktop quote, kitchen plans" under "Mail"
    And Now lists "measure the kitchen, fitting with the joiner" under "Calendar"
    When the fake mailbox receives 5 more unread threads from "dave@olai.example.com"
    And I open the address "/"
    Then Now lists "worktop quote, kitchen plans, more mail 1, more mail 2, more mail 3" under "Mail"
    And Now's frame has no "Also waiting"
    And the agent was asked to sort Now 1 time
    And there should be no page errors

  # Now's `soon` at 1s: new lines may start a sort a second after the last one
  # began. The second sort is held once asked, so the page can be read while it runs.
  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Mail arriving on a sorted page is counted as new, never a line, and the agent is asked again with no press
    Given the Google setting "poll" is "1ms"
    And the Google setting "now" is "yes"
    And Now sorts new lines "1s" after a sort began
    And the agent answers Now with the Google recording "google-on-now"
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    When I pick "Claude Code" to sort Now
    Then Now's widgets are "list full"
    And Now's frame counts "Mail: 1 waiting; Calendar: 1 waiting" under "Also waiting"
    When the agent holds its next sort of Now
    And the fake mailbox receives 5 more unread threads from "dave@olai.example.com"
    Then the agent was asked to sort Now 2 times
    And Now's frame counts "Mail: 1 waiting, 5 new; Calendar: 1 waiting" under "Also waiting"
    And the Now page does not say "more mail 1"
    When the agent is released
    Then Now's frame counts "Mail: 6 waiting; Calendar: 1 waiting" under "Also waiting"
    And widget 1 on Now holds "worktop quote, fitting with the joiner"
    And the Now page does not say "more mail 1"
    # The second sort was said into the Now chat that was there: it carries the
    # standing lines and marks the arrivals new.
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    Then the Now chat's newest sort holds the line "When nothing needs the person, send one headline saying so and nothing else."
    And the Now chat's newest sort holds the line "Say nothing about what you leave out: no widget, title, tile or sentence about it, and no tile counting a whole list. olai shows the person how many lines are not on the page."
    And the Now chat's newest sort marks "more mail 1, more mail 2, more mail 3, more mail 4, more mail 5" new, and no other line
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: With every off, arriving mail is counted as new, no sort starts, and Refresh sorts it
    Given the Google setting "poll" is "1ms"
    And the Google setting "now" is "yes"
    And Now sorts every "off"
    And Now sorts new lines "1s" after a sort began
    And the agent answers Now with the Google recording "google-on-now"
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    When I pick "Claude Code" to sort Now
    Then Now's widgets are "list full"
    When the fake mailbox receives 5 more unread threads from "dave@olai.example.com"
    # With every off the timer reads nothing by itself: opening the page reads
    # the lists, and so looks at Google.
    And I open the address "/"
    Then Now's frame counts "Mail: 1 waiting, 5 new; Calendar: 1 waiting" under "Also waiting"
    And the agent was asked to sort Now 1 time
    When I refresh Now
    Then the agent was asked to sort Now 2 times
    And Now's frame counts "Mail: 6 waiting; Calendar: 1 waiting" under "Also waiting"
    And there should be no page errors

  # A first sort that sends no widget leaves no dashboard, and the page still
  # draws no list of its own: only counts.
  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An agent picked whose first sort fails: Mail and Calendar are counts, and no mail or event is a line
    Given the Google setting "now" is "yes"
    And the agent answers Now with "nothing"
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    When I pick "Claude Code" to sort Now
    Then the Now agent line reads "failed"
    And Now lists no source
    And Now's frame counts "Mail: 2 new; Calendar: 2 new" under "Also waiting"
    And the Now page does not say "worktop quote"
    And the Now page does not say "measure the kitchen"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Google's answer to the inbox search holds threads with no message: Mail is a notice line, not nothing
    Given the fake Google answers the next inbox search with 2 threads that hold no message
    And the Google setting "now" is "yes"
    Then Now lists "2 unread mails olai cannot read are in Gmail." under "Mail"
    And the line "2 unread mails olai cannot read are in Gmail." on Now is marked "notice"
    And Now lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And the fake Google received 1 search_threads call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Each look leaves one line in the server's log, in counts, and no mail
    Given the Google setting "now" is "yes"
    Then Now lists "worktop quote, kitchen plans" under "Mail"
    And Now lists "measure the kitchen, fitting with the joiner" under "Calendar"
    And the server's log holds a line opening "google: Now's Mail look read in" and holding "; threads 2; lines 2; texts read 2; "
    And the server's log holds a line opening "google: Now's Calendar look read in" and holding "; calls list_events 1 ("
    And the server's log holds none of the fake mailbox's subjects, senders, thread ids or texts
    And there should be no page errors
