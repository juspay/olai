@scratch:good
Feature: A conversation sits in the page's margin
  A wide page keeps the conversation about the row in front in a right margin,
  together with what links to it. Moving the caret to another row changes it;
  a narrow pane or a phone draws the conversation where it was and the links
  at the foot.

  Scenario: A wide outline page shows the caret row's conversation in its right margin
    Given I open the outline "house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I click the title of "order"
    Then the page has a margin
    And the margin holds the conversation
    And the margin has one transcript and one box
    And the fold on "order" says it is shown in the margin

  Scenario: With no row in front there is no margin
    Given I open the outline "house.olai"
    Then the page has no margin

  Scenario: Moving the caret to a row with no chat leaves the margin without a conversation
    Given I open the outline "house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I click the title of "order"
    Then the page has a margin
    When I press "ArrowDown"
    Then the page has a margin
    And the margin has no conversation
    And the margin shows the heading "Linked from"

  Scenario: A zoomed row's page keeps its conversation and backlinks in the margin
    Given I open the outline "garden.olai"
    And I open the "claude" agent on node "herbs"
    And the node agent's fold is ready
    When I open the node "herbs"
    Then the page has a margin
    And the margin holds the conversation
    And the margin shows the heading "Linked from"
    And the margin holds the backlinks
    And the page's foot draws no conversation and no backlinks

  Scenario: A document's page keeps its conversation and referrers in the margin
    Given another writer ties a chat to the note "finishes.md" as "finishes-chat"
    When I open the document "finishes.md"
    Then the page has a margin
    And the margin holds the conversation
    And the margin shows the heading "Linked from"
    And the margin holds the referrers
    And the document's foot draws no referrers

  Scenario: In a narrow pane there is no margin, and the conversation stays under its row
    Given I open the outline "garden.olai"
    And I open the "claude" agent on node "herbs"
    And the node agent's fold is ready
    When I alt-click the zoom of "herbs"
    And I focus pane 0
    And I click the title of "herbs"
    Then there are 2 panes
    And the page has no margin
    And the fold on "herbs" holds the conversation

  @phone
  Scenario: On a phone there is no margin, and an outline row keeps its conversation under it
    Given I open the outline "garden.olai"
    And I open the "claude" agent on node "herbs"
    And the node agent's fold is ready
    When I tap the title of "herbs"
    Then the page has no margin
    And the fold on "herbs" holds the conversation

  @phone
  Scenario: On a phone a zoomed node's backlinks stay at the foot
    Given I open the node "herbs"
    Then the page has no margin
    And the page's foot holds the backlinks

  Scenario: A conversation open in another pane is not drawn in the margin but named there
    Given I make the window wide enough for a split margin
    And I open the outline "house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I click the title of "install"
    And I open the chat beside the fold on "order"
    Then there are 2 panes
    When I focus pane 0
    And I click the title of "order"
    Then the page has a margin
    And the margin has no conversation
    And the margin holds the beside line for "order"

  Scenario: With chat off the margin holds only Linked from
    Given I open the node "herbs"
    When I open the plugins panel
    And I switch the plugin "chat" off
    And I close the plugins panel
    Then the page has a margin
    And the margin has no conversation
    And the margin shows the heading "Linked from"
    And the margin holds the backlinks
