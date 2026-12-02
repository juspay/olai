Feature: Agent downloads switched off, in the middle of things
  This row is a plugin, and a plugin can be switched off while it is in the
  middle of something. Two moments matter, and they are different promises.

  Somebody waiting on a download is waiting on THIS plugin, so switching it off
  ends their wait and they are told why, in this row's own words — never a
  press that goes quiet, and never a copy rooted or written down for a plugin
  that has gone.

  A conversation running a downloaded copy is running a copy THIS plugin keeps:
  the GC root under it is this plugin's, so an engine whose program is only
  ever downloaded stops being one this machine can start the moment the fetcher
  goes. The engine's own row in the Plugins panel says so — chat's sentence
  about a fetcher that is off, rather than anything wrong with the engine —
  and switching the plugin back on hands the machine the copy it already holds.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  @fetch:opencode @scratch:chat
  Scenario: Switched off while a download runs, the person waiting is told
    # A DOWNLOAD THAT CANNOT FINISH ON ITS OWN: the index sits on its answer,
    # so the only thing that can end this wait is the switch below.
    Given the downloads index does not answer for "opencode"
    When I press the agent start pill on "kitchen"
    And I pick "opencode" in the agent menu
    Then the node "kitchen" says it is downloading the agent
    When I open the plugins panel
    And I switch the plugin "agent-distro" off
    And I close the plugins panel
    Then the start on node "kitchen" fails, saying "Agent downloads was switched off"
    And this machine holds no "opencode"
    And there should be no page errors

  @fetch:opencode @scratch:chat
  Scenario: Switched off while a conversation runs a downloaded copy, and switched back on
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    When I open the plugins panel
    And I switch the plugin "agent-distro" off
    # NOTHING ON THIS MACHINE CAN FETCH NOW, and an engine that is only ever
    # downloaded stops being one this machine can start — however much of it
    # this machine is holding, because what keeps that copy is the plugin that
    # has just gone. The engine's own row says so, in chat's words rather than
    # the engine's: nothing is wrong with OpenCode.
    Then the "opencode" row says nothing on this machine can fetch it
    # ...AND SWITCHING IT BACK ON HANDS THE MACHINE THE COPY IT ALREADY HAS:
    # the row is pickable again and a conversation opens on the same copy,
    # which is what the held root was for.
    When I switch the plugin "agent-distro" on
    # ...WAITED FOR, because a start pressed before the row is back finds
    # OpenCode not offered, and the pill starts the one engine left.
    Then the "opencode" row is back under Agents
    And I close the plugins panel
    And I open the "opencode" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    And there should be no page errors
