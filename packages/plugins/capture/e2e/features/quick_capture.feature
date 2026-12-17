@scratch:good @share-scratch
Feature: A line captured from a terminal arrives on the page
  `olai surface capture add` is the door now. It speaks MCP over HTTP to the `/mcp`
  the server already serves — the same protocol, the same path and the same
  admission rule as any bridged agent — and sends the same `capture` verb an
  agent sends. There is no second face and nothing was widened for it. The
  bespoke `POST /capture` it replaced is gone.

  Every step below names this scenario's own server — with `--url`, or with
  `$OLAI_SURFACE_URL`, which a write accepts as a named address too — and the
  spawn also carries a dead `$OLAI_SURFACE_URL` otherwise: a test must never
  fall through to the olai installed on the machine running it.

  What the verb itself promises is asserted where it lives: which file a capture
  lands in, what it refuses, what the record holds (`@olai/format`'s
  `inbox.test.ts` for the composition, `@olai/server`'s `mcp/tools.test.ts` for
  the tool end to end). Nothing here re-asserts those.

  What is asserted HERE is the half only this chain can answer: a line typed in
  a terminal reaches the page somebody already has open, the terminal is told
  where it went in words a person can act on, and the CLI can read back what it
  wrote.

  Captures arrive DATED, which is the point of that half — the reader was not
  looking at the inbox when it was sent, so the day's journal is where it gets
  noticed.

  `@scratch:` because a capture writes the directory it is served, and mints
  `_olai/Inbox.olai` in it — and `@share-scratch` because the restore between
  scenarios REMOVES a file the fixture does not have, which is exactly what a
  minted inbox is. So the whole feature costs one server rather than four, and
  the first line of every scenario ("no Inbox") is what proves the restore took.

  Scenario: A capture from a terminal reaches the page somebody already has open
    # Nothing is reloaded and nothing is pressed: the line is typed somewhere
    # else and the sidebar follows the disk like any other write.
    Given I open the outline "house.olai"
    And the sidebar offers no Inbox
    When I capture "look into the new cabinets" from a terminal
    Then the sidebar offers the Inbox
    And the Inbox wears a count of 1
    And there should be no page errors

  Scenario: A capture with the address in the variable, and no flag
    # The variable names the olai for a write as it does for a read: a person
    # who exported it named the server they meant.
    Given I open the outline "house.olai"
    When I capture "measure the sill" from a terminal with the address from the variable
    Then the sidebar offers the Inbox
    And the Inbox wears a count of 1
    And there should be no page errors

  Scenario: …and the terminal is told which vault it landed in, and where
    # The ops layer's answer is nine fields of which none is a thing a person
    # can open. What a terminal gets instead is one line: the directory that
    # took the write, and the address of the row it made — which is the half
    # that was missing when a capture went to the wrong vault and looked
    # exactly like one that had not.
    Given I open the outline "house.olai"
    When I capture "buy the handles" from a terminal
    Then the terminal was told it captured into the served directory
    And the terminal was given a link to the row
    And there should be no page errors

  Scenario: …and `--json` gives the whole answer instead, for a script
    # The flag decides, and nothing about what stdout is attached to does. Both
    # of these run with stdout on a pipe, so a rule that read the descriptor
    # would give the same answer twice and prove nothing.
    Given I open the outline "house.olai"
    When I capture "sand the shelf" from a terminal, asking for JSON
    Then the terminal was given the whole record, naming the vault
    And there should be no page errors

  Scenario: …and the terminal can read back what it just wrote
    # The other half of a client: `olai surface get outlines <path>` reads the
    # same collection an agent reads, through the same door the write went out
    # on — so one binary both wrote and saw it, with no browser involved.
    Given I open the outline "house.olai"
    When I capture "fit the hinges" from a terminal
    Then reading "_olai/Inbox.olai" from a terminal shows "fit the hinges"
    And there should be no page errors

  Scenario: …and lands on today, because nobody was looking at the inbox
    Given I open today
    # …asking for JSON, because this one needs the ID it answered with: the
    # reader never chose one, so the row can only be found by the name the verb
    # handed back.
    When I capture "call the electrician" from a terminal, asking for JSON
    Then what was captured is on today
    And there should be no page errors

  Scenario: A capture cannot say who made it
    # `captured-by` is written from the identity the door has, and a capture has
    # no field to put one in — so there is no flag to forge with, which is a
    # stronger arrangement than the refusal it replaced.
    Given I open the outline "house.olai"
    Then capturing while claiming "captured-by" is not something this door takes
    And the sidebar offers no Inbox
    And there should be no page errors

  @own-scratch
  Scenario: Text matching nothing offers one capture row under Capture
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "buy the walnut stain" into the palette
    Then the palette rows are "prefix-+"
    And the palette sections are "Capture"
    And the palette offers "Capture to the Inbox: buy the walnut stain"
    And the palette has answered its search
    When I press "Enter"
    Then "_olai/Inbox.olai" holds exactly 1 node titled "buy the walnut stain"
    And the palette remarks "Captured “buy the walnut stain” to _olai/Inbox.olai"
    And the command palette is open
    When I close the palette
    And I press "ControlOrMeta+z"
    Then "_olai/Inbox.olai" no longer holds a node titled "buy the walnut stain"
    And there should be no page errors

  @own-scratch
  Scenario: Typing a word that matches capture's own row draws only the typed row
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "capture" into the palette
    Then the palette rows are "prefix-+"
    And the palette sections are "Capture"
    And the palette offers "Capture to the Inbox: capture"
    And there should be no page errors

  @own-scratch
  Scenario: With matching rows the capture row is last, and Enter on it captures
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "hinges" into the palette
    Then the palette lists the node "pick the hinges"
    And the last palette row is "Capture to the Inbox: hinges"
    And the palette draws "Capture to the Inbox: hinges" under "Capture"
    When I move the palette cursor to "Capture to the Inbox: hinges"
    And I press "Enter"
    Then "_olai/Inbox.olai" holds exactly 1 node titled "hinges"
    And the palette remarks "Captured “hinges” to _olai/Inbox.olai"
    And there should be no page errors

  @own-scratch
  Scenario: Enter before the search answers captures nothing
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    And the answers to this tab's search requests are held
    When I press the palette shortcut
    And I type "buy the walnut stain" into the palette
    And the tab's search question is in flight
    And I press "Enter"
    Then "_olai/Inbox.olai" holds no node titled "buy the walnut stain"
    When the held search answers reach the page
    And I press "Enter"
    Then "_olai/Inbox.olai" holds exactly 1 node titled "buy the walnut stain"
    And there should be no page errors

  @own-scratch
  Scenario: Inside a level, and with a prefix typed, the capture row is not offered
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "New outline" into the palette
    And I press "Enter" in the palette
    And I type "buy the walnut stain" into the palette
    Then the palette path is "new-outline"
    And the palette does not offer "Capture to the Inbox: buy the walnut stain"
    When I press "Escape"
    And I press the palette shortcut
    And I type "+ buy the walnut stain" into the palette
    Then the palette does not offer "Capture to the Inbox"
    And there should be no page errors

  @own-scratch
  Scenario: While a question is asked the capture row is not offered
    Given I open the node "install"
    When I press the palette shortcut
    And I choose "Move to Trash" from the palette
    And I click the palette box
    And I type "buy the walnut stain" into the palette
    Then the palette does not offer "Capture to the Inbox: buy the walnut stain"
    And the palette asks "Move “install the cabinets” and the 3 rows under it to Trash? You can put them back from Trash."
    And there should be no page errors

  @own-scratch
  Scenario: A two-letter line captures on Enter
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "zz" into the palette
    And I press "Enter"
    Then "_olai/Inbox.olai" holds exactly 1 node titled "zz"
    And there should be no page errors

  @own-scratch @rows-off:search
  Scenario: With the search plugin off a two-letter line still captures on Enter
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "qq" into the palette
    And I press "Enter"
    Then "_olai/Inbox.olai" holds exactly 1 node titled "qq"
    And there should be no page errors

  @own-scratch
  Scenario: The capture row waits for the search and names the latest line
    Given incoming updates to this browser tab can be held
    And I open the outline "house.olai"
    And the answers to this tab's search requests are held
    When I press the palette shortcut
    And I type "buy the walnut stain" into the palette
    And the tab's search question is in flight
    Then the palette does not offer "Capture to the Inbox: buy the walnut stain"
    When the held search answers reach the page
    Then the palette rows are "prefix-+"
    And the palette offers "Capture to the Inbox: buy the walnut stain"
    And there should be no page errors
