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

  Scenario: The text column keeps its edges as the caret enters a row, with and without a chat
    Given I open the outline "house.olai"
    And I show the done nodes
    When I note the edges of the row "order"
    And I click the title of "order"
    Then the row "order" keeps the edges it had
    When I note the edges of the row "install"
    And I open the "claude" agent on node "install"
    And the node agent's fold is ready
    And I click the title of "install"
    Then the margin holds the conversation
    And the row "install" keeps the edges it had

  Scenario: Moving the caret to a row with no chat leaves the margin without a conversation
    Given I open the outline "house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I click the title of "order"
    Then the page has a margin
    When I press "ArrowDown"
    Then the page has no margin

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
    And the margin shows the chat "finishes-chat" asleep
    When I press the margin's chat "finishes-chat"
    Then the margin holds the conversation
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

  Scenario: On a wide page the margin follows the caret and the fold holds no transcript
    Given I open the outline "house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I click the title of "order"
    Then the margin holds the conversation
    And the fold on "order" holds no conversation
    When I click the title of "install"
    Then the page has no margin
    And the fold on "order" holds no conversation

  Scenario: Two wide panes on the same outline draw one transcript
    Given I make the window wide enough for a split margin
    And I open the address "/s/house.olai/house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I focus pane 0
    And I click the title of "order"
    When I focus pane 1
    And I click the title of "order"
    Then there are 2 panes
    And the whole window draws one conversation
    And the margin holds the conversation
    And one margin names the conversation as shown in the margin

  Scenario: A wide pane's margin and a narrow pane's fold draw one conversation
    Given I make the window wide enough for a split margin
    And I open the address "/s/house.olai/house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When the window is 2400 by 1000
    And I widen the first pane by dragging its divider
    And I focus pane 0
    And I click the title of "order"
    Then there are 2 panes
    And the page has a margin
    And the margin holds the conversation
    And the whole window draws one conversation
    And the fold on "order" holds no conversation
    And the fold on "order" says it is shown in the margin
    And there should be no page errors

  Scenario: The margin's box stays inside the window at 900 tall
    Given I make the window wide enough for a split margin
    And the window is 1900 by 900
    And I open the outline "house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I click the title of "order"
    Then the margin holds the conversation
    And the margin has one transcript and one box
    And Send is at most a line above the foot of the screen
    And there should be no page errors

  Scenario: A conversation open in another pane is not drawn in the margin but named there
    Given I make the window wide enough for a split margin
    And I open the outline "house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "order"
    And the node agent's fold is ready
    When I open the chat beside from the agent line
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
