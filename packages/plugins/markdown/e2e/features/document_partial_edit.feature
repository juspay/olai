@share-scratch
Feature: An agent changes one passage of a document
  `markdown_edit` replaces one exact passage of a document and leaves every
  other byte alone. It is the same write `markdown_write` makes — one rename,
  read back, on every open page — without the agent sending the document back.
  A read answers the document's `version`, a short stamp of its text, and a
  write at that version is refused if the file changed since. A read can also
  be asked for less: the version alone, or the text without who links to it.

  @scratch:good
  Scenario: An agent changes one passage and the open page follows
    Given I open the document "finishes.md"
    And I mark the page
    And a terminal agent is connected to the served directory
    And I remember the served bytes of "finishes.md"
    When the terminal agent calls "markdown_edit" with:
      """
      {"file":"finishes.md","old":"- Doors: **matte**, not gloss.","new":"- Doors: **satin**, not gloss."}
      """
    Then the document renders bold text "satin"
    And the served bytes of "finishes.md" are the remembered ones with "- Doors: **matte**, not gloss." replaced by "- Doors: **satin**, not gloss."
    # The page drew the new words, and the old ones are gone from it.
    And the document does not draw the text "matte, not gloss"
    And the page has not reloaded
    And there should be no page errors

  @scratch:good
  Scenario: A passage that is not there is refused, and nothing is written
    Given I open the document "finishes.md"
    And a terminal agent is connected to the served directory
    And I remember the served bytes of "finishes.md"
    When the terminal agent tries "markdown_edit" with:
      """
      {"file":"finishes.md","old":"- Doors: **gloss**","new":"- Doors: **satin**"}
      """
    Then the terminal refusal says "`old` is not in `finishes.md` as given, so nothing was written"
    And the terminal refusal says "whitespace and line breaks included"
    And the served bytes of "finishes.md" are unchanged
    And the document renders bold text "matte"
    And there should be no page errors

  # `matte` is in the doors line and in the code block below it, so which one
  # is meant is not decided — the agent is told how many, and `all` says both.
  @scratch:good
  Scenario: A passage that is there twice is refused with the count, and all replaces both
    Given I open the document "finishes.md"
    And a terminal agent is connected to the served directory
    And I remember the served bytes of "finishes.md"
    When the terminal agent tries "markdown_edit" with:
      """
      {"file":"finishes.md","old":"matte","new":"satin"}
      """
    Then the terminal refusal says "`old` is in `finishes.md` 2 times"
    And the terminal refusal says "`all: true`"
    And the served bytes of "finishes.md" are unchanged
    When the terminal agent calls "markdown_edit" with:
      """
      {"file":"finishes.md","old":"matte","new":"satin","all":true}
      """
    Then the document renders bold text "satin"
    And the served bytes of "finishes.md" are the remembered ones with "matte" replaced by "satin"
    And there should be no page errors

  @scratch:good
  Scenario: An edit at a stale version is refused after a person changes the file on disk
    Given I open the document "finishes.md"
    And a terminal agent is connected to the served directory
    When the terminal agent reads the version of "finishes.md"
    And I rewrite "finishes.md" as:
      """
      # Finishes

      - Doors: **oiled** now, after all.
      """
    Then the document renders bold text "oiled"
    When I remember the served bytes of "finishes.md"
    And the terminal agent tries "markdown_edit" at the version it last read, with:
      """
      {"file":"finishes.md","old":"after all","new":"for good"}
      """
    Then the terminal refusal says "`finishes.md` has changed since it was read"
    And the terminal refusal says "Read the document again"
    And the served bytes of "finishes.md" are unchanged
    And there should be no page errors

  @scratch:good
  Scenario: A whole write at a stale version is refused the same way
    Given I open the document "finishes.md"
    And a terminal agent is connected to the served directory
    When the terminal agent reads the version of "finishes.md"
    And I rewrite "finishes.md" as:
      """
      # Finishes

      - Doors: **oiled** now, after all.
      """
    Then the document renders bold text "oiled"
    When I remember the served bytes of "finishes.md"
    And the terminal agent tries "markdown_write" at the version it last read, with:
      """
      {"file":"finishes.md","text":"# Finishes\n\n- Doors: **lacquered**.\n"}
      """
    Then the terminal refusal says "`finishes.md` has changed since it was read"
    And the served bytes of "finishes.md" are unchanged
    And the document renders bold text "oiled"
    And there should be no page errors

  # THE CHAIN: what an edit answers is what the next read reports, so a second
  # edit can be conditional on the first without the document crossing the
  # wire again.
  @scratch:good
  Scenario: An edit answers the version the next read reports
    Given I open the document "finishes.md"
    And a terminal agent is connected to the served directory
    And I remember the served bytes of "finishes.md"
    When the terminal agent reads the version of "finishes.md"
    And the terminal agent calls "markdown_edit" at the version it last read, with:
      """
      {"file":"finishes.md","old":"brushed brass","new":"aged brass"}
      """
    Then a read of "finishes.md" answers the version the write did
    When the terminal agent calls "markdown_edit" at the version it last read, with:
      """
      {"file":"finishes.md","old":"not gloss","new":"never gloss"}
      """
    Then the served bytes of "finishes.md" are the remembered ones with "- Doors: **matte**, not gloss.\n- Handles: brushed brass[^brass]." replaced by "- Doors: **matte**, never gloss.\n- Handles: aged brass[^brass]."
    And there should be no page errors

  # `finishes.md` is linked from the `install` row's note, so the full read
  # says who refers to it — and the two shaped reads leave that out.
  @scratch:good
  Scenario: A read can be asked for the version alone, or the text without who links to it
    Given I open the app
    And a terminal agent is connected to the served directory
    And I remember the served bytes of "finishes.md"
    When the terminal agent calls "markdown_read" with:
      """
      {"file":"finishes.md"}
      """
    Then the tool answer contains "referencedBy"
    And the tool answer contains "\"version\""
    When the terminal agent calls "markdown_read" with:
      """
      {"file":"finishes.md","fields":[]}
      """
    Then the tool answer contains "\"version\""
    And the tool answer omits "text"
    And the tool answer omits "referencedBy"
    When the terminal agent calls "markdown_read" with:
      """
      {"file":"finishes.md","fields":["text"]}
      """
    Then the tool answer contains "Doors: **matte**, not gloss."
    And the tool answer omits "referencedBy"
    When the terminal agent tries "markdown_read" with:
      """
      {"file":"finishes.md","fields":["title"]}
      """
    Then the terminal refusal says "`title` is not a field `fields` names — the legal ones are `text`, `referencedBy`"
    # Reading is not writing, however the read was shaped.
    And the served bytes of "finishes.md" are unchanged
    And there should be no page errors

  @scratch:good
  Scenario: An edit that writes a dead link is told so
    Given I open the document "finishes.md"
    And a terminal agent is connected to the served directory
    And I remember the served bytes of "finishes.md"
    When the terminal agent calls "markdown_edit" with:
      """
      {"file":"finishes.md","old":"- Handles: brushed brass[^brass].","new":"- Handles: brushed brass[^brass], on [the hinges](hinges.md)."}
      """
    Then the tool answer contains "link resolves to nothing served: hinges.md"
    And the rendered link to "the hinges" is marked dead
    And the served bytes of "finishes.md" are the remembered ones with "brushed brass[^brass]." replaced by "brushed brass[^brass], on [the hinges](hinges.md)."
    And there should be no page errors
