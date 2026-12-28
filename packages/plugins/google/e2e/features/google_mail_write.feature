Feature: An agent files mail, moves it to Trash, and drafts replies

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
    Then the failed tool call, opened, says "this mailbox has no label \"paid\""
    And the fake Google received 1 label_thread call
    And the fake Google received 2 unlabel_thread calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A thread goes to Trash at once, and comes back
    When I ask the agent "call tool google_mail_trash with {\"thread\":\"t-delivery\"}"
    Then the Google mail_trash story says "moved to Trash · cabinets delivery"
    And the fake mailbox thread "t-delivery" carries the labels "TRASH"
    And olai answered Google's question about trash_thread with "ALLOW_ONCE"
    When I ask the agent "call tool google_mail_untrash with {\"thread\":\"t-delivery\"}"
    Then the Google mail_untrash story says "restored · cabinets delivery"
    And the fake mailbox thread "t-delivery" carries the labels "INBOX"
    And the fake Google received 1 untrash_thread call
    And the fake Google received 1 label_thread call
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
  Scenario: Two threads sent to Trash both go, each on its own answer
    When I ask the agent "call tool google_mail_trash with {\"thread\":\"t-delivery\"}"
    Then the Google mail_trash story says "moved to Trash · cabinets delivery"
    When I ask the agent "call tool google_mail_trash with {\"thread\":\"t-plans\"}"
    Then the Google mail_trash story says "moved to Trash · kitchen plans"
    And olai answered Google's questions about trash_thread with "ALLOW_ONCE, ALLOW_ONCE"
    And the fake Google received 4 trash_thread calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A label on a thread Google asks about reading is applied once and shown
    Given the fake Google asks before every read of the thread "t-quote"
    When I ask the agent "call tool google_mail_label with {\"thread\":\"t-quote\",\"add\":[\"waiting\"]}"
    Then the Google mail_label story says "labelled · worktop quote · +waiting"
    And the fake Google received 1 label_thread call
    And the fake mailbox thread "t-quote" carries the labels "INBOX, UNREAD, Label_1"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Many at once on a thread Google asks about reading is applied
    Given the fake Google asks before every read of the thread "t-quote"
    When I ask the agent "call tool google_mail_bulk with {\"action\":\"label\",\"threads\":[\"t-quote\"],\"add\":[\"waiting\"]}"
    Then the Google mail_bulk story says "label · 1 applied"
    And the fake Google received 1 label_thread call
    And the fake mailbox thread "t-quote" carries the labels "INBOX, UNREAD, Label_1"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Labels are listed, made, put on a thread, and found to exist
    When I ask the agent "call tool google_mail_labels with {}"
    Then the Google mail_labels story says "9 labels"
    When I ask the agent "call tool google_mail_label_create with {\"name\":\"paid\"}"
    Then the Google mail_label_create story says "made label · paid"
    When I ask the agent "call tool google_mail_label with {\"thread\":\"t-delivery\",\"add\":[\"paid\"]}"
    Then the Google mail_label story says "labelled · cabinets delivery · +paid"
    And the fake mailbox thread "t-delivery" carries the labels "INBOX, Label_3"
    When I ask the agent "call tool google_mail_label_create with {\"name\":\"PAID\"}"
    Then the Google mail_label_create story says "label exists · paid"
    And the fake Google received 1 create_label call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A label is renamed and recoloured, and the thread it was on finds it by the new name
    When I ask the agent "call tool google_mail_label_create with {\"name\":\"paid\"}"
    Then the Google mail_label_create story says "made label · paid"
    When I ask the agent "call tool google_mail_label with {\"thread\":\"t-quote\",\"add\":[\"paid\"]}"
    Then the fake mailbox thread "t-quote" carries the labels "INBOX, UNREAD, Label_3"
    When I ask the agent "call tool google_mail_label_update with {\"label\":\"paid\",\"name\":\"invoices\",\"colour\":\"red\"}"
    Then the Google mail_label_update story says "renamed label · paid → invoices · red"
    And the fake mailbox's label "invoices" is coloured "LABEL_COLOR_PRESET_RED"
    And the fake mailbox thread "t-quote" carries the label named "invoices"
    And the fake Google received 1 update_label call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: One message of a two-message thread is labelled alone, then the thread write reaches both
    Given the fake mailbox holds a thread "t-two" with messages "m-two-1" and "m-two-2"
    When I ask the agent "call tool google_mail_label with {\"message\":\"m-two-1\",\"add\":[\"waiting\"]}"
    Then the Google mail_label story says "labelled · one message · +waiting"
    And the fake mailbox's message "m-two-1" carries the labels "INBOX, Label_1"
    And the fake mailbox's message "m-two-2" carries the labels "INBOX"
    When I ask the agent "call tool google_mail_label with {\"thread\":\"t-two\",\"add\":[\"kitchen\"]}"
    Then the fake mailbox's message "m-two-1" carries the labels "INBOX, Label_1, Label_2"
    And the fake mailbox's message "m-two-2" carries the labels "INBOX, Label_2"
    And the fake Google received 1 update_message_labels call
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A thread is starred, unstarred, archived, and brought back to the inbox
    When I ask the agent "call tool google_mail_label with {\"thread\":\"t-delivery\",\"add\":[\"starred\"]}"
    Then the Google mail_label story says "labelled · cabinets delivery · +starred"
    And the fake mailbox thread "t-delivery" carries the labels "INBOX, STARRED"
    When I ask the agent "call tool google_mail_label with {\"thread\":\"t-delivery\",\"remove\":[\"STARRED\"]}"
    Then the fake mailbox thread "t-delivery" carries the labels "INBOX"
    When I ask the agent "call tool google_mail_archive with {\"thread\":\"t-delivery\"}"
    Then the fake mailbox thread "t-delivery" carries the labels "none"
    When I ask the agent "call tool google_mail_label with {\"thread\":\"t-delivery\",\"add\":[\"INBOX\"]}"
    Then the Google mail_label story says "labelled · cabinets delivery · +INBOX"
    And the fake mailbox thread "t-delivery" carries the labels "INBOX"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: Drafts written in Gmail are listed, and a query narrows them
    When I ask the agent "call tool google_mail_draft with {\"to\":[\"bob@olai.example.com\"],\"subject\":\"order the worktop\",\"body\":\"Please order the worktop for 2026-08-12.\"}"
    Then the Google mail_draft story says "drafted · order the worktop · to bob@olai.example.com"
    When I ask the agent "call tool google_mail_draft with {\"reply\":\"m-joiner\",\"body\":\"Yes, the twelfth works.\"}"
    Then the Google mail_draft story says "drafted · Re: fitting date · to joiner@example.org"
    When I ask the agent "call tool google_mail_drafts with {}"
    Then the Google mail_drafts story says "2 drafts"
    When I ask the agent "call tool google_mail_drafts with {\"query\":\"subject:order\"}"
    Then the Google mail_drafts story says "1 draft"
    And the fake Google received 2 list_drafts calls
    And there should be no page errors
