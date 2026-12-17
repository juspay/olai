@scratch:now-plugin
Feature: Now says what is in motion and what is quietly waiting
  In motion lists each chat that is working, waking or waiting on you, with its
  engine mark, its name, what it is doing in the Chats list's words, and the
  last thing its agent said on one line. Idle chats and the page's own chat
  are not in motion. A chat waiting on you is a link to its page, and nothing on Now takes
  an answer. Quiet counts lists each list's waiting count, the Inbox's count,
  and the chats asleep with how many are unread; a zero count is not drawn.

  Background:
    Given the row "alcove" is due today in "house.olai"

  Scenario: In motion lists each chat in motion with its mark, name and standing
    Given the harness keeps distinct sessions on disk
    And I open the app
    When I open another browser tab
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent is working
    When I use the original browser tab
    And I open the outline "house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "alcove"
    And the node agent's fold is ready
    And I ask the agent "hello"
    Then the agent is idle
    When I open the address "/"
    Then the Now page is drawn
    And In motion is drawn
    And In motion's chats are "kitchen"
    And the In motion row "kitchen" has the mark "claude"
    And the In motion row "kitchen" says "kitchen"
    And the In motion row "kitchen" stands "Working"
    And the In motion row "kitchen" is not a link
    And there should be no page errors

  Scenario: A chat waiting on you is a link to its page, and nothing on Now takes an answer
    Given the harness keeps distinct sessions on disk
    And I open the app
    When I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "ask later"
    And I close the agent fold
    And the agent is released
    Then the agent "kitchen" stands "needs-you"
    When I open the address "/"
    Then the Now page is drawn
    And In motion is drawn
    And In motion's chats are "kitchen"
    And the In motion row "kitchen" stands "Needs you"
    And the In motion row "kitchen" is a link to "/chat/kitchen"
    And Now takes no answer
    When I press the In motion row "kitchen"
    Then the address is "/chat/kitchen"
    And there should be no page errors

  Scenario: With no chat in motion In motion is not drawn
    When I open the app
    Then the Now page is drawn
    And In motion is not drawn

  Scenario: Now's own chat is not listed in motion
    Given the harness keeps distinct sessions on disk
    And the agent answers Now with "one-list"
    And I open the app
    When I pick "Claude Code" to update Now
    Then the Now chat is on the page
    When I open another browser tab
    And I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent is working
    When I use the original browser tab
    Then the Now page is drawn
    And In motion is drawn
    And In motion's chats are "kitchen"
    And there should be no page errors

  @node-idle-fast
  Scenario: Quiet counts holds the Inbox count and the asleep chats with their unread
    Given the harness keeps distinct sessions on disk
    And I open the app
    When I capture "buy the handles" from a terminal
    Then Quiet counts' line "inbox" reads "1 captured lines in the Inbox"
    When I open the outline "house.olai"
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I ask the agent "hold"
    And I close the agent fold
    And the agent is released
    When I open the address "/"
    Then the Now page is drawn
    And Quiet counts' line "chats" says "chats asleep, 1 unread"
    And there should be no page errors

  Scenario: Quiet counts keeps each list's waiting count and draws no zero
    Given the agent answers Now with "worktop-only"
    And I open the app
    When I pick "Claude Code" to update Now
    Then Now shows the widgets "list"
    When I open another browser tab
    And I go to the plugin "bin-day"
    Then the plugin page is "review"
    When I press the plugin page verb
    Then the plugin page is "on"
    When I use the original browser tab
    Then Now's frame counts "Bin day: 2 new" under "Quiet counts"
    And Quiet counts has no line "inbox"
    And Quiet counts has no line "chats"
    And there should be no page errors

  Scenario: With chat off there is no In motion and no chat count, and with capture off no Inbox count
    Given the harness keeps distinct sessions on disk
    And I open the app
    When I capture "buy the handles" from a terminal
    And I open another browser tab
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "hold"
    Then the agent is working
    When I use the original browser tab
    And I open the address "/"
    Then In motion is drawn
    And Quiet counts' line "inbox" reads "1 captured lines in the Inbox"
    When I open the plugins panel
    And I switch the plugin "capture" off
    And I close the plugins panel
    Then Quiet counts has no line "inbox"
    When I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    Then In motion is not drawn
    And Quiet counts has no line "chats"
    And there should be no page errors
