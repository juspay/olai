@scratch:now @rows-on:google @google:granted @google-doors
Feature: An update changes no note and no mail, and a turn the person starts may change both
  The chat on the Now page reads the lists and changes nothing when OLAI starts
  a turn. In a turn the person's own message starts, the directory's write door
  is open and the tools Mail's list names as `acts` answer. A scripted update
  tries both a note write and archiving a mail; both are refused there, and the
  same two asked by the person happen.

  Background:
    Given the row "alcove" is due today in "house.olai"
    And I open the app
    And I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And I close the plugins panel

  Scenario: A scripted update's note write and mail archive are both refused, and asked by the person both happen
    Given the Google setting "now" is "yes"
    And the agent answers Now with "one-list"
    And the agent's update also calls "[{\"tool\":\"outlines_done\",\"args\":{\"id\":\"worktop\"}},{\"tool\":\"google_mail_archive\",\"args\":{\"thread\":\"t-quote\"}}]"
    When I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the agent's newest update was refused "outlines_done"
    And the agent's newest update was refused "google_mail_archive"
    And the fake mailbox thread "t-quote" carries the labels "INBOX,UNREAD"
    When I ask the Now chat "olai outlines_done {\"id\":\"worktop\"}"
    Then the Now chat's answer mentions "done: order the worktop"
    When I ask the Now chat "olai google_mail_archive {\"thread\":\"t-quote\"}"
    Then the Now chat's last tool call "completed"
    And the Now chat's answer mentions "archived"
    And the fake mailbox thread "t-quote" carries the labels "UNREAD"
    And there should be no page errors
