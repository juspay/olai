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

  @scratch:wikilinks
  Scenario: A box is left alone when another file arrives, its unfolded callout still open
    Given I open the app
    And I rewrite "shelf.md" as:
      """
      # Shelf

      ![[asides]]
      """
    When I open the document "shelf.md"
    Then the embed of "asides.md" reads "Callouts, one each way Obsidian writes them."
    And the callout "Why is the soil dry?" hides its body
    When I click the callout "Why is the soil dry?"
    Then the callout "Why is the soil dry?" shows "The tray sits by the radiator."
    When I rewrite "pantry.md" as:
      """
      # Pantry

      A file nobody embeds, arriving.
      """
    Then the file list lists the file "pantry.md"
    And the callout "Why is the soil dry?" shows "The tray sits by the radiator."
    And there should be no page errors

  @scratch:wikilinks
  Scenario: An id after an embed names its box, and an embed alone in a list item is drawn in it
    Given I open the app
    And I rewrite "shelf.md" as:
      """
      # Shelf

      ![[almanac#^fact1]] ^b1

      - ![[pantry]]

      Back to [[#^b1|the embedded fact]].
      """
    And I rewrite "pantry.md" as:
      """
      # Pantry

      Rice and beans.
      """
    When I open the document "shelf.md"
    Then the embed of "almanac.md" reads "Dogs eat twice a day."
    And the embed of "pantry.md" reads "Rice and beans."
    When I click the wikilink "the embedded fact"
    Then the address is "/shelf.md#%5Eb1"
    And the block "^b1" is in view
    And there should be no page errors

  @scratch:wikilinks
  Scenario: A fourth note down, an embed in a sentence and one in a row's note are links
    Given I open the app
    And I rewrite "deep1.md" as:
      """
      Deep one.

      ![[deep2]]
      """
    And I rewrite "deep2.md" as:
      """
      Deep two.

      ![[deep3]]
      """
    And I rewrite "deep3.md" as:
      """
      Deep three.

      ![[deep4]]
      """
    And I rewrite "deep4.md" as:
      """
      Deep four.

      ![[deep5]]

      See ![[deep1]] in a sentence.
      """
    And I rewrite "deep5.md" as:
      """
      Deep five.
      """
    When I open the document "deep1.md"
    Then the embed of "deep4.md" reads "Deep four."
    And there is no embed of "deep5.md" once "Deep four." is drawn
    And the wikilink "deep5" opens "/deep5.md"
    And there is no embed of "deep1.md" once "Deep four." is drawn
    When I rewrite "rack.olai" as:
      """
      {"id":"rack","ord":"a0","title":"a rack","desc":"![[deep5]]"}
      """
    And I open the outline "rack.olai"
    And I open the note of "rack"
    Then there is no embed of "deep5.md" once "deep5" is drawn
    And there should be no page errors

  @scratch:wikilinks
  Scenario: A missing block says so; an embedded note brings no properties and no contents
    Given I open the app
    And I rewrite "shelf.md" as:
      """
      # Shelf

      ## First

      ![[almanac#^nowhere]]

      ## Second

      ![[tagged]]

      ![[almanac#Diet]]
      """
    When I open the document "shelf.md"
    Then the embed of "almanac.md" says "There is no block ^nowhere in this note."
    And the embed of "tagged.md" reads "A meeting note"
    And the embed of "tagged.md" shows no properties
    And the contents lines are "Shelf, First, Second"
    And there should be no page errors
