@share-scratch
Feature: Documents
  A `.md` under the served directory is a document with a page of its own.
  The sidebar's file tree lists it under its folders whether or not an outline names it.
  A relative link in a node's note opens the document on its own page.

  The markdown is the same pipeline a note goes through, so what is proved here
  is proved for notes too: fenced code highlighted without a byte fetched from
  anywhere but this server, footnotes that link to their own note, and pictures
  that are files in the served directory and nowhere else. Scratch scenarios
  share a restored copy per worker (`@share-scratch`); scenarios marked
  `@own-scratch` keep a private copy for their isolation requirements.

  @corpus:good
  Scenario: Every document found has a page, and the sidebar says so
    When I open the app
    # Folders start collapsed; open `notes` so the nested document is listed.
    When I expand the folder "notes"
    Then the documents listed are "finishes.md, kitchen-sink.md, notes/palette.md"
    Given I mark the page
    When I click the document "notes/palette.md"
    Then the document open is "notes/palette.md"
    And the document page draws its path "notes/palette.md" first
    And the address is "/notes/palette.md"
    # A route, not a reload: the page answered in place.
    And the page has not reloaded
    And there should be no page errors

  # The ⌘K row of the `.olai`/`.md` parity table. The palette streamed node
  # hits and captured a line to the inbox, and offered no way to a document at
  # all: a reader who knew the file existed had to leave the modal, find the
  # sidebar and open the folder it lives in.
  #
  # What a row is keyed on is the whole of the promise, and it is deliberately
  # narrow: the file's NAME and the folder it sits in. Nothing here reads a
  # body — searching what is INSIDE a document is a different question with an
  # item of its own, and the grammar in this box still selects nodes.
  @corpus:good
  Scenario: The ⌘K palette opens a document by name
    Given I open the outline "house.olai"
    And I mark the page
    When I press the palette shortcut
    And I type "palette" into the palette
    Then the palette lists the document "notes/palette.md"
    When I pick the palette item "palette.md"
    Then the document open is "notes/palette.md"
    And the address is "/notes/palette.md"
    # A route, not a reload: the same page the sidebar's row opens.
    And the page has not reloaded
    And there should be no page errors

  # The header's search button opens the same palette, so a reader who never
  # learnt the chord reaches the same document the same way.
  @corpus:good
  Scenario: The header's search button finds the same document
    Given I open the outline "house.olai"
    When I search from the header for "palette"
    Then the palette lists the document "notes/palette.md"
    When I pick the palette item "palette.md"
    Then the document open is "notes/palette.md"
    And the address is "/notes/palette.md"
    And there should be no page errors

  # File rows include both rendered documents and whole outlines.
  @corpus:good
  Scenario: The palette finds document paths and whole outline names
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "notes/" into the palette
    Then the palette lists the document "notes/palette.md"
    When I type "garden" into the palette
    Then the palette lists the document "garden.olai"

  @corpus:good
  Scenario: A document is a page of its own, at its own address
    When I open the document "finishes.md"
    Then the document open is "finishes.md"
    And the document renders bold text "matte"
    And there should be no page errors

  # `kitchen-sink.md` is the page a person changing how markdown is SET opens in
  # both themes — every mark the pipeline claims, once each. Most of what it is
  # for cannot be asserted (whether an `h4` reads as a heading is a question for
  # an eye), so what is pinned here is the handful that can go silently wrong
  # and stay wrong: the page pushed sideways by one unbreakable word, a task
  # list drawn with two markers, and a value in a table split into two words.
  @corpus:good
  Scenario: The whole markdown surface is drawn without breaking the page
    When I open the document "kitchen-sink.md"
    Then nothing overflows the pane
    And the task list is drawn with checkboxes and no bullets
    And no code span in a table is broken across lines
    # Nix, because this repository is built with it and its own docs are full of
    # `nix` fences: an unregistered language is grey text, not an error.
    And the document highlights a code block as "nix"
    And the document highlights a code block as "ts"
    And there should be no page errors

  # Survey and jump. A document long enough to be worth opening is long enough
  # to be lost in, and the two halves of the answer are one feature: an id and a
  # link on every heading, and a contents derived from them at view time. There
  # is nothing stored to go stale — what a line of the contents points at is an
  # id the rendered page is carrying.
  #
  # Contents arrives as ONE CLOSED LINE with no box round it, so the first
  # thing under the page's head is the document's own text; a click opens it.
  @corpus:good
  Scenario: A document opens with its contents shut, and a click opens it
    When I open the document "kitchen-sink.md"
    Then the contents is shut
    And the contents is drawn as one line with no box
    And the contents lists every heading in the document
    When I open the contents
    Then the contents is open
    # The collapse is the platform's, so this is the element's own state and
    # not a flag beside it.
    When I shut the contents
    Then the contents is shut
    And there should be no page errors

  # `open` is an attribute the BROWSER owns once a reader has touched it, so
  # "shut on arrival" is only true of a document that gets its own `<details>`.
  # This pins the PROMISE rather than either mechanism that keeps it (the
  # keyed block in `Toc.tsx`, and the frame a new body has not arrived in yet)
  # — it stays green while at least one of them holds, and says so when
  # neither does. Asked in both directions, because coming BACK to the document
  # you opened it on is the sharp half. ONE PANE moving between documents is
  # the subject, so the documents link to each other and the reader reads on:
  # a link in a document moves the pane in the tab it is in.
  @scratch:good
  Scenario: A contents opened on one document does not follow you to the next
    Given I rewrite "notes/wiring.md" as:
      """
      # Wiring

      ## Upstairs

      Two circuits, and [the lighting](lighting.md) they feed.

      ## Downstairs

      One more, on its own breaker.
      """
    And I rewrite "notes/lighting.md" as:
      """
      # Lighting

      ## Lamps

      Fed by [the wiring](wiring.md).

      ## Switches

      One by each door.
      """
    And I open the document "notes/wiring.md"
    And I open the contents
    When I click the document link "the lighting"
    Then the document open is "notes/lighting.md"
    And the contents is shut
    When I click the document link "the wiring"
    Then the document open is "notes/wiring.md"
    And the contents is shut

  # The line is reached as a reader reaches it: open Contents, then the line.
  @corpus:good
  Scenario: A line of the contents lands on its heading
    When I open the document "kitchen-sink.md"
    Then the contents is shut
    When I follow the contents line "Footnotes"
    Then the contents is open
    # The address, because the whole point of an anchor is that it can be
    # copied and handed to somebody — and it is asked against the HEADING,
    # because a fragment that names nothing changes the address too.
    And the address names the heading "Footnotes"
    And the heading "Footnotes" is at the top of the pane

  # The footnote handler puts a hidden "Footnotes" heading over the notes, for
  # a screen reader to jump to. The author wrote no such heading, so it is no
  # line of the contents — it was, aimed at an anchor the reader never saw.
  @scratch:good
  Scenario: The footnotes' own label is not a line of the contents
    Given a document with footnotes is served as "footnoted.md"
    When I open the document "footnoted.md"
    Then the contents lines are "Footnoted, Beds"

  # A marker and its way back are links between two places of one text. In a
  # document they were spelled as heading routes: a press rewrote the address
  # and pushed history, and Alt opened a second pane on a heading that is not
  # there. A press moves the reader and nothing else, as it does in a note.
  @scratch:good
  Scenario: A footnote in a document goes to its note and leaves the address alone
    Given a document with footnotes is served as "footnoted.md"
    When I open the document "footnoted.md"
    And I press the footnote marker "1"
    Then the footnote "Brass note." is in view
    And the press left the address and the history alone
    When I press the way back from the footnote "Brass note."
    Then the footnote marker "1" is in view
    And the press left the address and the history alone
    When I press the footnote marker "1" with Alt
    Then there are 1 panes
    And the press left the address and the history alone
    And there should be no page errors

  # The page's verbs are words until pointed at: an outlined pair above every
  # document was louder than its path. The keyboard reaches each and draws its
  # border as the pointer does, so a person tabbing sees where they are.
  @corpus:good
  Scenario: Edit and Delete… are words until pointed at or reached by the keyboard
    When I open the document "kitchen-sink.md"
    And the pointer is away from the controls
    Then the document's "Edit" is a word with no border
    And the document's "Delete…" is a word with no border
    When I point at the document's "Edit"
    Then the document's "Edit" is outlined
    And the document's "Delete…" is a word with no border
    When I click the document's path and press Tab
    And the pointer is away from the controls
    Then the document's "Edit" has the keyboard, and is outlined
    When I press "Tab"
    Then the document's "Delete…" has the keyboard, and is outlined
    And the document's "Edit" is a word with no border
    And there should be no page errors

  # A `.md` may open with a `---` block, and the block is the document's own
  # RECORD rather than the first thing it says. It was neither: the parser had
  # no frontmatter extension, so the fence came out as a thematic break and
  # `agent: claude-opus` as a setext `<h2>` — with an anchor on it, and a line
  # in the contents naming a section the document does not have.
  #
  # `notes/palette.md` carries one now, and the contents is asked for its LINES
  # rather than held to the headings the page drew: a phantom heading is in
  # both, so the comparison next door is satisfied by it.
  @corpus:good
  Scenario: A document's frontmatter is the page's run, not its prose
    When I open the document "notes/palette.md"
    Then the document does not draw the text "agent: claude-opus"
    And the document draws no rule
    And the contents lines are "Palette, What the block above has to do"
    # THE RECORD, as the same run a node's own page draws — under the path,
    # above the body. Hiding the block from the render (#302) left this page
    # drawing the facts nowhere; the run is where they live now. A list value
    # is drawn joined, the way a node's is.
    And the document shows the property "agent" holding "claude-opus"
    And the document shows the property "date" holding "2026-09-01"
    And the document shows the property "owners" holding "alice, bob"
    And the document shows the property "tags" holding "#swatches"
    And there should be no page errors

  # The other half of the same ruling: a file that wrote no block looks the
  # way it did before there were properties. An empty run is not drawn, which
  # is the node's own rule over the same map — inventing a "no properties"
  # line would be a second spelling of absence.
  @corpus:good
  Scenario: A document with no frontmatter shows no properties
    When I open the document "finishes.md"
    Then the document shows no properties
    And there should be no page errors

  # The third state of the same run: off while the editor is open, because
  # the editor is the YAML, and two spellings of one block on one screen is
  # what the drawer exists not to be. Cancel puts it back; nothing is written.
  @corpus:good
  Scenario: A document's properties are hidden while editing
    When I open the document "notes/palette.md"
    Then the document shows the property "agent" holding "claude-opus"
    When I start editing the document
    Then the document shows no properties
    When I cancel the document editor
    Then the document shows the property "agent" holding "claude-opus"

  # The other half of the same block: what the document is CALLED. The title is
  # the first line of its PROSE — the sidebar, the palette and every row that
  # names a document said `---` before, because the fence was the first line
  # with anything on it.
  #
  # …and the door this whole item is. A document's frontmatter keys are the
  # same open namespace a node's properties are, so `prop:` selects one, and
  # the row says which key was the reason exactly as a node's row does.
  @corpus:good
  Scenario: A document is found by a property its frontmatter writes
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "prop:agent=claude-opus" into the palette
    Then the palette lists the document "notes/palette.md"
    And the palette result for the document "notes/palette.md" is called "Palette"
    And the palette result "Palette" shows the property "agent" holding "claude-opus"
    And the palette result "Palette" marks "agent" as why it matched
    And there should be no page errors

  # The title is the first line's WORDS: markup on it is the page's business,
  # and the name every row uses is what a reader sees there.
  @scratch:good
  Scenario: A document whose first line holds markup is called by that line's words
    Given I open the outline "house.olai"
    When I rewrite "notes/palette.md" as:
      """
      **Palette** for the [kitchen](../house.olai)
      """
    And I press the palette shortcut
    And I type "Palette" into the palette
    Then the palette result for the document "notes/palette.md" is called "Palette for the kitchen"
    And there should be no page errors

  # A text nested past the parse's bound is still formatted: quotes nest as far
  # as a hundred columns, and what is past that is drawn as its words, rather
  # than the parse spending seconds on the shape or the page refusing it.
  @scratch:good
  Scenario: A text quoted past the bound is drawn a hundred quotes deep, and the rest as its words
    When I rewrite "notes/deep.md" as:
      """
      >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>> far down
      """
    And I open the document "notes/deep.md"
    Then the document draws quotes 100 deep, the deepest holding the text "> far down"
    And there should be no page errors

  # A property is a property and NOT a record — except `tags:`, which holds the
  # document's tags, as Obsidian reads it. The block carries a `date:` and a
  # list of names on purpose: neither becomes the thing it resembles, and both
  # are still findable by the name they actually have.
  @corpus:good
  Scenario: A frontmatter tags key holds tags; any other key is not a tag and not a day
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "#swatches" into the palette
    Then the palette lists the document "notes/palette.md"
    When I type "@alice" into the palette
    Then the palette lists no document "notes/palette.md"
    When I type "date:2026-09-01" into the palette
    Then the palette lists no document "notes/palette.md"
    When I type "prop:date=2026-09-01" into the palette
    Then the palette lists the document "notes/palette.md"

  # A note is a tree row, not a page: it is drawn under a title the page owns,
  # three of them on screen at once. `catch-up`'s note has two headings, so a
  # contents WOULD be drawn here if this were decided by the markdown rather
  # than by what kind of thing is being read.
  @corpus:good
  Scenario: A note has headings and no contents
    When I open the node "catch-up"
    Then the note has headings of its own
    And there is no contents on the page
    And there should be no page errors

  # A node links to a document on its own page.
  @corpus:good
  Scenario: A linked document is reached on its own page
    Given I open the outline "house.olai"
    When I follow the document link on "install"
    Then the document open is "finishes.md"

  @corpus:good
  Scenario: A relative picture is served from the directory it lives in
    When I open the document "finishes.md"
    Then the picture "/media/art/handle.png" is drawn in the document
    And requesting "/media/art/handle.png" answers 200 with type "image/png"
    # `notes/palette.md` names the same picture through `../`, so it is
    # resolved against the document's own directory rather than the root.
    When I open the document "notes/palette.md"
    Then the picture "/media/art/handle.png" is drawn in the document

  # An SVG is a picture a document may draw. It reaches the page only as an
  # `<img>`, which does not run it, and the route answers it sandboxed when it
  # is reached any other way. `art/diagram.svg` carries a script that tries to
  # mark this tab.
  @scratch:good
  Scenario: An SVG a document names is drawn, and does not run
    Given I rewrite "pictured.md" as:
      """
      # Pictured

      ![a diagram](art/diagram.svg)
      """
    When I open the document "pictured.md"
    Then the picture "/media/art/diagram.svg" is drawn in the document
    And no svg has run in this tab
    And the page requested nothing off this server
    And requesting "/media/art/diagram.svg" answers it sandboxed
    And there should be no page errors

  @scratch:good
  Scenario: An SVG that gives no size of its own fits the column
    Given I rewrite "art/wide.svg" as:
      """
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4000 1000"><rect width="4000" height="1000" fill="#1E7656"/></svg>
      """
    And I rewrite "pictured.md" as:
      """
      # Pictured

      ![a wide diagram](art/wide.svg)
      """
    When I open the document "pictured.md"
    Then the picture "/media/art/wide.svg" has a box no wider than the document

  # Whether a file is there is known only when its fetch fails, and then the
  # page says so where the picture would have been, as it does for a name it
  # could not resolve — never the browser's broken-image glyph.
  @scratch:good
  Scenario: A picture whose file is not there says so where it would be
    Given I rewrite "pictured.md" as:
      """
      # Pictured

      ![gone](art/nope.png)

      ![the handle](art/handle.png)
      """
    When I open the document "pictured.md"
    Then the document says the picture "art/nope.png" could not be drawn
    And the picture "/media/art/handle.png" is drawn in the document
    And the only page error is the browser saying the picture was not found

  # The rule is the block's, for the pictures its own HTML drew. A picture a
  # plugin's face draws inside a fence is the face's, whatever attributes it
  # carries: it was redrawn as the box, under the face, naming the face's own
  # lazy address.
  @scratch:reader @own-scratch
  Scenario: A plugin face's own picture is left alone, and the document's missing picture still says so
    Given the reader's block face also draws a picture of its own that is not there
    And I rewrite "notes.md" as:
      """
      # Notes on the book

      ![gone](art/nope.png)

      ```reader
      Phileas Fogg vivait seul. | Phileas Fogg lived alone.
      ```
      """
    And I open the app
    When I approve the plugin "reader"
    And I open the address "/notes.md"
    Then the reader draws the block in "notes.md" as 1 sentence beside its English
    And the reader's own picture is left as its face drew it
    And the document says the picture "art/nope.png" could not be drawn
    And the only page error is the browser saying the picture was not found

  # A column written `:-:` or `--:` is set centred or right, header and body.
  # The cells carried the alignment, and the stylesheet set every cell left.
  @scratch:good
  Scenario: A table column keeps the alignment it was written with
    Given I rewrite "tabled.md" as:
      """
      # Tabled

      | first | middle | last |
      | --- | :-: | --: |
      | a | b | c |
      | longer a | longer b | longer c |
      """
    When I open the document "tabled.md"
    Then the document's table column "first" is set left
    And the document's table column "middle" is set center
    And the document's table column "last" is set right

  # WHAT A LONG DOCUMENT COSTS TO OPEN. A vault's documents carry screenshots,
  # and a reader who opens one pays for every picture in it before they have
  # read a line — unless the pictures below the fold wait for them. They do
  # (`@olai/markdown-ui`'s `rewrite.ts`), and the exception is the FIRST
  # picture, which is left eager because deferring the image a page is painted
  # by is the one thing that makes a page slower rather than faster.
  #
  # The second half of the scenario is the half that makes the first safe: a
  # deferral that never resolved would be a hole in the document at exactly
  # the moment the reader arrived at it.
  @scratch:good
  Scenario: A picture below the fold waits for the reader, and the first one does not
    Given a document whose second picture is far below the fold
    When I open the address "/pictures.md"
    Then the document open is "pictures.md"
    And the document's first picture is fetched at once
    And the document's second picture has not been fetched
    When I scroll to the document's second picture
    Then the document's second picture has drawn
    And there should be no page errors

  @corpus:good
  Scenario: Nothing outside the served directory is reachable through it
    # `outside.png` is a real picture one directory above the served root, so
    # these are refused because they climb and not because there is nothing
    # there.
    #
    # The spelling is the point. A plain `/media/../outside.png` never leaves a
    # client at all: every URL parser — the browser's, curl's — collapses the
    # `..` (and a `%2e%2e`, which the URL standard also reads as a dot) before
    # anything is sent, so it arrives as `/outside.png` and this route is not
    # even asked. An ENCODED separator is the one climbing spelling that
    # survives the parser and reaches the server, which makes it the one worth
    # asking a browser about. The rest are `mediaTarget`'s own unit tests, in
    # `packages/surface`, where a URL nobody can send can still be tried.
    Then requesting "/media/..%2foutside.png" answers 404
    # Only pictures, whatever else is in the directory.
    And requesting "/media/garden.olai" answers 404
    And requesting "/media/finishes.md" answers 404
    And requesting "/media/art/handle.png" answers 200 with type "image/png"

  @corpus:good
  Scenario: A node's note links its document
    Given I open the outline "house.olai"
    When I zoom into the node "install"
    And I follow the document link on "install"
    Then the document open is "finishes.md"
    And the document renders bold text "matte"

  @scratch:good @own-scratch
  Scenario: An unreadable linked document says so on its own page
    Given I open the outline "house.olai"
    When I follow the document link on "install"
    Then the document renders bold text "matte"
    When the served file "finishes.md" cannot be read
    Then the page says the file could not be read
    And the outline list links to "house.olai"
    When the served file "finishes.md" can be read again
    Then the document renders bold text "matte"
    And there should be no page errors

  @corpus:good
  Scenario: The reference on a node is the way to the document's page
    Given I open the outline "house.olai"
    And I mark the page
    When I follow the document link on "install"
    Then the document open is "finishes.md"
    And the address is "/finishes.md"
    And the page has not reloaded

  @corpus:good
  Scenario: A document names no node, so nothing in the tree lights up
    When I open the document "notes/palette.md"
    Then no outline tree is shown
    # Not a dead end: the sidebar is still the way on.
    And the outline list is shown

  @corpus:good
  Scenario: An address that names no document is answered, not broken
    When I open the document "nowhere.md"
    Then the main pane says there is no document "nowhere.md"
    And there should be no page errors

  @scratch:good
  Scenario: A document edited on disk redraws the open page, with no reload
    Given I open the document "finishes.md"
    And I mark the page
    When I rewrite "finishes.md" as:
      """
      # Finishes

      Handles: **polished** nickel after all.
      """
    Then the document renders bold text "polished"
    And the page has not reloaded

  @scratch:good @own-scratch
  Scenario: A document dropped into the directory joins the sidebar
    Given I open the app
    When I expand the folder "notes"
    And I mark the page
    When I rewrite "notes/wiring.md" as:
      """
      # Wiring

      Two circuits.
      """
    Then the documents listed are "finishes.md, kitchen-sink.md, notes/palette.md, notes/wiring.md"
    And the page has not reloaded

  # A filename with a space in it is still a document a vault can point at.
  # The three spellings are the ones markdown actually writes: a percent-
  # encoded destination, the angle-bracketed form that lets the space sit
  # in the source, and the space left raw. What earns the browser is the
  # click: the parser has to emit a link, the click has to stay in this
  # app, and the address bar has to name the file.
  @scratch:good @own-scratch
  Scenario Outline: A markdown link to a document whose name has spaces opens it
    Given I open the app
    And I rewrite "the brief.md" as:
      """
      # The brief

      Oak counters.
      """
    And I rewrite "spaced-linker.md" as:
      """
      # Linker

      See [the brief](<destination>).
      """
    And I click the document "spaced-linker.md"
    And I mark the page
    When I follow the link "the brief" in the rendered markdown
    Then the document open is "the brief.md"
    And the address is "/the%20brief.md"
    And the page has not reloaded
    And there should be no page errors

    Examples:
      | destination     |
      | the%20brief.md  |
      | <the brief.md>  |
      | the brief.md    |

  # ── the half a document could not have ───────────────────────────────
  #
  # Every reference in this vault points ONE way on disk: `install` writes
  # `doc: finishes.md` and the file itself says nothing about the node. Until a
  # document travelled with the addresses it points AT — and every other file
  # did too — "what is talking about this?" was a question nothing could answer
  # (https://github.com/juspay/oss.olai/blob/main/projects/olai/brainstorming/first-class-documents.md).

  @corpus:good
  Scenario: A document's page says what points at it
    When I open the document "finishes.md"
    Then the document is pointed at by 1 thing
    When I open what points at the document
    # The RECORD that attached it, not merely the outline it sits in: a link is
    # always some record's, and naming the file would be the coarser answer
    # offered because it was the easier one.
    Then what points at the document is "install the cabinets"
    And there should be no page errors

  # A `[…](…)` in a body is a reference the same way a link in a note is, which is
  # what makes one rule for both worth having: `finishes.md` links the saved
  # quote, so the quote's page knows who sent a reader to it.
  @corpus:good
  Scenario: A link written in one document's prose is a reference from it
    When I open the document "report.html"
    Then the document is pointed at by 1 thing
    When I open what points at the document
    # No "no page errors" here, unlike its neighbour: this fixture is a saved
    # page that deliberately reaches for the outside world, and the console
    # errors are the sandbox REFUSING it (features/html_preview.feature).
    Then what points at the document is "Finishes"

  # A document is a source exactly as a record is, which is the half this
  # section exists for: a second `.md` linking `finishes.md` arrives LIVE (a
  # private scratch copy, since these scenarios write the files they serve)
  # and leaves when the prose drops it.
  @scratch:good
  Scenario: A link in another document's prose arrives and leaves live
    Given I open the document "finishes.md"
    And I mark the page
    When I rewrite "notes/palette.md" as:
      """
      # Palette

      [the finishes](../finishes.md)
      """
    Then the document is pointed at by 2 things
    When I open what points at the document
    # PATH ORDER, as every referrer list is: house.olai before notes/.
    Then what points at the document is "install the cabinets, Palette"
    When I rewrite "notes/palette.md" as:
      """
      # Palette

      no link here
      """
    Then the document is pointed at by 1 things
    And the page has not reloaded
    And there should be no page errors

  # A QUERY is where the page lands, not which file it is: a link written
  # with one points at its file for the referrers exactly as without one.
  @scratch:good
  Scenario: A link with a query is a reference to its file
    Given I open the document "finishes.md"
    When I rewrite "notes/palette.md" as:
      """
      # Palette

      [the finishes](../finishes.md?v=1)
      """
    Then the document is pointed at by 2 things
    When I open what points at the document
    Then what points at the document is "install the cabinets, Palette"
    And there should be no page errors

  # A link ONTO ONE HEADING is a reference to the whole document: what points
  # at `finishes.md#finishes` is pointing at the page a reader opens, so the
  # section names the source once instead of splitting the question per slug.
  @scratch:good
  Scenario: A heading link is a reference to the whole document
    Given I open the document "finishes.md"
    When I rewrite "notes/palette.md" as:
      """
      # Palette

      [the top](../finishes.md#finishes)
      """
    Then the document is pointed at by 2 things
    When I open what points at the document
    Then what points at the document is "install the cabinets, Palette"
    And there should be no page errors

  # A value is a REFERENCE because the vault says its key is one: `brief`
  # declared `doc` names a file as plainly as a link does, and until this row
  # existed the file it named could not say so. The declaration and the value
  # are both written here because the corpus declares nothing — which is also
  # what makes the row's absence the default.
  @scratch:good
  Scenario: A document a declared `doc` property names is listed in its own row
    Given I open the document "finishes.md"
    And I mark the page
    When I rewrite "_olai/Properties.olai" as:
      """
      {"id":"prop-brief","ord":"a0","title":"brief","custom":{"type":"doc"}}
      """
    And I rewrite "notes.olai" as:
      """
      {"id":"sowing-notes","ord":"a0","title":"sowing notes","custom":{"brief":"finishes.md"}}
      """
    Then the document is pointed at by 2 things
    When I open what points at the document
    # ITS OWN ROW: the link in `install`'s note is one claim, the declared
    # value is another, and the section keeps them apart.
    Then what points at the document in the "Names this in a property" row is "sowing notes"
    And what points at the document in the "Links to this" row is "install the cabinets"
    # PATH ORDER across the whole list, as every referrer list is.
    And what points at the document is "install the cabinets, sowing notes"
    And the page has not reloaded
    And there should be no page errors

  # The section is the browser's own `<details>` answer, so it survives a
  # rebuild the way the node page's does — the promise `website/docs/format.md` made
  # for both pages, and the half that was only ever tested on one.
  @scratch:good
  Scenario: A plugin rebuild keeps the document's referrers open
    Given I open the document "finishes.md"
    When I open what points at the document
    Then what points at the document is "install the cabinets"
    When I open another browser tab
    And I open the plugins panel
    And I switch the plugin "journal" off
    And I close the plugins panel
    And I use the original browser tab
    Then the journal chrome is absent
    And the what-points-at section is still open
    And what points at the document is "install the cabinets"
    And there should be no page errors

  # A `.pdf` and a picture are BODY pages, and the section rides the same
  # bodyPage that draws them: a picture's page lists the documents that show
  # it (an embed is a reference, the item-3 ruling), and a `.pdf` nobody
  # names at first picks its one referrer up live.
  @corpus:good
  Scenario: A picture's page says which documents show it
    When I open the document "art/handle.png"
    Then the document is pointed at by 3 things
    When I open what points at the document
    # PATH ORDER: finishes.md, kitchen-sink.md, notes/palette.md — the three
    # bodies that draw the handle, each naming its own first line.
    Then what points at the document is "Finishes, Kitchen sink — every mark the pipeline claims, Palette"
    And there should be no page errors

  @scratch:good
  Scenario: A pdf's page says which document links it
    When I rewrite "notes/palette.md" as:
      """
      # Palette

      [the quote](../reports/q3.pdf)
      """
    And I open the document "reports/q3.pdf"
    Then the document is pointed at by 1 things
    When I open what points at the document
    Then what points at the document is "Palette"
    And there should be no page errors
  # The BODY pages draw the same section under the same `<BodyPage>`, and the
  # memory is the same declared service — so the rebuild promise holds there
  # too: a journal flip leaves a pdf's open section open (item 1's half).
  @scratch:good
  Scenario: A plugin rebuild keeps a pdf page's referrers open
    Given I rewrite "notes/palette.md" as:
      """
      # Palette

      [the quote](../reports/q3.pdf)
      """
    And I open the document "reports/q3.pdf"
    And I open what points at the document
    Then what points at the document is "Palette"
    When I open another browser tab
    And I open the plugins panel
    And I switch the plugin "journal" off
    And I close the plugins panel
    And I use the original browser tab
    Then the journal chrome is absent
    And the what-points-at section is still open
    And what points at the document is "Palette"
    And there should be no page errors

  # Trash is the one place a reference is NOT — the ruling the node page's
  # section already obeys, and this section keeps: a record put away still
  # holds its link, but the page hears only the live half.
  @scratch:good
  Scenario: A referrer put away is on the Trash and nowhere else
    Given I open the document "finishes.md"
    When I rewrite "_olai/Trash.olai" as:
      """
      {"id":"old-notes","ord":"a0","title":"the old finishes notes","desc":"[finishes](../finishes.md)"}
      """
    Then the document is pointed at by 1 things
    When I open what points at the document
    Then what points at the document is "install the cabinets"
    And there should be no page errors

  # The last referrer going takes the whole section with it — a document
  @scratch:good
  Scenario: The last document referrer going takes the section with it
    Given I open the document "finishes.md"
    When I rewrite "house.olai" as:
      """
      {"id":"kitchen","ord":"a0","title":"kitchen remodel #home","doing":"2026-08-01"}
      {"id":"install","parent":"kitchen","ord":"a0","title":"install the cabinets"}
      """
    And the document's page draws no what-points-at section

  # ── search reaches a body ────────────────────────────────────────────
  #
  # `cabinetmaker` is written in `finishes.md`'s prose and in no node's title,
  # note or id. This is the roadmap's `search-document-bodies`, and before it a
  # word inside a document was invisible to every door in this app.
  @corpus:good
  Scenario: A word in a document's prose is something a search finds
    Given I open the outline "house.olai"
    When I press the palette shortcut
    And I type "cabinetmaker" into the palette
    Then the palette lists the document "finishes.md"
    And there should be no page errors

  @scratch:good
  Scenario: A repeated row follows its own note rather than a descendant's
    Given I rewrite "house.olai" as:
      """
      {"id":"parent","ord":"a0","title":"Parent"}
      {"id":"linked","parent":"parent","ord":"a0","title":"Linked","desc":"[own](finishes.md)"}
      {"id":"nested","parent":"linked","ord":"a0","title":"Nested","desc":"[other](notes/palette.md)"}
      {"id":"copy","ord":"a1","mirror":"parent"}
      """
    And I open the outline "house.olai"
    When I follow the document link on "linked"
    Then the document open is "finishes.md"
    And the document renders bold text "matte"
    And there should be no page errors
