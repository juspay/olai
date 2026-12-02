Feature: Codex drives the codex olai downloads, and never one of its own
  The Codex adapter olai ships carries no `codex`. The engine hands it the
  copy agent-distro publishes, downloaded the first time a conversation with
  Codex starts, or the one `OLAI_CODEX` names. The stand-in adapter refuses
  to start without one, as the real one does.

  Background:
    Given I open the outline "house.olai"
    And I mark the page

  @codex @fetch:codex @scratch:chat
  Scenario: The first Codex conversation downloads codex and drives that copy
    When I press the agent start pill on "kitchen"
    Then the agent menu row for "codex" stands "to-fetch"
    When I pick "codex" in the agent menu
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    And there should be no page errors

  @codex @scratch:chat
  Scenario: OLAI_CODEX names the codex the adapter drives, and nothing is downloaded
    When I press the agent start pill on "kitchen"
    Then the agent menu row for "codex" stands "here"
    When I pick "codex" in the agent menu
    And the node agent's fold is ready
    And I ask the agent "which copy"
    Then the conversation's latest answer is "copy: none"
    And there should be no page errors

  # A MACHINE NOBODY HAS SIGNED IN TO CODEX ON, which is every new one: the
  # real Codex CLI shakes hands, advertises a session list, and then refuses
  # `session/list` with `Authentication required` until it has an account. A
  # copy held to THAT answer could never be started, and signing in happens in
  # a conversation — so the check holds the copy to the handshake alone
  # (`olai-plugin-chat`'s `agents/answers.ts`), and the sign-in is offered
  # where it can be pressed. The stand-in copy is signed out the way a real one
  # is: its `codex` says so when the adapter asks it `login status`, in every
  # directory it is started in.
  @codex @fetch:codex @scratch:chat @signin
  Scenario: Nobody is signed in: the copy that downloads is still held, and its conversation offers the sign-in
    Given agent-distro publishes copy 1 of "codex" that nobody is signed in to
    When I press the agent start pill on "kitchen"
    And I pick "codex" in the agent menu
    Then the panel says the conversation could not be opened
    And the refusal is in the agent's own words, "Authentication required"
    And the panel offers a sign-in
    And the sign-in names no current account
    And the sign-in offers "chat-gpt-device-code"
    # ...AND THE COPY IS THIS MACHINE'S ALL THE SAME: it answered the handshake,
    # which is the only thing the check decides, so the row holds it and asks
    # for nothing. A copy nothing held would leave the sign-in above with no
    # agent to be made in.
    When I open the plugins panel
    Then the agent downloads row lists "codex" holding "codex-cli 0.0.0-fake copy 1"
    And the agent downloads row asks for nothing about "codex"
    When I close the plugins panel
    # ...AND THE SIGN-IN FINISHES WHAT THE PRESS STARTED, on the copy that was
    # held: the conversation opens itself once the agent has what it was
    # missing, and the copy that answers is the downloaded one.
    When I press the sign-in for "chat-gpt-device-code"
    Then the card sends them to "chatgpt.com"
    When the person finishes signing in
    Then the panel offers no sign-in
    And the panel shows no such refusal
    And the agent is idle
    When I ask the agent "which copy"
    Then the conversation's latest answer is "copy: 1"
    And there should be no page errors
