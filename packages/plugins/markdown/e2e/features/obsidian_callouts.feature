@share-scratch
Feature: Obsidian's callouts are titled boxes
  A quote whose first line is `[!type]` is a callout: a title line in its
  type's colour, then its body. `-` after the type folds it and `+` makes it
  foldable and open; a callout may hold another. The served directory is
  `wikilinks/`, written the way an Obsidian vault is.

  @corpus:wikilinks
  Scenario: A callout shows its title and its body, in its type's look
    Given I open the document "asides.md"
    Then the callout "Note" shows "A callout with no title is titled by its type."
    And the callout "Note" looks like a "note"
    And the callout "Water the basil daily" shows "a list with code"
    And the callout "Water the basil daily" looks like a "tip"
    And the document renders bold text "daily"
    And the callout "A title and no body" has no body
    And the callout "A title and no body" looks like a "warning"
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A folded callout hides its body until its title is clicked or pressed
    Given I open the document "asides.md"
    Then the callout "Why is the soil dry?" hides its body
    When I click the callout "Why is the soil dry?"
    Then the callout "Why is the soil dry?" shows "The tray sits by the radiator."
    When I press Enter on the callout "Why is the soil dry?"
    Then the callout "Why is the soil dry?" hides its body
    When I press Enter on the callout "Why is the soil dry?"
    Then the callout "Why is the soil dry?" shows "The tray sits by the radiator."
    And the callout "An open fold" shows "This body shows until the title is clicked."
    When I click the callout "An open fold"
    Then the callout "An open fold" hides its body
    And there should be no page errors

  @corpus:wikilinks
  Scenario: Nested callouts, capitals, an unknown type, and an ordinary quote
    Given I open the document "asides.md"
    Then the callout "The inner callout" is inside the callout "The outer callout"
    And the callout "The inner callout" looks like a "danger"
    And the callout "The outer callout" looks like a "note"
    And the callout "A type olai does not know" looks like a "note"
    And the callout "A type olai does not know" shows "It looks like a note."
    And the document draws the quote "An ordinary quote stays a quote." as a quote
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A callout in a row's note
    Given I open the outline "house.olai"
    Then the row "tray" hides "[!tip]" and draws "Keep it damp"
    When I open the note of "tray"
    Then the callout "Keep it damp" shows "Mist the tray each evening."
    And the callout "Keep it damp" looks like a "tip"
    And there should be no page errors
