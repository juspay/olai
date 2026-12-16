@scratch:lanes @agent-stored
Feature: Retrying a refused session belongs to the node shown by that tab
  Scenario: A delayed tab retries only its own refused session
    Given incoming updates to this browser tab can be held
    And I rewrite "lanes.olai" as:
      """
      {"id":"install","ord":"a0","title":"install the cabinets","doing":true,"custom":{"agent-session":"claude:install-session"}}
      {"id":"order","ord":"a1","title":"order the cabinets","doing":true,"custom":{"agent-session":"claude:order-session"}}
      """
    And I open the outline "lanes.olai"
    When the agent refuses to load a conversation
    And I press the agent "install"
    Then the panel says the conversation could not be opened
    When I hold incoming updates to the original browser tab
    And I open another browser tab
    And I open the outline "lanes.olai"
    And I press the agent "order"
    Then the panel says the conversation could not be opened
    When the agent will load a conversation again
    And I use the original browser tab
    And I try to open it again
    And I release incoming updates to the original browser tab
    Then the agent is idle
    And the panel header names the node agent "install the cabinets"
    When I use the other browser tab
    Then the panel says the conversation could not be opened
    When I try to open it again
    Then the agent is idle
    And the panel header names the node agent "order the cabinets"
    And there should be no page errors

  Scenario: A refused chat stays refused on screen while the node's own reading is late
    # The roster marks the row refused a moment after the bound session's
    # reading said so, and the panel moves to asking for the node's own
    # reading. Until that answers, the refusal and its Try again stay drawn.
    Given incoming updates to this browser tab can be held
    And I rewrite "lanes.olai" as:
      """
      {"id":"install","ord":"a0","title":"install the cabinets","doing":true,"custom":{"agent-session":"claude:install-session"}}
      {"id":"order","ord":"a1","title":"order the cabinets","doing":true,"custom":{"agent-session":"claude:order-session"}}
      """
    And I open the outline "lanes.olai"
    When the agent refuses to load a conversation
    And this tab's updates are held from when it asks for the chat of the node "install"
    And I press the agent "install"
    Then the panel says the conversation could not be opened
    And the refusal still offers a retry
    When the agent will load a conversation again
    And I try to open it again
    And I release incoming updates to the original browser tab
    Then the agent is idle
    And the panel header names the node agent "install the cabinets"
    And there should be no page errors
