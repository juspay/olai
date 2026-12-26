@omp @scratch:chat
Feature: Signing in to Oh My Pi from inside olai
  olai advertises `auth.terminal`, so omp lists a `terminal` sign-in method
  beside its `agent` one. That method launches omp's own setup screens, which
  a person drives with the arrow keys at a terminal: a pipe and a paste box
  cannot finish it. So olai draws the command to run by hand, with the path of
  the copy it runs in front of it, and starts nothing.

  Background:
    Given I open the outline "house.olai"
    And I open the "Oh My Pi" agent on node "kitchen"
    And the node agent's fold is ready

  @signin
  Scenario: /login shows omp's setup as a command to run, and runs nothing
    When I type "/login" into the chat
    And I send the chat message
    Then the panel offers a sign-in
    And the sign-in shows "terminal" as a command to run by hand
    And the command to run by hand includes "e2e/fake/omp acp --acp-terminal-auth"
    And omp's own setup was not started
    # ... and the chooser stays what it is: nothing is running, so there is no
    # output, no paste box and nothing to cancel.
    And the panel offers a sign-in

  Scenario: Using the credentials already on the machine is answered, and the conversation goes on
    # omp's other method, `agent`, signs nobody in: it says to use what is
    # already configured, and omp answers it `{}`. So pressing it closes the
    # chooser, and the conversation talks to omp as before.
    When I type "/login" into the chat
    And I send the chat message
    Then the panel offers a sign-in
    And the sign-in offers "agent"
    When I press the sign-in for "agent"
    Then the panel offers no sign-in
    And omp's own setup was not started
    When I ask the agent "hello"
    Then the agent's answer mentions "omp says: hello"
