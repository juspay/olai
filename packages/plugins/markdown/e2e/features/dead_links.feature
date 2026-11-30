@share-scratch
Feature: Relative links say where nothing is served
  Missing targets are readings of the directory, never refusals of its files.

  @scratch:good
  Scenario: An agent's note names a missing target and clears when it appears
    Given I open the outline "house.olai"
    And a terminal agent is connected to the served directory
    When I rewrite "projects/olai.olai" as:
      """
      {"id":"link-test","ord":"a0","title":"Links"}
      """
    And I rewrite "notes/nix-flakes.md" as:
      """
      # Nix flakes
      """
    And I expand the folder "projects"
    And I open the outline "projects/olai.olai"
    And the terminal agent calls "outlines_desc" with:
      """
      {"id":"link-test","desc":"[x](sub/nix-flakes.md)"}
      """
    Then the tool nudge says "link resolves to nothing served: projects/sub/nix-flakes.md — did you mean `../notes/nix-flakes.md`?"
    And the page reports a dead link to "projects/sub/nix-flakes.md"
    And the dead-link aside says "link resolves to nothing served: projects/sub/nix-flakes.md — did you mean `../notes/nix-flakes.md`?"
    When the terminal agent calls "outlines_read" with:
      """
      {"id":"link-test"}
      """
    Then the tool answer contains "deadLinks"
    And the tool answer contains "../notes/nix-flakes.md"
    When the terminal agent calls "outlines_subtree" with:
      """
      {"file":"projects/olai.olai"}
      """
    Then the tool answer contains "deadLinks"
    When I zoom into the node "link-test"
    Then the page reports a dead link to "projects/sub/nix-flakes.md"
    And the rendered link to "x" is marked dead
    When I rewrite "projects/sub/nix-flakes.md" as:
      """
      # Now served
      """
    Then the page has no dead links

  @scratch:good
  Scenario: Document Save reports a clamped percent-encoded target and clears live
    Given I open the document "finishes.md"
    And a terminal agent is connected to the served directory
    When I start editing the document
    And I retype the document as:
      """
      [missing](../../gone%20away.md#scope)
      """
    And I save the document
    Then the document nudge names "gone away.md"
    And the rendered link to "missing" is marked dead
    When the terminal agent calls "markdown_read" with:
      """
      {"file":"finishes.md"}
      """
    Then the tool answer contains "deadLinks"
    And the tool answer contains "gone away.md"
    When I rewrite "gone away.md" as:
      """
      # Scope
      """
    Then the page has no dead links

  @scratch:good
  Scenario: Code, frontmatter, directories and queries do not invent missing files
    Given I open the outline "house.olai"
    And a terminal agent is connected to the served directory
    When the terminal agent calls "markdown_create" with:
      """
      {"file":"examples.md","text":"---\nexample: '[x](yaml.md)'\n---\n`[x](inline.md)`\n\n```md\n[x](fenced.md)\n```\n\n[here](.) [parent](..) [folder](notes/) [query](?v=1) [live target](finishes.md?v=1#scope)"}
      """
    Then the tool answer omits "nudge"
    When the terminal agent calls "markdown_read" with:
      """
      {"file":"examples.md"}
      """
    Then the tool answer omits "deadLinks"
    When I open the document "examples.md"
    Then the document link "finishes.md" is shown
    And the rendered link to "live target" has no dead mark

  @scratch:good
  Scenario: A link on a list continuation warns and remains drawn when repaired
    Given I open the outline "house.olai"
    And a terminal agent is connected to the served directory
    When the terminal agent calls "markdown_create" with:
      """
      {"file":"continuation.md","text":"- Item\n    [continued](later.md)"}
      """
    Then the tool nudge says "link resolves to nothing served: later.md."
    When I open the document "continuation.md"
    Then the rendered link to "continued" is marked dead
    When I rewrite "later.md" as:
      """
      # Arrived
      """
    Then the page has no dead links

  @scratch:good
  Scenario: A list fence does not hide a missing link after its closing marker
    Given I open the outline "house.olai"
    And a terminal agent is connected to the served directory
    When the terminal agent calls "markdown_create" with:
      """
      {"file":"list-fence.md","text":"123. Item\n     ```md\nunindented example\n     ```\n\n[after fence](after-fence.md)"}
      """
    Then the tool nudge says "link resolves to nothing served: after-fence.md."
    When I open the document "list-fence.md"
    Then the rendered link to "after fence" is marked dead
    When I rewrite "after-fence.md" as:
      """
      # Arrived
      """
    Then the page has no dead links

  # A query is not part of the file: a link to a missing file with one is dead
  # for the page and for the agent alike, and an agent is told which kind.
  @scratch:good
  Scenario: A link with a query to a missing file is dead, and the agent reads its kind
    Given I open the outline "house.olai"
    And a terminal agent is connected to the served directory
    When the terminal agent calls "markdown_create" with:
      """
      {"file":"queried.md","text":"[the shed](shed.md?v=1)"}
      """
    Then the tool nudge says "link resolves to nothing served: shed.md."
    When I open the document "queried.md"
    Then the rendered link to "the shed" is marked dead
    When the terminal agent calls "markdown_read" with:
      """
      {"file":"queried.md"}
      """
    Then the tool answer contains "\"kind\":\"path\""
    When I rewrite "shed.md" as:
      """
      # The shed
      """
    Then the page has no dead links
