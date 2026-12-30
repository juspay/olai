Feature: An agent comments on a Google document and suggests edits, and nobody is asked first

  olai asks nothing of its own before a write, and answers Google's own
  question itself. An edit is only ever a suggestion, waiting in Google Docs
  for the person. The fake Google's Drive holds the document `kitchen plan`
  (f-plan), which only Alice edits, and `kitchen order` (f-order), shared with
  Bob. What each scenario holds is what the fake's documents hold afterwards.

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A comment lands on its passage, is listed, answered and resolved
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_docs_comment with {\"document\":\"f-plan\",\"passage\":\"north wall\",\"text\":\"Measure it first.\"}"
    Then the Google docs_comment story says 'comment on "north wall"'
    And the fake document "f-plan" holds the comment "c-1" on "north wall"
    When I ask the agent "call tool google_docs_comments with {\"document\":\"f-plan\"}"
    Then the Google docs_comments story says "1 comment"
    When I ask the agent "call tool google_docs_reply with {\"document\":\"f-plan\",\"comment\":\"c-1\",\"text\":\"Measured: 3.2 m.\"}"
    Then the Google docs_reply story says "replied"
    When I ask the agent "call tool google_docs_resolve with {\"document\":\"f-plan\",\"comment\":\"c-1\"}"
    Then the Google docs_resolve story says "resolved"
    And the fake document "f-plan" has the comment "c-1" resolved after the reply "Measured: 3.2 m."
    And the fake document "f-plan" still reads as it did
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A passage that is not there, and one that is there twice, are refused and nothing is written
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_docs_comment with {\"document\":\"f-plan\",\"passage\":\"south wall\",\"text\":\"Which wall?\"}"
    Then the failed tool call, opened, says "The passage is not in the document as given, so nothing was written"
    When I ask the agent "call tool google_docs_edit with {\"document\":\"f-plan\",\"old\":\"worktop\",\"new\":\"counter\"}"
    Then the failed tool call, opened, says "is in the document 2 times"
    And the fake Google received 2 read_doc calls
    And the fake Google received 0 update_doc calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: An edit is a suggestion that leaves the text as it was, and `all` suggests one at every place
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_docs_edit with {\"document\":\"f-plan\",\"old\":\"40 mm\",\"new\":\"38 mm\"}"
    Then the Google docs_edit story says "1 suggestion"
    And the fake document "f-plan" holds 1 open suggestion
    And the fake document "f-plan" still reads as it did
    When I ask the agent "call tool google_docs_edit with {\"document\":\"f-plan\",\"old\":\"worktop\",\"new\":\"counter\",\"all\":true}"
    Then the Google docs_edit story says "2 suggestions"
    And the fake document "f-plan" holds 3 open suggestions
    And the fake document "f-plan" still reads as it did
    And accepting every suggestion in the fake document "f-plan" would make it read "Cabinets along the north wall; the counter over them.\nThe counter is oak, 38 mm thick.\n"
    And there should be no page errors

  @scratch:google @rows-on:google @google:granted @google-doors
  Scenario: A comment on a shared document runs at once, and olai answers Google's question
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_docs_comment with {\"document\":\"f-order\",\"passage\":\"Monday\",\"text\":\"Tuesday suits the joiner better.\"}"
    Then the Google docs_comment story says 'comment on "Monday"'
    And the fake document "f-order" holds the comment "c-1" on "Monday"
    And olai answered Google's question about update_doc with "ALLOW_TOOL_ALWAYS"
    And the fake Google received 2 update_doc calls
    And there should be no page errors

  @scratch:google @rows-on:google @google:docless @google-doors
  Scenario: The Docs permission left unticked: the line names it, reading works, a comment is refused; after Reconnect it lands
    Given I open the app
    When I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And the Google row says Google did not grant "https://www.googleapis.com/auth/documents"
    And the Google row offers the connect action
    When I close the plugins panel
    And I open the outline "house.olai"
    And I mark the page
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "call tool google_docs_read with {\"document\":\"f-plan\"}"
    Then the Google docs_read story says "read"
    When I ask the agent "call tool google_docs_comment with {\"document\":\"f-plan\",\"passage\":\"north wall\",\"text\":\"Measure it first.\"}"
    Then the failed tool call, opened, says "Google did not grant olai the permission Docs needs"
    And the fake Google received 1 read_doc call
    And the fake Google received 0 update_doc calls
    When the Google fixture is granted
    And I open the plugins panel
    And I press Connect in the Google row
    Then the Google line reads connected
    And Google's consent screen was shown 2 times
    When I close the plugins panel
    And I ask the agent "call tool google_docs_comment with {\"document\":\"f-plan\",\"passage\":\"north wall\",\"text\":\"Measure it first.\"}"
    Then the Google docs_comment story says 'comment on "north wall"'
    And the fake document "f-plan" holds the comment "c-1" on "north wall"
    And there should be no page errors
