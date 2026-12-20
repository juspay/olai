@share-scratch
@scratch:good
Feature: Starting a file from the palette
  The two doors on the Files heading's `+` menu are also palette rows, so a
  keyboard reader gets to them with `Cmd` + `K` and a name. Choosing one asks
  for the path in the palette's own box, and the answer is completed and judged
  exactly as the sidebar's box completes and judges it. The file the kind makes
  is created and opened.

  A kind that cannot mint has no row: the rows are built from the same
  `files.types` the menu lists.

  Background:
    Given I open the outline "house.olai"

  Scenario Outline: <label> asks for a path in the palette and opens the file it makes
    When I press the palette shortcut
    Then the command palette is open
    When I type "<label>" into the palette
    And I press "Enter" in the palette
    Then the palette path is "<id>"
    And the palette placeholder is "<placeholder>"
    When I type "<typed>" into the palette
    And I press "Enter" in the palette
    Then the file "<file>" has been created
    And the address is "/<file>"
    And the command palette is closed
    And there should be no page errors

    Examples:
      | label        | id           | placeholder | typed         | file               |
      | New outline  | new-outline  | notes/plan  | plans/started | plans/started.olai |
      | New document | new-document | notes/idea  | notes/started | notes/started.md   |

  Scenario: An empty answer is refused in the palette's own words
    When I press the palette shortcut
    When I type "New outline" into the palette
    And I press "Enter" in the palette
    When I press "Enter" in the palette
    Then the palette refuses with "Type a name, like notes/plan."
    And the command palette is open
    And there should be no page errors

  Scenario: A path the directory already holds is refused in the ops layer's words
    When I press the palette shortcut
    When I type "New outline" into the palette
    And I press "Enter" in the palette
    When I type "house" into the palette
    And I press "Enter" in the palette
    Then the palette says "is already an outline"
    And the command palette is open
    And there should be no page errors

  Scenario Outline: A name the door does not make is refused before anything is written
    When I press the palette shortcut
    When I type "<label>" into the palette
    And I press "Enter" in the palette
    When I type "<other>" into the palette
    And I press "Enter" in the palette
    Then the palette says "<refusal>"
    And the command palette is open
    And the file "<other>" has not been created
    And there should be no page errors

    Examples:
      | label        | other      | refusal |
      | New outline  | notes/other.md  | `notes/other.md` is a document, not an outline — type `notes/other` to make `notes/other.olai`. |
      | New document | notes/other.olai | `notes/other.olai` is an outline, not a document — type `notes/other` to make `notes/other.md`. |
