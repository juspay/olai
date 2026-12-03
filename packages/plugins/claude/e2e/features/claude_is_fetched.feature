Feature: Claude Code drives the claude olai downloads, and never one of its own
  The Claude Code adapter olai ships carries no `claude`. The engine hands it
  the copy agent-distro publishes, downloaded the first time a conversation
  with Claude starts, or the one `OLAI_CLAUDE` names. The stand-in adapter
  refuses to start without one, as the real wrapper does.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  # A SECOND STARTABLE ENGINE, so the pill opens a menu rather than starting the
  # only one: the row this scenario reads is the menu's.
  @claude @fetch:claude @codex @scratch:chat
  Scenario: The first Claude conversation downloads Claude Code and drives that copy
    When I press the agent start pill on "kitchen"
    Then the agent menu row for "claude" stands "to-fetch"
    And the agent menu row for "claude" says it downloads on first use
    When I pick "claude" in the agent menu
    And the node agent's fold is ready
    And I ask the agent "which copy"
    # THE ADAPTER ANSWERED WITH THE COPY NUMBER, which it could only have
    # learnt from the program it was handed: the pair is wired up.
    Then the conversation's latest answer is "copy: 1"
    # ...AND THE LINE A PERSON READS NAMES THE VERSION THE COPY ANSWERED, so
    # the row's number is the downloaded copy's own.
    And the agent line names the version "claude 0.0.0-fake copy 1"
    And there should be no page errors

  @claude @codex @scratch:chat
  Scenario: OLAI_CLAUDE names the claude the adapter drives, and nothing is downloaded
    When I press the agent start pill on "kitchen"
    Then the agent menu row for "claude" stands "here"
    When I pick "claude" in the agent menu
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: none"
    And there should be no page errors

  # TWO ENGINES BESIDE CLAUDE, so a menu opens with Claude's row absent from it
  # rather than the pill starting the only engine left.
  @off:claude @codex @omp @scratch:chat
  Scenario: An empty `OLAI_CLAUDE` switches Claude Code off, and the plugins panel says so
    When I press the agent start pill on "kitchen"
    Then the agent menu has no row for "claude"
    When I press "Escape"
    And I open the plugins panel
    Then the Claude Code inspector row explains it is switched off, under Needs attention
    And there should be no page errors

  # NOTHING ON THIS MACHINE CAN DOWNLOAD, and `OLAI_CLAUDE` names nothing: chat's
  # own sentence says which plugin to switch on, rather than this engine's
  # sentence about a variable nobody set.
  @fetch:claude @codex @scratch:chat
  Scenario: With the agent downloads plugin off, Claude is listed with chat's sentence
    When I open the plugins panel
    And I switch the plugin "agent-distro" off
    Then the "claude" row says nothing on this machine can fetch it
    And there should be no page errors
