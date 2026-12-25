@scratch:good
Feature: A picture in a chat reply shows its file as it is now
  An agent draws a picture of the vault in its answer the two ways a vault's
  markdown can: `![[live.svg]]`, found by name, and `![](art/live.svg)`, by
  path. Either way the picture is the FILE, not the moment the answer was
  written: rewrite the file and every answer that draws it — an old one as
  much as the newest — shows the new picture, as the pane showing the file
  does. Take the file away and both say it could not be drawn; put it back
  and both are the picture again. None of it needs a reload.

  Scenario: A rewritten picture is redrawn in every reply that draws it
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16" fill="red"/></svg>
      """
    And the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    # THE PICTURE ON THE LEFT, the conversation about it on the right.
    And I open the address "/s/art%2Flive.svg/chat%2Fnotes%2Fplan.md?f=1"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And pane 0 is showing "/art/live.svg"
    And the chat page conversation is ready
    And I mark the page
    # REPLY 1 IS THE CONVERSATION'S OWN HISTORY, which the tied chat opens
    # with; the answers this scenario asks for are replies 2 and 3.
    When I ask the agent "embed art/live.svg"
    Then the pictures in reply 2 are 24 by 16
    When I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="32"><rect width="48" height="32" fill="blue"/></svg>
      """
    And I ask the agent "embed art/live.svg"
    Then the pictures in reply 3 are 48 by 32
    # THE OLD ANSWER TOO: it drew the file, and the file is this now.
    And the pictures in reply 2 are 48 by 32
    And pane 0 is showing "/art/live.svg"
    And the picture's natural size is 48 by 32
    And the page has not reloaded
    And there should be no page errors

  # AN ANSWER ARRIVES IN PIECES, and every piece replaces the reply's HTML:
  # the pictures in it are drawn again each time, each at its file's address,
  # which the browser already holds — so the file is asked for once.
  Scenario: A reply that arrives in pieces draws its pictures, asking for the file once
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="32"><rect width="48" height="32" fill="blue"/></svg>
      """
    And the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "embed-streamed art/live.svg"
    Then the agent's answer mentions "That is the end of the pictures."
    And the pictures in reply 2 are 48 by 32
    And the page asked for "art/live.svg" once, at its revision
    And there should be no page errors

  Scenario: A picture asked for at a width keeps it when its file is rewritten
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16" fill="red"/></svg>
      """
    And the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "embed art/live.svg 40"
    Then the pictures in reply 2 are 24 by 16
    And the pictures in reply 2 are drawn 40 pixels wide
    When I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="32"><rect width="48" height="32" fill="blue"/></svg>
      """
    Then the pictures in reply 2 are 48 by 32
    And the pictures in reply 2 are drawn 40 pixels wide
    And there should be no page errors

  # ONE FETCH PER REVISION: a reply drawing a file the directory holds asks
  # for it at that revision from the first draw, never first by the bare
  # address and then again.
  Scenario: A reply asks for its picture at the file's revision, never by the bare address
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16" fill="red"/></svg>
      """
    And the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    When I ask the agent "embed art/live.svg"
    Then the pictures in reply 2 are 24 by 16
    And the page never asked for "art/live.svg" by its bare address
    When I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="32"><rect width="48" height="32" fill="blue"/></svg>
      """
    Then the pictures in reply 2 are 48 by 32
    And the page never asked for "art/live.svg" by its bare address
    And there should be no page errors

  Scenario: A picture whose file goes says so, and is drawn again when it comes back
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="32"><rect width="48" height="32" fill="blue"/></svg>
      """
    And the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    And I mark the page
    When I ask the agent "embed art/live.svg"
    Then the pictures in reply 2 are 48 by 32
    When I watch what the page asks for
    And I remove the served file "art/live.svg"
    Then reply 2 says both its pictures could not be drawn
    And the page has not asked for "art/live.svg" since I started watching
    And there should be no page errors
    When I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="64" height="40"><rect width="64" height="40" fill="green"/></svg>
      """
    Then the pictures in reply 2 are 64 by 40
    And the page has not reloaded
    And there should be no page errors

  # A FETCH THAT FAILS IS NOT THE LAST WORD while the file is still there: a
  # file caught half written, or holding bytes that are not a picture, is the
  # box until its next revision, and then the picture again — whichever way
  # it was written.
  Scenario: A picture whose bytes could not be drawn is drawn again at the file's next revision
    Given I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="32"><rect width="48" height="32" fill="blue"/></svg>
      """
    And the vault holds "notes/plan.md" saying "# Plan"
    And another writer ties a chat to the note "notes/plan.md" as "plan-chat"
    And I open the address "/chat/notes/plan.md"
    Then the note "notes/plan.md" carries a chat as "plan-chat"
    And the chat page conversation is ready
    And I mark the page
    When I ask the agent "embed art/live.svg"
    Then the pictures in reply 2 are 48 by 32
    When I rewrite "art/live.svg" as:
      """
      this is not a picture
      """
    Then reply 2 says both its pictures could not be drawn
    When I rewrite "art/live.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" width="64" height="40"><rect width="64" height="40" fill="green"/></svg>
      """
    Then the pictures in reply 2 are 64 by 40
    And the page has not reloaded
