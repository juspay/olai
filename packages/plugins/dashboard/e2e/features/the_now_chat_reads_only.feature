@scratch:now
Feature: The Now chat changes no note and no mail in an update, and is handed no other plugin's tool server
  Now opens its chat read-only, keeping its own widget tools and reading the
  directory and the read tools the lists on Now name. A turn olai starts changes
  nothing; a turn the person starts may write the directory and call the acts
  Mail's list names. And no probed tool server is handed over, while an ordinary
  chat is given this host's.

  Background:
    Given the row "alcove" is due today in "house.olai"

  Scenario: An update's note write is refused, and the same write in the person's own turn is not
    Given the agent answers Now with "one-list"
    And the agent's update also calls "[{\"tool\":\"outlines_done\",\"args\":{\"id\":\"worktop\"}}]"
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    And the agent's newest update was refused "outlines_done"
    When I ask the Now chat "olai outlines_done {\"id\":\"worktop\"}"
    Then the Now chat's answer mentions "done: order the worktop"
    And there should be no page errors

  Scenario: No other plugin's tool server is handed to the Now chat
    Given the agent answers Now with "one-list"
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When I ask the Now chat "servers"
    Then the Now chat's answer mentions "servers: [olai]"
    And there should be no page errors

  Scenario: In the person's own turn the mark cannot be lifted
    Given the agent answers Now with "one-list"
    When I open the app
    And I pick "Claude Code" to update Now
    Then Now's widgets are "list full"
    When I ask the Now chat "passage _olai/Now.md from chat-read-only: dashboard reads lists to chat-read-only: dashboard"
    Then the Now chat's last tool call "failed"
    And the Now chat's answer mentions "lifting its own restriction"
    When I ask the Now chat "passage _olai/Now.md from chat-agent-session to agent-session-lifted"
    Then the Now chat's last tool call "failed"
    And the Now chat's answer mentions "a person's own gesture"
    And the note "_olai/Now.md" carries a chat as "now"
    And there should be no page errors

  Scenario: An ordinary node chat is handed this host's tool servers
    When I open the app
    And I open the outline "house.olai"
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
