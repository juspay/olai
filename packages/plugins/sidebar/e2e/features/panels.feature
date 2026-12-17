Feature: The command palette

  @corpus:good
  Scenario: The command palette opens from the keyboard
    Given I open the outline "house.olai"
    When I press the palette shortcut
    Then the command palette is open
    And there should be no page errors

  @corpus:good
  Scenario: The header's search button opens the same palette
    # One reading, one drawing of it: the button opens the palette the chord
    # opens, so a result picked there behaves exactly as one picked after ⌘K.
    Given I open the outline "house.olai"
    When I search from the header for "hinges"
    Then the palette lists the node "pick the hinges"
    When I pick the palette item "pick the hinges"
    Then the unified destination row "hinges" is selected

  @corpus:good
  Scenario: Palette search finds a node and jumps to it
    # The query goes to the server's search procedure — the same reading an
    # agent's search_nodes gets, so the palette and an agent cannot answer
    # differently for the same words.
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "hinges" into the palette
    Then the palette lists the node "pick the hinges"
    When I pick the palette item "pick the hinges"
    Then the unified destination row "hinges" is selected
    And there should be no page errors
