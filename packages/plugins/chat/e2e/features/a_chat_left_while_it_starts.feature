@scratch:chat
Feature: A chat left while it starts goes back to sleep
  Opening a sleeping chat starts its agent, and that takes a moment. A person
  who looks away in that moment — folds the chat shut, closes the tab, loses
  the connection — has stopped waiting for it, and the agent being started for
  them is stopped with it. What the Chats list says afterwards has to be the
  truth: the chat is asleep, its seat is free, and opening it again starts it
  again. Until now the row went on saying *Starting…* for ever.

  Scenario: Folding a chat while it starts puts it back to sleep, and it opens again
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "the cabinets are in"
    Then the agent has answered "the cabinets are in" exactly once
    When I open the outline "yard.olai"
    And I open the Chats menu of "install"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "install" stands "asleep"
    # THE NEXT START HANGS where a real one is slowest: the agent re-reading
    # the conversation it is being opened in.
    When the next conversation load will hang
    And I unfold node agent "install"
    Then the agent "install" stands "waking"
    When I fold node agent "install"
    Then the agent "install" stands "asleep"
    When the agent is released
    And I unfold node agent "install"
    Then the node agent's fold is ready
    And the agent has answered "the cabinets are in" exactly once
    And there should be no page errors
