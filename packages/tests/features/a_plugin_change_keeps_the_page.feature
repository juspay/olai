Feature: A plugin change keeps the page and says what it is doing
  Switching a plugin on or off changes which plugins the page runs. The page
  under the reader stays as it was: the rows of a long conversation or a long
  outline are the same elements after the switch as before it, and the
  connection is not dropped for a change that does not need a new one.

  While the page changes its plugins a card says so — "Updating plugins…" —
  and keys and clicks wait until it is done. A key, a press or typing that
  arrives meanwhile is not taken, and the card says that too, so a person can
  see why. Nothing is held back and replayed later.

  A settings edit a plugin follows while it runs is a change too: it changes
  what the plugin does next without starting it again, so the page that stands
  on it is the same page.

  The connection and the cards are watched from before the switch, because a
  switch ends on a live connection with no card up whatever happened during
  it.

  @shipped-build @agent-stored @scratch:chat
  Scenario: Switching a plugin keeps every row of a long conversation and the connection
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
    And I switch the plugin "search" off
    Then the "conversation" kept every element it had
    And the connection never left "live"
    And the "Updating plugins…" card went up once
    And the offline overlay never appeared
    And no modal dialog opened
    When I switch the plugin "search" on
    Then the "conversation" kept every element it had

  @shipped-build @agent-stored @scratch:chat
  Scenario: Switching a plugin keeps the rows a long conversation draws as it opens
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
    And I switch the plugin "search" off
    Then the "conversation" kept every element it had
    And the connection never left "live"
    And the "Updating plugins…" card went up once
    And the offline overlay never appeared
    And no modal dialog opened

  @shipped-build @agent-stored @scratch:chat
  Scenario: Switching a plugin with a surface keeps the rows and the keyboard
    # git serves a surface of its own, so its switch replaces the socket under
    # the connection rather than keeping it. The rows stay, the card says what
    # is happening, and the switch that was pressed has the keyboard when it is
    # over.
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
    And the connection never read "reconnecting"
    And the offline overlay never appeared
    And no modal dialog opened
    And the switch of the plugin "git" has the keyboard

  @shipped-build @scratch:chat
  Scenario: Switching a plugin that owns a file type keeps every row of a long outline
    # csv claims a suffix, so its switch changes which files are what kind.
    # Every title here is drawn through the renderer and asks the file-kinds
    # table about the files it names; none names a csv file, so no answer
    # moved and no title is worked out again.
    Given the outline "long.olai" holds 2000 rows, each title carrying a mark
    And I open the outline "long.olai"
    Then the outline draws 2000 rows
    When I mark every element of the "outline"
    And I open the plugins panel
    And I switch the plugin "csv" off
    Then the "outline" kept every element it had

  @shipped-build @agent-stored @scratch:chat
  Scenario: Switching a plugin keeps every row of a node's own long conversation
    # The conversation whose address is the node, not a past session picked
    # from its history: what the node's fold draws as it opens.
    Given I open the outline "house.olai"
    And node "kitchen" in "house.olai" is tied to the stored "claude" conversation "an older conversation"
    And I arm a conversation of 300 answers on the next stored conversation
    When I press the agent "kitchen"
    And the node agent's fold is ready
    Then the conversation holds more than 600 rows, drawn or behind Earlier messages
    When I open every earlier message
    Then the transcript holds more than 600 rows
    When I mark every element of the "conversation"
    And I watch the connection and the cards
    And I open the plugins panel
    And I switch the plugin "search" off
    Then the "conversation" kept every element it had
    And the connection never left "live"
    And the "Updating plugins…" card went up once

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
  Scenario: Switching a plugin keeps every row of a long outline
    Given the outline "long.olai" holds 300 rows, each title carrying a mark
    And I open the outline "long.olai"
    Then the outline draws 300 rows
    When I mark every element of the "outline"
    And I open the plugins panel
    And I switch the plugin "search" off
    Then the "outline" kept every element it had
    When I switch the plugin "search" on
    Then the "outline" kept every element it had

  @shipped-build @scratch:chat
  Scenario: A pane opened beside a long outline keeps every row of it
    Given the outline "long.olai" holds 300 rows, each title carrying a mark
    And I open the outline "long.olai"
    Then the outline draws 300 rows
    When I mark every element of the "outline"
    And I alt-click the outline "yard.olai"
    Then the "outline" kept every element it had

  @shipped-build @scratch:reader
  Scenario: A key released, or a modifier alone, under the card is not called lost
    # Only input that BEGINS under the card was not taken. A key that went
    # down before the change and comes up under the card, and Shift pressed
    # alone, are stopped too, but nothing was lost by them.
    Given I open the outline "book.olai"
    And the browser half of the plugin "reader" is held up
    When I put the caret in the title of node "s1"
    And I hold down "ArrowRight"
    And I watch the connection and the cards
    And I open another browser tab
    And I approve the plugin "reader"
    And I use the original browser tab
    And the page has asked for the browser half of the plugin "reader"
    Then the plugin card is up, reading "Updating plugins…" over "Keys and clicks wait until this is done."
    When I let go of "ArrowRight" under the plugin card
    And I press "Shift" under the plugin card
    And the browser half of the plugin "reader" arrives
    Then the plugin card goes down
    And the plugin card said "That was not taken. Do it again when this closes." 0 times

  @shipped-build @scratch:reader
  Scenario: Under the card, the browser's own keys keep their default, and the page's do not
    # A function key and an Alt chord are the browser's (reload, back): the
    # card stops them reaching the page but leaves the browser its default. A
    # plain key is the page's, and its default is cancelled too.
    Given I open the outline "book.olai"
    And the browser half of the plugin "reader" is held up
    When I open another browser tab
    And I approve the plugin "reader"
    And I use the original browser tab
    And the page has asked for the browser half of the plugin "reader"
    Then the plugin card is up, reading "Updating plugins…" over "Keys and clicks wait until this is done."
    When I watch which keys keep the browser's default
    And I press "F5" under the plugin card
    And I press "Alt+ArrowLeft" under the plugin card
    And I press "a" under the plugin card
    Then the keys that kept the browser's default were "F5, Alt+ArrowLeft", and "a" did not

  @shipped-build @scratch:reader
  Scenario: A server replaced during a change is the outage card's, and its Reload can be pressed
    # The change waits on the server; the server is replaced meanwhile. The
    # outage card says so and offers a reload, and the plugin card steps down
    # for it rather than stopping the press.
    Given I open the outline "book.olai"
    And the browser half of the plugin "reader" is held up
    And I count the page's loads
    When I open another browser tab
    And I approve the plugin "reader"
    And I use the original browser tab
    And the page has asked for the browser half of the plugin "reader"
    Then the plugin card is up, reading "Updating plugins…" over "Keys and clicks wait until this is done."
    When the server stops
    And the server starts again on the same port
    Then the connection is "retired"
    And the overlay offers a reload
    When I reload from the overlay
    Then the page loaded 1 time

  @shipped-build @agent-stored @scratch:chat
  Scenario: A vault settings edit keeps every row of a long conversation
    # The vault follows its `format` while it runs, so the edit does not take
    # the store, the gate or the file-kinds table every other row stands on.
    # A conversation on screen is the page that would otherwise be built again.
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
    And I expand the plugin "vault"
    And I type "markdown" into "vault" setting "format"
    And I press "Enter" in "vault" setting "format"
    Then the plugins panel shows "vault" configured "format" as "markdown"
    And file "_olai/Settings.olai" has namespace "vault" setting "format" as "markdown"
    And the "conversation" kept every element it had
    And the connection never left "live"
    And no member of this page has gone silent
    When I rewrite "reapply-probe.olai" as:
      """
      {"id":"reapply-probe","ord":"a0","title":"the running vault still publishes"}
      """
    Then the outline list links to "reapply-probe.olai"
