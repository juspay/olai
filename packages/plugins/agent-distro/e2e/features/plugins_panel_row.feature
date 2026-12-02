Feature: The Plugins panel says which agents are downloaded
  A person who was told an agent downloads itself wants to see that it did.
  This plugin's row in the Plugins panel lists every copy this machine has been
  given — the agent's name, the version the copy itself answered, and when it
  arrived — and offers one verb beside each: Look now, for somebody who has
  just read that a new version is out and will not wait for olai's own
  schedule.

  The index here is the harness's own stand-in (`@fetch:<engine>`), publishing
  store paths this machine already holds, so nothing reaches the network and
  the copy a conversation runs says which copy it is when it is asked
  `which copy`.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  @fetch:opencode @scratch:chat
  Scenario: The row lists the downloaded agent, and Look now brings a newer copy in
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    # THE MACHINE HAS IT, and the row says so in the copy's own words: the
    # version is what `opencode --version` answered, not what the index names.
    When I open the plugins panel
    Then the agent downloads row lists "opencode" holding "opencode 0.0.0-fake"
    # UPSTREAM PUBLISHES, and a person presses rather than waiting for the
    # schedule. The look downloads the newer copy in the background; nothing
    # about the conversation already running moves.
    When agent-distro publishes copy 2 of "opencode"
    And I press Look now for "opencode"
    Then the agent downloads row says a newer "opencode" was downloaded
    # ...AND THE NEXT CONVERSATION IS THE ONE THAT TAKES IT, which is what the
    # row's own sentence promised.
    When I close the plugins panel
    And I open the "opencode" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 2"
    And the page has not reloaded
    And there should be no page errors

  @omp @scratch:chat
  Scenario: A machine that has downloaded nothing says so
    # No `@fetch:` tag, so this server is pointed at no index at all: there is
    # nothing to download and nothing downloaded, and the row says the second
    # rather than drawing an empty space.
    When I open the plugins panel
    Then the agent downloads row has no agent in it
    And there should be no page errors
