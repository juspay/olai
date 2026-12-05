@scratch:chat
Feature: Chat links share live previews
  Background:
    Given I open the outline "house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready

  Scenario: Agent code references preview a node without changing their click action
    When I ask the agent "done order"
    Then the agent's answer names the node "order"
    When I hover the chat preview reference "order"
    Then the link preview contains "order the new cabinets"
    When I press the node "order" in the answer
    Then the node "order" is focused
    And the address is "/house.olai"
    And there should be no page errors

  Scenario: Conversation links preview the last two turns without a composer
    When I ask the agent "hello"
    Then the agent's answer mentions "you said: hello"
    When I ask the agent "middle preview turn"
    Then the agent's answer mentions "you said: middle preview turn"
    When I ask the agent "context"
    Then the agent's answer says "no node in context"
    When I hover the conversation preview link "kitchen"
    Then the link preview contains "Chat"
    And the link preview contains "no node in context"
    And the link preview contains "middle preview turn"
    And the link preview does not contain "you said: hello"
    And the link preview does not contain "Start an agent"
    And there should be no page errors

  Scenario: A footnote's marker in an answer previews its note
    When I ask the agent "fragments"
    Then the agent's answer mentions "Local footnote"
    When I hover the footnote marker "1"
    Then the link preview contains "Local footnote"
    And the link preview does not contain "↩"
    And there should be no page errors

  # A LINK TO A SLEEPING CHAT'S PAGE, inside a page: its card says where the
  # chat lives, its name and that it is asleep, and the hover wakes nothing.
  @node-idle-fast
  Scenario: Hovering a link to a sleeping chat's page inside a page wakes nothing
    Given I rewrite "notes/kitchen-chat.md" as:
      """
      The [kitchen chat](/#kitchen) is where the remodel is talked over.
      """
    When I ask the agent "hello"
    Then the agent's answer mentions "you said: hello"
    When I close the agent fold
    And I open the document "notes/kitchen-chat.md"
    Then the agent "kitchen" stands "asleep"
    When I hover the conversation preview link "kitchen"
    Then the link preview contains "Asleep"
    And the link preview does not contain "you said: hello"
    And the agent "kitchen" remains "asleep" across two idle deadlines
    And there should be no page errors
