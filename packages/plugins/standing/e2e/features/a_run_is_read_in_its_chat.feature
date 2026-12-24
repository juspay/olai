@scratch:standing
Feature: A run's steps are behind one line in the instruction's chat
  Nobody types in an instruction's chat, so the message that switched it on and
  every run since fold to one line: the newest run's first line and how many
  messages came before it. A press opens the line to the run's message and each
  step the agent took, its report among them.

  Scenario: After a run reports, its chat is one shut line that opens to the run's message and its report
    Given "plants" in "house.olai" runs every day half a day from now
    And the standing agent reports "Water the tomatoes tonight" because "The tomatoes row is still open."
    When I open the app
    And I open the outline "house.olai"
    And I open the node menu of "plants"
    And I choose "Turn on" from the node menu
    Then the standing chip of "plants" says it runs next half a day from now
    When I open the node menu of "plants"
    And I choose "Run now" from the node menu
    Then the runs under "plants" in "house.olai" are "done"
    When I unfold node agent "plants"
    Then the chat of "plants" folds standing's message and the answer to a line saying "Standing run of “say which plants need water today”"
    And the folded line in the chat of "plants" counts 1 earlier
    When I open the folded line in the chat of "plants"
    Then the open line in the chat of "plants" shows standing's message "Standing run of “say which plants need water today”"
    And the open line in the chat of "plants" shows the step "Report a standing run" done
    And there should be no page errors
