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

  @fetch:opencode @scratch:chat
  Scenario: A look that could not reach the index says so, and Look now clears it
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    # THE INDEX GOES AWAY — a network, a proxy, an agent-distro that is up and
    # cannot serve. A look is the one thing on this row a person starts
    # themselves, so it is also where they find out.
    Given the downloads index cannot be reached for "opencode"
    When I open the plugins panel
    And I press Look now for "opencode"
    Then the agent downloads row says the look for "opencode" failed, saying "503"
    # ...AND THE ROW ASKS FOR THEM. A failed look leaves the agent they have
    # working, so the row is filed where a person goes to fix something rather
    # than drawn as an alarm over their conversation.
    And the agent downloads row is under "Needs attention"
    # ...AND THE PRESS THAT FIXED IT CLEARS IT: the same button, once the
    # index answers again, and the row goes back to its own group.
    When the downloads index can be reached again for "opencode"
    And I press Look now for "opencode"
    Then the agent downloads row says "opencode" is up to date
    And the agent downloads row is under "Agents"
    And there should be no page errors

  @omp @scratch:chat
  Scenario: A machine that has downloaded nothing says so
    # No `@fetch:` tag, so this server is pointed at no index at all: there is
    # nothing to download and nothing downloaded, and the row says the second
    # rather than drawing an empty space.
    When I open the plugins panel
    Then the agent downloads row has no agent in it
    And there should be no page errors
