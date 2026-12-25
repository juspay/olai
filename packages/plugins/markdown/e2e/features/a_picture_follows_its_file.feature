@scratch:good
Feature: A picture in a document or a note shows its file as it is now
  A picture markdown draws is a file of the vault, so what it shows is the
  file as it is now, without a reload. Rewrite the file and the picture is
  redrawn. Take it away and the page says the picture could not be drawn,
  where the picture was, without asking for the file again. Put it back, or
  write a file a picture names and did not find, and the picture is drawn:
  as it was written, its words and its size included.

  It is one rule for both spellings: `![](art/live.svg)` by path and
  `![[live.svg]]` by name.

  Scenario: A rewritten picture is redrawn in the open document
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16" fill="red"/></svg>
      """
    And I rewrite "pictured.md" as:
      """
      # Pictured

      ![the live one](art/live.svg)
      """
    When I open the document "pictured.md"
    And I mark the page
    Then the document draws the picture "art/live.svg" at 24 by 16
    When I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="32"><rect width="48" height="32" fill="blue"/></svg>
      """
    Then the document draws the picture "art/live.svg" at 48 by 32
    And the page has not reloaded
    And there should be no page errors

  Scenario: A rewritten picture is redrawn in a row's note
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16" fill="red"/></svg>
      """
    And the row "kitchen" of "house.olai" has the note "![[live.svg]]"
    When I open the node "kitchen"
    And I mark the page
    Then the note of "kitchen" draws the picture "live.svg" at 24 by 16
    When I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="32"><rect width="48" height="32" fill="blue"/></svg>
      """
    Then the note of "kitchen" draws the picture "live.svg" at 48 by 32
    And the page has not reloaded
    And there should be no page errors

  Scenario: A picture whose file goes says so, and is drawn again when it comes back
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16" fill="red"/></svg>
      """
    And I rewrite "pictured.md" as:
      """
      # Pictured

      ![the live one](art/live.svg)
      """
    When I open the document "pictured.md"
    And I mark the page
    Then the document draws the picture "art/live.svg" at 24 by 16
    When I watch what the page asks for
    And I remove the served file "art/live.svg"
    Then the document says the picture "art/live.svg" could not be drawn
    And the page has not asked for "art/live.svg" since I started watching
    And there should be no page errors
    When I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="64" height="40"><rect width="64" height="40" fill="green"/></svg>
      """
    Then the document draws the picture "art/live.svg" at 64 by 40
    And the document's picture "art/live.svg" has the alt text "the live one"
    And the page has not reloaded
    And there should be no page errors

  Scenario: A picture in a row's note whose file goes says so, and is drawn again when it comes back
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16" fill="red"/></svg>
      """
    And the row "kitchen" of "house.olai" has the note "![the live one](art/live.svg)"
    When I open the node "kitchen"
    And I mark the page
    Then the note of "kitchen" draws the picture "art/live.svg" at 24 by 16
    When I remove the served file "art/live.svg"
    Then the note of "kitchen" says the picture "art/live.svg" could not be drawn
    When I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="64" height="40"><rect width="64" height="40" fill="green"/></svg>
      """
    Then the note of "kitchen" draws the picture "art/live.svg" at 64 by 40
    And the page has not reloaded
    And there should be no page errors

  # THE ONE 404 is the browser's: nothing told the page the file was missing
  # until it asked. Once the file arrives the page knows, and draws it.
  Scenario: A picture whose file arrives late is drawn when it does
    Given I rewrite "pictured.md" as:
      """
      # Pictured

      ![late](art/late.svg)
      """
    When I open the document "pictured.md"
    And I mark the page
    Then the document says the picture "art/late.svg" could not be drawn
    When I rewrite "art/late.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"><rect width="30" height="20" fill="purple"/></svg>
      """
    Then the document draws the picture "art/late.svg" at 30 by 20
    And the document's picture "art/late.svg" has the alt text "late"
    And the page has not reloaded
    And the only page error is the browser saying the picture was not found

  Scenario: A sized picture keeps its size when its file goes and comes back
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16" fill="red"/></svg>
      """
    And I rewrite "pictured.md" as:
      """
      # Pictured

      ![the live one|40](art/live.svg)
      """
    When I open the document "pictured.md"
    Then the picture "the live one" is drawn 40 pixels wide
    When I remove the served file "art/live.svg"
    Then the document says the picture "art/live.svg" could not be drawn
    When I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="64" height="40"><rect width="64" height="40" fill="green"/></svg>
      """
    Then the document draws the picture "art/live.svg" at 64 by 40
    And the picture "the live one" is drawn 40 pixels wide
    And there should be no page errors

  # A DIRECTORY THE VAULT DOES NOT LIST — a dot-directory — still holds files
  # the route serves, so a picture there is drawn as the fetch answers, as it
  # always was.
  Scenario: A picture in a dot-directory is still drawn
    Given I rewrite ".kept/pic.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"><rect width="30" height="20" fill="red"/></svg>
      """
    And I rewrite "pictured.md" as:
      """
      # Pictured

      ![kept](.kept/pic.svg)
      """
    When I open the document "pictured.md"
    Then the document draws the picture ".kept/pic.svg" at 30 by 20
    And the picture "/media/.kept/pic.svg" is drawn in the document from its bare address
    And there should be no page errors

  # The same for a picture embedded by name: a revision whose bytes could not
  # be drawn is the box, and the next revision is the picture again.
  Scenario: An embedded picture whose bytes could not be drawn is drawn again at the file's next revision
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16" fill="red"/></svg>
      """
    And I rewrite "pictured.md" as:
      """
      # Pictured

      ![[live.svg]]
      """
    When I open the document "pictured.md"
    And I mark the page
    Then the document draws the picture "live.svg" at 24 by 16
    When I rewrite "art/live.svg" as:
      """
      this is not a picture
      """
    Then the document says the picture "live.svg" could not be drawn
    When I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="64" height="40"><rect width="64" height="40" fill="green"/></svg>
      """
    Then the document draws the picture "live.svg" at 64 by 40
    And the page has not reloaded
