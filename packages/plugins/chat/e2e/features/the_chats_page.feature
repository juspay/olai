Feature: The Chats page

  @scratch:chat
  Scenario: /chats lists every chat the Chats list lists
    Given I open the outline "house.olai"
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    When I open the address "/chats"
    Then the chats page lists the chats "install kitchen"

  @scratch:chat
  Scenario: A press on a row opens it and Back returns to /chats
    Given I open the outline "house.olai"
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I open the address "/chats"
    When I press the chat "kitchen" on the Chats page
    Then there are 1 panes
    And pane 0 is showing "/chat/kitchen"
    And the chat page conversation is ready
    When I go back
    Then the address is "/chats"
