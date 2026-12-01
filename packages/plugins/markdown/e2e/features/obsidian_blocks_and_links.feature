@share-scratch
Feature: Links to a block, links written in Obsidian's standard form, and sized pictures
  A `^id` at the end of a block names it and is not drawn, and a link to
  `#^id` lands on that block. A standard link whose path names no file is
  found by the name it spells, and a heading by its words. A standard picture
  takes the size written after its words' bar. The served directory is
  `wikilinks/`, written the way an Obsidian vault is.

  @corpus:wikilinks
  Scenario: A link to a block lands on the block, and the block's id is not drawn
    Given I open the document "trips/ledger.md"
    When I click the wikilink "the fact about dinner"
    Then the address is "/almanac.md#%5Efact1"
    And the block "^fact1" is in view
    And the document hides "^fact1" and draws "Dogs eat twice a day."
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A link to an item lands on the item, and one to a missing block opens the top
    Given I open the document "trips/ledger.md"
    When I click the wikilink "the item with an id"
    Then the address is "/almanac.md#%5Eitem-1"
    And the block "^item-1" is in view
    When I open the document "trips/ledger.md"
    And I click the wikilink "a block that is not there"
    Then the address is "/almanac.md#%5Enowhere"
    And the document is at its top
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A link to a block of the same note lands on it
    Given I open the document "almanac.md"
    When I click the wikilink "the fact above"
    Then the address is "/almanac.md#%5Efact1"
    And the block "^fact1" is in view
    And there should be no page errors

  @corpus:wikilinks
  Scenario: The card for a link to a block starts at the block
    Given I open the document "trips/ledger.md"
    When I hover the wikilink "the fact about dinner"
    Then the link preview contains "Dogs eat twice a day."
    And the link preview does not contain "Filler paragraph 1:"
    And there should be no page errors

  @corpus:wikilinks
  Scenario Outline: A standard link by name, with no suffix, or to a heading by its words opens and lands
    Given I open the document "trips/ledger.md"
    Then the document link "<words>" is not marked dead
    When I click the document link "<words>"
    Then the address is "<address>"
    And there should be no page errors

    Examples:
      | words                       | address                          |
      | the almanac by name         | /almanac.md                      |
      | the almanac with no suffix  | /almanac.md                      |
      | the diet heading            | /almanac.md#diet                 |
      | the question heading        | /almanac.md#why-dogs-a-question  |

  @corpus:wikilinks
  Scenario: A link to a heading by its words lands on the heading
    Given I open the document "trips/ledger.md"
    When I click the document link "the diet heading"
    Then the heading "Diet" is in view
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A link to a far heading of the same document by its words lands on it
    Given I open the document "almanac.md"
    When I click the document link "the diet, by its words"
    Then the address is "/almanac.md#diet"
    And the heading "Diet" is in view
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A path with no suffix is that document, and another file's fragment is as written
    # `almanac` at the top is `almanac.md`, not the namesake in `trips/`; a
    # page's `#Section_One` is not a heading by its words.
    Given I open the document "edges.md"
    Then the document link "the almanac, no suffix" has the address "/almanac.md"
    And the document link "a section" has the address "/art/page.html#Section_One"
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A task's words are as written, and a second id under a named block is text
    Given I open the document "edges.md"
    Then the task "done thing" is drawn after its box with one space
    And the task "open thing" is drawn after its box with one space
    And the document hides "^one" and draws "^two"
    When I click the wikilink "the paragraph named once"
    Then the address is "/edges.md#%5Eone"
    And the block "^one" is in view
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A standard picture is drawn at the size written after its words
    Given I open the document "trips/ledger.md"
    Then the picture "the diagram" is drawn 40 pixels wide
    And the picture "the boxed diagram" is drawn 60 by 30 pixels
    And the picture "" is drawn 80 pixels wide
    And there should be no page errors

  @corpus:wikilinks
  Scenario: The almanac lists the notes whose standard links find it by name
    Given I open the document "almanac.md"
    When I open what points at the document
    Then what points at the document is "Edges, a block link, Ledger"
    And there should be no page errors

  @corpus:wikilinks
  Scenario: A link to a block from a row's note lands on the block
    Given I open the outline "ledges.olai"
    When I open the note of "blocky"
    And I click the wikilink "the dinner fact"
    Then the address is "/almanac.md#%5Efact1"
    And the block "^fact1" is in view
    And there should be no page errors
