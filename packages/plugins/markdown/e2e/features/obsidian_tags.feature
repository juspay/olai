@share-scratch
Feature: Tags in a document and in a row's note
  A `#tag` or an `@name` in a document's text, or in a row's note, is drawn as
  a tag: in a document a press opens the search for it, in an outline it
  filters the page. A document's `tags:` in its frontmatter are its tags too.
  The served directory is `wikilinks/`, written the way an Obsidian vault is.

  @corpus:wikilinks
  Scenario: A tag in a document is a tag, and a press searches for it
    Given I open the document "tagged.md"
    Then the document draws the tag "#meeting"
    And the document draws the tag "@sam"
    And the document draws the tag "#inbox/to-read"
    And the document does not draw the tag "#incode"
    And the document does not draw the tag "#linked"
    When I press the tag "#meeting" in the document
    Then the palette box reads "#meeting"
    And the palette lists the document "tagged.md"
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A document's tags property is its tags
    Given I open the document "tagged.md"
    Then the tags property draws the tag "#project"
    And the tags property draws the tag "#area/kitchen"
    # A value that is not one tag is drawn as the text it is.
    And the tags property reads "#project, #area/kitchen, two words"
    When I press the tag "#project" in the tags property
    Then the palette box reads "#project"
    And the palette lists the document "matter.md"
    And the palette lists the document "tagged.md"
    When I type "#area" into the palette
    Then the palette lists the document "tagged.md"
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A tag in a row's note is a tag, and a press filters the page
    Given I open the outline "house.olai"
    When I open the note of "herbs"
    And I press the tag "#garden" in the note of "herbs"
    Then the address is exactly "/house.olai?q=%23garden"
    And there should be no page errors
