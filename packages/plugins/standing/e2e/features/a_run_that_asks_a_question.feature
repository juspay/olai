@scratch:standing
Feature: A run that asks a question waits for the answer
  A run's agent is told to ask nothing, and one that asks anyway waits: its
  chat counts among the ones that need you, and the answer lets it finish.

  Scenario: The question counts in Chats, and the answer lets the run finish
    Given "plants" in "house.olai" runs every day half a day from now
    And the standing agent asks a question before it reports
    And the standing agent reports "Skipped the tomatoes" because "You said the rain watered them."
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When I open the node menu of "plants"
    And I choose "Run now" from the node menu
    Then the standing chip of "plants" says "Running…"
    And the Chats count reads "1 needs you"
    When I unfold node agent "plants"
    Then the chat shows a question
    When I answer the question
    Then the runs under "plants" in "house.olai" are "done"
    And the newest run under "plants" in "house.olai" is titled "Skipped the tomatoes"
    And there should be no page errors
