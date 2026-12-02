Feature: A copy that downloads and then does not answer
  A download can succeed and still leave a person without an agent: the store
  path arrives, the program prints its version, and the engine inside it will
  not answer the handshake a conversation needs. That is the one failure only a
  DOWNLOADED copy can have, and what olai does about it depends on whether this
  machine already had a copy that works.

  With nothing held, the start says what happened and the machine holds
  nothing: a copy that did not answer is not an agent this machine has, and the
  row stays one a person can pick again. With a copy already serving, the old
  one goes on serving and the Plugins row is where the refusal is filed, under
  **Needs attention** — nobody's conversation is interrupted by news about a
  copy they are not running.

  The index here is the harness's own stand-in (`@fetch:<engine>`), publishing
  store paths this machine already holds; a copy published as one that does not
  answer prints its version and refuses `initialize`, which is exactly the
  shape of the failure this feature is about.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  @fetch:opencode @scratch:chat
  Scenario: The first copy does not answer: the reason stays, and nothing is held
    Given agent-distro publishes copy 1 of "opencode" that does not answer
    When I press the agent start pill on "kitchen"
    And I pick "opencode" in the agent menu
    # WHICH COPY, AND WHAT IT DID — the version the copy itself printed, so a
    # person reading this can tell which copy they are being told about, and
    # the engine's own complaint after it.
    Then the start on node "kitchen" fails, saying "opencode 0.0.0-fake copy 1"
    And the start on node "kitchen" fails, saying "did not answer"
    # NOTHING IS HELD: this machine was not given an agent, so it has none —
    # a copy that will not answer must never become the copy that is kept.
    And this machine holds no "opencode"
    # ...AND THE ROW IS STILL A ROW. Upstream publishes a copy that works and
    # the same press works, with nothing to undo in between.
    When I press the agent start pill on "order"
    Then the agent menu row for "opencode" stands "to-fetch"
    When I press "Escape"
    And agent-distro publishes copy 2 of "opencode"
    And I open the "opencode" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 2"
    And there should be no page errors

  # NO BACKGROUND LOOKS: the look this scenario is about is the one a person
  # presses, and the suite's one-second schedule would have the start below
  # look again — whose outcome would then be the last word on this row rather
  # than the refusal. On a real machine (a daily schedule) the refusal stands
  # the same way.
  @fetch:opencode @no-background-looks @scratch:chat
  Scenario: A newer copy does not answer: the old one keeps serving, and the Plugins row says so
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    # UPSTREAM PUBLISHES A COPY THAT WILL NOT ANSWER, and the look brings it
    # down: a look checks that a copy RUNS (its `--version`), and whether the
    # engine answers on it is the next conversation's question.
    When agent-distro publishes copy 2 of "opencode" that does not answer
    And I open the plugins panel
    And I press Look now for "opencode"
    Then the agent downloads row says a newer "opencode" was downloaded
    # THE NEXT START IS WHERE IT IS FOUND OUT, and what that start opens on is
    # the copy that works: the person who pressed it gets a conversation, not
    # an error about a copy they never asked for.
    When I close the plugins panel
    And I open the "opencode" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    # ...AND THE REFUSAL IS FILED WHERE A PERSON LOOKS FOR SOMETHING TO DO
    # about it, with the engine's own words in it.
    When I open the plugins panel
    Then the agent downloads row says the newer "opencode" did not answer
    And the agent downloads row is under "Needs attention"
    And there should be no page errors
