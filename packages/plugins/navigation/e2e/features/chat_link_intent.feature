@scratch:chat
Feature: Chat references share the app link vocabulary
  Background:
    Given I open the outline "house.olai"
    And I show the done nodes
    And I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    When I drop row "order" into the conversation
    And I ask the agent "context"
    Then the agent's answer says "order is the node titled order the new cabinets"

  Scenario Outline: Native reference anchors work with every in-app gesture
    When I activate the unified "<surface>" link with "<gesture>"
    Then the unified destination row "order" is selected in pane <pane>
    And there should be no page errors

    Examples:
      | surface | gesture | pane |
      | chat-code | click | 0 |
      | chat-code | Enter | 0 |
      | chat-code | Alt | 1 |
      | chat-code | Alt-Shift | 1 |
      | chat-reference | click | 0 |
      | chat-reference | Enter | 0 |
      | chat-reference | Alt | 1 |
      | chat-reference | Alt-Shift | 1 |

  Scenario Outline: Chat references retain browser modifiers and previews
    Then the unified "<surface>" link leaves "Ctrl" to the browser
    And the unified "<surface>" link leaves "Meta" to the browser
    And the unified "<surface>" link leaves "middle" to the browser
    And the unified "<surface>" link previews "order the new cabinets"

    Examples:
      | surface |
      | chat-code |
      | chat-reference |

  Scenario Outline: Written node links use the same reveal destination
    When I ask the agent "links"
    Then the agent's answer mentions "the order row"
    When I activate the unified "chat-written" link with "<gesture>"
    Then the unified destination row "order" is selected in pane <pane>
    And there should be no page errors

    Examples:
      | gesture | pane |
      | click | 0 |
      | Enter | 0 |
      | Alt | 1 |
      | Alt-Shift | 1 |

  # A CHAT HAS ITS OWN ADDRESS, and a plain press on a Chats row opens that
  # page alone. `Alt` and `Alt` + `Shift` remain the ways to open it beside.
  Scenario Outline: A plain press on the roster row opens the chat as a press does
    When I show the Chats list
    When I activate the unified "roster" link with "<gesture>"
    Then the chat "kitchen" is open as a press opens it
    And there should be no page errors

    Examples:
      | gesture |
      | click   |
      | Enter   |

  Scenario Outline: Alt on the roster row opens the chat beside
    When I show the Chats list
    When I activate the unified "roster" link with "<gesture>"
    Then pane 1 is showing "/chat/kitchen"
    And there are 2 panes
    And there should be no page errors

    Examples:
      | gesture   |
      | Alt       |
      | Alt-Shift |

  Scenario: A roster row lands on the conversation, not the file that holds it
    When I show the Chats list
    When I activate the unified "roster" link with "click"
    Then the chat "kitchen" is open as a press opens it
    # THE CHAT IS NOT INSIDE ANYTHING: its page is headed by the name of the
    # row it belongs to and draws no trail above it.
    And the chat page shows no breadcrumb
    And there should be no page errors

  Scenario: Written transcript links retain browser gestures and preview
    When I ask the agent "links"
    Then the agent's answer mentions "the order row"
    And the unified "chat-written" link leaves "Ctrl" to the browser
    And the unified "chat-written" link leaves "Meta" to the browser
    And the unified "chat-written" link leaves "middle" to the browser
    And the unified "chat-written" link previews "order the new cabinets"

  Scenario: Roster anchors retain browser gestures and preview
    When I show the Chats list
    Then the unified "roster" link leads to "/chat/kitchen"
    And the unified "roster" link leaves "Ctrl" to the browser
    And the unified "roster" link leaves "Meta" to the browser
    And the unified "roster" link leaves "middle" to the browser
    And the unified "roster" link previews "kitchen"

  Scenario Outline: Chat local fragments stay outside navigation and tab menus
    When I ask the agent "fragments"
    Then the agent's answer mentions "Local footnote"
    And the local "<kind>" fragment stays in its content
    Examples:
      | kind |
      | chat |
      | chat-footnote |

  Scenario: Ctrl-clicking the roster does not visit the conversation
    When I close the agent fold
    And I show the Chats list
    Then the unified "roster" link leaves "Ctrl" to the browser
    And the address is "/chats"
