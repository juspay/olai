@scratch:now
Feature: An agent sorts the Now page with widgets
  Pick an agent on the Now page and it reads what is waiting, then answers
  with widgets from the kit; olai draws them in its frame. A sort with no
  widget olai could show leaves the page as it was and says so. The agent's
  chat is read-only: only the page's own widget tools change anything.

  Scenario: Picking an agent sorts the page into its widgets
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "kitchen-week"
    And I open the app
    Then the Now agent line reads "pick"
    When I pick "Claude Code" to sort Now
    Then Now shows the widgets "headline, focus, list"
    And Now's "focus" widget says "order the worktop"
    And Now's standing says "Sorted"
    And the Now agent line reads "sorted"
    And there should be no page errors

  # A plugin restart redials the tab, and a press can land in it: the pick the
  # old connection never delivered is made again on the new one.
  Scenario: A pick whose connection is replaced before the server hears it is made again on the new connection
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "kitchen-week"
    And the tab's pick of Now's agent can be held on its connection
    And I open the app
    When I pick "Claude Code" to sort Now and its connection is replaced before the server hears it
    Then Now shows the widgets "headline, focus, list"
    And the agent was asked to sort Now 1 time
    And Now shows no refusal
    And there should be no page errors

  # The other half: the server took the pick and the tab never heard its
  # answer. Made again, the same press is answered with its own answer.
  Scenario: A pick the server took whose answer is lost with its connection is still one pick
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "kitchen-week"
    And the tab's pick of Now's agent can be held on its connection
    And I open the app
    When I pick "Claude Code" to sort Now and its connection is replaced before the tab hears the answer
    Then Now shows the widgets "headline, focus, list"
    And the Now agent line reads "sorted"
    And the agent was asked to sort Now 1 time
    And Now shows no refusal
    And there should be no page errors

  Scenario: A sort that sends no widget says it could not update
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "nothing"
    And I open the app
    When I pick "Claude Code" to sort Now
    Then the Now agent line reads "failed"
    And Now's standing says "The agent finished without sending a widget olai could show."
    And Now has the part "journal"

  # Done in the file another writer keeps, while the page is open: the
  # Agenda drops it, and the next sort is handed what the journal holds now.
  Scenario: A row finished outside olai is not in what Refresh sends the agent
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "kitchen-week"
    And I open the app
    When I pick "Claude Code" to sort Now
    Then Now shows the widgets "headline, focus, list"
    And the agent's newest sort holds "label: measure the alcove"
    When the row "alcove" is marked done in "house.olai"
    And I unfold the agenda part
    Then the agenda does not list "alcove"
    When I refresh Now
    Then the agent was asked to sort Now 2 times
    And the agent's newest sort does not hold "label: measure the alcove"
    And the agent's newest sort holds "label: order the worktop"
    And there should be no page errors

  Scenario: The Now chat reads and changes nothing but the page
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "kitchen-week"
    And I open the app
    When I pick "Claude Code" to sort Now
    Then Now shows the widgets "headline, focus, list"
    And the note "_olai/Now.md" carries a chat as "now"
    When I open the Now chat
    Then the chat says it reads and changes nothing, keeping "dashboard"
    When I ask the agent "done worktop"
    Then the chat's last tool call "failed"
    When I open the outline "house.olai"
    Then node "worktop" is not done
    And there should be no page errors
