Feature: A downloaded agent, seen from the conversation it is for
  An agent olai fetches is downloaded the first time somebody wants it, and the
  waiting is drawn where they pressed. What this row promises about such an
  agent is two things the fetcher cannot promise on its own, because both are
  about the panel: the wait blocks nothing else in the conversation it belongs
  to, so a person who changes their mind during one is served at once; and
  EVERY start of a downloaded program goes through one door — a conversation's,
  and the one-off question of what the agent has stored here — so that the copy
  anything runs is one this build has checked and holds while it runs.

  Served by the stand-in index of agent-distro's own (`@fetch:<engine>`),
  publishing store paths this machine already holds, so nothing reaches the
  network and the copy a conversation runs says WHICH copy it is when it is
  asked `which copy`.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  # THE DEFECT THIS IS WRITTEN FROM: the wait blocked the conversation it was
  # for. Chat's own permits were taken before the download rather than after
  # it, the node's seat took its own across the whole start, and the agent
  # line's *Fresh start* was disabled for the life of the request — so a person
  # who picked an agent olai had to fetch could not pick another until the
  # fetch was over, which is the one thing a person does when they realise they
  # are waiting.
  @claude @omp @fetch:opencode @scratch:chat
  Scenario: While one agent downloads, picking another in the same conversation starts it at once
    Given the downloads index takes a long time over "opencode"
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I start a fresh session with the "opencode" agent
    Then the chat panel says it is downloading "OpenCode"
    # ...AND THE PERSON CHANGES THEIR MIND, in this same conversation, while
    # that download is still going. THE TIME IS THE CLAIM: the download is
    # arranged to take far longer than this may, so an open that waited for it
    # could not have come back in seconds (`downloaded_agent_steps.ts`).
    When I pick the "omp" agent in this conversation and it opens at once
    Then the node agent's fold is ready
    And the chat input takes typing
    And I ask the agent "hello"
    # ...AND THE LATER PICK STAYS PICKED: the first press is still in flight,
    # and when its download lands it gives its copy back and opens nothing.
    Then once every start on this conversation has ended, it is still on "omp"
    And the page has not reloaded
    And there should be no page errors

  # THE DEFECT THIS IS WRITTEN FROM: a listing started the row as the ROSTER
  # had it, which is whatever copy was held when the table was last read —
  # never checked by this build after an upgrade, and leased by nobody while it
  # ran.
  @claude @fetch:opencode @agent-stored @scratch:chat
  Scenario: What a downloaded agent has stored is asked of a copy the door handed out
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    # NOTHING OF OPENCODE'S RUNS AFTER THIS, so the question "what has it stored
    # here" costs a process of its own. The baseline is taken while it is still
    # running, before the sleep's own session revision asks the door.
    When what this serve has made sure of "opencode" is counted
    When I open the Chats menu of "kitchen"
    And I choose "Put to sleep" from the Chats menu
    Then the agent "kitchen" stands "asleep"
    And I open the outline "house.olai"
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    And I open the fold history
    Then the downloaded "opencode" was made sure of again before it was listed from
    And there should be no page errors
