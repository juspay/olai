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

  Scenario: A sort that sends no widget says it could not update
    Given the row "alcove" is due today in "house.olai"
    And the agent answers Now with "nothing"
    And I open the app
    When I pick "Claude Code" to sort Now
    Then the Now agent line reads "failed"
    And Now's standing says "The agent finished without sending a widget olai could show."
    And Now lists "order the worktop, measure the alcove" under "Agenda"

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
