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

  Scenario: Closing the tab a chat is starting in puts it back to sleep
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "the cabinets are in"
    Then the agent has answered "the cabinets are in" exactly once
    # THE SECOND TAB IS WHERE THE LIST IS READ FROM once the first is gone, and
    # it is opened with the chat folded so that it is not a reader of it.
    When I fold node agent "install"
    And I open another browser tab
    And I open the outline "yard.olai"
    And I open the Chats menu of "install"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "install" stands "asleep"
    When the next conversation load will hang
    And I use the original browser tab
    And I unfold node agent "install"
    Then the agent "install" stands "waking"
    When I close this browser tab
    And I use the other browser tab
    Then the agent "install" stands "asleep"
    When the agent is released
    And I unfold node agent "install"
    Then the node agent's fold is ready
    And the agent has answered "the cabinets are in" exactly once
    And there should be no page errors

  Scenario: Losing the connection while a chat starts ends with the chat ready, not starting
    Given the harness keeps distinct sessions on disk
    And the page's socket runs through a middle
    And I open the outline "house.olai"
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "the cabinets are in"
    Then the agent has answered "the cabinets are in" exactly once
    When I open the outline "yard.olai"
    And I open the Chats menu of "install"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "install" stands "asleep"
    When the next conversation load will hang
    And I unfold node agent "install"
    Then the agent "install" stands "waking"
    # THE PAGE COMES BACK BY ITSELF, with the chat still unfolded, so the start
    # that was given up on is followed by one the page asks for again.
    When the middle closes the socket with code 4000
    Then the connection is "live"
    When the agent is released
    Then the node agent's fold is ready
    And the agent has answered "the cabinets are in" exactly once
    And the agent "install" stands "idle"
    And there should be no page errors

  Scenario: A restart while a chat starts ends with the chat ready, not starting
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
    When the next conversation load will hang
    And I unfold node agent "install"
    Then the agent "install" stands "waking"
    # THE CHAT WAS LIVE WHEN THE SERVER WENT, so the next one reopens it on its
    # own, and that open hangs too until the agent is released.
    When the server stops
    And the server starts again on the same port
    And the agent is released
    And I open the app
    Then the agent "install" stands "idle"
    When I unfold node agent "install"
    Then the node agent's fold is ready
    And the agent has answered "the cabinets are in" exactly once
    And there should be no page errors
