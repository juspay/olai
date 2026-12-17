@scratch:chat
Feature: A chat reference reveals its row
  A reference to a row in a chat's answer shows that row in the same pane.

  Scenario: A chat reference reveals the row in its own pane
    Given I open the outline "house.olai"
    When I show the done nodes
    And I alt-click the zoom of "install"
    And I send "hello" from the plain node composer
    Then the node page conversation is ready for "install"
    When I remember pane 1 as "chat-reference"
    And I ask the agent "done order"
    Then the agent's answer names the node "order"
    When I press the node "order" in the answer
    Then the node "order" is focused
    And pane 1 is still "chat-reference"
    And the unified destination row "order" is selected in pane 1
