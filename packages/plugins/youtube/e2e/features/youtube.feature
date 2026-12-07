Feature: An agent reads a YouTube video as text
  The downloader is the stand-in under `src/testlib/`, which answers by video
  id and records every call in the serve's runtime directory. The scripted
  agent lists olai's tools and asks permission before it calls one, as a real
  agent does.

  Background:
    Given I open the outline "house.olai"

  @youtube @scratch:chat
  Scenario: Asked about a link, the agent reads the video without a permission question
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "read youtube https://youtu.be/jNQXAC9IVRw?t=3"
    Then the agent's answer mentions "Me at the zoo"
    And the agent's answer mentions "\"published\":\"2005-04-24\""
    And the agent's answer mentions "permission: allow"
    And the chat shows a completed tool call
    And the chat shows no question
    And the downloader read "jNQXAC9IVRw" by its watch URL, with no credential option and only HOME, PATH, proxy and certificate variables
    And the YouTube scratch holds no call's directory
    When I ask the agent "captions for youtube jNQXAC9IVRw"
    Then the agent's answer mentions "in front of the"
    And the agent's answer mentions "\"machine\":false"
    And the agent's answer mentions "\"truncated\":false"
    And the chat shows no question
    And the YouTube scratch holds no call's directory

  @youtube @scratch:chat
  Scenario: A link to another host is refused, and no downloader starts
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "read youtube http://127.0.0.1/watch?v=jNQXAC9IVRw"
    Then the agent's answer mentions "That is not a YouTube video link"
    And the chat shows a failed tool call
    And the chat shows no question
    And the downloader was never started

  @youtube @scratch:chat
  Scenario: YouTube's bot wall is said in words, and nothing signs in
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "captions for youtube botWall0000"
    Then the agent's answer mentions "olai never signs in to YouTube"
    And the chat shows a failed tool call
    And the downloader read "botWall0000" by its watch URL, with no credential option and only HOME, PATH, proxy and certificate variables

  @scratch:chat
  Scenario: With OLAI_YT_DLP empty, the agent is told why in words
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "read youtube jNQXAC9IVRw"
    Then the agent's answer mentions "OLAI_YT_DLP is empty"
    And the chat shows a failed tool call
    And the downloader was never started

  @youtube @scratch:chat
  Scenario: Switched off, the YouTube tools are not offered, and switched on they are again
    When I mark the page
    And I open the plugins panel
    And I switch the plugin "youtube" off
    And I close the plugins panel
    Then the YouTube scratch has been removed
    When I open the "claude" agent on node "kitchen"
    And the node agent's fold is ready
    And I ask the agent "read youtube jNQXAC9IVRw"
    Then the agent's answer mentions "youtube_read is not offered"
    And the downloader was never started
    When I open the plugins panel
    And I switch the plugin "youtube" on
    And I close the plugins panel
    And I ask the agent "read youtube jNQXAC9IVRw"
    Then the agent's answer mentions "Me at the zoo"
