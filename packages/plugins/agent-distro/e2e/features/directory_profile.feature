Feature: The directory a downloaded copy is started in
  A downloaded agent is never started nowhere. The copy's `--version` runs in
  the directory olai itself was started in, and the engine's own check — the
  last thing a copy passes before a conversation opens — runs in the SERVED
  directory, so whatever that directory tells a launcher is told at the moment
  olai is deciding whether the copy works.

  agent-distro's real launchers read it: a `plugin.json` up to the git root is
  the profile in effect, and a `secret` variable of its `env` that nothing has
  exported is prompted for. olai spawns over pipes, so there is no terminal to
  prompt on and the launcher stops before the harness starts. Measured against
  the real published launchers, that refusal is the DIRECTORY's and olai files
  it as the COPY's:

    `/nix/store/…-opencode/bin/opencode --version` exited 1: agent-distro: error:
    cannot prompt for OLAI_MEASURE_KEY (stdin is not a terminal).

    opencode 2.4.2 did not answer: it exited (1) before answering `initialize`:
    agent-distro: error: cannot prompt for OLAI_MEASURE_KEY (stdin is not a terminal).

  A stand-in copy can be told to refuse the check (`…that does not answer`,
  which `a_copy_that_does_not_answer.feature` is about), but that refusal
  rides on the COPY: the stand-ins are scripted fakes with no launcher and no
  profile, and none of them reads a `plugin.json`, so a refusal that is the
  DIRECTORY's cannot be produced here at all. The file the first step writes
  changes nothing for them — which this scenario asserts rather than assumes.
  What it does assert about the product is the half the fakes reach, and the
  half that decides which of the two sentences above a person ever reads: the
  check asks `initialize` and nothing else, so what the served directory does
  to a conversation is met only after the copy has been checked and held, with
  nothing filed against the copy. Measured on the real launchers, that is
  exactly how Pi and Codex behave in such a directory — their adapters answer
  `initialize` themselves, the copy is held, and the directory's refusal
  surfaces later, as the agent's own.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  @fetch:opencode @scratch:chat
  Scenario: A profile in the served directory is met after the copy has been checked and held
    Given the served directory carries a profile that asks for a secret
    # THE DIRECTORY'S OWN ANSWER, armed before anything is downloaded: the
    # copy's first conversation sits on the wire until this scenario says
    # when. It stands in for the one thing a real launcher does from this
    # directory and a fake cannot — refuse — with the one thing both can do
    # from it: make the start wait.
    And the next agent boot will hang
    When I press the agent start pill on "kitchen"
    And I pick "opencode" in the agent menu
    # ...AND THE COPY IS ALREADY THIS MACHINE'S. It was downloaded, asked
    # `--version` and asked `initialize`, and it is held with the version it
    # answered — while the conversation it is being opened for has not
    # started. Nothing about the directory reached the check. The pick is
    # pressed rather than the fold opened, because a fold a held boot never
    # draws is not something to wait for here.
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
