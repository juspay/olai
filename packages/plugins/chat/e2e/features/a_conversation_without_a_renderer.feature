@scratch:chat
Feature: A conversation waits for the markdown renderer once, and never forever
  An agent's prose is markdown, so a transcript needs the pipeline chunk
  (`markdown-ui`'s `chunk.ts`, ~390 KB) that this app fetches beside the first
  paint rather than inside it. Drawn before it lands, every row would be drawn
  as source, subscribe to the arrival for itself, and be drawn again — hundreds
  of subscribers to one signal for a conversation restored into a tab, and
  hundreds of second renders. So the WHOLE LIST waits, once, at the top of
  `Transcript.tsx`; the shell preloads the chunk, so what that costs a reader
  is about a frame.

  Which makes the chunk that is NEVER COMING this feature's real subject. The
  gate is the arrival's third state — still coming — rather than "not here": a
  list that read it as "not here" would wait for a file nobody is going to
  send, and would leave a reader an EMPTY pane. Not even their own words, which
  are drawn as plain text and never needed a parser at all.

  There ARE page errors in the second scenario — the refused fetch is reported
  in the console, deliberately — so the usual step is absent from it. The
  chunk is held up and landed by the markdown row's own steps, which is where
  the document's and the title's halves of this are held
  (`plugins/markdown/e2e/features/markdown_arrives.feature`).

  # The wait itself, which the rest of the design rests on: the rows are held
  # — not drawn as source and swapped — until the renderer is here, and then
  # the conversation lands whole and rendered.
  Scenario: While the renderer is on its way the rows are held, and they land rendered
    Given the markdown pipeline is held up
    And I open the outline "house.olai"
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "**matte** worktop"
    # THE TURN IS OVER and the rows are still not on the page: the wait is the
    # list's, so what is held is the whole conversation rather than a block
    # inside a row that was already drawn.
    And the agent is idle
    Then the conversation holds no rows
    When the markdown pipeline arrives
    # The same words, rendered: the marks are elements rather than characters,
    # so the agent's source is no longer in the text of the pane. A person's
    # words are not markdown and are drawn as they were typed.
    Then the chat eventually shows "you said: matte worktop"
    And the chat shows my message "**matte** worktop"
    And there should be no page errors

  # A renderer that never comes stops being waited for, and the rows are drawn
  # as source — the sentence `Transcript.tsx` makes over its `<Show>`, held
  # here. An empty transcript is the failure this is written against.
  Scenario: A renderer that never comes stops being waited for, and the rows are drawn as source
    Given the markdown pipeline never arrives
    And I open the outline "house.olai"
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "**matte** worktop"
    # The person's own words first: they are not markdown, and a gate left
    # shut would keep them off the page as surely as the agent's answer.
    Then the chat shows my message "**matte** worktop"
    And the chat eventually shows "you said: **matte** worktop"
    And the conversation is drawn without its renderer
