@scratch:chat @shipped-build @alone
Feature: Switching between chats does not wait
  A person running several conversations moves between them from the
  sidebar's **Chats**. A press on a chat goes to that chat's own tab, and
  every awake chat is kept loaded, so moving between chats draws nothing
  again: the page comes back as it was left. These scenarios hold that on a
  scene of five awake chats, each holding a long transcript, two of them
  still working.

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

  # THE FIRST PRESS on a chat with no tab of its own draws its page, and is
  # held to what a press costs on master: 175 ms at the 19th of 20.
  Scenario: A switch between chats that have their own tab does not wait
    When I time one press on each of the Chats rows "kitchen, order, install, hinges, chase-supplier" as "first press, no tab yet", each at most 175 ms on the shipped build
    Then there are 2 panes
    And I time 3 rounds of 20 presses going round the Chats rows "kitchen, order, install, hinges, chase-supplier" as "between chats with tabs", the judged round at most 100 ms on the shipped build
    And there should be no page errors

  # WITH NO STRIP DRAWING TABS every press draws the chat's page in place, so
  # every press is a first press: held to master's 175 ms. The outline with
  # the five long conversations open under its rows is left first: turning a
  # plugin off writes the settings file, and a vault change redraws every row
  # of every conversation on screen, which is the setup and not the press.
  Scenario: With the tabs row off a press draws the chat in place, no slower than on master
    When I click the outline "yard.olai"
    And I open the plugins panel
    And I switch the plugin "tabs" off
    And I close the plugins panel
    Then there is no tab strip
    And I time 3 rounds of 20 presses going round the Chats rows "kitchen, order, install, hinges, chase-supplier" as "in place, tabs off", the judged round at most 175 ms on the shipped build
    And there should be no page errors

  # CHASE-SUPPLIER IS NOT PRESSED AFTER THE RELOAD: its tab was the last one
  # pressed, so it is the tab in front, drawn by the reload itself.
  Scenario: After a reload the tabs of awake chats are drawn ahead, and the first press on each does not wait
    When I time one press on each of the Chats rows "kitchen, order, install, hinges, chase-supplier" as "first press, no tab yet"
    And I reload the page
    Then the tabs drawn ahead and laid out with their conversations number 4
    And I time one press on each of the Chats rows "kitchen, order, install, hinges" as "first press after a reload, drawn ahead", each at most 100 ms on the shipped build
    And there should be no page errors

  # ROWS THAT ARRIVE AFTER A TAB WAS DRAWN AHEAD: the two held turns end once
  # the reload's tabs are built, so their replies land in lanes nobody has
  # shown yet — and the first press on each is still held to the bound.
  Scenario: After a reload, a reply that lands in a tab drawn ahead does not make its first press wait
    When I time one press on each of the Chats rows "kitchen, order, install, hinges, chase-supplier" as "first press, no tab yet"
    And I reload the page
    Then the tabs drawn ahead and laid out with their conversations number 4
    When 2 held turns are released
    Then the Chats row "install" stands "idle"
    And the Chats row "hinges" stands "idle"
    And I time one press on each of the Chats rows "install, hinges" as "first press after a reload, reply landed while drawn ahead", each at most 100 ms on the shipped build
    And there should be no page errors

  Scenario: A round trip leaves the page as it was: the same pane, unsent words, an opened tool detail and the place it was read to
    When I press the Chats row "kitchen"
    And I press the Chats row "order"
    And I press the Chats row "kitchen"
    And I remember pane 1 as "the kitchen chat"
    And I type "Words for later" into the chat in pane 1
    And I open the first tool detail in pane 1
    And I leave pane 1 halfway down
    And I press the Chats row "order"
    And I press the Chats row "kitchen"
    Then pane 1 is still "the kitchen chat"
    And the chat in pane 1 still holds the words "Words for later"
    And the first tool detail in pane 1 is still open
    And pane 1 keeps its nonzero scroll position
    And there should be no page errors

  # A CONVERSATION BEHIND ANOTHER TAB GOES ON BEING WRITTEN: the two held turns
  # end while their tabs are hidden, and pressing each shows the reply.
  Scenario: A chat in a hidden tab goes on receiving its reply
    When I time one press on each of the Chats rows "kitchen, order, install, hinges, chase-supplier" as "first press, no tab yet"
    And I press the Chats row "kitchen"
    And 2 held turns are released
    Then the Chats row "install" stands "idle"
    And the Chats row "hinges" stands "idle"
    And I time one press on each of the Chats rows "install, hinges" as "a reply written while hidden", each at most 100 ms on the shipped build
    And there should be no page errors
