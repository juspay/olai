@omp @scratch:chat
Feature: Oh My Pi's question is drawn once, as a form
  omp's `ask` tool puts its question to olai as one form elicitation, since
  olai advertises `elicitation.form`, and announces the `ask` call beside it.
  The form is the question, so the call is not drawn as a second card.

  Background:
    Given I open the outline "house.olai"
    And I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready

  Scenario: The form is drawn with its options, the call is not, and the answer reaches omp
    When I ask the agent "ask"
    Then the chat shows a question
    And the question offers "red"
    And the question offers "blue"
    And the conversation draws no tool call
    When I choose "blue"
    And I answer the question
    Then the agent's answer mentions "the colour is blue"
    And the agent is idle
    And the question has been answered
    And the conversation draws no tool call

  Scenario: Declining the form ends omp's call, and the conversation goes on
    When I ask the agent "ask"
    Then the chat shows a question
    When I dismiss the question
    Then the question says I dismissed it
    And the agent is idle
    And the chat says the turn was cancelled
    When I ask the agent "hello"
    Then the agent's answer mentions "omp says: hello"
