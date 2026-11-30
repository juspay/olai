@share-scratch
Feature: Obsidian's comments are hidden and its highlights are marked
  `%%words%%`, and a block between two `%%` lines, are what an author writes
  for themselves: no page draws them and search finds nothing in them.
  `==words==` is marked text. Both hold in a document, in a row's title and in
  a row's note. The served directory is `wikilinks/`, written the way an
  Obsidian vault is.

  @corpus:wikilinks
  Scenario: A document hides its comments and marks its highlights
    Given I open the document "marks.md"
    Then the document hides "a hidden aside" and draws "before after"
    And the document hides "zanzibar" and draws "Heading with words"
    And the document hides "A heading nobody sees" and draws "Equals signs that mark nothing: a == b and c == d."
    And the document highlights "highlighted words"
    And the document highlights "marked"
    And the document renders bold text "bold"
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A row's title and note hide their comments and mark their highlights
    Given I open the outline "house.olai"
    Then the title of "herbs" highlights "the basil"
    And the row "herbs" hides "zanzibar" and draws "Water every morning."
    When I open the note of "herbs"
    Then the note of "herbs" highlights "every morning"
    And the row "herbs" hides "zanzibar" and draws "Not too much."
    And there should be no page errors

  @corpus:wikilinks
  Scenario: Search finds nothing by a word that is only in a comment
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "zanzibar" into the palette
    Then the palette lists no document "marks.md"
    And the palette lists no node with id "herbs"
    When I type "highlighted words" into the palette
    Then the palette lists the document "marks.md"
    When I type "every morning" into the palette
    Then the palette lists the node "sow the basil"
    And there should be no page errors
