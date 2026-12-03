@scratch:chat @shipped-build
Feature: Switching between chats does not wait
  A person running several conversations moves between them from the
  sidebar's **Chats**. These scenarios time that move on a scene of five
  awake chats, each holding a long transcript, two of them still working.

  The clock starts at the press on a **Chats** row and stops on the frame
  after the pressed row is current, the lane in front shows that chat's page,
  and that page's newest transcript row is on screen. Each line printed says
  which build it timed.

  Background:
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "benchmark-transcript"
    And the agent is idle
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "benchmark-transcript"
    And the agent is idle
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "benchmark-transcript"
    And the agent is idle
    And I ask the agent "hold"
    And the agent is working
    And I open the "claude" agent on node "hinges"
    And the node agent's fold is ready
    And I ask the agent "benchmark-transcript"
    And the agent is idle
    And I ask the agent "hold"
    And the agent is working
    And I open the "claude" agent on node "chase-supplier"
    And the node agent's fold is ready
    And I ask the agent "benchmark-transcript"
    And the agent is idle

  Scenario: A press on a Chats row goes to that chat's own tab
    When I time one press on each of the Chats rows "kitchen, order, install, hinges, chase-supplier" as "first press, no tab yet"
    Then there are 2 panes
    And I time 3 rounds of 20 presses going round the Chats rows "kitchen, order, install, hinges, chase-supplier" as "between chats with tabs"
    And there should be no page errors

  Scenario: After a reload the tabs of awake chats are drawn ahead, and the first press on each is a switch
    When I time one press on each of the Chats rows "kitchen, order, install, hinges, chase-supplier" as "first press, no tab yet"
    And I reload the page
    Then the Chats list has 5 awake chats drawn
    And I time one press on each of the Chats rows "kitchen, order, install, hinges" as "first press after a reload, drawn ahead"
    And there should be no page errors
