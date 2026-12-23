@scratch:standing
Feature: An agent writes a standing instruction, and only a person turns it on
  Any agent may write a row with `standing-when`. Its write of `standing-on` is
  refused with the reason, and the chip says the instruction is off. A person's
  Turn on gives the row a chat of its own, whose first message is standing's,
  and writes this computer's name into the file.

  Scenario: An instruction an agent wrote stays off until a person presses Turn on
    When I open the app
    And I open the outline "house.olai"
    And I open the "claude" agent on node "chores"
    And the node agent's fold is ready
    # The first message carries olai's teaching with it, so the call goes second.
    And I ask the agent "hello"
    Then the agent's answer mentions "you said: hello"
    When I ask the agent "olai outlines_add {\"parent\":\"chores\",\"id\":\"compost\",\"title\":\"say whether the compost needs turning\",\"props\":{\"standing-when\":\"every day at 00:00\"}}"
    Then the agent's answer mentions "\"captured\""
    When I ask the agent "set property compost standing-on cucumber"
    Then the agent's answer mentions "it switches a standing instruction on, and only a person's press on its row may do that"
    And the row "compost" in "house.olai" carries no "standing-on"
    And the standing chip of "compost" says "Off"
    When I close the agent fold
    And I open the node menu of "compost"
    And I choose "Turn on" from the node menu
    Then the standing chip of "compost" says it runs next at midnight
    And the row "compost" in "house.olai" carries "standing-on" as "cucumber"
    And the row "compost" in "house.olai" carries "chat-read-only" as "standing"
    When I unfold node agent "compost"
    Then the chat of "compost" opens with standing's message
    And the agent's answer mentions "Standing instruction switched on: “say whether the compost needs turning”, every day at 00:00, on cucumber."
    And there should be no page errors

  Scenario: A row whose rule olai does not know says so, and Turn on names the four rules
    Given "pantry-list" in "house.olai" is a standing instruction "every fortnight"
    When I open the app
    And I open the outline "house.olai"
    Then the standing chip of "pantry-list" says "Not a time olai knows"
    When I open the node menu of "pantry-list"
    And I choose "Turn on" from the node menu
    Then the node menu of "pantry-list" says "“list what the pantry is low on” has no time olai knows; write `standing-when` as `every day at 08:00`, `every weekday at 08:00`, `every week on monday at 08:00` or `every month on day 1 at 08:00`."
    And the row "pantry-list" in "house.olai" carries no "standing-on"
    And there should be no page errors

  Scenario: A row that already has an ordinary chat is refused, because that chat can change notes
    Given "chores" in "house.olai" is a standing instruction "every day at 00:00"
    When I open the app
    And I open the outline "house.olai"
    And I open the "claude" agent on node "chores"
    And the node agent's fold is ready
    And I close the agent fold
    And I open the node menu of "chores"
    And I choose "Turn on" from the node menu
    Then the node menu of "chores" says "“weekly chores” already has a chat of its own, which can change your notes; put the instruction on a row of its own."
    And the row "chores" in "house.olai" carries no "standing-on"
    And there should be no page errors
