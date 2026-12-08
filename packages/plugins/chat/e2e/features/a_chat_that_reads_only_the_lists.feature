@scratch:now @rows-on:google @google:granted @google-doors
Feature: A chat opened to read only the lists calls no other plugin tool but the lists' read tools
  A plugin may open a chat that reads and changes nothing, and narrow it to
  the directory olai serves and the read tools the lists on the Now page name:
  the Now page opens its chat that way. There, the read tools Google's Mail
  and Calendar lists name answer, every other tool of Google's is refused
  whether it changes anything or not, and a read of an outline answers. With
  Google's lists off the Now page, the same read is refused. In an ordinary
  chat the same calls answer.

  Background:
    Given the harness keeps distinct sessions on disk
    And the row "alcove" is due today in "house.olai"
    And I open the app
    And I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And I close the plugins panel

  Scenario: With Google's lists off the Now page, Mail's search is refused there, and an outline read answers
    When I pick "Claude Code" to sort Now
    Then Now's standing says "Sorted"
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    And I ask the agent "call tool google_mail_search with {\"query\":\"is:unread\"}"
    Then the chat's last tool call "failed"
    And the agent's answer mentions "`google_mail_search` was refused (read-only)"
    When I ask the agent "olai outlines_index"
    Then the chat's last tool call "completed"
    And the fake Google received no calls at all
    And there should be no page errors

  Scenario: The lists' read tools answer there, every other tool of Google's is refused, and an ordinary chat is not refused
    Given the Google setting "now" is "yes"
    When I pick "Claude Code" to sort Now
    Then Now's standing says "Sorted"
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    And I ask the agent "call tool google_mail_search with {\"query\":\"is:unread\"}"
    Then the chat's last tool call "completed"
    When I ask the agent "call tool google_mail_thread with {\"thread\":\"t-quote\"}"
    Then the chat's last tool call "completed"
    When I ask the agent "call tool google_calendar_events with {}"
    Then the chat's last tool call "completed"
    When I ask the agent "call tool google_mail_archive with {\"thread\":\"t-quote\"}"
    Then the chat's last tool call "failed"
    And the agent's answer mentions "`google_mail_archive` was refused (read-only)"
    When I ask the agent "call tool google_mail_draft with {\"to\":[\"bob@olai.example.com\"],\"subject\":\"order the worktop\",\"body\":\"Please order the worktop.\"}"
    Then the chat's last tool call "failed"
    And the agent's answer mentions "`google_mail_draft` was refused (read-only)"
    When I ask the agent "call tool google_mail_attachment with {\"message\":\"m-quote\",\"attachment\":\"att-quote\"}"
    Then the chat's last tool call "failed"
    And the agent's answer mentions "`google_mail_attachment` was refused (read-only)"
    When I ask the agent "call tool google_mail_drafts with {}"
    Then the chat's last tool call "failed"
    And the agent's answer mentions "`google_mail_drafts` was refused (read-only)"
    When I ask the agent "call tool google_calendar_suggest with {\"guests\":[\"alice@olai.example.com\"],\"start\":\"2026-08-12T09:00:00\",\"end\":\"2026-08-12T18:00:00\"}"
    Then the chat's last tool call "failed"
    And the agent's answer mentions "`google_calendar_suggest` was refused (read-only)"
    When I ask the agent "call tool google_drive_search with {\"query\":\"title contains 'cabinets'\"}"
    Then the chat's last tool call "failed"
    And the agent's answer mentions "`google_drive_search` was refused (read-only)"
    When I ask the agent "olai outlines_index"
    Then the chat's last tool call "completed"
    When I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "call tool google_mail_drafts with {}"
    Then the chat's last tool call "completed"
    And there should be no page errors
