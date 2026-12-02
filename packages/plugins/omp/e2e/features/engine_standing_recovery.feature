@scratch:chat @rows-off:codex,pi
Feature: Enabled engines explain what this machine is missing
  Background:
    Given I note this scenario's serving process
    And I open the outline "house.olai"
    And I mark the page

  # TWO ENGINES ANSWER while the agent downloads plugin is off, so the agent
  # menu opens: a menu is what a person is shown when there is a choice to
  # make. It lists only what can start — an engine nothing can fetch and
  # nothing has installed is not a row there; its sentence is on the plugins
  # panel, under Needs attention. Switching the downloads plugin back on makes
  # omp a row again, to be fetched on the first press, and all of it happens
  # under the serve that is already running.
  @opencode @fetch:omp
  Scenario: Switching the downloads plugin off and on again refreshes the same tab
    When I open the plugins panel
    And I switch the plugin "agent-distro" off
    And I close the plugins panel
    And I press the agent start pill on "kitchen"
    Then the agent menu offers what this machine has, and not omp
    When I press "Escape"
    And I open the plugins panel
    Then the omp inspector row says the agent downloads plugin is off, under Needs attention
    When I switch the plugin "agent-distro" on
    Then the omp inspector row is back under Agents
    When I close the plugins panel
    And I press the agent start pill on "kitchen"
    Then the agent menu offers every engine in bundle order
    When I press "Escape"
    And I open the "omp" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "hello after downloading"
    Then the agent's answer mentions "hello after downloading"
    And the engine recovery kept the same server process
    And the page has not reloaded
    And there should be no page errors

  @opencode
  Scenario: Chat withdrawal removes the scoped engine advice and return restores it
    When I press the agent start pill on "kitchen"
    Then the agent menu offers what this machine has, and not omp
    When I press "Escape"
    And I open the plugins panel
    And I switch the plugin "chat" off
    Then no engine installation advice is drawn in the inspector
    When I request that the plugin "omp" be on
    Then the plugins panel says "omp" is "another plugin it needs isn't running (agents)"
    And no engine installation advice is drawn in the inspector
    When I switch the plugin "chat" on
    Then the omp inspector row explains it is switched off, under Needs attention
    And the page has not reloaded
    And there should be no page errors

  @no-agent
  Scenario: An all-missing table still explains each enabled engine
    When I open the plain node composer for "install"
    Then the plain node composer has no available engine
    And the no-agent face explains multiple missing engines including omp
    And there should be no page errors
