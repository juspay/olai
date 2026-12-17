@corpus:good
Feature: The header's search door opens the palette
  On a desktop the header holds a button between the room words and the status
  dot that reads `Search, run a command, or type a line to capture it` and
  shows `/` and the palette's chord. It opens the same palette the chord does,
  which is where search is typed and drawn: no text box stands in the bar, and
  no second list of results hangs under it. A phone keeps its magnifier, which
  opens the same palette (`palette_levels.feature`).

  Background:
    Given I open the outline "house.olai"

  Scenario: The button says what it does and opens the palette when clicked
    Then the header's search button sits between the room words and the status dot
    And the header's search button shows the search command and both keys
    And the header holds no text box
    When I click the header's search button
    Then the command palette is open
    And on a desktop the palette box sits where the door is
    When I type "cabinets" into the palette
    Then the palette lists the node "order the new cabinets"
    And there should be no page errors

  Scenario Outline: The button opens the palette from the keyboard with <key>
    When I press "<key>" on the header's search button
    Then the command palette is open
    When I close the palette
    Then the command palette is closed
    And there should be no page errors

    Examples:
      | key   |
      | Enter |
      | Space |

  Scenario: A bare slash opens the palette when the caret is in no field
    When I press "/"
    Then the command palette is open
    When I close the palette
    Then the command palette is closed
    And there should be no page errors

  Scenario: A slash typed in a row stays in the row
    When I click the title of "install"
    And I type "/"
    Then the open row reads "install the cabinets/"
    When I press "Escape"
    And there should be no page errors

  @scratch:good
  Scenario: A slash typed in a chat box stays in the chat box
    Given the harness keeps distinct sessions on disk
    When I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I type "/" into the chat
    Then the chat input reads "/"
    And there should be no page errors

  Scenario: A slash typed in the filter box stays in the filter box
    When I focus the filter box
    And I type "/" into the filter box
    Then the filter box holds "/"
    And there should be no page errors

  Scenario: With the palette open a slash types a slash
    When I click the header's search button
    Then the command palette is open
    When I press the slash key in the palette
    Then the palette box holds "/"
    When I close the palette
    And there should be no page errors
