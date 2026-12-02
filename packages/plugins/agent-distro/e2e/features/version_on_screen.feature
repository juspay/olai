Feature: The agent line names the version of the copy a conversation runs
  A copy olai downloaded is a store path nobody draws, so without this line a
  person has no way to tell which agent they are talking to or whether the
  download that ran last night changed anything. The agent line names it after
  the agent's name, as the program's own `--version` printed it, and names
  nothing at all for a program olai did not download.

  The stand-in index of the harness's own (`@fetch:<engine>`) publishes store
  paths this machine already holds, so nothing here reaches the network. Each
  of its copies answers `--version` with its own line, `opencode 0.0.0-fake
  copy 1` and `opencode 0.0.0-fake copy 2`, so a scenario reads which copy a
  conversation runs off the line itself as well as out of `which copy`.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  @fetch:opencode @scratch:chat
  Scenario: A downloaded agent names its version on the line
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    Then the agent line names the version "opencode 0.0.0-fake copy 1"
    And the page has not reloaded
    And there should be no page errors

  @fetch:opencode @scratch:chat
  Scenario: A conversation started after a background download names the copy it started on
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    And the agent line names the version "opencode 0.0.0-fake copy 1"
    # UPSTREAM PUBLISHES, and a conversation started now is the look that finds
    # it: what it finds is downloaded in the background.
    When agent-distro publishes copy 2 of "opencode"
    And the record of the downloaded "opencode" is noted
    And I open the "opencode" agent on node "order"
    And the node agent's fold is ready
    And a newer "opencode" has been downloaded in the background
    # THE NEXT CONVERSATION STARTS ON COPY 2, and the line names copy 2's own
    # version rather than the one the first conversation is still running.
    When I open the "opencode" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 2"
    And the agent line names the version "opencode 0.0.0-fake copy 2"
    And there should be no page errors

  @opencode @scratch:chat
  Scenario: The copy an engine's own variable names has no version to show
    # `OLAI_OPENCODE` names this program, olai downloaded none of it, and olai
    # never ran `--version` on it: there is no version to name, and the line
    # says nothing rather than guessing one.
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: none"
    And the agent line names no version
    And there should be no page errors
