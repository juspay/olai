Feature: An agent is downloaded the first time somebody wants it
  olai ships no coding agent. An engine whose own variable names nothing is one
  this plugin fetches from agent-distro — the first conversation with it waits
  for the download and the check, every later one starts at once, and a newer
  copy published while somebody is talking never moves the conversation they
  are in.

  Every scenario here is served by a stand-in index of the harness's own
  (`@fetch:<engine>`), publishing store paths this machine already holds, so
  nothing reaches the network and the copy a conversation runs says WHICH copy
  it is when it is asked `which copy`.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  @fetch:opencode @scratch:chat
  Scenario: The first conversation with a fetched agent waits for it, and the next does not
    Given the downloads index takes its time over "opencode"
    When I press the agent start pill on "kitchen"
    Then the agent menu row for "opencode" stands "to-fetch"
    And the agent menu row for "opencode" says it downloads on first use
    When I pick "opencode" in the agent menu
    Then the node "kitchen" says it is downloading the agent
    When the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    # ...and the machine HAS it now: the row says so without a download, which
    # is the whole of what holding a copy means.
    When I press the agent start pill on "order"
    Then the agent menu row for "opencode" stands "here"
    And the page has not reloaded
    And there should be no page errors

  @fetch:opencode @scratch:chat
  Scenario: An index this machine cannot reach says so, and the row stays pickable
    Given the downloads index cannot be reached for "opencode"
    When I press the agent start pill on "kitchen"
    And I pick "opencode" in the agent menu
    Then the start on node "kitchen" fails, saying "503"
    # THE ROW IS STILL A ROW: a download that failed is not a machine that has
    # lost the agent, and a person who fixes their network tries again.
    When I press the agent start pill on "order"
    Then the agent menu row for "opencode" stands "to-fetch"
    When I press "Escape"
    And the downloads index can be reached again for "opencode"
    And I open the "opencode" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    And there should be no page errors

  @fetch:opencode @scratch:chat
  Scenario: A newer copy lands while a conversation is running, and that conversation keeps its own
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    # UPSTREAM PUBLISHES. Nothing happens until somebody starts a conversation:
    # the look is due at the next start, and what it finds is downloaded in the
    # background rather than pushed into anybody's conversation.
    When agent-distro publishes copy 2 of "opencode"
    And the record of the downloaded "opencode" is noted
    And I open the "opencode" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    When a newer "opencode" has been downloaded in the background
    And I open the "opencode" agent on node "install"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 2"
    # ...AND THE FIRST CONVERSATION IS STILL ON THE COPY IT STARTED WITH, which
    # is what the lease is for: a newer copy held meanwhile may not pull the
    # program out from under a running agent.
    When I open the "opencode" agent on node "kitchen"
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    And there should be no page errors

  @opencode @scratch:chat
  Scenario: An engine's own variable is the copy that runs, and nothing is downloaded
    When I press the agent start pill on "kitchen"
    Then the agent menu row for "opencode" stands "here"
    When I choose agent menu engine "OpenCode"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    # `none`: this is the program `OLAI_OPENCODE` names, run as it is, with no
    # agent-distro wrapper around it and no index ever asked.
    Then the conversation's latest answer is "copy: none"
    And there should be no page errors

  @omp @scratch:chat
  Scenario: An empty variable switches the engine off rather than downloading it
    When I open the plugins panel
    Then the opencode inspector row says its variable is empty, under Needs attention
    When I close the plugins panel
    And I press the agent start pill on "kitchen"
    Then the agent menu has no row for "opencode"
    And there should be no page errors

  @fetch:opencode @on-path:opencode @scratch:chat
  Scenario: A copy sitting on PATH is not this machine's copy
    # `opencode` is FIRST on this server's PATH and olai never looks there: the
    # row is one to download, exactly as it is on a machine with nothing.
    When I press the agent start pill on "kitchen"
    Then the agent menu row for "opencode" stands "to-fetch"
    And the agent menu row for "opencode" says it downloads on first use
    When I press "Escape"
    And I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    # The copy that answered is the DOWNLOADED one, not the one on PATH.
    Then the conversation's latest answer is "copy: 1"
    And there should be no page errors

  @fetch:opencode @scratch:chat
  Scenario: The wait says which half of it is happening
    # TWO WAITS, ONE AFTER THE OTHER, and a person who only ever read
    # "Downloading…" would watch a finished download sit there while the copy
    # was being checked. The index takes its time, and the copy published here
    # takes its time over `initialize` — the step after the download, and this
    # row's last one before a conversation may open on the copy.
    Given the downloads index takes its time over "opencode"
    And agent-distro publishes copy 1 of "opencode" that is slow to answer
    When I press the agent start pill on "kitchen"
    And I pick "opencode" in the agent menu
    Then the node "kitchen" says it is downloading the agent
    And the node "kitchen" says it is checking the agent
    When the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    And there should be no page errors

  @fetch:opencode @scratch:chat
  Scenario: A machine agent-distro publishes nothing for is told the one thing it can do
    # 404 FOR THIS SYSTEM: agent-distro builds the agents for some machines and
    # not others, and on one of the others no amount of waiting or retrying
    # helps. The engine's own variable is the only way to run it there, so the
    # sentence a person reads names that variable.
    Given agent-distro publishes no "opencode" for this machine
    When I press the agent start pill on "kitchen"
    And I pick "opencode" in the agent menu
    Then the start on node "kitchen" fails, saying "publishes no opencode"
    And the start on node "kitchen" fails, saying "OLAI_OPENCODE"
    And this machine holds no "opencode"
    And there should be no page errors
