Feature: What a person can do while an agent downloads
  A first download is the one wait this row ever makes somebody sit through, so
  what happens around it is the whole of what it feels like: the wait is drawn
  wherever the press was made — beside the outline row, and inside the
  conversation panel for somebody who is already in one — two people wanting
  the same agent at once share one download, and walking away does not throw
  the download away.

  Every scenario here is served by the harness's stand-in index
  (`@fetch:<engine>`), told to take its time over the one step a real download
  spends most of its time in, so the wait is a thing to look at rather than a
  race. How many times that index was ASKED is what tells one download from
  two.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  @fetch:opencode @scratch:chat
  Scenario: The wait is drawn in the conversation somebody is sitting in
    Given the downloads index takes its time over "opencode"
    # ALREADY TALKING TO ONE AGENT, and swapping to one this machine has to
    # fetch: the press is inside the panel, so the panel is where the wait has
    # to be — the outline row behind it is not what this person is looking at.
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I start a fresh conversation on "opencode" in the open panel
    Then the conversation panel says it is downloading the agent
    # ...AND THE SWAP LANDS ON THE COPY THAT WAS FETCHED. The version on the
    # agent line is what says so, and waiting for it is what keeps the question
    # below from being asked of the conversation this one replaced: the panel
    # was idle before the press and is idle again after it.
    When the node agent's fold is ready
    Then the agent line names the version "opencode 0.0.0-fake copy 1"
    When I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    And there should be no page errors

  # NO BACKGROUND LOOKS, because this scenario COUNTS what went to the index:
  # the suite's one-second schedule would make the start below due a look of
  # its own, which is another read and nothing to do with sharing a download.
  @fetch:opencode @no-background-looks @scratch:chat
  Scenario: Two conversations started at once share one download, and both open
    Given the downloads index takes its time over "opencode"
    When I press the agent start pill on "kitchen"
    And I pick "opencode" in the agent menu
    Then the node "kitchen" says it is downloading the agent
    # A SECOND PRESS WHILE THE FIRST IS STILL WAITING: the second conversation
    # waits on the download the first started rather than starting one of its
    # own, and both open on the copy it brought down.
    When I open the "opencode" agent on node "order"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    # ONE DOWNLOAD, said as the index itself saw it: two downloads would be two
    # reads, and both conversations would still have opened.
    And the downloads index has been asked for "opencode" 1 time
    And there should be no page errors

  @fetch:opencode @no-background-looks @scratch:chat
  Scenario: Leaving while it downloads finishes the download, and the next start opens at once
    Given the downloads index takes its time over "opencode"
    When I press the agent start pill on "kitchen"
    And I pick "opencode" in the agent menu
    Then the node "kitchen" says it is downloading the agent
    # THE PERSON GOES AWAY — the page is loaded again, which takes every
    # reading with it. The download is not a reading: it belongs to the
    # plugin, and it finishes.
    When I reload the page
    Then the download of "opencode" has finished
    # ...AND THE NEXT START TAKES THE COPY THAT ARRIVED. Nothing is fetched a
    # second time, which is what the single index read says.
    When I open the "opencode" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    And the downloads index has been asked for "opencode" 1 time
    And there should be no page errors
