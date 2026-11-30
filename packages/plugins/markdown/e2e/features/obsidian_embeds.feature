Feature: A note drawn inside another
  `![[note]]` alone on its line draws that note's words in a box, under its
  name, on a document's page and in a day's note. `![[note#Heading]]` draws
  the part under that heading and `![[note#^id]]` the one block. A note
  embedding itself, or a loop of notes, stays a link.

  @scratch:wikilinks
  Scenario: An embed of a heading draws that part of the note, and its name opens it
    Given I open the app
    And I rewrite "shelf.md" as:
      """
      # Shelf

      ![[almanac#Diet]]
      """
    When I open the document "shelf.md"
    Then the embed of "almanac.md" reads "Dogs eat twice a day."
    And the embed of "almanac.md" reads "A quote with an id under it."
    And the embed of "almanac.md" does not read "Back to"
    And the embed of "almanac.md" does not read "Filler paragraph 1:"
    And the embed of "almanac.md" does not read "^fact1"
    When I click the name over the embed of "almanac.md"
    Then the address is "/almanac.md#diet"
    And there should be no page errors

  @scratch:wikilinks
  Scenario: An embed of a block draws that block alone
    Given I open the app
    And I rewrite "shelf.md" as:
      """
      # Shelf

      ![[almanac#^fact1]]
      """
    When I open the document "shelf.md"
    Then the embed of "almanac.md" reads "Dogs eat twice a day."
    And the embed of "almanac.md" does not read "an item with an id"
    And there should be no page errors

  @scratch:wikilinks
  Scenario: An embed of a heading the note does not have says so
    Given I open the app
    And I rewrite "shelf.md" as:
      """
      # Shelf

      ![[almanac#Nowhere]]
      """
    When I open the document "shelf.md"
    Then the embed of "almanac.md" says "There is no heading “Nowhere” in this note."
    And there should be no page errors

  @scratch:wikilinks
  Scenario: A note that embeds itself, or a loop of notes, stays a link
    Given I open the app
    And I rewrite "pang.md" as:
      """
      # Pang

      Pang says hi.

      ![[ping]]
      """
    And I rewrite "ping.md" as:
      """
      # Ping

      Ping says hi.

      ![[pang]]

      ![[ping]]
      """
    When I open the document "ping.md"
    Then the embed of "pang.md" reads "Pang says hi."
    And the page draws 0 embeds of "ping.md"
    And the wikilink "ping" opens "/ping.md"
    And there should be no page errors

  @scratch:wikilinks
  Scenario: An edit to the embedded note redraws the box, and coming back draws one box
    Given I open the app
    And I rewrite "pantry.md" as:
      """
      # Pantry

      Rice and beans.
      """
    And I rewrite "shelf.md" as:
      """
      # Shelf

      ![[pantry]]
      """
    When I open the document "shelf.md"
    Then the embed of "pantry.md" reads "Rice and beans."
    When I rewrite "pantry.md" as:
      """
      # Pantry

      Rice, beans and tea.
      """
    Then the embed of "pantry.md" reads "Rice, beans and tea."
    When I open the document "every-form.md"
    And I go back
    Then the page draws 1 embed of "pantry.md"
    And there should be no page errors

  @scratch:journal
  Scenario: A note embedded in a day's note is drawn there too
    Given I open the app
    And I rewrite "pantry.md" as:
      """
      # Pantry

      Rice and beans.
      """
    And I rewrite "Daily/2019/11/2019-11-05.md" as:
      """
      Took the **ferry**.

      ![[pantry]]
      """
    When I open the day "2019-11-05"
    Then the embed of "pantry.md" reads "Rice and beans."
    And there should be no page errors
