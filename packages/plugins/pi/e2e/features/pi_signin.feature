@pi @scratch:chat
Feature: Signing in to pi from inside olai
  pi-acp lists one `terminal` sign-in method. It runs pi's own screen, which a
  person drives at a terminal: a pipe and a paste box cannot finish it. The
  method runs the `pi` the adapter wraps, bare, so olai draws that `pi`, by
  the path of the copy it runs, as the command to run by hand, and starts
  nothing.

  Background:
    Given I open the outline "house.olai"
    And I open the "pi" agent on node "kitchen"
    And the node agent's fold is ready

  @signin
  Scenario: /login shows pi's own sign-in as a command to run, and runs nothing
    When I type "/login" into the chat
    And I send the chat message
    Then the panel offers a sign-in
    And the sign-in shows "pi_terminal_login" as a command to run by hand
    # The program is the stand-in `pi`, with nothing after it: not the
    # adapter's own `pi-acp --terminal-login`, which would look for `pi` on
    # the person's `PATH`.
    And the command to run by hand ends with "e2e/fake/pi"
    And pi's own sign-in was not started
    # ... and the chooser stays what it is: nothing is running, so there is no
    # output, no paste box and nothing to cancel.
    And the panel offers a sign-in
