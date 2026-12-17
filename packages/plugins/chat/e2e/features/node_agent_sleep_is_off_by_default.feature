@scratch:chat @git:repo
Feature: With no sleep setting, olai never tidies a node agent's memory

  The tidying pass is off unless a person turns it on. A directory that says
  nothing about `sleep` in `_olai/Settings.olai` has no pass running at all: the
  Sleep item under a conversation says where the answer lives, a request for a
  pass is refused in those words, and no node is tidied or committed however
  long its memory has been moving.

  THE SETTING IS ABSENT ON PURPOSE. Every other sleep scenario turns the pass on
  before it runs (`@sleep-fast` writes the switch into the chat row), so this is
  the one that holds the default itself — the same rows, the same due-ness, and
  nothing running.

  Scenario: With no sleep setting, a due node is left alone and a pass is refused
    Given the harness keeps distinct sessions on disk
    And I open the outline "house.olai"
    And I narrow the window
    # A NODE THAT WOULD BE DUE if a pass existed: its memory has moved, and it
    # has never slept. Nothing about that matters while the directory says
    # nothing, which is the claim below.
    And the memory under "install" has moved
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    # NO SWITCH IS OFFERED, because the answer is in a file this browser cannot
    # write. The item names that file and says the pass is off.
    Then the sleep item says "off"
    And the sleep item mentions "off in Settings"
    When I open the node menu of "install"
    And I choose "Tidy memory" from the node menu
    Then the node menu of "install" says "sleep is off in this directory's settings"
    # ...AND NOTHING RAN: no memo, no commit, no tidied row.
    And the node agent "install" has not been tidied
    And node "install" carries no sleep memo
    And olai has recorded 0 commits here
