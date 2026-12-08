@scratch:now
Feature: The Now chat reads and changes nothing but the page
  Now opens its chat read-only, keeping its own widget tools and reading the
  directory and the read tools the lists on Now name: a note write is refused
  there and no probed tool server is handed to it, while the same words in an
  ordinary chat are not refused. Which of Google's tools answer there is
  `a_chat_that_reads_only_the_lists.feature`'s.

  Scenario: Refused a note write and handed no probed server, while an ordinary chat is not
    Given the harness keeps distinct sessions on disk
    And the row "alcove" is due today in "house.olai"
    And the agent answers Now with "one-list"
    And I open the app
    When I pick "Claude Code" to sort Now
    Then Now's widgets are "list full"
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    And I ask the agent "done worktop"
    Then the chat's last tool call "failed"
    When I ask the agent "servers"
    Then the agent's answer mentions "servers: [olai]"
    When I open the outline "house.olai"
    Then node "worktop" is not done
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "done alcove"
    Then the chat's last tool call "completed"
    When I show the done nodes
    Then node "alcove" is done
    When I ask the agent "servers"
    Then the agent's answer mentions "servers: [olai kolu odu]"
    And there should be no page errors
