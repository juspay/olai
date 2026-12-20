@scratch:now
Feature: An agent updates the Now page with widgets
  Pick an agent on the Now page and it reads what is waiting, then answers
  with widgets from the kit; olai draws them in its frame. An update with no
  widget olai could show leaves the page as it was and says so. The agent's
  chat changes notes and mail only in a turn the person starts.

  Scenario: Picking an agent updates the page into its widgets
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "kitchen-week"
    And I open the app
    Then the Now agent line reads "pick"
    When I pick "Claude Code" to update Now
    Then Now shows the widgets "headline, focus, list"
    And Now's "focus" widget says "order the worktop"
    And Now's standing says "Updated"
    And the Now agent line reads "updated"
    And there should be no page errors

  # A plugin restart redials the tab, and a press can land in it: the pick the
  # old connection never delivered is made again on the new one.
  Scenario: A pick whose connection is replaced before the server hears it is made again on the new connection
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "kitchen-week"
    And the tab's pick of Now's agent can be held on its connection
    And I open the app
    When I pick "Claude Code" to update Now and its connection is replaced before the server hears it
    Then Now shows the widgets "headline, focus, list"
    And the agent was asked to update Now 1 time
    And Now shows no refusal
    And there should be no page errors

  # The other half: the server took the pick and the tab never heard its
  # answer. Made again, the same press is answered with its own answer.
  Scenario: A pick the server took whose answer is lost with its connection is still one pick
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "kitchen-week"
    And the tab's pick of Now's agent can be held on its connection
    And I open the app
    When I pick "Claude Code" to update Now and its connection is replaced before the tab hears the answer
    Then Now shows the widgets "headline, focus, list"
    And the Now agent line reads "updated"
    And the agent was asked to update Now 1 time
    And Now shows no refusal
    And there should be no page errors

  Scenario: An update that sends no widget says it could not update
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "nothing"
    And I open the app
    When I pick "Claude Code" to update Now
    Then the Now agent line reads "failed"
    And Now's standing says "The agent finished without sending a widget olai could show."
    And Now has the part "journal"

  # Done in the file another writer keeps, while the page is open: the
  # Agenda drops it, and the next update is handed what the journal holds now.
  Scenario: A row finished outside olai is not in what Refresh sends the agent
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "kitchen-week"
    And I open the app
    When I pick "Claude Code" to update Now
    Then Now shows the widgets "headline, focus, list"
    And the agent's newest update holds "label: measure the alcove"
    When the row "alcove" is marked done in "house.olai"
    And I unfold the agenda part
    Then the agenda does not list "alcove"
    When I refresh Now
    Then the agent was asked to update Now 2 times
    And the agent's newest update does not hold "label: measure the alcove"
    And the agent's newest update holds "label: order the worktop"
    And there should be no page errors

  Scenario: The Now chat says when it changes notes, and a note change the person asks for there is made
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "kitchen-week"
    And I open the app
    When I pick "Claude Code" to update Now
    Then Now shows the widgets "headline, focus, list"
    And the note "_olai/Now.md" carries a chat as "now"
    Then the Now chat says "This chat changes your notes and mail only in a turn you start. An update changes neither."
    When I ask the Now chat "olai outlines_done {\"id\":\"worktop\"}"
    Then the Now chat's answer mentions "done: order the worktop"
    When I open the outline "house.olai"
    And I show the done nodes
    Then node "worktop" is done
    And there should be no page errors
