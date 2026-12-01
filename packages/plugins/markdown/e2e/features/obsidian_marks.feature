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

  @corpus:wikilinks
  Scenario: A document with an id before a space, a stray caret and comments around paragraphs is formatted
    # Shapes the client's build of the parser once refused whole, drawing the
    # source with its comments showing.
    Given I open the document "edges.md"
    Then the document is formatted
    And the document hides "hidden-one" and draws "words after the close"
    And the document hides "hidden-two" and draws "A paragraph line"
    And the document hides "hidden-three" and draws "A caret x ^not-at-end in the middle stays the words it is."
    And the document highlights "marked here"
    # A link to a file olai does not open keeps the address as written.
    And the document link "a text file" has the address "art/notes.txt"
    And the document link "a sound" has the address "art/sound.wav"
    # A `%%` that never closes is its two characters, and the list under it
    # is still a list.
    And the document draws "unclosed list one" as an item of a list
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A row's note whose first line ends with an id and a space is formatted
    Given I open the outline "house.olai"
    When I open the note of "herbs"
    Then the note of "herbs" is formatted
    And the row "herbs" hides "zanzibar" and draws "Water every morning."
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A `%%` the parse reads as text does not uncover the comment after it
    Given I open the outline "ledges.olai"
    Then the row "coded" hides "secretpreview" and draws "and"
    When I type "excerptword" into the filter box
    Then the row "later" hides "secretexcerpt" and draws "excerptword"
    And there should be no page errors
