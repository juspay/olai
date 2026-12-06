Feature: A plugin change keeps the page and says what it is doing
  Switching a plugin on or off changes which plugins the page runs. The page
  under the reader stays as it was: the rows of a long conversation or a long
  outline are the same elements after the switch as before it, and the
  connection is not dropped for a change that does not need a new one.

  While the page changes its plugins a card says so — "Updating plugins…" —
  and keys and clicks wait until it is done. A key, a press or typing that
  arrives meanwhile is not taken, and the card says that too, so a person can
  see why. Nothing is held back and replayed later.

  The connection and the cards are watched from before the switch, because a
  switch ends on a live connection with no card up whatever happened during
  it.

  @shipped-build @agent-stored @scratch:chat
  Scenario: Switching tabs keeps every row of a long conversation and the connection
    Given I open the outline "house.olai"
    And node "kitchen" in "house.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    And I arm a conversation of 300 answers on the next stored conversation
    And I open the fold history
    And I open the past session "an older conversation"
    Then the opened conversation carries the title "an older conversation"
    And the conversation holds more than 600 rows, drawn or behind Earlier messages
    When I open every earlier message
    Then the transcript holds more than 600 rows
    When I mark every element of the "conversation"
    And I watch the connection and the cards
    And I open the plugins panel
    And I switch the plugin "tabs" off
    Then the "conversation" kept every element it had
    And the connection never left "live"
    And the "Updating plugins…" card went up once
    And the offline overlay never appeared
    And no modal dialog opened
    When I switch the plugin "tabs" on
    Then the "conversation" kept every element it had

  @shipped-build @agent-stored @scratch:chat
  Scenario: Switching tabs keeps the rows a long conversation draws as it opens
    Given I open the outline "house.olai"
    And node "kitchen" in "house.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    And I arm a conversation of 300 answers on the next stored conversation
    And I open the fold history
    And I open the past session "an older conversation"
    Then the opened conversation carries the title "an older conversation"
    And the conversation holds more than 600 rows, drawn or behind Earlier messages
    When I mark every element of the "conversation"
    And I watch the connection and the cards
    And I open the plugins panel
    And I switch the plugin "tabs" off
    Then the "conversation" kept every element it had
    And the connection never left "live"
    And the "Updating plugins…" card went up once
    And the offline overlay never appeared
    And no modal dialog opened

  @shipped-build @agent-stored @scratch:chat
  Scenario: Switching a plugin with a surface keeps the rows and the keyboard
    # git serves a surface of its own, so its switch replaces the connection
    # rather than keeping it. The rows stay, the card says what is happening,
    # and the switch that was pressed has the keyboard when it is over.
    Given I open the outline "house.olai"
    And node "kitchen" in "house.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    And I arm a conversation of 300 answers on the next stored conversation
    And I open the fold history
    And I open the past session "an older conversation"
    Then the opened conversation carries the title "an older conversation"
    And the conversation holds more than 600 rows, drawn or behind Earlier messages
    When I open every earlier message
    Then the transcript holds more than 600 rows
    When I mark every element of the "conversation"
    And I watch the connection and the cards
    And I open the plugins panel
    And I switch the plugin "git" off
    Then the "conversation" kept every element it had
    And the "Updating plugins…" card went up once
    And the offline overlay never appeared
    And no modal dialog opened
    And the switch of the plugin "git" has the keyboard

  @shipped-build @agent-stored @scratch:chat
  Scenario: Switching a plugin that owns a file type keeps every row
    # csv claims a suffix, so its switch changes which files are what kind.
    # No answer here names a csv file: every row asks about kinds, and none of
    # their answers moved.
    Given I open the outline "house.olai"
    And node "kitchen" in "house.olai" is tied to the stored "claude" conversation "the last conversation"
    When I press the agent "kitchen"
    And the node agent's fold is ready
    And I arm a conversation of 700 answers on the next stored conversation
    And I open the fold history
    And I open the past session "an older conversation"
    Then the opened conversation carries the title "an older conversation"
    And the conversation holds more than 1400 rows, drawn or behind Earlier messages
    When I open every earlier message
    Then the transcript holds more than 1400 rows
    When I mark every element of the "conversation"
    And I open the plugins panel
    And I switch the plugin "csv" off
    Then the "conversation" kept every element it had

  @shipped-build @scratch:reader
  Scenario: A key, a press and typing while the plugins change are not taken, and the card says so
    # The change is held open by holding the approved plugin's browser half,
    # which this tab asks for and waits on. It is approved from another tab,
    # so this one is left as the person had it: the outline open, the caret
    # in a title.
    Given I open the outline "book.olai"
    And the browser half of the plugin "reader" is held up
    When I put the caret in the title of node "s1"
    And I watch the connection and the cards
    And I open another browser tab
    And I approve the plugin "reader"
    And I use the original browser tab
    And the page has asked for the browser half of the plugin "reader"
    Then the plugin card is up, reading "Updating plugins…" over "Keys and clicks wait until this is done."
    When I press "ControlOrMeta+Shift+y" under the plugin card
    And I press "ControlOrMeta+k" under the plugin card
    And I press the sidebar file "vocabulary.olai" under the plugin card
    And I type "zz" under the plugin card
    Then the plugin card reads "That was not taken. Do it again when this closes."
    And the open file is "book.olai"
    And the command palette is closed
    And the title of node "s1" still reads "Phileas Fogg"
    When the browser half of the plugin "reader" arrives
    Then the plugin card goes down
    And the offline overlay never appeared
    And no modal dialog opened
    When I click sidebar file "book.olai"
    And I press "ControlOrMeta+Shift+y"
    Then the open file is "vocabulary.olai"

  @shipped-build @scratch:chat
  Scenario: Switching tabs keeps every row of a long outline
    Given the outline "long.olai" holds 300 rows, each title carrying a mark
    And I open the outline "long.olai"
    Then the outline draws 300 rows
    When I mark every element of the "outline"
    And I open the plugins panel
    And I switch the plugin "tabs" off
    Then the "outline" kept every element it had
    When I switch the plugin "tabs" on
    Then the "outline" kept every element it had

  @shipped-build @scratch:chat
  Scenario: A pane opened beside a long outline keeps every row of it
    Given the outline "long.olai" holds 300 rows, each title carrying a mark
    And I open the outline "long.olai"
    Then the outline draws 300 rows
    When I mark every element of the "outline"
    And I alt-click the outline "yard.olai"
    Then the "outline" kept every element it had
