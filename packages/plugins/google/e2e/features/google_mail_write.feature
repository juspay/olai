Feature: An agent files mail, moves it to Trash with the person's yes, and drafts replies

  Every scenario connects the fake Google's account and opens a conversation
  on the `kitchen` row. The agent is the scripted one: `call tool <name> with
  <json>` is one tool call, exactly as written. The fake Google holds an
  invented mailbox: four threads in the inbox, two of them unread, and the
  person's labels `waiting` and `kitchen`. After every scenario the fake has
  never been asked to send, reply or forward.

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
  Scenario: Archive, label and mark read ask nothing, and the threads carry exactly the labels expected
    When I ask the agent "call tool google_mail_archive with {\"thread\":\"t-delivery\"}"
    Then the Google mail_archive story says "archived · cabinets delivery"
    And the fake mailbox thread "t-delivery" carries the labels "none"
    When I ask the agent "call tool google_mail_label with {\"thread\":\"t-quote\",\"add\":[\"waiting\"]}"
    Then the Google mail_label story says "labelled · worktop quote · +waiting"
    And the fake mailbox thread "t-quote" carries the labels "INBOX, UNREAD, Label_1"
    When I ask the agent "call tool google_mail_read with {\"thread\":\"t-quote\",\"read\":true}"
    Then the Google mail_read story says "marked read · worktop quote"
    And the fake mailbox thread "t-quote" carries the labels "INBOX, Label_1"
    When I ask the agent "call tool google_mail_label with {\"thread\":\"t-quote\",\"add\":[\"paid\"]}"
    Then the Google refused story says "this mailbox has no label \"paid\""
    And the fake Google received 1 label_thread call
    And the fake Google received 2 unlabel_thread calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Moving a thread to Trash waits for the person's yes, which offers no always-allow
    When I ask the agent "call tool google_mail_trash with {\"thread\":\"t-delivery\"}"
    Then Google's question about "google_mail_trash" stands under the call
    And the fake mailbox thread "t-delivery" carries the labels "INBOX"
    When I open the plugins panel
    Then the Google line asks about "google_mail_trash" with the choices "Allow once | Don't allow"
    When I choose "Allow once" on the Google question about "google_mail_trash"
    And I close the plugins panel
    Then the Google mail_trash story says "moved to Trash · cabinets delivery"
    And the fake mailbox thread "t-delivery" carries the labels "TRASH"
    When I ask the agent "call tool google_mail_untrash with {\"thread\":\"t-delivery\"}"
    Then the Google mail_untrash story says "restored · cabinets delivery"
    And the fake mailbox thread "t-delivery" carries the labels "INBOX"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Many threads at once: a query's preview writes nothing, a list of ids is applied, and Trash is not an action
    When I ask the agent "call tool google_mail_bulk with {\"action\":\"read\",\"query\":\"is:unread\"}"
    Then the Google mail_bulk story says "preview · read · 2 threads"
    And the fake mailbox thread "t-quote" carries the labels "INBOX, UNREAD"
    And the fake Google received 0 unlabel_thread calls
    When I ask the agent "call tool google_mail_bulk with {\"action\":\"read\",\"threads\":[\"t-quote\",\"t-plans\",\"t-delivery\"]}"
    Then the Google mail_bulk story says "read · 2 applied · 1 unchanged"
    And the fake mailbox thread "t-quote" carries the labels "INBOX"
    And the fake mailbox thread "t-plans" carries the labels "INBOX"
    When I ask the agent "call tool google_mail_bulk with {\"action\":\"trash\",\"threads\":[\"t-quote\"]}"
    Then the conversation has 2 Google mail_bulk stories
    And the fake Google received 0 trash_thread calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A new draft and a reply wait in Gmail's drafts, and nothing is sent
    When I ask the agent "call tool google_mail_draft with {\"to\":[\"bob@olai.example.com\"],\"subject\":\"order the worktop\",\"body\":\"Please order the worktop for 2026-08-12.\"}"
    Then the Google mail_draft story says "drafted · order the worktop · to bob@olai.example.com"
    When I ask the agent "call tool google_mail_draft with {\"reply\":\"m-joiner\",\"body\":\"Yes, the twelfth works.\"}"
    Then the Google mail_draft story says "drafted · Re: fitting date · to joiner@example.org"
    And the fake mailbox holds 2 drafts
    And the fake mailbox's draft 2 is to "joiner@example.org" in thread "t-joiner"
    When I ask the agent "call tool google_mail_draft_update with {\"draft\":\"d-1\",\"cc\":[\"carol@olai.example.com\"]}"
    Then the Google mail_draft_update story says "draft changed · order the worktop · to bob@olai.example.com"
    And the fake mailbox holds 2 drafts
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Two threads sent to Trash are two questions on the line; one is answered, one dismissed
    When I ask the agent "call tool google_mail_trash with {\"thread\":\"t-delivery\"}"
    Then Google's question about "google_mail_trash" stands under the call
    When I ask the agent "call tool google_mail_trash with {\"thread\":\"t-plans\"}"
    Then the conversation has 2 Google asked stories
    When I open the plugins panel
    Then the Google line holds 2 questions
    When I choose "Allow once" on the Google question that says "cabinets delivery"
    And I close the plugins panel
    Then the Google mail_trash story says "moved to Trash · cabinets delivery"
    When I open the plugins panel
    Then the Google line holds 1 question
    When I dismiss the Google question that says "kitchen plans"
    # Dismissing sent nothing to Google: three calls, two of them asked about and one carrying the yes.
    Then the fake Google received 3 trash_thread calls
    And the fake mailbox thread "t-delivery" carries the labels "TRASH"
    And the fake mailbox thread "t-plans" carries the labels "INBOX, UNREAD"
    When I open the plugins panel
    Then the Google line asks nothing
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A label sent before Google asks about reading the thread back stands as sent, with the question under it, and is sent once
    Given the fake Google asks before every read of the thread "t-quote"
    When I ask the agent "call tool google_mail_label with {\"thread\":\"t-quote\",\"add\":[\"waiting\"]}"
    Then the Google mail_label story says "labelled · t-quote · +waiting"
    And Google's question about "google_mail_label" stands under the call
    When I choose "Allow once" under the call on Google's question about "google_mail_label"
    Then the fake Google received 1 label_thread call
    And the fake mailbox thread "t-quote" carries the labels "INBOX, UNREAD, Label_1"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Many at once stopped by Google's question shows it under the call, and answered, the agent goes on
    Given the fake Google asks before every read of the thread "t-quote"
    When I ask the agent "call tool google_mail_bulk with {\"action\":\"label\",\"threads\":[\"t-quote\"],\"add\":[\"waiting\"]}"
    Then the Google mail_bulk story says "label · 1 failed"
    And Google's question about "google_mail_bulk" stands under the call
    And the fake Google received 0 label_thread calls
    When I choose "Allow once" under the call on Google's question about "google_mail_bulk"
    Then the Google mail_bulk story says "label · 1 applied"
    And the fake Google received 1 label_thread call
    And the fake mailbox thread "t-quote" carries the labels "INBOX, UNREAD, Label_1"
    And there should be no page errors
