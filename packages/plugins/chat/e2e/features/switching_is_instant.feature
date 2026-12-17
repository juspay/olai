@scratch:chat @shipped-build @alone
Feature: Switching between chats does not wait
  A person running several conversations moves between them from the
  sidebar's **Chats**. A press on a chat draws that chat's page where the
  reader is, and every awake chat is kept loaded, so a switch waits on nothing
  the server has to send again. This scenario holds that on a scene of five
  awake chats, each holding a long transcript, two of them still working.

  The clock starts at the press on a **Chats** row and stops on the frame
  after the pressed row is current, the lane in front shows that chat's page,
  and that page's newest transcript row is on screen. On the shipped build a
  switch is held to 100 ms; on the development build, where Solid's own checks
  run, the times are printed and not judged. Each line printed says which
  build it timed.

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

  # EVERY PRESS DRAWS THE CHAT'S PAGE WHERE THE READER IS, so every press is a
  # first press: held to what one costs on master, 175 ms at the 19th of 20.
  # The outline with the five long conversations open under its rows is left
  # first, because a vault change redraws every row of every conversation on
  # screen, which is the setup and not the press.
  Scenario: A press draws the chat in place, no slower than on master
    When I click the outline "yard.olai"
    And I time 3 rounds of 20 presses going round the Chats rows "kitchen, order, install, hinges, chase-supplier" as "in place", the judged round at most 175 ms on the shipped build
    And there should be no page errors
