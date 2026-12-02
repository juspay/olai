Feature: The directory a downloaded copy is started in
  A downloaded agent is never started nowhere, and olai starts one in TWO
  directories: both of its checks — the copy's `--version` and the engine's own
  `initialize` check — run in a directory of olai's OWN, which carries no
  profile, and only the conversation runs in the SERVED one. So what a copy is
  held to is whether it answers THIS olai, and what a served directory does to
  an agent is that conversation's own business.

  agent-distro's real launchers read the directory they are started in: a
  `plugin.json` up to the git root is the profile in effect, and a `secret`
  variable of its `env` that nothing has exported is prompted for. olai spawns
  over pipes, so there is no terminal to prompt on and the launcher stops
  before the harness is started at all — every invocation, `--version`
  included:

    agent-distro: error: cannot prompt for OLAI_MEASURE_KEY (stdin is not a terminal).

  Measured against the real published launchers, that refusal is the
  DIRECTORY's: the same copy, started in a directory with no such profile,
  answers everything. Which is why nothing is filed against the copy — it is
  held, with the version it answered — and why the person who pressed is told
  by the conversation they pressed for, in the client's own words about a
  program that exited before it spoke ACP.

  A stand-in copy carries both halves of that: the copy the stand-in index
  publishes is a short launcher of its own, and one published as a copy that
  reads the directory's profile does what the real one does — refuses in a
  directory carrying such a `plugin.json`, answers normally anywhere else.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  # THE DIRECTORY'S OWN REFUSAL, on the copy that behaves as the real launcher
  # behaves. Everything olai checks happens in olai's own directory, so the
  # copy passes both checks and is held; the conversation is where the served
  # directory is met, and where it is reported.
  @fetch:opencode @scratch:chat
  Scenario: A served directory whose profile cannot be satisfied fails the conversation, not the copy
    Given the served directory carries a profile that asks for a secret
    And agent-distro publishes copy 1 of "opencode" that reads the directory's profile
    When I press the agent start pill on "kitchen"
    And I pick "opencode" in the agent menu
    # THE PERSON WHO PRESSED IS TOLD, and goes on being told: the words are the
    # client's (a program that exited before it spoke ACP), which is why this
    # asserts the LINE rather than its sentence.
    Then the start on node "kitchen" fails and keeps saying so
    # ...AND THE COPY IS THIS MACHINE'S, with the version it answered in olai's
    # own directory: `--version` and the check both ran where no profile is in
    # effect, so neither of them met this directory at all.
    When I open the plugins panel
    Then the agent downloads row lists "opencode" holding "opencode 0.0.0-fake copy 1"
    # ...AND THE ROW ASKS FOR NOTHING. A copy that answers olai is not a copy
    # with a problem, and a row filed under **Needs attention** over a
    # directory one conversation was opened in would send a person to fix the
    # wrong thing.
    And the agent downloads row asks for nothing about "opencode"
    And the page has not reloaded
    And there should be no page errors

  # THE OTHER HALF, on an ordinary copy: a served directory reaches a START and
  # nothing before it. The fold is pressed rather than waited for, because a
  # held boot draws no fold at all.
  @fetch:opencode @scratch:chat
  Scenario: A profile in the served directory is met after the copy has been checked and held
    Given the served directory carries a profile that asks for a secret
    # THE DIRECTORY'S OWN ANSWER, armed before anything is downloaded: the
    # copy's first conversation sits on the wire until this scenario says
    # when. It stands in for the one thing a real launcher does from this
    # directory that an ordinary copy does not — refuse — with the one thing
    # both can do from it: make the start wait.
    And the next agent boot will hang
    When I press the agent start pill on "kitchen"
    And I pick "opencode" in the agent menu
    # ...AND THE COPY IS ALREADY THIS MACHINE'S. It was downloaded, asked
    # `--version` and asked `initialize` — both in olai's own directory — and
    # it is held with the version it answered, while the conversation it is
    # being opened for has not started.
    When I open the plugins panel
    Then the agent downloads row lists "opencode" holding "opencode 0.0.0-fake"
    When I close the plugins panel
    # ...AND THE CONVERSATION IS STILL NOT OPEN, which is what makes the line
    # above a reading of the window rather than of the end of it.
    Then node "kitchen" has no conversation open yet
    When the agent is released
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    # The held copy is still the one that answered, and the row still says so:
    # a start that waited on the directory is not a copy that failed a check.
    When I open the plugins panel
    Then the agent downloads row lists "opencode" holding "opencode 0.0.0-fake"
    And the page has not reloaded
    And there should be no page errors
